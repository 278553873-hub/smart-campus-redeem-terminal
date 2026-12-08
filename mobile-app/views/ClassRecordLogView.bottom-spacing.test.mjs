import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync('mobile-app/views/ClassRecordLogView.tsx', 'utf8');

assert.doesNotMatch(
  source,
  /h-\[600px\]\s+max-h-full\s+overflow-y-auto/,
  '记录页内容滚动区域不应固定为 600px，否则在较高展示容器中会露出下方白色背景'
);

assert.match(
  source,
  /data-record-scroll\s+className=\{`relative z-10 min-h-0 flex-1 overflow-y-auto px-5 pt-0 no-scrollbar [^`]*:\s*'pb-44'/,
  '记录页内容滚动区域应保持完整高度，并通过尾部留白保证最后一条记录可滚动到录入条上方'
);

assert.match(
  source,
  /showFirstRecordGuide && showFirstRecordGuideArrow \? 'flex flex-col pb-40'/,
  '首次录入时，工具行、示例和箭头应共用录入条上方的空间'
);

const arrowClass = source.match(/className="(teacher-record-onboarding-arrow[^"]*)"/)?.[1] ?? '';
assert.match(arrowClass, /\bmt-auto\b.*\bshrink-0\b/, '箭头应随内容排版并靠近录入条');
assert.doesNotMatch(arrowClass, /\babsolute\b/, '箭头不能脱离内容排版并覆盖示例或录入条');

assert.match(
  source,
  /<div className="space-y-\[var\(--tm-layout-card-gap\)\]">/,
  '记录卡列表应在滚动容器内保持统一的卡片间距'
);
