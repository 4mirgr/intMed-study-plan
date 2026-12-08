#!/usr/bin/env python3
"""Report source-process narration in authored learner prose; does not certify medical claims.

Separate from the publication auditor: editorial rules must never silently
invalidate or refresh its human-reviewed legacy baseline.
"""
import argparse
import json
from pathlib import Path
import re

PATTERN = re.compile(
    r"(?:س[ؤو]الات|س[ؤو]ال|پرسش)(?:[‌ ]?های?)?\s*(?:شماره\s*)?[۰-۹٠-٩0-9]+|"
    r"(?:طبق|بر\s*اساس)\s*(?:س[ؤو]ال|کلید|فایل)|"
    r"در\s*(?:متن\s*)?(?:این\s*)?(?:فایل|بانک\s*س[ؤو]ال)|"
    r"(?:مثال|سناریوی)\s*(?:صفحه|منبع)|"
    r"در\s*(?:این\s*)?(?:پاراگراف|بند|س[ؤو]ال)\s*(?:شماره\s*)?(?:[۰-۹٠-٩0-9]+|منبع)|"
    r"(?:PDF|پی[‌ ]?دی[‌ ]?اف|فایل|منبع)\s*(?:می[‌ ]?گوید|گفته|آمده|اشاره\s*می[‌ ]?کند)|"
    r"according\s+to\s+(?:question|the\s+(?:file|answer\s+key))|"
    r"in\s+(?:the|this)\s+(?:question\s+bank|pdf|file)|question\s+(?:number\s*)?\d+|"
    r"(?:paragraph|section)\s+(?:number\s*)?\d+\s+(?:of|in)\s+(?:the|this)\s+(?:pdf|file)|"
    r"(?:the|this)\s+(?:pdf|file)\s+(?:says|states|mentions)",
    re.I,
)


def audit(data):
    """Inspect display fields only; sourceRefs/review audit and user notes are not prose."""
    findings = []

    def display_strings(value):
        if isinstance(value, str):
            yield value
        elif isinstance(value, list):
            for item in value:
                yield from display_strings(item)
        elif isinstance(value, dict):
            for key in ('title', 'label', 'text', 'description', 'action', 'prompt',
                        'answer', 'explanation', 'caption'):
                if key in value:
                    yield from display_strings(value[key])

    def inspect(section, location, value, code='LESSON_SOURCE_NARRATION'):
        if any(PATTERN.search(text) for text in display_strings(value)):
            findings.append({'topic': data.get('topicId'), 'section': section,
                             'location': location, 'code': code})

    for field in ('lesson', 'lessonDrafts', 'review'):
        for section in data.get(field, []):
            inspect(section.get('id'), 'heading', section.get('heading', ''))
            inspect(section.get('id'), 'body', section.get('body', ''))
            for i, paragraph in enumerate(section.get('paragraphs', [])):
                location = paragraph.get('id', str(i)) if isinstance(paragraph, dict) else str(i)
                value = paragraph.get('text', '') if isinstance(paragraph, dict) else paragraph
                inspect(section.get('id'), location, value)
            for i, value in enumerate(section.get('keyPoints', [])):
                inspect(section.get('id'), 'keyPoint:' + str(i), value)
    display_fields = {
        'flashcards': ('front', 'back'), 'flashcardDrafts': ('front', 'back'),
        'mcq': ('stem', 'options', 'explanation', 'optionExplanations'),
        'questions': ('stem', 'options', 'explanation', 'optionExplanations'),
        'mcqDrafts': ('stem', 'options', 'explanation', 'optionExplanations'),
        'kfDrafts': ('prompt', 'expectedAnswer'),
        'algorithms': ('title', 'steps'), 'figures': ('title', 'caption'),
        'tables': ('title', 'columns', 'rows', 'markdown'),
    }
    for field, names in display_fields.items():
        for i, row in enumerate(data.get(field, [])):
            if not isinstance(row, dict):
                continue
            for name in names:
                value = row.get(name, '')
                inspect(row.get('id', field + ':' + str(i)), name, value,
                        'LEARNER_SOURCE_NARRATION')
    overlay = data.get('i18n', {}).get('en')
    if isinstance(overlay, dict) and overlay:
        findings.extend({**row, 'language': 'en'} for row in audit(overlay))
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path)
    parser.add_argument('--json', action='store_true')
    parser.add_argument('--strict', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    files = sorted(args.directory.glob('*.json')) if args.directory else sorted((root/'content').glob('*/*/data.json'))
    data = [json.loads(path.read_text(encoding='utf-8')) for path in files]
    rows = [item for value in data for item in audit(value)]
    report = {'topics': len(files), 'findings': rows, 'clinicalApproval': False}
    print(json.dumps(report, ensure_ascii=False, indent=2) if args.json else
          f"Lesson style audit: {len(files)} topics; {len(rows)} source-narration findings (not clinical verification).")
    return int(args.strict and bool(rows))


if __name__ == '__main__':
    raise SystemExit(main())
