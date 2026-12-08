# Workshop foundation and scheduled teaching

Uploaded source material belongs first in Library & Workshop. A topic's prepared
edition provides independent clinical prose, original assessment and recall aids.
Education uses those prepared topics for a sequenced teaching plan. Uploading a
reference does not create another scheduled course or change an exam deadline.

Private topic records use `workshop:topic:<topicId>` with `sessionKeys` referencing
existing owner-only sessions. Existing session bytes, source metadata, lesson IDs,
notes and frozen attempts remain intact. `sessionOverrides` contains reviewed
display revisions and missing authored practice, including stable-ID English
translations. Display revisions cannot replace ownership, image bytes, source
metadata or an existing answer key. Scheduled lesson display revisions use
`classroom:display:<courseId>:<sessionId>`.

Reference courses marked `contentHome: workshop` leave the Education course
chooser. Their historical course/session keys are retained. The Workshop topic
provides the current edition, preserved earlier materials and an explicit link
to the original study history. Ordinary scheduled courses continue unchanged.

The browser resolves content afresh from the active account bucket. Private
content never enters the public topic cache, generated content, public repository
or a separate browser storage area. Prepared text uses DOM text nodes. Embedded
private figures accept only bounded PNG data URLs; source attribution remains
separate from extraction-process notes. Missing prepared content is not replaced
silently with untranslated legacy prose. Earlier material remains available via
its explicit edition control.

Learner prose must teach the clinical concept without narrating the PDF, source
question, paragraph or extraction process. Source traceability remains in private
audit metadata. The generation guard covers lesson text, authored questions,
option explanations and flashcards; original source-question archives retain
provenance. Named clinical guideline updates can retain the organization and
year where needed to explain a clinical change. Harrison 2025 topic alignment
never establishes subscription access, fabricated quotations or physician review.

Verification: adapter/model tests, Workshop browser tests, existing learning and
practice regressions, and the complete source/release gates. Private state is
merged only after the site code is active, with a row lock and preservation
assertions. Release and migration receipts are recorded separately after actual
success; this document is a technical contract, not evidence of deployment.
