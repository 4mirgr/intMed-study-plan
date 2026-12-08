# Independent resident-level lesson revision

The owner reported that question-bank imports read like comments on numbered
questions instead of clinical teaching. The revision removes that narration from
learner prose and keeps source coverage, conflicts and exact previous text in
structured provenance and private revision archives.

The audit scanned every canonical topic. Targeted rewriting covers AML/APL and
CML; infection in cancer, anemia, MDS, lymphoma, asthma and COPD; and SLE,
vasculitis, spondyloarthritis, systemic arthritis, sarcoidosis and APS. AML/CML
were rewritten as independent clinical chapters. The other twelve topics received
targeted prose and source corrections; this is not a claim that every historical
assessment, image or clinical assertion has been revalidated.

New cardiology intake covers SA/AV disease, ECG interpretation, pericardial
disease, pulmonary hypertension and murmur assessment. SA/AV uses the existing
`cardio-arrhythmia` topic; murmur assessment uses `cardio-valve`. No second
taxonomy or hardcoded topic list was added. Original uploaded PDFs, extracted
rasters and source conflicts remain private. Selected figures are readable,
optimized private PNGs with page/hash/dimension attribution, not public book
assets.

## Source boundaries

- Harrison 22e (2025) is the intended conceptual curriculum. Subscription chapter
  text was unavailable; no direct quotation, invented page reference or
  page-by-page comparison is claimed.
- Newly checked references retain their own dates: ELN AML 2022 and the separate
  less-intensive framework 2024, APL 2019, and CML 2025; AHA bradycardia 2025,
  ESC pacing 2021, ESC pericardial guidance 2025, and ESC/ERS PH 2022.
- Additional targeted references include AGA, ASCO/IDSA, ISHAM, GINA, EULAR,
  KDIGO, ATS and other explicitly identified publications. A practice update,
  regulatory approval, trial or evidence summary is not labelled a new guideline.
- Independent clinical/source checks and structural validation are not physician
  approval. All new or rewritten clinical units remain drafts. No public clinical
  publication or review status promotion is authorized by this report.

## Preservation and verification

All existing section/paragraph IDs remain. Existing source question bindings,
images, tables and coverage records are preserved. A narrowly identified set of
contradictory authored assessment items is revised with the same IDs and archived
originals; no backend attempts or locked answers are rewritten. Legacy warnings
are retained in audit output rather than hidden to make strict checks pass.

New complete private Classroom packs have stable IDs and Persian/English display
overlays. They are optional reference courses without exam dates or daily budgets;
existing study plans and progress remain independent. Owner storage uses a
row-locked additive merge and rejects differing preexisting keys.

The source-only generator now instructs independent clinical prose and rejects
obvious question/file narration before persistence, retaining the old lesson if
the replacement is rejected. It does not fetch external guidelines or pretend to
have read Harrison. The separate lesson-style audit reports the same problem only
in teaching text, leaving source references and original questions intact. Its
editorial rule does not alter the publication auditor or refresh the human-reviewed
legacy baseline.

Canonical-format review snapshots live under `review-drafts/2026-12-01/`, outside
the public content build. The publication gate continues to block unreviewed
clinical replacements. These snapshots are review inputs, not public lessons.

Validation includes canonical validate/build/check, question-source preservation,
generator rejection behavior, audit unit checks, state conflict/isolation checks,
and narrow/wide private Classroom rendering with the shared language toggle.
Full repository CI is a separate release gate; this report is not evidence that a
draft has been merged or deployed.
