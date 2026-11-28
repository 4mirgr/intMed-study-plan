"""Incremental publication quality regressions; no clinical claims are verified."""
import copy
import base64
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

import content_quality_gate as gate


class IncrementalQualityTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.content = Path(self.temp.name) / 'content'
        self.topic = self.content / 'heme' / 'test-topic'
        self.topic.mkdir(parents=True)
        self.path = self.topic / 'data.json'
        self.data = {'topicId': 'test-topic', 'category': 'heme',
                     'sources': [{'id': 'book', 'title': 'Reviewed source'}]}

    def save(self):
        self.path.write_text(json.dumps(self.data, ensure_ascii=False), encoding='utf-8')

    def baseline(self):
        self.save()
        return gate.build_baseline(self.content, reason='Existing synthetic backlog')

    def check(self, baseline):
        self.save()
        return gate.check_content(self.content, baseline)

    def mcq(self, ident='q1', **extra):
        return {'id': ident, 'stem': 'Question?', 'options': ['One', 'Two'],
                'correctIndex': 0, 'explanation': 'Reason',
                'optionExplanations': ['Correct because...', 'Incorrect because...'],
                'reviewStatus': 'reviewed', 'sourceRefs': [{'sourceId': 'book'}], **extra}

    def image(self, **extra):
        (self.topic / 'figure.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="800"/>')
        return {'id': 'figure', 'assetPath': 'figure.svg', 'caption': 'Educational figure',
                'sourceClass': 'authored', 'copyright': 'Original test fixture',
                'reviewStatus': 'reviewed', 'sourceRefs': [{'sourceId': 'book'}], **extra}

    def test_unchanged_legacy_findings_and_reordered_units_are_preserved(self):
        self.data['mcq'] = [self.mcq(reviewStatus='draft', sourceRefs=[]), self.mcq('q2', reviewStatus='draft')]
        baseline = self.baseline()
        self.data['mcq'].reverse()
        result = self.check(baseline)
        self.assertEqual(result['blockers'], [])
        self.assertGreater(result['inherited'], 0)

    def test_removing_old_findings_passes_without_refreshing_baseline(self):
        self.data['mcq'] = [self.mcq(sourceRefs=[])]
        baseline = self.baseline()
        self.data['mcq'][0]['sourceRefs'] = [{'sourceId': 'book'}]
        self.assertEqual(self.check(baseline)['blockers'], [])

    def test_new_publishable_question_without_refs_or_review_is_blocked(self):
        baseline = self.baseline()
        row = self.mcq(sourceRefs=[])
        row.pop('reviewStatus')
        self.data['mcq'] = [row]
        codes = {item['code'] for item in self.check(baseline)['blockers']}
        self.assertTrue({'SOURCE_REF_MISSING', 'CLINICAL_REVIEW_PENDING'} <= codes)

    def test_modified_legacy_claim_cannot_keep_old_source_warning(self):
        self.data['mcq'] = [self.mcq(sourceRefs=[])]
        baseline = self.baseline()
        self.data['mcq'][0]['stem'] = 'Changed clinical question?'
        self.assertIn('SOURCE_REF_MISSING', {x['code'] for x in self.check(baseline)['blockers']})

    def test_new_or_changed_canonical_teaching_drafts_are_blocked(self):
        for field, row in [('mcq', self.mcq(reviewStatus='draft')),
                           ('lesson', {'id': 'section', 'heading': 'Draft', 'body': 'Unapproved',
                                       'reviewStatus': 'draft', 'sourceRefs': [{'sourceId': 'book'}]})]:
            with self.subTest(field=field):
                self.data.pop('mcq', None); self.data.pop('lesson', None)
                baseline = self.baseline()
                self.data[field] = [row]
                self.assertIn('CANONICAL_DRAFT_NOT_LABELLED', {x['code'] for x in self.check(baseline)['blockers']})

    def test_new_reviewed_question_passes_without_invented_metadata(self):
        baseline = self.baseline()
        self.data['mcq'] = [self.mcq()]
        self.assertEqual(self.check(baseline)['blockers'], [])

    def test_reviewed_source_question_keeps_original_answer_only_evidence(self):
        baseline = self.baseline()
        row = self.mcq(origin='source', sourceQuestionId='23', explanation='', optionExplanations=[])
        self.data['mcq'] = [row]
        original = copy.deepcopy(row)
        result = self.check(baseline)
        self.assertEqual(result['blockers'], [])
        self.assertEqual({f['code'] for f in result['notices']},
                         {'MCQ_EXPLANATION_MISSING', 'MCQ_DISTRACTOR_REVIEW_MISSING'})
        self.assertEqual(json.loads(self.path.read_text())['mcq'][0], original)
        row['reviewStatus'] = 'draft'
        self.assertIn('CLINICAL_REVIEW_PENDING', {f['code'] for f in self.check(baseline)['blockers']})

    def test_source_question_exception_requires_original_identity_and_valid_refs(self):
        baseline = self.baseline()
        self.data['mcq'] = [self.mcq(origin='source', explanation='', optionExplanations=[])]
        self.assertIn('MCQ_EXPLANATION_MISSING', {f['code'] for f in self.check(baseline)['blockers']})
        self.data['mcq'][0].update(sourceQuestionId='23', sourceRefs=[])
        self.assertIn('SOURCE_REF_MISSING', {f['code'] for f in self.check(baseline)['blockers']})

    def test_display_notices_remain_reported_without_blocking_safe_images(self):
        baseline = self.baseline()
        self.data['images'] = [self.image()]
        self.data['images'][0]['assetPath'] = 'small.png'
        (self.topic / 'small.png').write_bytes(base64.b64decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4xoAAAAASUVORK5CYII='))
        result = self.check(baseline)
        self.assertEqual(result['blockers'], [])
        self.assertIn('IMAGE_LOW_RESOLUTION', {f['code'] for f in result['notices']})

    def test_missing_referenced_source_is_never_grandfathered(self):
        self.data['mcq'] = [self.mcq()]
        baseline = self.baseline()
        self.data['sources'] = []
        codes = {x['code'] for x in self.check(baseline)['blockers']}
        self.assertIn('SOURCE_REF_UNDECLARED', codes)

    def test_changed_source_metadata_invalidates_related_legacy_warning(self):
        self.data['mcq'] = [self.mcq(explanation='')]
        baseline = self.baseline()
        self.data['sources'][0]['title'] = 'Different source edition'
        self.assertIn('MCQ_EXPLANATION_MISSING', {x['code'] for x in self.check(baseline)['blockers']})

    def test_added_unrelated_source_does_not_invalidate_unit(self):
        self.data['mcq'] = [self.mcq(explanation='')]
        baseline = self.baseline()
        self.data['sources'].append({'id': 'other', 'title': 'Another source'})
        self.assertEqual(self.check(baseline)['blockers'], [])

    def test_safe_new_draft_image_remains_explicitly_unapproved(self):
        baseline = self.baseline()
        self.data['images'] = [self.image(reviewStatus='draft')]
        result = self.check(baseline)
        self.assertEqual(result['blockers'], [])
        self.assertGreater(result['draft_findings'], 0)
        self.assertEqual(self.data['images'][0]['reviewStatus'], 'draft')

    def test_draft_image_does_not_bypass_legal_or_asset_constraints(self):
        baseline = self.baseline()
        self.data['images'] = [self.image(reviewStatus='draft', copyright='')]
        self.assertIn('IMAGE_COPYRIGHT_MISSING', {x['code'] for x in self.check(baseline)['blockers']})
        self.data['images'][0]['assetPath'] = 'missing.svg'
        self.assertIn('IMAGE_ASSET_MISSING', {x['code'] for x in self.check(baseline)['blockers']})

    def test_asset_bytes_at_same_path_invalidate_old_image_findings(self):
        self.data['images'] = [self.image(copyright='')]
        baseline = self.baseline()
        (self.topic / 'figure.svg').write_text('<svg width="1000" height="800"/>')
        self.assertIn('IMAGE_COPYRIGHT_MISSING', {x['code'] for x in self.check(baseline)['blockers']})

    def test_missing_asset_errors_fail_even_with_a_previous_baseline(self):
        self.data['images'] = [self.image()]
        baseline = self.baseline()
        (self.topic / 'figure.svg').unlink()
        self.assertIn('IMAGE_ASSET_MISSING', {x['code'] for x in self.check(baseline)['blockers']})

    def test_parent_reference_does_not_hide_unreferenced_new_paragraph(self):
        baseline = self.baseline()
        self.data['lesson'] = [{'id': 'section', 'heading': 'Teaching',
                               'sourceRefs': [{'sourceId': 'book'}],
                               'paragraphs': [{'id': 'p1', 'text': 'Trace this claim'}]}]
        self.assertIn('SOURCE_REF_MISSING', {x['code'] for x in self.check(baseline)['blockers']})

    def test_deterministic_errors_cannot_be_written_into_a_new_baseline(self):
        self.data['mcq'] = [self.mcq(options=['One', 'One'])]
        self.save()
        with self.assertRaises(gate.BaselineError):
            gate.build_baseline(self.content, reason='No error suppression')

    def test_duplicate_stable_ids_are_not_merged(self):
        self.data['mcq'] = [self.mcq(), self.mcq()]
        self.save()
        with self.assertRaises(gate.BaselineError):
            gate.build_baseline(self.content, reason='ambiguous identity')

    def test_tampered_or_stale_baseline_fails_closed(self):
        baseline = self.baseline()
        for key, value in [('reason', 'Silently changed'), ('audit_sha256', '0' * 64), ('format', 99)]:
            with self.subTest(key=key):
                changed = copy.deepcopy(baseline); changed[key] = value
                with self.assertRaises(gate.BaselineError):
                    self.check(changed)

    def test_private_intake_files_are_not_scanned(self):
        baseline = self.baseline()
        inbox = self.content / '_imports'; inbox.mkdir()
        (inbox / 'private-draft.json').write_text('{"mcqDrafts":[{"reviewStatus":"draft"}]}')
        self.assertEqual(self.check(baseline)['blockers'], [])

    def test_ci_cannot_create_or_refresh_the_baseline(self):
        self.save()
        path = Path(self.temp.name) / 'baseline.json'
        run = subprocess.run([sys.executable, str(Path(gate.__file__)),
                              '--content', str(self.content), '--baseline', str(path),
                              '--write-baseline', '--reason', 'Attempted CI reset'],
                             env={**os.environ, 'CI': 'true'}, capture_output=True, text=True)
        self.assertEqual(run.returncode, 2)
        self.assertFalse(path.exists())

    def test_cli_check_never_rewrites_the_baseline(self):
        baseline = self.baseline()
        path = Path(self.temp.name) / 'baseline.json'
        path.write_text(gate.render_baseline(baseline))
        original = path.read_bytes()
        self.data['mcq'] = [self.mcq(sourceRefs=[])]
        self.save()
        run = subprocess.run([sys.executable, str(Path(gate.__file__)),
                              '--content', str(self.content), '--baseline', str(path), '--json'],
                             capture_output=True, text=True)
        self.assertEqual(run.returncode, 1)
        self.assertFalse(json.loads(run.stdout)['ok'])
        self.assertEqual(path.read_bytes(), original)


if __name__ == '__main__':
    unittest.main()
