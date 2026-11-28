#!/usr/bin/env python3
"""Incremental publication quality gate; never rewrites or clinically approves content.

Unchanged stable units may retain recorded legacy findings; all deterministic
errors still fail. Digests bind referenced source metadata and local asset bytes.
Only canonical content/*/*/data.json is scanned; private intake remains private.

New/changed teaching and assessment drafts cannot enter the public build because
those renderers do not label drafts. Image drafts can retain their existing visible
unapproved label, but still need valid sources, rights/provenance and safe assets.
MCQs and nondraft images require the schema's existing reviewStatus=reviewed;
other teaching units have no required review field, but need source references.
No reviewer identity, date, source, rationale or clinical approval is invented.

The explicit blocking-code set below applies to new/changed units; unknown codes
and every error fail closed. Display notices are reported. Reviewed original source
MCQs with sourceQuestionId may report absent rationale without inventing it.
Run schema/content_pipeline validation alongside this incremental audit gate.

Baseline refresh needs an explicit manual command and reason; CI is forbidden to
write it. Its checksum detects corruption, not a repository administrator who can
edit both the policy and its baseline.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from content_quality_audit import AUDITED_FIELDS, Finding, audit_topic

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BASELINE = ROOT / 'scripts/data/content_quality_baseline.json'
FORMAT = 1
POLICY = 'intmed-publication-quality-v1'
FIELDS = (*AUDITED_FIELDS, 'ventSim')
HEX = re.compile(r'^[0-9a-f]{64}$')
# Errors always block. These are the existing audit's publication-sensitive
# warning/info codes; an unfamiliar code also fails closed until policy review.
PUBLICATION_BLOCKING_CODES = {
    'SOURCE_CATALOG_EMPTY', 'SOURCE_REF_MISSING', 'CANONICAL_DRAFT_NOT_LABELLED',
    'CLINICAL_REVIEW_PENDING', 'MCQ_EXPLANATION_MISSING',
    'MCQ_DISTRACTOR_REVIEW_MISSING', 'KFP_TOO_SHORT',
    'IMAGE_PROVENANCE_MISSING', 'IMAGE_COPYRIGHT_MISSING',
    'IMAGE_LICENSE_METADATA_MISSING', 'IMAGE_DIMENSIONS_MISMATCH',
    'IMAGE_BYTE_SIZE_MISMATCH',
}
DISPLAY_NOTICE_CODES = {'IMAGE_LOW_RESOLUTION', 'IMAGE_WEB_WEIGHT', 'WHITESPACE'}
SOURCE_QUESTION_NOTICE_CODES = {'MCQ_EXPLANATION_MISSING', 'MCQ_DISTRACTOR_REVIEW_MISSING'}


class BaselineError(ValueError):
    pass


def canonical(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')


def digest(value: Any) -> str:
    return hashlib.sha256(canonical(value)).hexdigest()


def audit_digest() -> str:
    return hashlib.sha256(Path(audit_topic.__code__.co_filename).read_bytes()).hexdigest()


def finding_key(item: Finding, location: str) -> str:
    # The audit's source digest binds message/rule changes. Keep the stable
    # sub-location so distinct KF/paragraph findings cannot share an allowance.
    suffix = item.location[len(location):] if item.location.startswith(location) else item.location
    return item.severity + ':' + item.code + ':' + suffix


def references(value: Any):
    if isinstance(value, dict):
        if 'sourceRefs' in value:
            yield value['sourceRefs']
        for key, nested in value.items():
            if key != 'sourceRefs':
                yield from references(nested)
    elif isinstance(value, list):
        for nested in value:
            yield from references(nested)


def asset_digest(path: Path, item: dict[str, Any]) -> dict[str, str]:
    assets = {}
    for key in ('assetPath', 'embedPath'):
        name = item.get(key)
        if not isinstance(name, str) or not name:
            continue
        candidate = Path(name)
        try:
            target = (path.parent / candidate).resolve()
            if candidate.is_absolute() or not target.is_relative_to(path.parent.resolve()):
                assets[key] = 'unsafe'
            elif not target.is_file():
                assets[key] = 'missing'
            else:
                assets[key] = hashlib.sha256(target.read_bytes()).hexdigest()
        except (OSError, ValueError, RuntimeError):
            assets[key] = 'unreadable'
    return assets


@dataclass
class Subject:
    topic: str
    location: str
    content_digest: str
    kind: str
    draft: bool = False
    reviewed_source_question: bool = False
    findings: list[Finding] = field(default_factory=list)


def collect(content: Path) -> tuple[list[Subject], str]:
    content = content.resolve()
    subjects: list[Subject] = []
    topics = set()
    inventory = []
    for path in sorted(content.glob('*/*/data.json')):
        if not path.resolve().is_relative_to(content):
            raise BaselineError('Canonical topic must remain inside content/')
        data = json.loads(path.read_text(encoding='utf-8'))
        topic, category = data.get('topicId'), data.get('category')
        if not isinstance(topic, str) or not topic or topic in topics or topic != path.parent.name:
            raise BaselineError('Missing, duplicate or misplaced stable topic identity')
        if not isinstance(category, str) or category != path.parent.parent.name:
            raise BaselineError('Topic category differs from its canonical directory')
        topics.add(topic)
        inventory.append([str(path.relative_to(content)), hashlib.sha256(path.read_bytes()).hexdigest()])
        sources = data.get('sources', [])
        if not isinstance(sources, list):
            raise BaselineError('Invalid source catalog')
        source_map = {}
        for source in sources:
            if (not isinstance(source, dict) or not isinstance(source.get('id'), str)
                    or not source['id'] or source['id'] in source_map):
                raise BaselineError('Missing or duplicate stable source identity')
            source_map[source['id']] = source
        context = {'topicId': topic, 'category': category}
        meta = Subject(topic, '@topic', digest({**context, 'sources': sorted(sources, key=lambda s: s['id'])}), 'topic')
        by_location = {'@topic': meta}
        for kind in FIELDS:
            rows = data.get(kind, [])
            if not isinstance(rows, list):
                raise BaselineError('Invalid canonical unit collection')
            for row in rows:
                if not isinstance(row, dict) or not isinstance(row.get('id'), str) or not row['id']:
                    raise BaselineError('Canonical units require stable string IDs')
                location = kind + ':' + row['id']
                if location in by_location:
                    raise BaselineError('Duplicate canonical stable unit identity')
                referenced = set()
                for refs in references(row):
                    if isinstance(refs, list):
                        referenced.update(ref.get('sourceId') for ref in refs
                                          if isinstance(ref, dict) and isinstance(ref.get('sourceId'), str))
                source_context = [[ident, source_map.get(ident)] for ident in sorted(referenced)]
                subject = Subject(topic, location, digest({**context, 'unit': row, 'sources': source_context,
                                                          'assets': asset_digest(path, row)}), kind,
                                  row.get('reviewStatus') in {'draft', 'needs_review'},
                                  kind == 'mcq' and row.get('origin') == 'source'
                                  and isinstance(row.get('sourceQuestionId'), str)
                                  and bool(row['sourceQuestionId'].strip())
                                  and row.get('reviewStatus') == 'reviewed')
                by_location[location] = subject

                def add(severity, code, suffix, message):
                    subject.findings.append(Finding(severity, code, topic, location + suffix, message))

                if subject.draft and kind != 'images':
                    add('warning', 'CANONICAL_DRAFT_NOT_LABELLED', '',
                        'The public teaching renderer does not label this draft; keep new/changed work in private intake until reviewed.')
                if kind == 'ventSim' and not row.get('sourceRefs'):
                    add('warning', 'SOURCE_REF_MISSING', '', 'Clinical teaching unit has no source reference.')
                for refs in references(row):
                    if not isinstance(refs, list):
                        add('error', 'SOURCE_REF_INVALID', '', 'sourceRefs must be an array.')
                        continue
                    for ref in refs:
                        ident = ref.get('sourceId') if isinstance(ref, dict) else None
                        if not isinstance(ident, str) or not ident or ident not in source_map:
                            add('error', 'SOURCE_REF_UNDECLARED', '', 'Reference does not name a declared source.')
                        elif not str(source_map[ident].get('title', '')).strip():
                            add('error', 'SOURCE_TITLE_MISSING', '', 'Referenced source needs its existing title field.')
                for paragraph in row.get('paragraphs', []) if kind == 'lesson' else []:
                    if isinstance(paragraph, dict) and not paragraph.get('sourceRefs'):
                        suffix = '/paragraph:' + str(paragraph.get('id', '?'))
                        add('warning', 'SOURCE_REF_MISSING', suffix, 'Teaching paragraph has no source reference.')
        for item in audit_topic(path):
            target = by_location.get(item.location)
            if target is None:
                target = next((s for location, s in sorted(by_location.items(), key=lambda pair: -len(pair[0]))
                               if location != '@topic' and item.location.startswith(location + '/')), meta)
            # An empty topic/private-work scaffold has no published clinical units.
            if item.code == 'SOURCE_CATALOG_EMPTY' and not any(s.kind != 'topic' and not s.draft for s in by_location.values()):
                continue
            target.findings.append(item)
        subjects.extend(by_location.values())
    if not subjects:
        raise BaselineError('No canonical topics found; refusing an empty successful gate')
    return sorted(subjects, key=lambda s: (s.topic, s.location)), digest(inventory)


def checksum(baseline: dict[str, Any]) -> str:
    return digest({key: value for key, value in baseline.items() if key != 'checksum'})


def build_baseline(content: Path, *, reason: str) -> dict[str, Any]:
    if not isinstance(reason, str) or not reason.strip():
        raise BaselineError('An explicit human review reason is required')
    subjects, inventory = collect(content)
    if any(f.severity == 'error' for subject in subjects for f in subject.findings):
        raise BaselineError('Deterministic errors cannot be accepted into a baseline')
    result = {'format': FORMAT, 'policy': POLICY, 'audit_sha256': audit_digest(),
              'reason': reason.strip(), 'source_inventory_sha256': inventory,
              'records': [[s.topic, s.location, s.content_digest,
                           sorted(set(finding_key(f, s.location) for f in s.findings))] for s in subjects]}
    result['checksum'] = checksum(result)
    return result


def validate_baseline(baseline: Any) -> dict[tuple[str, str], tuple[str, set[str]]]:
    if not isinstance(baseline, dict) or set(baseline) != {
        'format', 'policy', 'audit_sha256', 'reason', 'source_inventory_sha256', 'records', 'checksum'}:
        raise BaselineError('Invalid baseline structure')
    if (type(baseline['format']) is not int or baseline['format'] != FORMAT
            or baseline['policy'] != POLICY or baseline['audit_sha256'] != audit_digest()):
        raise BaselineError('Baseline policy or audit is stale; explicit human review is required')
    if (not isinstance(baseline['reason'], str) or not baseline['reason'].strip()
            or not HEX.fullmatch(str(baseline['source_inventory_sha256']))
            or not HEX.fullmatch(str(baseline['checksum'])) or baseline['checksum'] != checksum(baseline)):
        raise BaselineError('Baseline integrity check failed')
    if not isinstance(baseline['records'], list) or not baseline['records']:
        raise BaselineError('Baseline records are missing')
    result = {}
    previous = None
    for record in baseline['records']:
        if (not isinstance(record, list) or len(record) != 4
                or not all(isinstance(value, str) and value for value in record[:3])
                or not HEX.fullmatch(record[2]) or not isinstance(record[3], list)
                or not all(isinstance(value, str) and re.fullmatch(r'(?:warning|info):[A-Z_]+:.*', value) for value in record[3])
                or record[3] != sorted(set(record[3]))):
            raise BaselineError('Invalid baseline record')
        key = tuple(record[:2])
        if previous is not None and key <= previous:
            raise BaselineError('Duplicate or unsorted baseline identity')
        result[key] = (record[2], set(record[3]))
        previous = key
    return result


def check_content(content: Path, baseline: dict[str, Any]) -> dict[str, Any]:
    allowed = validate_baseline(baseline)
    subjects, _ = collect(content)
    blockers, notices, inherited, draft_findings = [], [], 0, 0
    for subject in subjects:
        old = allowed.get((subject.topic, subject.location))
        for item in subject.findings:
            if item.severity != 'error' and old and old[0] == subject.content_digest and finding_key(item, subject.location) in old[1]:
                inherited += 1
            elif subject.kind == 'images' and subject.draft and item.severity != 'error' and item.code == 'CLINICAL_REVIEW_PENDING':
                draft_findings += 1
                notices.append(asdict(item))
            elif item.severity != 'error' and (item.code in DISPLAY_NOTICE_CODES or
                    subject.reviewed_source_question and item.code in SOURCE_QUESTION_NOTICE_CODES):
                notices.append(asdict(item))
            else:
                # Includes explicit publication codes, every deterministic error,
                # and unknown future codes (no silent policy weakening).
                blockers.append(asdict(item))
    return {'ok': not blockers, 'subjects': len(subjects), 'inherited': inherited,
            'draft_findings': draft_findings, 'blockers': blockers, 'notices': notices,
            'baseline_checksum': baseline['checksum']}


def render_baseline(baseline: dict[str, Any]) -> str:
    # Keep each stable unit on one readable line instead of a multi-megabyte
    # pretty-print expansion. No source text or image bytes enter the baseline.
    header = {key: value for key, value in baseline.items() if key != 'records'}
    text = json.dumps(header, ensure_ascii=False, indent=2).rstrip()[:-1]
    return text.rstrip() + ',\n  "records": [\n' + ',\n'.join('    ' + json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in baseline['records']) + '\n  ]\n}\n'


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--content', type=Path, default=ROOT / 'content')
    parser.add_argument('--baseline', type=Path, default=DEFAULT_BASELINE)
    parser.add_argument('--json', action='store_true', help='Print machine-readable gate result')
    parser.add_argument('--write-baseline', action='store_true', help='Explicit reviewed baseline operation; never run in CI')
    parser.add_argument('--replace-baseline', action='store_true', help='Explicitly replace an existing reviewed baseline')
    parser.add_argument('--reason', help='Human review reason for baseline creation/replacement')
    args = parser.parse_args()
    try:
        if args.replace_baseline and not args.write_baseline:
            raise BaselineError('--replace-baseline requires --write-baseline')
        if args.write_baseline:
            if any(os.environ.get(name, '').strip().lower() not in {'', '0', 'false', 'no'}
                   for name in ('CI', 'GITHUB_ACTIONS')):
                raise BaselineError('CI cannot create or refresh the baseline; use an explicit manual repository review')
            if args.baseline.exists() and not args.replace_baseline:
                raise BaselineError('Baseline already exists; replacement requires explicit --replace-baseline and --reason')
            payload = build_baseline(args.content, reason=args.reason)
            args.baseline.parent.mkdir(parents=True, exist_ok=True)
            args.baseline.write_text(render_baseline(payload), encoding='utf-8')
            print('Recorded existing findings for ' + str(len(payload['records'])) + ' stable subjects; nothing was medically approved or rewritten.')
            return 0
        if args.reason:
            raise BaselineError('--reason is only for an explicit baseline operation')
        payload = check_content(args.content, json.loads(args.baseline.read_text(encoding='utf-8')))
    except (OSError, ValueError, TypeError, KeyError, RuntimeError) as error:
        print('Quality gate unavailable: ' + str(error), file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        print(f"Quality gate: {len(payload['blockers'])} blocker(s), {payload['inherited']} unchanged legacy findings, {len(payload['notices'])} report-only notices ({payload['draft_findings']} visibly unapproved images).")
        for item in payload['blockers'][:100]:
            print(f"{item['severity'].upper()} {item['code']} {item['topic']}/{item['location']}: {item['message']}")
        for item in payload['notices'][:100]:
            print(f"NOTICE {item['code']} {item['topic']}/{item['location']}: {item['message']}")
    return 0 if payload['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
