import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const projectRoot = path.resolve(import.meta.dirname, '..');

// 1. 静态检查：家长端真实页面保留月度报告与接入通用版期末报告、令牌合法性
const parentSource = fs.readFileSync(path.join(projectRoot, 'components/ParentApp.tsx'), 'utf8');
const parentTermViewSource = fs.readFileSync(path.join(projectRoot, 'components/parent-app/ParentTermReportView.tsx'), 'utf8');
const parentMsgSource = fs.readFileSync(path.join(projectRoot, 'components/parent-app/ParentTermReportMessages.tsx'), 'utf8');

assert.ok(parentSource.includes("if (activeReport.type === 'term')"), 'ParentApp 报告详情页应对期末报告渲染通用版期末报告页面');
assert.ok(parentSource.includes('<ParentTermReportView'), 'ParentApp 应渲染 ParentTermReportView 组件');
assert.ok(parentSource.includes('<StudentGrowthReportSection'), 'ParentApp 报告页应复用教师端最新成长报告列表组件');
assert.ok(parentSource.includes('showVisibilityBadge={false}'), '家长端报告列表不应展示教师视角待确认/家长未看标签');
assert.ok(!parentSource.includes('child-${Date.now()}'), '演示孩子 ID 必须稳定持久化，不能使用 Date.now() 导致刷新丢失留言');
assert.ok(parentSource.includes('TERM_REPORT_PERIOD.label'), 'ParentApp 期末报告周期文案应与封面 TERM_REPORT_PERIOD 对齐');
assert.ok(parentSource.includes('activeReport.summary') && parentSource.includes('总览'), 'ParentApp 月度报告原有展示能力应完整保留');
assert.ok(!parentTermViewSource.includes('HIGHLIGHT_DEFAULTS'), '家长端高光时刻无真实图片时不得使用默认占位图');
const parentVoiceSource = fs.readFileSync(path.join(projectRoot, 'mobile-app/components/term-report/TermReportVoiceMessageContent.tsx'), 'utf8');
assert.ok(parentVoiceSource.includes('重录') && parentVoiceSource.includes('删除语音'), '有录音编辑时应支持重新录制与删除语音');
assert.ok(!parentVoiceSource.includes('语音转文字（可编辑）') && !parentVoiceSource.includes('>原始语音<') && !parentVoiceSource.includes('语音转写文字') && !parentVoiceSource.includes('留存'), '不应出现冗余标签文字或留存时间展示');
assert.ok(!parentVoiceSource.includes('aspect-square') && !parentVoiceSource.includes('grid-cols-3'), '家长与学生留言图片应完整大图展示，不使用缩略图宫格裁剪');

// 2. 打包并在浏览器桩环境中执行 SSR 闭环验证
const harnessSource = `
import React from 'react';
import { renderToString } from 'react-dom/server';
import assert from 'node:assert/strict';
import ParentApp from ${JSON.stringify(path.join(projectRoot, 'components/ParentApp.tsx'))};
import ParentTermReportView, { resolveParentChildGrade } from ${JSON.stringify(path.join(projectRoot, 'components/parent-app/ParentTermReportView.tsx'))};
import StudentGrowthReportSection from ${JSON.stringify(path.join(projectRoot, 'mobile-app/components/student-detail/StudentGrowthReportSection.tsx'))};
import { STUDENT_TERM_OPTIONS } from ${JSON.stringify(path.join(projectRoot, 'mobile-app/domain/studentTerms.ts'))};
import TermReportView from ${JSON.stringify(path.join(projectRoot, 'mobile-app/views/TermReportView.tsx'))};
import { TERM_REPORT_PERIOD } from ${JSON.stringify(path.join(projectRoot, 'mobile-app/domain/termReportTags.ts'))};
import { getTermReportCover } from ${JSON.stringify(path.join(projectRoot, 'mobile-app/assets/termReportCovers.ts'))};
import {
  createDefaultTermReportConfig,
  resolveTermReportSchoolId,
  saveTermReportConfig,
  subscribeTermReportConfig,
  toggleTermReportSection,
  setTermReportFiveEducationChartStyle,
  setTermReportSubjectDisplayMode,
  updateTermReportSectionName,
} from ${JSON.stringify(path.join(projectRoot, 'shared/termReportConfig.ts'))};
import {
  readTermReportMessagesWithFallback,
  resolveTermReportMessageStudentKey,
  saveTermReportMessage,
} from ${JSON.stringify(path.join(projectRoot, 'shared/termReportMessagesStore.ts'))};
import { parentMobileCssVariables } from ${JSON.stringify(path.join(projectRoot, 'components/parent-app/parentMobileTokens.ts'))};

// 验证所有家长端新增文件引用的 --pm-* 令牌均在设计令牌基线中存在
const parentFiles = [
  ${JSON.stringify(parentTermViewSource)},
  ${JSON.stringify(parentMsgSource)},
];
for (const content of parentFiles) {
  for (const [token] of content.matchAll(/--pm-[a-z0-9]+(?:-[a-z0-9]+)*/g)) {
    assert.ok(token in parentMobileCssVariables, '引用了不存在的家长端令牌：' + token);
  }
}

const map = new Map();
const noop = () => {};
const listeners = new Map();
const defineGlobal = (name, value) => {
  try {
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
  } catch {
    // 部分只读宿主属性保留默认值
  }
};
defineGlobal('window', globalThis);
defineGlobal('localStorage', {
  getItem: key => (map.has(key) ? map.get(key) : null),
  setItem: (key, val) => map.set(key, String(val)),
  removeItem: key => map.delete(key),
  clear: () => map.clear(),
  key: idx => Array.from(map.keys())[idx] ?? null,
  get length() { return map.size; },
});
defineGlobal('addEventListener', (type, fn) => {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
});
defineGlobal('removeEventListener', (type, fn) => {
  listeners.get(type)?.delete(fn);
});
defineGlobal('dispatchEvent', event => {
  const set = listeners.get(event.type);
  if (set) {
    for (const fn of set) fn(event);
  }
  return true;
});
defineGlobal('matchMedia', () => ({ matches: false, addEventListener: noop, removeEventListener: noop }));
defineGlobal('navigator', { userAgent: 'parent-term-test', language: 'zh-CN' });
defineGlobal('document', {
  body: {},
  getElementById: () => null,
  createElement: () => ({ style: {}, setAttribute: noop }),
});

// 1) 年级解析与封面分年级分男女映射
assert.equal(resolveParentChildGrade('2025级1班'), '二年级');
assert.equal(resolveParentChildGrade('2024级2班'), '三年级');
assert.equal(resolveParentChildGrade('2026级1班'), '一年级');
assert.equal(resolveParentChildGrade('幼儿园大班'), '幼儿园');
assert.equal(resolveParentChildGrade('初二3班'), '初二');
assert.equal(resolveParentChildGrade('高一2班'), '高一');
assert.equal(getTermReportCover({ gender: 'male', grade: resolveParentChildGrade('2025级1班') }).stage, 'primary-lower');
assert.equal(getTermReportCover({ gender: 'female', grade: resolveParentChildGrade('2024级2班') }).stage, 'primary-middle');
assert.equal(getTermReportCover({ gender: 'male', grade: resolveParentChildGrade('幼儿园大班') }).stage, 'kindergarten');

// 2) 学校编号与学生主键跨端一致性
assert.equal(resolveTermReportSchoolId('BS2024'), 'school-star');
const parentMsgKey = resolveTermReportMessageStudentKey({
  schoolId: 'BS2024',
  studentNo: '20250101',
  studentId: 'child-BS2024-20250101-0',
});
const teacherMsgKey = resolveTermReportMessageStudentKey({
  schoolId: 'school-star',
  studentNo: '20250101',
  studentId: '2025101',
});
assert.equal(parentMsgKey, 'school-star::20250101');
assert.equal(teacherMsgKey, parentMsgKey);

const boyChild = {
  id: 'child-BS2024-20250101-0',
  classId: 'c_2025_1',
  name: '郑小磊',
  gender: 'male',
  schoolCode: 'BS2024',
  school: 'BS2024 实验学校',
  className: '2025级1班',
  studentNo: '20250101',
  fiveScores: { 德: 91, 智: 86, 体: 78, 美: 84, 劳: 93 },
};

const girlChild = {
  ...boyChild,
  id: 'child-BS2024-20250102-1',
  name: '林小满',
  gender: 'female',
  classId: 'c_2024_2',
  className: '2024级2班',
  studentNo: '20250102',
};

const normalizeHtml = html => html.replace(/<!--[\\s\\S]*?-->/g, '').replaceAll('<!-- -->', '').replaceAll('&quot;', '"');

// 3) 默认未定制配置下，家长端完整呈现通用版期末报告（含分年级封面、雷达图说明、高光无图隐藏、双端留言入口）
const boyHtml = renderToString(React.createElement(ParentTermReportView, { child: boyChild, onBack: noop }));
const boyText = normalizeHtml(boyHtml);
assert.ok(boyHtml.includes('data-stage="primary-lower"') && boyHtml.includes('data-gender="male"'), '男生 2025级1班应命中二年级男生封面');
assert.ok(boyText.includes(TERM_REPORT_PERIOD.label), '封面应展示当前学年学期文案');
for (const text of ['成长概览', '五育发展画像', '发展雷达图', '德育', '智育', '体育', '美育', '劳育', '学科学习', '成长印记', '高光时刻', '成长寄语', '老师眼中的你', '成长建议', '家校共育', '家长对我说', '我对自己说', '打字留言', '语音留言', '上传图片']) {
  assert.ok(boyText.includes(text), '家长端通用版期末报告缺少关键内容：' + text);
}
assert.equal((boyHtml.match(/tm-sr-highlight-item__media/g) ?? []).length, 2, '男生 3 条高光仅 2 条有真图，无图项不得显示默认占位图');

const girlHtml = renderToString(React.createElement(ParentTermReportView, { child: girlChild, onBack: noop }));
assert.ok(girlHtml.includes('data-stage="primary-middle"') && girlHtml.includes('data-gender="female"'), '女生 2024级2班应命中三年级女生封面');
assert.equal((girlHtml.match(/tm-sr-highlight-item__media/g) ?? []).length, 1, '女生 3 条高光仅 1 条有真图，无图项不得显示默认占位图');

// 4) 家长端填写并保存「家长对我说」「我对自己说」→ 家长端与教师端同步展示
saveTermReportMessage(parentMsgKey, TERM_REPORT_PERIOD.id, 'parent', '孩子这学期主动分担家务，继续加油！', new Date('2026-12-18T09:15:00Z'));
saveTermReportMessage(parentMsgKey, TERM_REPORT_PERIOD.id, 'student', '下学期我想学会蛙泳和骑车。', new Date('2026-12-18T09:20:00Z'));

const syncedEntry = readTermReportMessagesWithFallback([teacherMsgKey, '2025101'], TERM_REPORT_PERIOD.id);
assert.equal(syncedEntry.parentMessage, '孩子这学期主动分担家务，继续加油！');
assert.equal(syncedEntry.studentMessage, '下学期我想学会蛙泳和骑车。');

const parentSavedHtml = normalizeHtml(renderToString(React.createElement(ParentTermReportView, { child: boyChild, onBack: noop })));
assert.ok(parentSavedHtml.includes('孩子这学期主动分担家务，继续加油！'), '家长端保存后应展示家长留言正文');
assert.ok(parentSavedHtml.includes('下学期我想学会蛙泳和骑车。'), '家长端保存后应展示学生留言正文');
assert.ok(!parentSavedHtml.includes('留存'), '家长/学生留言保存后不应显示留存时间');
assert.ok(parentSavedHtml.includes('编辑家长对我说') && parentSavedHtml.includes('编辑我对自己说'), '家长端已填写后应保留编辑入口');

const teacherSpace = {
  id: 'school-star',
  title: '星河实验学校',
  type: 'school',
  schoolType: 'twelveYear',
  role: 'homeroomTeacher',
};
const teacherStudent = {
  id: '2025101',
  studentNo: '20250101',
  name: '郑小磊',
  gender: 'male',
  grade: '二年级',
  class: '2025级1班',
  score: 91,
  coins: 120,
  avatar: '',
};
const teacherClassInfo = {
  id: 'c_2025_1',
  name: '2025级1班',
  classCode: '20250001',
  gradeLevel: '二年级',
  studentCount: 40,
  tags: [],
};
const teacherSyncedHtml = renderToString(React.createElement(TermReportView, {
  student: teacherStudent,
  classInfo: teacherClassInfo,
  currentSpace: teacherSpace,
  onBack: noop,
}));
assert.ok(teacherSyncedHtml.includes('家长对我说') && teacherSyncedHtml.includes('孩子这学期主动分担家务，继续加油！'), '教师端普通版期末报告应同步收到家长留言');
assert.ok(teacherSyncedHtml.includes('我对自己说') && teacherSyncedHtml.includes('下学期我想学会蛙泳和骑车。'), '教师端普通版期末报告应同步收到学生留言');
assert.ok(!teacherSyncedHtml.includes('编辑家长对我说') && !teacherSyncedHtml.includes('编辑我对自己说'), '教师端对家长/学生留言保持只读展示，不误提供编辑按钮');

// 4b) 家长留言与学生留言支持语音录入、保留原始语音、修改语音转写文字及上传完整图片
saveTermReportMessage(
  parentMsgKey,
  TERM_REPORT_PERIOD.id,
  'parent',
  '原始识别文字：孩子这学期主动分担家务',
  new Date('2026-12-18T10:00:00Z'),
  {
    voice: { audioDataUrl: 'data:audio/webm;base64,QUFB', durationSeconds: 12, recordedAt: '2026-12-18 18:00' },
    images: ['data:image/jpeg;base64,/9j/PARENT_FULL_IMAGE'],
  },
);
saveTermReportMessage(
  parentMsgKey,
  TERM_REPORT_PERIOD.id,
  'student',
  '我想学会游泳并每天跳绳十下',
  new Date('2026-12-18T10:01:00Z'),
  {
    voice: { audioDataUrl: 'data:audio/webm;base64,QkJC', durationSeconds: 9, recordedAt: '2026-12-18 18:01' },
    images: ['data:image/jpeg;base64,/9j/STUDENT_FULL_IMAGE'],
  },
);
// 模拟用户在前端修改语音转文字后的保存（不丢失原始语音和已上传图片）
saveTermReportMessage(
  parentMsgKey,
  TERM_REPORT_PERIOD.id,
  'parent',
  '孩子这学期主动分担家务，还学会自己整理书桌，很棒！',
  new Date('2026-12-18T10:02:00Z'),
);

const parentVoiceHtml = normalizeHtml(renderToString(React.createElement(ParentTermReportView, { child: boyChild, onBack: noop })));
for (const expected of ['12"', '9"', '孩子这学期主动分担家务，还学会自己整理书桌，很棒！', '我想学会游泳并每天跳绳十下', 'data:image/jpeg;base64,/9j/PARENT_FULL_IMAGE', 'data:image/jpeg;base64,/9j/STUDENT_FULL_IMAGE']) {
  assert.ok(parentVoiceHtml.includes(expected), '家长端留言应展示语音播放条、编辑后文案与完整图片：' + expected);
}
assert.ok(parentVoiceHtml.includes('tm-rec-voice-btn'), '家长端语音留言应复用教师端同款语音播放条组件');
assert.ok(parentVoiceHtml.includes('object-contain') && !parentVoiceHtml.includes('aspect-square'), '家长端留言图片应完整展示而不是方形缩略图');
for (const noise of ['原始语音', '语音转写文字', '语音转文字（可编辑）', '留存']) {
  assert.ok(!parentVoiceHtml.includes(noise), '家长端语音留言不得展示冗余提示或留存时间：' + noise);
}

const teacherVoiceHtml = normalizeHtml(renderToString(React.createElement(TermReportView, {
  student: teacherStudent,
  classInfo: teacherClassInfo,
  currentSpace: teacherSpace,
  onBack: noop,
})));
for (const expected of ['12"', '9"', '孩子这学期主动分担家务，还学会自己整理书桌，很棒！', '我想学会游泳并每天跳绳十下', 'data:image/jpeg;base64,/9j/PARENT_FULL_IMAGE', 'data:image/jpeg;base64,/9j/STUDENT_FULL_IMAGE']) {
  assert.ok(teacherVoiceHtml.includes(expected), '教师端应同步展示家长/学生语音播放条、编辑后文案与完整图片：' + expected);
}
for (const noise of ['原始语音', '语音转写文字', '留存']) {
  assert.ok(!teacherVoiceHtml.includes(noise), '教师端查看留言不得展示冗余说明或留存时间：' + noise);
}
assert.ok(!teacherVoiceHtml.includes('编辑家长对我说') && !teacherVoiceHtml.includes('编辑我对自己说'), '教师端查看语音与图片留言仍保持只读');

// 5) 学校/教师修改期末报告配置（开启/关闭板块、改名、星云图、学科明细报告）并触发事件同步
let eventCount = 0;
const unsub = subscribeTermReportConfig('BS2024', () => { eventCount += 1; });
let nextConfig = createDefaultTermReportConfig('school');
nextConfig = toggleTermReportSection(nextConfig, 'parentMessage').next;
nextConfig = updateTermReportSectionName(nextConfig, 'parentMessage', '爸爸妈妈的话');
nextConfig = setTermReportFiveEducationChartStyle(nextConfig, 'nebula', 'school');
nextConfig = setTermReportSubjectDisplayMode(nextConfig, 'detailed_report', 'school').next;
saveTermReportConfig('school-star', nextConfig, 'school');
unsub();
assert.equal(eventCount, 1, '保存期末报告配置后应触发跨端事件订阅通知（BS2024 与 school-star 同源）');

const configuredParentHtml = renderToString(React.createElement(ParentTermReportView, { child: boyChild, onBack: noop }));
assert.ok(configuredParentHtml.includes('爸爸妈妈的话'), '家长端应同步配置中的自定义卡片名称');
assert.ok(!configuredParentHtml.includes('我对自己说'), '家长端应同步关闭未启用的我对自己说板块');
assert.ok(!configuredParentHtml.includes('高光时刻'), '家长端应同步关闭未启用的高光时刻板块');
assert.ok(configuredParentHtml.includes('data-growth-radiance-chart=""'), '家长端五育画像应跟随配置切换为成长星云图');
assert.ok(configuredParentHtml.includes('点击学科方块查看详细学科分析报告'), '家长端开启含学科明细报告后应允许点击查看学科详情');

const configuredTeacherHtml = renderToString(React.createElement(TermReportView, {
  student: teacherStudent,
  classInfo: teacherClassInfo,
  currentSpace: teacherSpace,
  onBack: noop,
}));
assert.ok(configuredTeacherHtml.includes('爸爸妈妈的话'), '教师端普通版期末报告也应同步自定义板块名称');
assert.ok(!configuredTeacherHtml.includes('我对自己说') && !configuredTeacherHtml.includes('高光时刻'), '教师端普通版应隐藏配置中已关闭的板块');
assert.ok(configuredTeacherHtml.includes('data-growth-radiance-chart=""'), '教师端普通版应跟随配置切换五育图形样式');

// 6) 家长端「报告」标签页列表与最新教师端列表对齐（按学期筛选、期末+双月报告、瓷感图标，隐藏教师专用初成像与待确认/家长未看徽标）
const parentReportsPageHtml = normalizeHtml(renderToString(React.createElement(ParentApp, {
  showPhoneShell: false,
  initialScreen: 'reports',
})));
const parentReportsPlainText = parentReportsPageHtml.replace(/<[^>]+>/g, '').replace(/\\s+/g, ' ');
for (const text of ['2026-2027上学期（本学期）', '共 3 份', '期末报告', '2026年11月30日 生成', '月度报告（2026年10月）', '2026年11月1日 生成', '月度报告（2026年9月）', '2026年10月1日 生成']) {
  assert.ok(parentReportsPlainText.includes(text), '家长端报告页列表缺少内容：' + text);
}
assert.ok(parentReportsPageHtml.includes('report-term-porcelain') && parentReportsPageHtml.includes('report-monthly-porcelain'), '家长端报告页应使用与教师端一致的瓷感手账本图标');
for (const forbiddenTeacherOnly of ['初成像', '待确认', '家长未看', '家长已看']) {
  assert.ok(!parentReportsPageHtml.includes(forbiddenTeacherOnly), '家长端报告列表不应展示教师视角内容：' + forbiddenTeacherOnly);
}

const pastTermOption = STUDENT_TERM_OPTIONS.find(item => !item.isCurrent);
assert.ok(pastTermOption, '应存在历史学期选项');
const emptyTermListHtml = normalizeHtml(renderToString(React.createElement(StudentGrowthReportSection, {
  spaceId: 'school-star',
  studentId: 'child-BS2024-20250101-0',
  studentName: '郑小磊',
  selectedTerm: pastTermOption.value,
  selectedTermOption: pastTermOption,
  termOptions: STUDENT_TERM_OPTIONS,
  onSelectedTermChange: noop,
  growthReports: [
    { id: 'm-1', title: '月度报告', date: '2026-10', generatedAt: '2026-11-01' },
  ],
  showVisibilityBadge: false,
  onViewTermReport: noop,
})));
assert.ok(emptyTermListHtml.includes('该学期暂无成长报告'), '切换到历史无报告学期应展示标准空状态提示');

console.log('✅ 家长端通用版期末报告闭环测试通过（报告列表对齐、分年级封面、雷达说明、无图高光、双端留言同步、配置实时联动）');
`;

const assetStubPlugin = {
  name: 'asset-stub',
  setup(buildApi) {
    buildApi.onLoad({ filter: /\.(png|jpe?g|gif|svg|webp|mp4|css)$/ }, args => ({
      contents: args.path.endsWith('.css') ? '' : `export default ${JSON.stringify(path.relative(projectRoot, args.path))};`,
      loader: 'js',
    }));
  },
};

const workDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'parent-term-report-test-')));
const bundlePath = path.join(workDir, 'harness-bundle.mjs');

try {
  await build({
    stdin: {
      contents: harnessSource,
      resolveDir: projectRoot,
      loader: 'js',
    },
    outfile: bundlePath,
    bundle: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    alias: { '@': projectRoot },
    plugins: [assetStubPlugin],
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
    logLevel: 'silent',
  });
  await import(pathToFileURL(bundlePath).href);
} finally {
  fs.rmSync(workDir, { recursive: true, force: true });
}
