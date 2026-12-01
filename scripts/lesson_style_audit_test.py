import unittest
from lesson_style_audit import audit


class LessonStyleTest(unittest.TestCase):
    def test_only_learner_prose_is_inspected(self):
        data = {'topicId': 'example', 'sources': [{'title': 'question 12'}],
                'sourceCoverage': {'note': 'پرسش‌های۲۷'},
                'lesson': [{'id': 'section', 'heading': 'تشخیص',
                            'sourceRefs': [{'note': 'سؤال ۱۲'}],
                            'paragraphs': [{'id': 'p', 'text': 'طبق سؤال ۱۲ درمان انتخاب می‌شود.'}]}],
                'mcq': [{'stem': 'question 12'}]}
        self.assertEqual([x['location'] for x in audit(data)], ['p'])
        data['lesson'][0]['paragraphs'][0]['text'] = 'در بیمار ناپایدار، درمان اورژانسی هم‌زمان با ارزیابی انجام می‌شود.'
        self.assertEqual(audit(data), [])

    def test_numbered_plural_and_english_narration(self):
        for text in ['پرسش‌های۲۷ و ۲۸ دربارهٔ این موضوع‌اند.', 'سؤال 12', 'According to question 12, use therapy.', 'در متن این فایل آمده است.']:
            self.assertTrue(audit({'lesson': [{'paragraphs': [text]}]}), text)


if __name__ == '__main__':
    unittest.main()
