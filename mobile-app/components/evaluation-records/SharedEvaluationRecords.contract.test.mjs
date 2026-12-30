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
  'mobile-app/views/student-evaluation/EvaluationRecordDetailView.tsx',
];

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, `${file} 不得写死十六进制颜色，必须消费 --tm-* 语义令牌。`);
  assert.doesNotMatch(source, /text-\[var\(--tm-brand-primary\)\]/, `${file} 白底文字不得使用亮金 --tm-brand-primary。`);
  assert.doesNotMatch(source, /text-\[var\(--tm-brand-primary-strong\)\]/, `${file} 评价明细与评价详情不得使用暗褐琥珀色文字 --tm-brand-primary-strong。`);
  assert.doesNotMatch(source, /\bfont-(?:thin|extralight|light)\b/, `${file} 不得使用低于 400 的非标细体。`);
  assert.doesNotMatch(source, /shadow-\[var\(--tm-shadow-/, `${file} 阴影令牌应使用 [box-shadow:var(--tm-shadow-*)] 语法。`);
}

// 1. 方案 A 身份与外层精简契约 + 一二三级指标同样式契约
const cardSource = fs.readFileSync('mobile-app/components/evaluation-records/SharedEvaluationRecordCard.tsx', 'utf8');
assert.ok(cardSource.includes('StudentAvatarImage'), '记录条目必须复用全端统一的学生圆形头像组件 StudentAvatarImage。');
assert.ok(cardSource.includes('StudentRosterNumber'), '记录条目必须复用全端统一的两位学号徽章组件 StudentRosterNumber。');
assert.doesNotMatch(cardSource, /RecordTagBadge|Volume2|audioDuration|getSchoolAuthorName|getFamilyIdentityLabel/, '评价明细外层条目不得展示记录标签、评价人或语音播放标识。');
assert.ok(!cardSource.includes('isLeaf'), '评价明细外层卡片的一、二、三级指标必须保持完全统一样式，不得单独加粗第三级指标。');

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

// 4. 评价详情与记录页视觉/交互一致性契约（32px/4px 得分条 + 一二三级同样式 + 原地实时生效无保存底栏）
const detailViewSource = fs.readFileSync('mobile-app/views/student-evaluation/EvaluationRecordDetailView.tsx', 'utf8');
const sharedDetailSheetSource = fs.readFileSync('mobile-app/components/evaluation-records/SharedEvaluationRecordDetailSheet.tsx', 'utf8');
const dashboardSource = fs.readFileSync('mobile-app/views/DashboardView.tsx', 'utf8');

assert.ok(
  detailViewSource.includes('[background:var(--tm-record-positive-quote-bar)]')
  && detailViewSource.includes('[background:var(--tm-record-negative-quote-bar)]'),
  '评价详情 AI 评语竖条必须通过 background 属性渲染真实线性渐变令牌。',
);
assert.ok(detailViewSource.includes('<RecordIndicatorPath'), '评价详情一、二、三级指标必须复用记录页 RecordIndicatorPath 保持 12px/500 同样式，无重要性区分。');
assert.ok(!detailViewSource.includes('isLeaf'), '评价详情不得对第三级指标单独加粗变深。');
assert.ok(
  detailViewSource.includes('min-h-[32px]')
  && detailViewSource.includes('rounded-[4px]')
  && detailViewSource.includes('bg-[var(--tm-record-positive-bar-bg)]')
  && detailViewSource.includes('bg-[var(--tm-record-negative-bar-bg)]'),
  '评价详情得分背景条必须与记录页 .tm-rec-ind-bar 严格保持一致（32px 高度 + 4px 圆角 + 同源正负底色令牌）。',
);
assert.ok(
  detailViewSource.indexOf('>时间</span>') < detailViewSource.indexOf('>得分</span>')
  && detailViewSource.indexOf('>得分</span>') < detailViewSource.indexOf('>评价人</span>'),
  '评价详情字段顺序必须与记录页保持一致：时间 → 得分 → 评价人。',
);
assert.ok(
  !detailViewSource.includes('保存修改')
  && !sharedDetailSheetSource.includes("'完成' : '编辑'")
  && !sharedDetailSheetSource.includes('EvaluationRecordEditorFooter'),
  '评价详情与记录页同一心智：有权限即直接点改、逐项立即生效，不得出现「编辑 / 完成」切换或「取消 / 保存」底栏。',
);
for (const nestedSheet of ['<RecordScoreEditSheet', '<RecordCommentEditSheet', '<RecordEventPhotosSheet', '<RecordTagPickerSheet', '<MobileSunlitDatePickerSheet', '<MobileConfirmSheet']) {
  assert.ok(!sharedDetailSheetSource.includes(nestedSheet), `评价详情不得再叠加弹出第二层弹窗：${nestedSheet}`);
  if (nestedSheet !== '<MobileConfirmSheet') {
    assert.ok(!dashboardSource.includes(nestedSheet), `学生详情页不得自建评价编辑弹窗栈：${nestedSheet}`);
  }
}
assert.ok(
  sharedDetailSheetSource.includes('useRecordScoreEditorModel')
  && sharedDetailSheetSource.includes('MobileSunlitDayCalendar')
  && sharedDetailSheetSource.includes('RecordTagPickerContent')
  && sharedDetailSheetSource.includes('返回评价详情'),
  '日期、标签、指标应在同一弹窗内切换页面完成，并提供「‹」返回详情。',
);
assert.ok(dashboardSource.includes('<SharedEvaluationRecordDetailSheet'), '学生个人详情页必须复用同一个公共评价详情弹窗。');
assert.ok(
  detailViewSource.includes('mobileSheetActionClass') && detailViewSource.includes('删除评价') && detailViewSource.includes('确认删除'),
  '删除按钮须与公共弹窗按钮同尺寸，并在原位二次确认。',
);
assert.ok(detailViewSource.includes('onBlur={commitCommentDraft}'), '评语应原位编辑、失焦即保存。');
assert.ok(
  sharedDetailSheetSource.includes("editable={editable && view.kind === 'edit'}")
  && sharedDetailSheetSource.includes("'编辑评价'")
  && detailViewSource.includes('<span>编辑评价</span>'),
  '评价详情默认为展示态，点击「编辑评价」后在同一弹窗内进入编辑态。',
);

console.log('评价详情（记录页同规格得分条 + 一二三级同样式 + 直接点改即生效 + 单弹窗内页面切换）契约检查通过');
