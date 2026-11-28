#!/usr/bin/env python3
"""Publish one reviewed draft inside GitHub Actions using a one-time capability."""
from __future__ import annotations

import json
import hashlib
import os
import re
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from datetime import datetime

from local_runner import RunnerError, integrate_publish_job

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENDPOINT = os.environ.get("INTMED_PUBLISH_ENDPOINT", "").rstrip("/")
DRAFT_ID = os.environ.get("INTMED_DRAFT_ID", "")
CAPABILITY = os.environ.get("INTMED_PUBLISH_CAPABILITY", "")
BRANCH = "claude/quirky-ride-mavb6b"
PUBLIC_APP_BASE = "https://drgerami-md.ir/intmed/"
PUBLIC_HEADERS = {"Cache-Control": "no-cache", "Accept": "application/json",
                  "User-Agent": "IntMed-Publisher/1.0"}
WORKFLOW_SECONDS = 30 * 60
LEGACY_SCRIPT_SECONDS = 20 * 60
RECOVERY_MARGIN_SECONDS = 60
_active_deadline = None
SAFE_API_ERROR_CODES = frozenset({
    "hosting_actions_permission_required", "source_actions_permission_required",
    "hosting_permission_required", "source_permission_required",
})


class _DeadlineExpired(BaseException):
    """An integration helper must not swallow the overall limit in except Exception."""


@contextmanager
def wall_limit(seconds: float):
    """Bound headers AND response-body reads, including slow streaming bodies.

    The trusted publisher runs on GitHub's Unix runner. An alarm interrupts the
    synchronous integration helpers as well as socket reads and subprocess waits.
    """
    if seconds <= 0:
        raise _DeadlineExpired()
    previous_handler = signal.getsignal(signal.SIGALRM)
    previous_timer = signal.getitimer(signal.ITIMER_REAL)
    started = time.perf_counter()
    def expire(*_):
        raise _DeadlineExpired()
    signal.signal(signal.SIGALRM, expire)
    signal.setitimer(signal.ITIMER_REAL, min(seconds, previous_timer[0]) if previous_timer[0] else seconds)
    try:
        yield
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, previous_handler)
        if previous_timer[0]:
            signal.setitimer(signal.ITIMER_REAL, max(0.000001, previous_timer[0] - (time.perf_counter() - started)), previous_timer[1])


@contextmanager
def work_budget(deadline: float):
    global _active_deadline
    previous = _active_deadline
    _active_deadline = min(previous, deadline) if previous is not None else deadline
    try:
        with wall_limit(_active_deadline - time.monotonic()):
            yield
    except _DeadlineExpired:
        raise RunnerError("publisher_lifetime_exhausted") from None
    finally:
        _active_deadline = previous


def operation_timeout(limit: float) -> float:
    remaining = limit if _active_deadline is None else _active_deadline - time.monotonic()
    if remaining <= 0:
        raise RunnerError("publisher_lifetime_exhausted")
    return min(limit, remaining)


def timestamp(value) -> float:
    if not isinstance(value, str):
        raise RunnerError("publisher_lifetime_invalid")
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            raise ValueError()
        return parsed.timestamp()
    except ValueError:
        raise RunnerError("publisher_lifetime_invalid") from None


def workflow_deadline() -> float:
    started = os.environ.get("INTMED_PUBLISH_JOB_STARTED_AT")
    # Older workflow definitions still have a bounded conservative script cap.
    remaining = LEGACY_SCRIPT_SECONDS if not started else timestamp(started) + WORKFLOW_SECONDS - time.time()
    if remaining > WORKFLOW_SECONDS + 5:
        raise RunnerError("publisher_job_clock_invalid")
    return time.monotonic() + remaining - RECOVERY_MARGIN_SECONDS


def publication_deadline(claimed: dict, claim_started: float, job_deadline: float) -> float:
    lifetime = claimed.get("lifetime")
    if not isinstance(lifetime, dict):
        raise RunnerError("publisher_lifetime_missing")
    remaining = timestamp(lifetime.get("expiresAt")) - timestamp(lifetime.get("serverNow"))
    if remaining <= 0 or remaining > 35 * 60:
        raise RunnerError("publisher_lifetime_invalid")
    # Use the server's duration, not agreement between the two machines' clocks.
    remaining -= time.monotonic() - claim_started
    deadline = min(job_deadline, time.monotonic() + remaining - RECOVERY_MARGIN_SECONDS)
    return deadline


def verify_live_topic(topic_id: str, *, timeout: int = 480) -> None:
    """Do not report publication until both public index and payload match this build."""
    with open(os.path.join(ROOT, "docs/content/manifest.json"), encoding="utf-8") as handle:
        expected = json.load(handle)["topics"][topic_id]
    deadline = time.monotonic() + timeout
    if _active_deadline is not None:
        deadline = min(deadline, _active_deadline)
    one_attempt = timeout == 0 and _active_deadline is None
    last_issue, reported = "verification_not_started", None
    while True:
        phase = "manifest"
        try:
            suffix = "?publication=" + str(time.time_ns())
            request = urllib.request.Request(PUBLIC_APP_BASE + "content/manifest.json" + suffix,
                                             headers=PUBLIC_HEADERS)
            request_timeout = operation_timeout(20 if one_attempt else min(20, max(0, deadline-time.monotonic())))
            with wall_limit(request_timeout), urllib.request.urlopen(request, timeout=request_timeout) as response:
                manifest = json.load(response)
            if manifest.get("topics", {}).get(topic_id, {}).get("sha256") == expected["sha256"]:
                phase = "payload"
                # Use the locally generated path, never a URL supplied by a remote response.
                request = urllib.request.Request(PUBLIC_APP_BASE + expected["path"] + suffix,
                                                 headers=PUBLIC_HEADERS)
                request_timeout = operation_timeout(20 if one_attempt else min(20, max(0, deadline-time.monotonic())))
                with wall_limit(request_timeout), urllib.request.urlopen(request, timeout=request_timeout) as response:
                    digest = hashlib.sha256(response.read()).hexdigest()
                if digest == expected["sha256"]:
                    return
                last_issue = "payload_hash_mismatch"
            else:
                last_issue = "manifest_hash_mismatch"
        except urllib.error.HTTPError as error:
            last_issue = phase + "_http_" + str(error.code)
        except (OSError, ValueError, KeyError, _DeadlineExpired):
            last_issue = phase + "_network_or_invalid_json"
        if last_issue != reported:
            print("Public verification:", last_issue, flush=True)
            reported = last_issue
        if time.monotonic() >= deadline:
            raise RunnerError("تغییرات در GitHub ثبت شد اما تأیید نمایش نسخهٔ جدید روی سایت به پایان نرسید؛ انتشار را دوباره بررسی کنید. (" + last_issue + ")")
        time.sleep(min(5, max(0, deadline-time.monotonic())))


def api(payload: dict, *, timeout: float = 120) -> dict:
    timeout = operation_timeout(timeout)
    request = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    try:
        with wall_limit(timeout), urllib.request.urlopen(request, timeout=timeout) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        safe_code = ""
        try:
            with wall_limit(operation_timeout(min(timeout, 5))):
                detail = json.loads(exc.read(4096))
            code = detail.get("code") if isinstance(detail, dict) else None
            if isinstance(code, str) and code in SAFE_API_ERROR_CODES:
                safe_code = ":" + code
        except (OSError, ValueError, _DeadlineExpired):
            pass
        raise RunnerError(f"publisher_api_http_{exc.code}{safe_code}") from None
    except _DeadlineExpired:
        raise RunnerError("publisher_api_timeout") from None
    except (OSError, ValueError):
        raise RunnerError("publisher_api_network_or_invalid_json") from None
    if not isinstance(result, dict):
        raise RunnerError("publisher API returned invalid JSON")
    return result


def git(*args: str, check: bool = True) -> str:
    timeout = operation_timeout(120)
    try:
        with wall_limit(timeout):
            result = subprocess.run(["git", *args], cwd=ROOT, text=True,
                                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=False, timeout=timeout)
    except (subprocess.TimeoutExpired, _DeadlineExpired):
        raise RunnerError("publisher_git_timeout") from None
    if check and result.returncode:
        raise RunnerError("git failed: " + result.stdout.strip()[-900:])
    return result.stdout.strip()


def ensure_source_validation_tag(commit: str) -> None:
    """Create an immutable lightweight ref; dispatch authority belongs to the server."""
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise RunnerError("publisher_invalid_source_commit")
    ref = "refs/tags/intmed-release-check-" + commit

    def remote_commit() -> str:
        value = git("ls-remote", "--refs", "origin", ref)
        if not value:
            return ""
        parts = value.split()
        if len(parts) != 2 or parts[1] != ref:
            raise RunnerError("publisher_invalid_release_tag")
        return parts[0]

    existing = remote_commit()
    if existing and existing != commit:
        raise RunnerError("publisher_release_tag_collision")
    if not existing:
        try:
            git("push", "origin", commit + ":" + ref)
        except RunnerError:
            # A concurrent same-commit publication may have created the same ref.
            if remote_commit() != commit:
                raise
        if remote_commit() != commit:
            raise RunnerError("publisher_release_tag_not_verified")


def ci_timeout(deadline: float) -> float:
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        raise RunnerError("publisher_lifetime_exhausted")
    return min(120.0, remaining)


def wait_for_ci(response: dict, action: str, context: dict, deadline: float) -> None:
    """Poll an existing exact-commit validation. Never dispatch while waiting."""
    floor = response.get("afterRunId")
    if not isinstance(floor, int) or isinstance(floor, bool) or floor < 0:
        raise RunnerError(action + "_invalid_run_floor")
    while True:
        state = response.get("state")
        if response.get("ok") is not True or state not in {"waiting", "passed", "failed"}:
            raise RunnerError(action + "_invalid_response")
        if state == "passed":
            run = response.get("run")
            if (not isinstance(run, dict) or not isinstance(run.get("id"), int)
                    or isinstance(run["id"], bool) or run["id"] <= floor
                    or run.get("status") != "completed" or run.get("conclusion") != "success"):
                raise RunnerError(action + "_invalid_or_stale_success")
            return
        if state == "failed":
            raise RunnerError(action + "_ci_failed")
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise RunnerError(action + "_ci_wait_timeout")
        # Each status action verifies several repository proofs; avoid doubling
        # GitHub API traffic for negligible latency during multi-minute CI runs.
        time.sleep(min(10.0, remaining))
        response = api({**context, "action": action, "afterRunId": floor}, timeout=ci_timeout(deadline))


def publish_claimed(claimed: dict, deadline: float) -> None:
    job = claimed.get("job")
    if not isinstance(job, dict):
        raise RunnerError("cloud publisher returned no job")
    integrate_publish_job({"supabase_url": "https://api.drgerami-md.ir"}, job)
    git("add", "content", "docs")
    changed = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT,
                             timeout=operation_timeout(120)).returncode != 0
    if changed:
        git("config", "user.name", "intmed-publisher[bot]")
        git("config", "user.email", "publisher@intmed.local")
        git("commit", "-m", "Publish reviewed content: " + str(job.get("title") or DRAFT_ID)[:100])
    commit = git("rev-parse", "HEAD")
    git("push", "origin", "HEAD:" + BRANCH)
    ensure_source_validation_tag(commit)
    context = {"draftId": DRAFT_ID, "capability": CAPABILITY, "commit": commit}
    validation = api({**context, "action": "validate"}, timeout=operation_timeout(120))
    wait_for_ci(validation, "validation_status", context, deadline)
    prepared = api({**context, "action": "prepare_deploy"}, timeout=operation_timeout(120))
    root_base, hosting_commit = prepared.get("rootBase"), prepared.get("hostingCommit")
    if (not isinstance(root_base, str) or not re.fullmatch(r"[0-9a-f]{40}", root_base)
            or not isinstance(hosting_commit, str) or not re.fullmatch(r"[0-9a-f]{40}", hosting_commit)
            or prepared.get("mode") not in {"candidate", "already_current"}):
        raise RunnerError("publisher_invalid_hosting_candidate")
    deployment_context = {**context, "rootBase": root_base, "hostingCommit": hosting_commit}
    wait_for_ci(prepared, "deployment_status", deployment_context, deadline)
    deployed = api({**deployment_context, "action": "deploy"}, timeout=operation_timeout(120))
    if deployed.get("ok") is not True:
        raise RunnerError("publisher_deploy_not_accepted")
    verify_live_topic(str(job.get("target", {}).get("topicId") or ""), timeout=operation_timeout(480))
    post_deploy = api({**deployment_context, "action": "deployment_status", "afterRunId": 0},
                      timeout=operation_timeout(120))
    wait_for_ci(post_deploy, "deployment_status", deployment_context, deadline)
    completed = api({**deployment_context, "action": "result", "ok": True}, timeout=operation_timeout(120))
    if completed.get("ok") is not True:
        raise RunnerError("publisher_completion_not_accepted")
    print("Published", DRAFT_ID, commit)


def main() -> int:
    if not ENDPOINT.startswith("https://") or not DRAFT_ID or len(CAPABILITY) != 64:
        print("Publisher environment is incomplete.", file=sys.stderr)
        return 2
    failure_until = None
    try:
        job_deadline = workflow_deadline()
        failure_until = job_deadline + RECOVERY_MARGIN_SECONDS
        claim_started = time.monotonic()
        with work_budget(job_deadline):
            claimed = api({"action": "claim", "draftId": DRAFT_ID, "capability": CAPABILITY},
                          timeout=operation_timeout(120))
        deadline = publication_deadline(claimed, claim_started, job_deadline)
        failure_until = min(failure_until, deadline + RECOVERY_MARGIN_SECONDS)
        if deadline <= time.monotonic():
            raise RunnerError("publisher_lifetime_exhausted")
        with work_budget(deadline):
            publish_claimed(claimed, deadline)
        return 0
    except Exception as exc:
        message = str(exc)[:1000]
        try:
            remaining = 10 if failure_until is None else failure_until - time.monotonic()
            if remaining > 0:
                api({"action": "result", "draftId": DRAFT_ID, "capability": CAPABILITY,
                     "ok": False, "error": message}, timeout=min(30, remaining))
        except Exception:
            pass
        print(message, file=sys.stderr)
        return 1


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--verify-topic":
        # Read-only production diagnostic: no claim, token, queue or Git write.
        try:
            verify_live_topic(sys.argv[2], timeout=0)
        except (RunnerError, KeyError) as error:
            print(str(error), file=sys.stderr)
            raise SystemExit(1)
        raise SystemExit(0)
    raise SystemExit(main())
