import assert from 'node:assert/strict';
import fs from 'node:fs';

const files = [
  'mobile-app/domain/sharedEvaluationRecordsFilter.ts',
  'mobile-app/components/evaluation-records/SharedEvaluationRecordCard.tsx',
  'mobile-app/components/evaluation-records/SharedEvaluationRecordsFilterSheet.tsx',
  'mobile-app/components/evaluation-records/SharedEvaluationRecordDetailSheet.tsx',
  'mobile-app/components/evaluation-records/SharedEvaluationRecordsView.tsx',
  'mobile-app/components/report/ReportEvaluationRecords.tsx',
  'mobile-app/views/SharedEvaluationRecordsPageView.tsx',
];

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, `${file} 不得写死十六进制颜色，必须消费 --tm-* 语义令牌。`);
  assert.doesNotMatch(source, /text-\[var\(--tm-brand-primary\)\]/, `${file} 白底文字不得使用亮金 --tm-brand-primary。`);
  assert.doesNotMatch(source, /\bfont-(?:thin|extralight|light)\b/, `${file} 不得使用低于 400 的非标细体。`);
  assert.doesNotMatch(source, /shadow-\[var\(--tm-shadow-/, `${file} 阴影令牌应使用 [box-shadow:var(--tm-shadow-*)] 语法。`);
}

// 1. 方案 A 身份与外层精简契约：必须复用全端统一的「头像 + 两位学号 + 姓名」，并彻底移除外层标签、评价人与语音条
const cardSource = fs.readFileSync('mobile-app/components/evaluation-records/SharedEvaluationRecordCard.tsx', 'utf8');
assert.ok(cardSource.includes('StudentAvatarImage'), '记录条目必须复用全端统一的学生圆形头像组件 StudentAvatarImage。');
assert.ok(cardSource.includes('StudentRosterNumber'), '记录条目必须复用全端统一的两位学号徽章组件 StudentRosterNumber。');
assert.doesNotMatch(cardSource, /RecordTagBadge|Volume2|audioDuration|getSchoolAuthorName|getFamilyIdentityLabel/, '评价明细外层条目不得展示记录标签、评价人或语音播放标识。');

// 2. 筛选抽屉按查账优先级收纳核心维度
const filterSheetSource = fs.readFileSync('mobile-app/components/evaluation-records/SharedEvaluationRecordsFilterSheet.tsx', 'utf8');
for (const sectionLabel of [
  '记录来源',
  '班级范围',
  '评价指标',
  '评价学生',
  '评价人',
  '记录标签',
  '记录特征',
  '排序方式',
]) {
  assert.ok(filterSheetSource.includes(`aria-label="${sectionLabel}"`), `公共评价明细筛选面板缺少筛选维度：${sectionLabel}`);
}
assert.ok(
  filterSheetSource.indexOf('aria-label="评价指标"') < filterSheetSource.indexOf('aria-label="排序方式"'),
  '高频评价指标筛选应排在低频排序方式之前。',
);

// 3. 公共评价明细页顶栏收纳式搜索与单排定性胶囊契约
const viewSource = fs.readFileSync('mobile-app/components/evaluation-records/SharedEvaluationRecordsView.tsx', 'utf8');
assert.ok(viewSource.includes('aria-label="搜索评价记录"'), '公共评价明细页默认应收起搜索为轻量图标按钮。');
assert.ok(viewSource.includes('MobileSearchInput'), '点击搜索后应展开公共搜索输入框 MobileSearchInput。');
assert.ok(viewSource.includes('MobileDatePickerSheet'), '公共评价明细页应通过时间触发器唤起公共日历弹窗 MobileDatePickerSheet。');
assert.ok(viewSource.includes('SharedEvaluationRecordDetailSheet'), '公共评价明细页应复用统一评价详情底部抽屉。');

console.log('公共评价明细方案A（头像+两位学号+姓名+轻托盘分值胶囊、无外层标签）契约检查通过');
