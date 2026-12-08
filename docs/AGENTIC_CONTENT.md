# Agentic content and delivery workflow

This is the reusable low-token contract for large changes and source-file ingestion. Read
`AGENTS.md` first, then only this file, `content-protocol.md`, the target topic JSON, and the source
extraction manifest. Do not load the whole repository or old chat history.

## Roles and file ownership

One coordinator owns the final result. Suggested lanes, used only when the request needs them:

| Lane | Owns | Must return |
| --- | --- | --- |
| source | PDF text/figure extraction and page map | source digest, page ranges, figure inventory |
| lesson | lesson/tables/algorithms in target `data.json` | traceable dense teaching draft |
| assessment | flashcards, MCQ, KF/PMP | answer-key and distractor review |
| visual | figure selection, crop/quality/alt/caption | visual QA and provenance |
| clinical review | read-only claim/source check | blocking findings by stable ID |
| product/code | UI or pipeline files explicitly assigned | focused tests and diff summary |

Two lanes must not edit the same file concurrently. Workers do not run Git operations, change
secrets, deploy, or broaden scope. The coordinator integrates, validates, makes checkpoint commits,
pushes, and checks production.

## PDF to published topic

### Question-bank revision approved 2026-11-05 (Tehran)

Question-bank sources are not prose lessons. The durable generator first performs the internal
`source_questions` stage, caching `draft_json.questionBank` against the extracted-text SHA-256.
The reviewer can select auto detection, question bank, or prose mode. Prose sources keep the
lesson-first route below. Original MCQs retain their option ordering, source question number,
question/answer pages, `sourceQuestionId` and `origin: source`; do not regenerate them from a
paraphrased lesson. Source MCQ-only imports need no extra lesson model call.

Owner revision 2026-12-01: a learner-facing lesson must teach the clinical subject without
referring to “question X”, the PDF's prose, old keys or source-page coverage. Retain the
original evidence and conflicts in structured provenance/private revision audits. Complete
the independent resident-level synthesis against actually checked references, explicitly
separating Harrison 22e conceptual scope from guideline updates and inaccessible book text.
The source-only generator does not itself fetch guidelines: never claim it did. Its new
lesson-output guard rejects obvious source narration before persistence, preserving the
last saved draft; the source-MCQ extraction/preservation route remains unchanged.

Missing/ambiguous/conflicting answers, unverifiable quotes/options, changed clinical numbers or
negations, duplicate source numbers and visibly omitted questions stay `needs_review`, visible but
excluded from teaching generation. Structural readiness is NOT clinical approval. Lessons and
cards use only the supported question/answer evidence; do not turn distractors into facts or
invent explanations when the source only gives a key. Source evidence stays read-only; generated
text is editable with revision checks and readable previews. Publishing never auto-polishes prose,
and a question bank's summary/outline is never published as a substitute for a real lesson.

Chunked source preparation uses bounded overlap and an explicit full-file key index. Very large
answer prose is stopped with `answer_context_too_large`, not silently truncated. Auto detection and
evidence matching are conservative and are not a benchmarked guarantee of complete OCR or semantic
equivalence. Multi-topic mapping, uncertain-source correction and independent clinical review are
still separate work. No draft was approved or published to test these changes.

The weekly no-model audit also inspects canonical local image existence, topic confinement,
actual PNG/JPEG/GIF dimensions, size/hash consistency and provenance. Bounded SVG pixel-dimension
and WebP header checks were added on 2026-11-11; vector images do not get raster-resolution warnings.
Audits propose findings, not medical changes.

Official source checks (2026-11-05): [McGraw Hill's Harrison 22e announcement](https://www.mheducation.com/about-us/news-insights/press-releases/mcgraw-hill-releases-new-edition-of-harrisons-principles-of-internal-medicine.html)
and [AccessMedicine](https://accessmedicine.mhmedical.com/book.aspx?bookid=3541) establish the 2025
edition, not access to its subscription chapters. [Commons Schistocytes](https://commons.wikimedia.org/wiki/File:Schistocytes.jpg)
is CC0 and [Spherocytes](https://commons.wikimedia.org/wiki/File:Spherocytes_(4670166434).jpg) is CC BY 2.0;
retain exact file licensing/creator metadata. [ASH permissions](https://imagebank.hematology.org/permissions)
do not grant public-network reposting merely by citation. No automatic book-image import is enabled.

Always-on model/web research needs an explicit budget; connected research tools may consume credits.
The current weekly audit has no model calls. Telegram publish approval is NOT implemented: it must
bind authorized private chat+sender, exact draft revision/hash and expiring one-use intent, and reuse
the existing clinical/provenance gates. Model confidence alone cannot authorize publication.

### Approved revision, 2026-11-03

Telegram remains intake. Extract/cache source material once, map it into topic-sized packages,
create the lesson first and derive assessments from that saved lesson plus source evidence.
Separate role configuration (`INTMED_EXTRACTION_MODEL`, `INTMED_LESSON_MODEL`,
`INTMED_ASSESSMENT_MODEL`) must retain current provider defaults until a representative benchmark
justifies a change. Do not silently send source files to another provider.

> Historical checkpoint: the synchronous description below records the initial
> revision. The current resumable processing path is described in the subsequent
> durable-processing paragraphs and implemented by `process_content_job.py`.

The initial revision checkpoint validates model-reported page inventories, rejects truncated
responses, persists lesson completion before assessment generation, preserves page references,
and provides human-readable editable review artifacts. These checks are structural, not clinical
verification. `documentExtraction.quality.actualPageCountVerified` remains false until a PDF parser
counts the actual pages. Generation still uses synchronous requests in this checkpoint.

Next implementation gates: parser/native extraction and selective OCR, durable resumable jobs,
multi-topic mapping and figure extraction/routing, independent claim/question review, and a
three-input benchmark with teacher-approved reference output. Progress and remaining scope are
recorded in `PROJECT_STATE.md`; do not describe the complete factory as finished prematurely.

The subsequent durable-processing implementation adds `intmed-content-jobs`,
`process-content.yml` and `scripts/process_content_job.py`. It counts actual PDF pages, extracts
native text once and applies the existing approved Gemini provider only to unreadable nonblank
pages. Native blank pages are retained without invented text. It stores parser-verified extraction
and OCR cache privately. Role-specific generation proceeds in bounded, persisted chunks; retries
reuse the original run ID and completed chunks, while browser closure cannot terminate the job.
No source data is committed to GitHub or uploaded as a workflow artifact. GitHub gets only an
expiring single-job capability; service/model keys remain in Supabase. This capability is never
returned by the admin status endpoint. A diagnostic job may read an existing PDF and record
extraction metrics without changing that source's draft or published content.

Private embedded figure binaries now use the same job capability: a frozen runner inventory binds
page count, page/xref, dimensions and hash before uploads. The trusted workflow runner supplies PDF
provenance; this is not independent server-side PDF attestation. The Edge Function structurally
checks PNG/JPEG, reserves bounded storage atomically, and never exposes a public source bucket.
The admin sees source-scoped 15-minute previews and can create a separate image draft with
caption, kind and topic, without a separate usage-rights form. Stored source/license metadata is
preserved server-side and unknown provenance stays unset, never assumed authored. The parent
lesson/assessments are not replaced. `figuresOnly`
backfill extracts existing PDF originals without OCR/model calls or changing the parent revision.
Limits are 80 figures, 5 MiB each, 30 MiB per source; tiny/oversized/unembedded figures are reported
or remain future work, not silently presented as extracted. Derived images start with unknown
rights; private Harrison assets still cannot be published publicly.

Multi-topic publication, model comparison and independent clinical review remain open.

The five-minute private Supabase Cron sweeper recovers abandoned machine processing without
reopening reviewed/rejected drafts. One-use two-minute tokens only wake intake, not publication.
Shared provider backoff is checked before any worker claim/model call, including event-triggered
and chained runs. Normal text is stored exactly once locally; the model routes/summarizes it
without retranscription. Its `plain_text` record is not a PDF page-count verification.

Sources may arrive as a local upload or as an authorized Telegram inbox item. Telegram records are
inputs only: copy/download the private object into a hashed extraction cache, retain its ingest ID
and provenance, and leave the record unaccepted until the same reviews below pass. A forwarded
channel name or topic hint is never evidence of medical correctness and never authorizes publish.

### Zero-cost intake and provider boundary

Receiving a Telegram message/file, storing it in the private Supabase inbox, assigning a Persian
topic hint, and sending signup/login/activity/message alerts use Telegram/Supabase only; they do not
call a language model. The paid-provider boundary begins only when `intmed-content-worker` submits
an inbox item to an external model. Do not disable operational alerts to save model tokens.

When no paid API credit is available, keep intake and quarantine working and process content through
one of these explicit lanes:

1. Attach the source directly to the coordinator chat when available. This is the simplest manual
   lane and needs no project API key.
2. Put private source files in an authorized Google Drive folder and send the exact file/folder link.
   Keep Harrison PDFs and patient/private material out of public repositories.
3. Use a dedicated GitHub intake folder only for authored or openly licensed, publication-safe text,
   manifests and images. A commit or pull request remains a review input, never automatic publish.
4. For unattended local processing, an owner-operated local model (for example Ollama) can prepare a
   draft, but the same source, clinical, copyright and teacher-review gates still apply.

Free hosted model tiers (Gemini, Cloudflare Workers AI, Groq, OpenRouter free routes, Hugging Face)
may change quota, region availability, retention and terms without notice. Never silently fall back
to one or transmit private/book content to it. Add a provider adapter only after the owner explicitly
approves that provider and its data-handling terms. Creating a new OpenAI key does not add credit or
remove an organization/project billing limit.

### Owner-operated LM Studio profile (8 GB memory)

Use the exact model IDs reported by `curl http://127.0.0.1:1234/v1/models`; display names are not a
stable API contract. Load only one model at a time and keep concurrency at one.

- **Qwen3 4B Thinking 2507** is the default coordinator/drafter: extraction cleanup, taxonomy
  matching, structured Persian draft and question generation. Start with 4096 context, 800–1600
  output tokens, temperature 0.1 for extraction and 0.25–0.35 for prose.
- **Gemma E2B** is a short final style pass only. Its prompt must say: preserve every fact, number,
  dose, citation and stable ID; remove machine-like phrasing; return only the rewritten Persian.
- **DeepSeek R1 Distill Qwen 7B** is optional and sequential for a small set of difficult clinical or
  MCQ checks. Do not send whole chapters to it on an 8 GB machine. Do not expose chain-of-thought in
  the stored result; keep only concise findings with source/page evidence.

Every stage returns schema-validated JSON, quotes the source page for factual claims, says
`insufficient_evidence` instead of filling gaps from memory, and produces a review draft—not a
publication. The implemented runner is `scripts/local_runner.py`; its Persian setup guide is
`scripts/local_runner_setup_fa.md`. It binds LM Studio to `127.0.0.1`, pulls jobs through the narrow
admin-authenticated `intmed-local-runner` endpoint, and uses claim/heartbeat/submit so a slow model
cannot duplicate a job. Never put `service_role` on the laptop or expose the LM Studio port through
a public tunnel. Local output still passes the same teacher, source and copyright review gates.

The owner initially approved manual mode on 2026-10-26, then approved automatic cloud processing
and its revision. `INTMED_CONTENT_PROCESSING_ENABLED=false` is the explicit maintenance switch.
Intake remains available while processing is paused. Model/provider changes outside the approved
configuration still require the owner's decision; operational alerts do not consume model tokens.

1. **Identify and cache once.** Hash the input and run
   `python3 scripts/content_pipeline.py extract-pdf TOPIC_ID SOURCE.pdf`. Reuse the cached text,
   images and page manifest in later turns; never paste the full PDF into every agent prompt.
2. **Map before writing.** Produce a compact page map: headings, page ranges, algorithms/tables,
   important figures, gaps, and source edition/date. Exclude index/advertising/repeated headers.
3. **Create/inspect the package.** Initialize if absent; otherwise read only the target JSON.
   Declare the source once, preserve stable IDs and attach `sourceRefs` at the smallest useful unit.
4. **Draft the lesson.** Synthesize board-relevant Persian prose rather than translating line by
   line. Convert suitable decision diagrams to searchable prose/tables; preserve clinical images,
   tracings, plots and curves.
5. **Build assessments from the lesson.** Every tested fact must appear in the lesson and source.
   - MCQ: one best answer, plausible homogeneous distractors, no accidental clues, explanation of
     why the key is right and each distractor is wrong; mark authored questions as `draft`.
   - KF/PMP: evolving vignette, one decision per step, realistic new information, explicit expected
     action and critical errors; do not turn it into disconnected trivia.
   - Flashcards: atomic recall, front → back direction, no answer leaked on the front.
6. **Treat figures as source data.** Prefer the original embedded object. If absent, render only the
   figure region at 300–450 DPI from the source page. Do not screenshot a whole page or upscale a
   thumbnail. Verify labels at phone and desktop size; add Persian alt/caption, page/source credit,
   copyright/use note, stable image ID and content hash. Keep an archival extraction outside the
   web bundle and publish an optimized derivative (WebP/JPEG for photos, PNG/SVG for line art).
7. **Independent reviews.** Assessment, visual and clinical reviewers report against stable IDs.
   Automated checks can find omissions; only the teacher can change `reviewStatus` to `reviewed`.
8. **Validate and preview.** Run the commands below, open the lesson/questions/images at narrow and
   wide viewports, fix findings, and rebuild. Generated `docs/content/` files are never hand-edited.
9. **Publish a checkpoint.** Commit/push one coherent topic or feature while context remains. Check
   the workflow and deployed asset before starting the next long tranche. Record any external
   blocker or follow-up in `PROJECT_STATE.md` in that same checkpoint.

```bash
python3 scripts/content_pipeline.py validate
python3 scripts/content_quality_audit.py --topic TOPIC_ID
python3 scripts/content_pipeline.py build
python3 scripts/content_pipeline.py check
```

## Image and Harrison algorithm library contract

Do not create a second hardcoded catalog. Extend canonical topic content with stable figure metadata
and generate a searchable index during build. Each entry needs: `id`, `topicId`, kind
(`algorithm|table|tracing|radiology|pathology|pbs|clinical|chart`), Persian title/alt, keywords, source
ID/pages/edition, copyright/use note, review state, original hash, derivative dimensions and path.

Use `kind: "pbs"` only for a peripheral blood smear (لام خون محیطی), not marrow aspirates,
histopathology or generic microscopy. A PBS item must retain the source edition and page/figure,
an explicit copyright/use note, a medically useful Persian caption/alt, and draft/reviewed status.
Do not infer PBS from a filename or publish a book screenshot: extract the original embedded image
when possible, otherwise crop only the figure at 300–450 DPI from a user-supplied authorized PDF.

Known image provenance uses `sourceClass`: `harrison-private`
for a user-supplied Harrison extraction that must remain private, `authored` for a newly drawn
original IntMed visual, or `open-license` for a web image whose exact license and source URL are
recorded. Citation alone does not make a copyrighted figure reusable. Missing legacy values remain
explicitly «unknown» in the library filter and must never be guessed from a title or filename.

### Curated open-license PBS imports

`content/_imports/pbs-open-license.json` is a reviewed allow-list, not a crawler. Check the exact
file's license and creator on its source page; mentioning a source is not permission. ASH Image
Bank's free-use terms prohibit public network reposting, so its images are not imported under
that permission. Keep Commons images under their individual CC0/CC BY/CC BY-SA terms.

`import-pbs.yml` stages original JPEGs in topic `assets/`. The coordinator inspects the staged
originals before setting `visualApproved=true`; that flag approves visual suitability only.
Captions remain `reviewStatus: draft` until teacher review. The importer preserves original
bytes, supplies creator/license/source/modification metadata, rejects conflicting stable IDs,
and runs validate/build/check. The build puts the same PBS item in both its topic and the global
library; do not maintain a second catalog. Its GitHub-token checkpoint does not trigger other
push workflows: the coordinator must trigger/verify the normal release with a follow-up commit
or explicit deployment run before reporting public completion.

> Implementation status: the dashboard library described below is now shipped in
> `docs/js/intmed-library.js`; retain this paragraph as the original design record.

The future dashboard library reads that generated index and offers subject/topic/kind/source filters,
Persian search, favorites, recent items, full-resolution viewing and a “go to lesson” deep link.
Algorithms should also have a structured text/table representation so they remain searchable,
accessible and usable when an image cannot load. Paid images follow the same entitlement boundary as
paid lessons; do not expose their originals in a public static directory.

## Periodic quality engine

The safe design is detect → report → review → patch, never autonomous medical rewriting.

1. On every content change, run schema/build checks plus `content_quality_audit.py --strict` for the
   changed topic.
2. Weekly, audit all topics and save JSON as a workflow artifact. Group findings by stable topic/item
   ID and deduplicate them against the previous report.
3. Open/update one review issue for new spelling, missing provenance, weak question structure,
   broken image, low resolution, accessibility or stale-source findings.
4. A content agent proposes a source-cited patch; a separate clinical reviewer checks it; the
   teacher approves medical changes. Then validate/build/preview/publish normally.
5. Periodically sample rendered pages with narrow/wide visual regression and broken-link checks.

The repository workflow `.github/workflows/content-quality-audit.yml` runs this audit every
Saturday, keeps the complete JSON/Markdown report as a 90-day artifact, and creates or updates one
deduplicated GitHub issue. An unchanged fingerprint does not create issue noise. The workflow has
no write access to repository contents and therefore cannot rewrite or publish medical material.

The deterministic audit is intentionally conservative. A zero-warning report proves structural
hygiene, not medical correctness or currency.

## Prompt packet (copy, fill, send)

```text
Role: <lane>. Topic: <topic-id>. Source cache: <path + sha256>. Pages: <ranges>.
Read: AGENTS.md, docs/content-protocol.md, docs/AGENTIC_CONTENT.md, target data.json.
Own only: <files>. Deliver: patch + stable-ID findings + tests. No git/deploy/secrets.
Medical claims remain draft pending teacher review.
```

## Checkpoint policy for long prompts

Split by independently releasable value. After a lane is integrated and its focused tests pass, the
coordinator commits and publishes that checkpoint before starting another high-risk lane. Prefer
several small traceable releases over one uncommitted session. Never publish known-broken source just
to create a checkpoint; record a patch/worktree-independent diff and blocker instead.
