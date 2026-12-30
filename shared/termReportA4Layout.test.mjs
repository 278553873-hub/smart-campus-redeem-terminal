import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const bundleModule = async (relativePath) => {
  const entryPoint = fileURLToPath(new URL(relativePath, import.meta.url));
  const bundled = await build({
    entryPoints: [entryPoint],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
  });
  return import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
};

const {
  A4_EXPORT_COVER_ITEM_ID,
  A4_EXPORT_SUBJECT_DETAIL_ITEM_ID,
  applyA4ExportSelection,
  buildA4ExportSelectableItems,
  calculateSubjectDetailA4PageCount,
  getDefaultA4ExportSelectedIds,
  getTermReportSectionA4Spec,
  planTermReportA4Pages,
  resolveSectionA4SlotSize,
  TERM_REPORT_A4_TYPOGRAPHY,
} = await bundleModule('./termReportA4Layout.ts');

// 1. 统一字号（13pt）与学科明细每页最多 2 科（不做 2x2 四科网格）
assert.equal(TERM_REPORT_A4_TYPOGRAPHY.bodyFontSizePt, 13);
assert.equal(TERM_REPORT_A4_TYPOGRAPHY.subjectDetailPerPage, 2);
assert.equal(calculateSubjectDetailA4PageCount(3), 2);
assert.equal(calculateSubjectDetailA4PageCount(6), 3);
assert.equal(calculateSubjectDetailA4PageCount(10), 5);

// 2. 开篇导语默认整页固定，五育画像/学科汇总/家长学生留言支持自行调整篇幅
assert.equal(getTermReportSectionA4Spec('openingPreface').defaultSlotSize, 'full');
assert.deepEqual(getTermReportSectionA4Spec('openingPreface').allowedSlotSizes, ['full']);
assert.equal(resolveSectionA4SlotSize('openingPreface', 'half'), 'full');
assert.equal(getTermReportSectionA4Spec('highlightMoments').defaultSlotSize, 'full');
assert.equal(getTermReportSectionA4Spec('fiveEducationRadar').defaultSlotSize, 'half');
assert.equal(resolveSectionA4SlotSize('fiveEducationRadar', 'full'), 'full');
assert.equal(getTermReportSectionA4Spec('subjectGradeDistribution').defaultSlotSize, 'half');
assert.equal(resolveSectionA4SlotSize('subjectGradeDistribution', 'third'), 'third');
assert.equal(getTermReportSectionA4Spec('parentMessage').defaultSlotSize, 'half');
assert.equal(getTermReportSectionA4Spec('studentMessage').defaultSlotSize, 'half');
assert.deepEqual(getTermReportSectionA4Spec('parentMessage').allowedSlotSizes, ['third', 'half', 'full']);
assert.deepEqual(getTermReportSectionA4Spec('studentMessage').allowedSlotSizes, ['third', 'half', 'full']);
assert.equal(resolveSectionA4SlotSize('parentMessage', 'third'), 'third');
assert.equal(resolveSectionA4SlotSize('studentMessage', 'full'), 'full');
assert.equal(resolveSectionA4SlotSize('overallEvaluation', 'full'), 'full');
assert.equal(resolveSectionA4SlotSize('overallEvaluation', 'third'), 'third');

// 2.5 家长留言与学生留言按顺序自然排页，可落在不同页（不强行绑定同页）
const splitMessagePlan = planTermReportA4Pages({
  sections: [
    { id: 'overallEvaluation', name: '老师眼中的你', category: 'guidance', enabled: true, a4SlotSize: 'half' },
    { id: 'parentMessage', name: '家长对我说', category: 'guidance', enabled: true, a4SlotSize: 'half' },
    { id: 'studentMessage', name: '我对自己说', category: 'guidance', enabled: true, a4SlotSize: 'half' },
  ],
  includeSubjectDetail: false,
});
assert.equal(splitMessagePlan.basePageCount, 3);
assert.deepEqual(splitMessagePlan.pages[1].blocks.map(b => b.id), ['overallEvaluation', 'parentMessage']);
assert.deepEqual(splitMessagePlan.pages[2].blocks.map(b => b.id), ['studentMessage']);

// 3. 标准配置拼页：模块原子不跨页，且家长/学生留言正好合拼独立一整页
const standardPlan = planTermReportA4Pages({
  sections: [
    { id: 'fiveEducationRadar', name: '五育发展画像', category: 'overview', enabled: true },
    { id: 'subjectGradeDistribution', name: '学科学习', category: 'overview', enabled: true },
    { id: 'highlightMoments', name: '高光时刻', category: 'imprints', enabled: true },
    { id: 'overallEvaluation', name: '老师眼中的你', category: 'guidance', enabled: true, a4SlotSize: 'half' },
    { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true, a4SlotSize: 'half' },
    { id: 'parentMessage', name: '家长对我说', category: 'guidance', enabled: true },
    { id: 'studentMessage', name: '我对自己说', category: 'guidance', enabled: true },
  ],
  includeSubjectDetail: false,
});

assert.equal(standardPlan.basePageCount, 5);
assert.equal(standardPlan.totalPageCount, 5);
assert.equal(standardPlan.pages[0].kind, 'cover');
assert.deepEqual(standardPlan.pages[1].blocks.map(b => b.id), ['fiveEducationRadar', 'subjectGradeDistribution']);
assert.deepEqual(standardPlan.pages[2].blocks.map(b => b.id), ['highlightMoments']);
assert.deepEqual(standardPlan.pages[3].blocks.map(b => b.id), ['overallEvaluation', 'growthSuggestions']);
assert.deepEqual(standardPlan.pages[4].blocks.map(b => b.id), ['parentMessage', 'studentMessage']);

// 4. 调整某校「老师眼中的你」为深度档（1 整页）：全校页数同步 +1，不跨页截断
const deepEvalPlan = planTermReportA4Pages({
  sections: [
    { id: 'fiveEducationRadar', name: '五育发展画像', category: 'overview', enabled: true },
    { id: 'subjectGradeDistribution', name: '学科学习', category: 'overview', enabled: true },
    { id: 'overallEvaluation', name: '老师眼中的你', category: 'guidance', enabled: true, a4SlotSize: 'full' },
    { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true, a4SlotSize: 'half' },
  ],
  includeSubjectDetail: false,
});
assert.equal(deepEvalPlan.basePageCount, 4);
assert.deepEqual(deepEvalPlan.pages[2].blocks.map(b => b.id), ['overallEvaluation']);
assert.deepEqual(deepEvalPlan.pages[3].blocks.map(b => b.id), ['growthSuggestions']);

// 5. 勾选「含学科明细报告」且本年级有 10 科：独立起页、每页最多 2 科 → 精确附加 5 页
const tenSubjectPlan = planTermReportA4Pages({
  sections: [
    { id: 'fiveEducationRadar', name: '五育发展画像', category: 'overview', enabled: true },
    { id: 'subjectGradeDistribution', name: '学科学习', category: 'overview', enabled: true },
  ],
  includeSubjectDetail: true,
  subjectNames: ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '道德与法治', '体育与健康'],
});
assert.equal(tenSubjectPlan.basePageCount, 2);
assert.equal(tenSubjectPlan.subjectDetailPageCount, 5);
assert.equal(tenSubjectPlan.totalPageCount, 7);
const detailPages = tenSubjectPlan.pages.filter(p => p.kind === 'subjectDetail');
assert.equal(detailPages.length, 5);
assert.ok(detailPages.every(p => p.blocks.length === 2));

// 6. 验证批量独立 PDF 打包的零依赖 ZIP 构建器（标准 PK 头、EOCD 尾与 UTF-8 中文文件名）
const { buildZipArchive } = await bundleModule('../mobile-app/domain/zipArchiveBuilder.ts');
const zipBytes = buildZipArchive([
  { fileName: '二年级1班_唐欣妍_期末报告.pdf', data: new TextEncoder().encode('%PDF-1.4\n%%EOF') },
  { fileName: '二年级1班_林小满_期末报告.pdf', data: new TextEncoder().encode('%PDF-1.4\n%%EOF') },
]);
assert.equal(zipBytes[0], 0x50);
assert.equal(zipBytes[1], 0x4b);
assert.equal(zipBytes[2], 0x03);
assert.equal(zipBytes[3], 0x04);
// EOCD 签名 0x06054b50 在倒数 22 字节处
const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
assert.equal(view.getUint32(zipBytes.byteLength - 22, true), 0x06054b50);
assert.equal(view.getUint16(zipBytes.byteLength - 12, true), 2);

// 7. A4 导出板块自选与「取消封面」紧密重排测试（控打印成本场景）
const exportSections = [
  { id: 'openingPreface', name: '开篇导语', category: 'cover', enabled: true, a4SlotSize: 'full' },
  { id: 'fiveEducationRadar', name: '五育发展画像', category: 'overview', enabled: true, a4SlotSize: 'half' },
  { id: 'subjectGradeDistribution', name: '学科学习', category: 'overview', enabled: true, a4SlotSize: 'half' },
  { id: 'highlightMoments', name: '高光时刻', category: 'imprints', enabled: true, a4SlotSize: 'full' },
  { id: 'overallEvaluation', name: '老师眼中的你', category: 'guidance', enabled: true, a4SlotSize: 'half' },
  { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true, a4SlotSize: 'half' },
  { id: 'disabledSection', name: '未启用板块', category: 'guidance', enabled: false, a4SlotSize: 'half' },
];
const selectableItems = buildA4ExportSelectableItems({
  sections: exportSections,
  supportsSubjectDetail: true,
  subjectCount: 6,
});
assert.equal(selectableItems[0].id, A4_EXPORT_COVER_ITEM_ID);
assert.equal(selectableItems[0].pageBadge, '1 页');
assert.equal(selectableItems[selectableItems.length - 1].id, A4_EXPORT_SUBJECT_DETAIL_ITEM_ID);
assert.equal(selectableItems[selectableItems.length - 1].pageBadge, '+3 页');
assert.equal(selectableItems.some(item => item.id === 'disabledSection'), false);

const defaultSelected = getDefaultA4ExportSelectedIds(selectableItems);
assert.equal(defaultSelected.includes(A4_EXPORT_COVER_ITEM_ID), true);
assert.equal(defaultSelected.includes(A4_EXPORT_SUBJECT_DETAIL_ITEM_ID), false);

// 仅选「五育发展画像（1/2页）+ 老师眼中的你（1/2页）」且取消封面 → 自动合并为 1 张单页 A4
const costSavingSelection = applyA4ExportSelection(
  exportSections,
  ['fiveEducationRadar', 'overallEvaluation'],
  true,
);
assert.equal(costSavingSelection.includeCover, false);
assert.equal(costSavingSelection.includeSubjectDetail, false);
const singleSheetPlan = planTermReportA4Pages({
  sections: costSavingSelection.filteredSections,
  includeCover: costSavingSelection.includeCover,
  includeSubjectDetail: costSavingSelection.includeSubjectDetail,
});
assert.equal(singleSheetPlan.includeCover, false);
assert.equal(singleSheetPlan.totalPageCount, 1);
assert.equal(singleSheetPlan.pages[0].pageNumber, 1);
assert.equal(singleSheetPlan.pages[0].kind, 'content');
assert.deepEqual(singleSheetPlan.pages[0].blocks.map(b => b.id), ['fiveEducationRadar', 'overallEvaluation']);

console.log('termReportA4Layout assertions passed');
