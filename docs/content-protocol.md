# IntMed content protocol

This is the active, reusable protocol for creating or revising a topic. It intentionally
contains rules, not session history.

For multi-agent source ingestion, figure quality, question-design gates, and publish checkpoints,
also follow `AGENTIC_CONTENT.md`.

## Workshop-first intake and Education (owner clarification, 2026-12-08)

Every supplied PDF/image first enriches the appropriate **Library & Workshop** topic:
read and extract its clinical concepts, then prepare a coherent resident-level lesson,
original questions with explanations for every option, atomic flashcards, and supported
algorithms/tables/figures. Do not equate attaching a file or adding a reference course
with completing these artifacts. Report any genuinely missing artifact honestly.

**Education** builds a scheduled conceptual teaching program from those prepared Workshop
lessons, with deliberate sequencing, active recall and personalized review. Raw-upload
reference collections belong in Workshop. Keep a single reusable explanation of shared
concepts and cross-link it where appropriate; expand the disease-specific reasoning rather
than duplicating the same paragraphs. Existing study plans, answers and notes survive
relocation; retain original session keys and prior versions in private state.

The reader should not need the input PDF or its numbering to understand any explanation.
This applies to lesson prose, headings, flashcards, question rationales, algorithms, tables
and authored figure captions. File/paragraph/question provenance and the source-checking
process belong in structured metadata and the private/admin audit, not the lesson body.
Names/years of guidelines or classifications may remain when clinically meaningful, and
required image attribution must not be removed. New authored material requires complete
Persian and English display overlays keyed by stable IDs.

## Language and teaching rules

- In Persian medical prose use «کبد», never «جگر» for the liver. Proper names such as
  Peutz–Jeghers are exempt.
- Keep paired flashcards consistently front → back and verify that the answer is not placed
  on the front.
- Persian sentences containing English terms must remain grammatically complete Persian.
- For English sources, write dense board-relevant teaching prose rather than a near-verbatim
  translation. Every tested fact must still be traceable to the lesson.
- Keep drug names, abbreviations, eponyms, and technical terms in English when an invented
  Persian translation would be unnatural.
- Medical accuracy, question quality, and image interpretation require human review even
  when automated validation passes.

### Independent resident-level lessons (owner revision, 2026-12-01)

A question bank identifies high-yield concepts; it is not the prose chapter. Write a
self-contained clinical explanation: mechanism → presentation → diagnostic reasoning and
differential → treatment decisions → monitoring, to the extent supported by checked sources.
Do not narrate “according to question 12”, “the PDF says”, old answer-key disputes, source
page coverage, or the generation/review process inside teaching paragraphs. Preserve those
details in sourceCoverage, structured sourceRefs and the private revision audit instead.
Do not merely remove these phrases and leave an incomplete outline.

Check consequential claims against the actual published source text. Identify the guideline
year, population, classification system and treatment context; distinguish historical exam
answers from current practice and final guidelines from drafts. Question distractors are
never evidence. Preserve original questions, keys, stable IDs, frozen attempts and notes;
save the prior prose before a revision. The source-only generator cannot claim web research
that it did not perform; a checked-reference synthesis must receive the actual evidence.

Harrison 22e (2025) is the intended conceptual curriculum, not an assertion of access to its
subscription chapters. Never invent chapter/page references, quotations or page-by-page
alignment. Keep newly authored lessons and assessments as drafts until actual physician
review; produce complete English display overlays for new private Classroom packs.

## Missing primary chapters (owner instruction, 2026-12-08)

When a full Harrison chapter would materially improve missing mechanisms, diagnostic
reasoning, treatment detail or image teaching, give the owner a deduplicated list of
specific chapter **topics** to supply as full PDFs. Audit the existing prepared material
first; do not request files already available or invent edition-specific chapter numbers.
Distinguish a missing primary-text verification from a completely absent lesson. Continue
using actually checked authoritative guidance within available access while waiting.
Record the request and its coverage reason in the private source audit, not the teaching
prose. Supplied full chapters enrich Workshop first and its scheduled Education derivative.

## Source and figure handling

- Record source references beside the smallest practical content unit with `sourceRefs`.
  A reference should include `sourceId` and, when known, `page` or `pages`.
- Inspect figures embedded inside PDF/PPTX files as well as separately attached images.
- Convert algorithms and information diagrams to prose or markdown tables when that keeps
  all information. Retain clinical photographs, raw tracings, plots, and curves as images.
- Extract original PDF images with PyMuPDF; do not screenshot whole pages when the embedded
  image can be extracted directly.
- Compress photographs as JPEG and flat-color line art as palette PNG. Verify the result
  visually and keep an explicit source/copyright note.
- For repository-owned visuals, keep the original beside the topic and reference it with
  `assetPath`; the build copies and hashes it into `docs/content/images/`. Do not hand-edit
  generated image files.
- Canonical source JSON may contain a data URI during authoring. The build externalizes it
  into `docs/content/images/`; published per-topic JSON must not contain base64 image data.

## Per-topic workflow

1. Cache source extraction:
   `python3 scripts/content_pipeline.py extract-pdf TOPIC_ID SOURCE.pdf`
2. Create a new topic when needed:
   `python3 scripts/content_pipeline.py init-topic CATEGORY TOPIC_ID --label "عنوان"`
3. Edit only `content/<category>/<topic-id>/data.json` and relevant source assets.
4. Add stable `id` values and `sourceRefs` to lesson sections/paragraphs, tables, images,
   flashcards, MCQs, and KF/PMP cases. The migration command can fill missing stable IDs but
   cannot invent page references.
5. Validate:
   `python3 scripts/content_pipeline.py validate`
6. Review flashcard direction, Persian grammar around English terms, medical accuracy,
   answer keys, and retained figures manually.
7. Build generated site data:
   `python3 scripts/content_pipeline.py build`
8. Verify generated output is current:
   `python3 scripts/content_pipeline.py check`
9. Serve `docs/` locally and smoke-test the changed topic before publishing.

Taxonomy changes belong only in `content/taxonomy.json`. Never add a second hardcoded topic
list to HTML. Generated files under `docs/content/` are replaced by the build.
