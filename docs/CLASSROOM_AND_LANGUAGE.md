# Private Classroom and language contract

The owner requires every application UI section and authored lesson to support the shared Persian/English language toggle. English must include navigation, labels, validation, errors, scheduling, questions, option explanations, sources, accessible text and empty states. New authored educational payloads carry English display overlays keyed by stable IDs. Translate display fields only: never replace dates, answer keys, revisions, budgets, original Persian text, saved answers or user notes. A user-entered Persian name or note is private user content, not an untranslated UI label.

`IntMedI18n` observes dynamic text/attributes, preserves select wire values and shares `ahg-lang` with the website. `audit()` reports unmapped Persian strings; it does not hide text or claim an automatic medical translation. The legacy clinical corpus still needs verified English overlays. Existing medical content and review flags are preserved; no translated availability notice counts as a translated lesson.

Classroom assets load only when opened. The compact book icon and dashboard use the same private `classroom:course:<id>` plan. The calculator preserves scope/session IDs and answer history, excludes exam day, and warns when the available budget cannot meet estimated workload. Estimates are not evidence of mastery.

Private state lives in the existing RLS study_state itemState object: course/session, immutable attempt/question snapshots, first-answer locks, read marks and notes. CAS merges protect concurrent answers and newer notes. New clinical material remains an authored private draft; only a physician may mark public medical content reviewed. Never invent Telegram origin for chat-authored lessons.

Calendar actions are explicit Google template links or an RFC5545 .ics download. They do not request Google tokens, write automatically to an account or guarantee that an external app deduplicates repeated imports. Google identity linking is a separate website setting and requires a configured OAuth client.

The private educational profile adds Nurse, resident years1–4 and a required named field for Other. Its depth1–6 slider is a teaching preference from intern through attending, not a professional credential or authorization. Official curriculum rules and a dedicated attending resource panel remain pending owner input. The native signup trigger upgrade is guarded and must pass its PostgreSQL regression before application; shared minimal website accounts remain valid.

Verification: npm run test:classroom, node scripts/learning_profile_sql_test.mjs, node scripts/learning_profile_test.mjs --browser, npm run test:browser:all, content_pipeline.py check, backend_state_test.mjs and cache-versioned assets. All UI lazy scripts are syntax checked without changing the combined-build adapter's14-script entry contract.
