#!/usr/bin/env python3
"""Report source-process narration in lesson prose; does not certify medical claims.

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
    r"according\s+to\s+(?:question|the\s+(?:file|answer\s+key))|"
    r"in\s+(?:the|this)\s+(?:question\s+bank|pdf|file)|question\s+(?:number\s*)?\d+",
    re.I,
)


def audit(data):
    findings = []
    for section in data.get('lesson', []):
        prose = [('heading', section.get('heading', ''))]
        prose.extend((p.get('id', str(i)), p.get('text', '')) if isinstance(p, dict)
                     else (str(i), p) for i, p in enumerate(section.get('paragraphs', [])))
        for location, text in prose:
            if PATTERN.search(str(text)):
                findings.append({'topic': data.get('topicId'), 'section': section.get('id'),
                                 'location': location, 'code': 'LESSON_SOURCE_NARRATION'})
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
