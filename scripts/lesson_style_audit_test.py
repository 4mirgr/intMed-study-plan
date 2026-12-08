import unittest
from lesson_style_audit import audit


class LessonStyleTest(unittest.TestCase):
    def test_only_learner_prose_is_inspected(self):
        data = {'topicId': 'example', 'sources': [{'title': 'question 12'}],
                'sourceCoverage': {'note': 'پرسش‌های۲۷'},
                'lesson': [{'id': 'section', 'heading': 'تشخیص',
                            'sourceRefs': [{'note': 'سؤال ۱۲'}],
                            'paragraphs': [{'id': 'p', 'text': 'طبق سؤال ۱۲ درمان انتخاب می‌شود.'}]}],
                'mcq': [{'stem': 'بررسی مناسب بیمار ناپایدار چیست؟'}]}
        self.assertEqual([x['location'] for x in audit(data)], ['p'])
        data['lesson'][0]['paragraphs'][0]['text'] = 'در بیمار ناپایدار، درمان اورژانسی هم‌زمان با ارزیابی انجام می‌شود.'
        self.assertEqual(audit(data), [])

    def test_numbered_plural_and_english_narration(self):
        for text in ['پرسش‌های۲۷ و ۲۸ دربارهٔ این موضوع‌اند.', 'سؤال 12', 'According to question 12, use therapy.', 'در متن این فایل آمده است.']:
            self.assertTrue(audit({'lesson': [{'paragraphs': [text]}]}), text)

    def test_artifacts_and_english_overlay_are_independent(self):
        data = {'flashcards': [{'id': 'f', 'front': 'مکانیسم چیست؟',
                                'back': 'در پاراگراف ۳ مکانیسم توضیح داده شده است.'}],
                'mcq': [{'id': 'q', 'explanation': 'The PDF states this is correct.'}],
                'i18n': {'en': {'lesson': [{'id': 's', 'body':
                    'Paragraph 2 of the file explains treatment.'}]}}}
        rows = audit(data)
        self.assertEqual(len(rows), 3)
        self.assertEqual(rows[-1]['language'], 'en')

    def test_clinical_guideline_context_and_provenance_remain_valid(self):
        data = {'lesson': [{'id': 's', 'body':
                    'بر اساس راهنمای KDIGO 2024، تصمیم درمان به وضعیت بالینی بیمار وابسته است.'}],
                'sources': [{'title': 'The PDF states the recommendation.'}],
                'sourceCoverage': {'note': 'در پاراگراف ۳ منبع آمده است.'},
                'algorithms': [{'steps': [{'text': 'ارزیابی فوری انجام دهید.',
                                         'sourceRefs': [{'note': 'طبق سؤال ۱۲'}]}]}],
                'flashcards': [{'front': 'KDIGO 2024 به چه جمعیتی می‌پردازد؟',
                               'back': 'بیماران دارای بیماری مزمن کلیه.'}]}
        self.assertEqual(audit(data), [])


if __name__ == '__main__':
    unittest.main()
