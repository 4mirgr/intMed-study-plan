# IntMed repository guide

## Optional extended skills

Project-local skills are installed in `.agents/skills/`: `ci-cd-pipeline-builder`
and `dependency-auditor`, from a fixed upstream revision. Read the selected
`SKILL.md` before use. They supplement, never replace, this guide or medical and
privacy rules. See `docs/SAFE_MAINTENANCE.md` for provenance and automation limits.
Read at most two relevant guides per task; do not bulk-run a catalog or execute
downloaded scripts without inspecting them and their prerequisites first.

Read this file first. Read only the linked document relevant to the task; the archived
session history is not required for routine work.

## Repository map

- `content/taxonomy.json`: categories and topics shown by the site.
- `content/<category>/<topic-id>/data.json`: canonical educational content.
- `content/_schema/topic-content.schema.json`: content contract.
- `docs/index.html`: small page markup; `docs/intmed.css`: UI styles.
- `docs/js/intmed-{theme,login,app,backend}.js`: separate UI/auth/storage code.
- `docs/content/`: generated educational payloads. Other `docs/` files are site sources.
- `scripts/content_pipeline.py`: initialize, migrate, validate, extract, and build content.
- `docs/content-protocol.md`: complete chapter-production and medical-content rules.
- `docs/AGENTIC_CONTENT.md`: low-token multi-agent/PDF production and review workflow.
- `docs/PROJECT_STATE.md`: current decisions, production blockers, and prioritized backlog.
- `docs/architecture.md`: application, persistence, deployment, and migration design.
- `docs/archive/CLAUDE-history.md`: historical session notes; consult only for archaeology.

For a focused task, use `docs/TASK_ROUTING.md` to select files and checks. Read the
relevant headings in the handoff/history with `rg` before loading long documents.
`npm run test:core` is the fast integrity/client regression profile;
`npm run test:auth` covers client authentication. `npm run test:browser` remains
smoke-only; `npm run test:browser:all` is the complete local browser inventory used
by CI. These profiles do not replace the full SQL/Python/server checks in CI.

## Destination and voice for incoming medical material

File each upload under its clinical topic in Library/workshop. Use its verified
concepts to extend the resident lesson, flashcards and exam material. Classroom
uses the resulting lessons for sequenced conceptual teaching and application.
Follow the editorial and evidence rules in `docs/content-protocol.md` for all
learner-facing text, including answer explanations and English overlays.

## Required workflow

1. Preserve existing user changes and use the existing checkout; do not create a worktree.
2. For content work, read `docs/content-protocol.md` and only the target topic JSON.
3. Run `python3 scripts/content_pipeline.py validate` before and after content changes.
4. Run `python3 scripts/content_pipeline.py build` after content or taxonomy changes.
5. Run `python3 scripts/content_pipeline.py check` before committing/publishing.
6. Do not hand-edit generated files under `docs/content/`.

For a large request, the coordinator divides work by non-overlapping file ownership. Worker
agents never commit or publish. The coordinator validates and publishes a coherent checkpoint
before starting the next risky tranche; details are in `docs/AGENTIC_CONTENT.md`.

Do not put credentials, personal access tokens, raw passwords, or private user data in the
repository. User accounts and personal state belong in the private backend described in
`docs/architecture.md`, never in public GitHub content.

After changing scripts/styles/config, run `python3 scripts/version_assets.py`.
Run `node scripts/backend_state_test.mjs` for persistence conflict/isolation checks.

Dashboard/analytics UI lives in `docs/js/intmed-dashboard.js`. After changing dashboard
SQL source files, run `python3 scripts/build_dashboard_setup.py`; never add bot tokens.

Persisted practice rounds/planning are documented in `docs/exams-and-planning.md`; the
exam engine is `docs/js/intmed-exams.js`. Run `node scripts/exams_unit_test.mjs` and the
workspace browser test after exam changes. Optional notification/security SQL is bundled
with `python3 scripts/build_services_setup.py` (checked in CI).
