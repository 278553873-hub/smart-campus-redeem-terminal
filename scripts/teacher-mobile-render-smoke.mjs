/**
 * 教师手机端页面渲染冒烟的执行体。
 *
 * 由 scripts/audit-teacher-mobile-render.mjs 打包后在 Node 里执行：
 * 先补齐浏览器环境桩，再把关键页面各渲染一遍，结果写进 argv 传入的结果文件。
 * 这里依赖应用源码里的 JSX / 样式 / 图片，所以不能直接用 node 运行本文件。
 */
import fs from 'node:fs';
import React from 'react';
import { renderToString } from 'react-dom/server.browser';

const noop = () => {};
const resultPath = process.argv[2];
const results = [];

const storage = () => ({ getItem: () => null, setItem: noop, removeItem: noop, clear: noop, key: () => null, length: 0 });
const elementStub = {
  style: {},
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  setAttribute: noop,
  removeAttribute: noop,
  appendChild: noop,
  removeChild: noop,
  addEventListener: noop,
  removeEventListener: noop,
};

const define = (name, value) => {
  try {
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
  } catch (error) {
    console.log('浏览器环境桩写入失败，已跳过：' + name);
  }
};

define('window', globalThis);
define('self', globalThis);
define('localStorage', storage());
define('sessionStorage', storage());
define('navigator', { userAgent: 'render-smoke', maxTouchPoints: 0, language: 'zh-CN' });
define('matchMedia', () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop, media: '' }));
define('requestAnimationFrame', callback => setTimeout(() => callback(Date.now()), 0));
define('cancelAnimationFrame', noop);
define('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
define('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
define('getComputedStyle', () => ({ getPropertyValue: () => '' }));
define('Image', class {});
define('Element', class {});
define('HTMLElement', class extends Element {});
define('customElements', { get: () => undefined, define: noop });
define('location', { href: 'http://localhost/', search: '', hash: '', pathname: '/' });
define('history', { replaceState: noop, pushState: noop });
define('dispatchEvent', () => true);
define('addEventListener', noop);
define('removeEventListener', noop);
define('CustomEvent', class { constructor(type) { this.type = type; } });
define('document', {
  documentElement: elementStub,
  body: elementStub,
  head: elementStub,
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => elementStub,
  addEventListener: noop,
  removeEventListener: noop,
  visibilityState: 'visible',
});

const writeResults = () => {
  fs.writeFileSync(resultPath, JSON.stringify(results));
};

// 服务端渲染会在动态文本之间插入 <!-- --> 占位注释，比对可见文案前先去掉。
const plainText = html => html.split('<!-- -->').join('');
const assertPageTabs = (html, label, item) => {
  const tabList = html.match(new RegExp(`<div(?=[^>]*role="tablist")(?=[^>]*aria-label="${label}")[^>]*>`));
  if (!tabList?.[0].includes('h-[var(--tm-selection-touch-height)]') || !tabList[0].includes('bg-[var(--tm-page-plain-header-bg)]')) {
    throw new Error(`${label}应使用统一的标题下方页签容器`);
  }
  const itemsStart = tabList.index + tabList[0].length;
  const items = html.slice(itemsStart, html.indexOf('</div>', itemsStart));
  const active = items.match(/<button(?=[^>]*role="tab")(?=[^>]*aria-selected="true")[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
  for (const expected of [
    item, 'items-center justify-center', 'text-[length:var(--tm-font-size-body)]',
    '[font-weight:var(--tm-font-weight-bold)]', 'w-[var(--tm-selection-underline-width)]', 'h-[var(--tm-selection-underline-height)]',
  ]) {
    if (!active.includes(expected)) throw new Error(`${label}选中页签缺少：${expected}`);
  }
};

const verifyFormActionBar = (html, label, type = 'button') => {
  const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
  const button = footer?.match(/<button\b[^>]*>[\s\S]*?<\/button>/)?.[0];
  if (!footer?.includes('bg-[var(--tm-bg-surface)]') || !footer.includes('tm-bottom-action-safe-area')) {
    throw new Error(label + '应使用覆盖底部安全区的白色底栏');
  }
  if (!button?.includes('h-[var(--tm-form-action-height)]') || !button.includes('type="' + type + '"') || !plainText(button).includes('>' + label + '</button>')) {
    throw new Error(label + '应使用统一高度的表单主按钮');
  }
};

const renderPage = async (name, load, props, verify, { minimumLength = 400 } = {}) => {
  try {
    const module = await load();
    const Component = module.default;
    if (!Component) throw new Error('页面模块没有默认导出组件');
    const html = renderToString(React.createElement(Component, props));
    if (!html || html.length < minimumLength) throw new Error('页面渲染结果为空');
    verify?.(html);
    results.push({ name, ok: true, htmlLength: html.length });
  } catch (error) {
    results.push({
      name,
      ok: false,
      message: error && error.message ? error.message : String(error),
      stack: error && error.stack ? String(error.stack) : '',
    });
  }
  writeResults();
};

for (const recordMode of [
  { activeTab: 'student', canRecordClass: false },
  { activeTab: 'student', canRecordClass: true },
  { activeTab: 'class', canRecordClass: true },
  { activeTab: 'class', canRecordClass: true, availableRecordScopes: ['class'] },
  { activeTab: 'student', canRecordClass: true, availableRecordScopes: ['student'] },
]) {
  for (const showFirstRecordGuide of [false, true]) {
    await renderPage('记录首页（' + recordMode.activeTab + '，班级权限' + recordMode.canRecordClass + '，范围' + (recordMode.availableRecordScopes ?? '默认') + '，引导' + showFirstRecordGuide + '）', () => import('../mobile-app/views/ClassRecordLogView'), {
      ...recordMode, showFirstRecordGuide, isMainView: true,
      onBack: noop, onTabChange: noop, onViewIndicators: noop,
    }, html => {
      const text = plainText(html);
      const hasMultipleScopes = recordMode.canRecordClass && (recordMode.availableRecordScopes?.length ?? 2) > 1;
      if (html.includes('aria-label="记录对象"') !== hasMultipleScopes) throw new Error('仅双对象展示切换入口');
      if (!hasMultipleScopes && />记录(?:学生|班级)</.test(html.split('data-record-submission-card')[0])) throw new Error('单对象不应展示替代标题');
      if (showFirstRecordGuide) {
        if (!text.includes('试试通过语音描述一下内容：')) throw new Error('初次记录应展示语音示例');
        if (!html.includes('teacher-record-onboarding-arrow')) throw new Error('空草稿应展示首次录入箭头');
        if (html.includes('data-record-event-card')) throw new Error('引导态不应同时展示历史识别结果');
      } else {
        if (!html.includes('data-record-submission-card') || !html.includes('data-record-event-card')) {
          throw new Error('记录列表应完整展示识别提交卡与拆分事件卡');
        }
        if (!text.includes('记录 1') || !text.includes('记录 2') || !/data-record-event-badge[^>]*>记录<\/span>/.test(html) || !html.includes('tm-numeral') || !text.includes('时间') || !text.includes('得分') || !html.includes('data-record-top-comment')) {
          throw new Error('记录列表应展示透光玻璃记录角标（单条显示“记录”、多条显示“记录 1/2”）、顶部主视觉区评语、可编辑时间、得分及原生数字分值');
        }
        if (recordMode.activeTab === 'student' && (!text.includes('求知') || !text.includes('乐创') || !text.includes('配图'))) {
          throw new Error('学生记录列表应展示单事件跨维度多指标（求知+乐创）与已传配图示例');
        }
      }
    });
  }
}

await renderPage('记录首页（识别中保留原文、失败恢复与未匹配对象）', () => import('../mobile-app/views/ClassRecordLogView'), {
  activeTab: 'student',
  isMainView: true,
  onBack: noop,
  onTabChange: noop,
  onViewIndicators: noop,
  logsState: [[
    {
      id: 'smoke_proc',
      type: 'voice',
      status: 'processing',
      time: '2026-12-02 10:00',
      content: '正在识别的课堂原始语音内容',
      audioDuration: '5s',
      scope: 'student',
    },
    {
      id: 'smoke_fail',
      type: 'text',
      status: 'failed',
      time: '2026-12-02 09:50',
      content: '杂音片段',
      errorMessage: '录音信息不足，请重新分析。',
      scope: 'student',
    },
    {
      id: 'smoke_unmatched',
      type: 'text',
      status: 'failed',
      failureKind: 'unmatched',
      time: '2026-12-02 09:40',
      content: '王小花放学主动把教室窗户关好。',
      scope: 'student',
    },
    {
      id: 'smoke_partial_success',
      type: 'voice',
      status: 'done',
      time: '2026-12-02 09:41',
      content: '林小宇主动整理讲台；王小花关窗户',
      scope: 'student',
      events: [
        {
          id: 'smoke_partial_e0',
          occurredDate: '2026-12-02',
          targets: [{ id: 'stu_1', name: '林小宇', className: '2026级1班' }],
          scores: [{ id: 'sc_1', label: '德育-劳动实践-班级值日', value: 2 }],
          aiSummary: '主动整理讲台，热心服务班级。',
          theme: 'positive',
        },
        {
          id: 'smoke_partial_e1_empty',
          occurredDate: '2026-12-02',
          targets: [],
          scores: [],
          aiSummary: '',
          theme: 'neutral',
        },
      ],
    },
    {
      id: 'smoke_incomplete',
      type: 'voice',
      status: 'failed',
      failureKind: 'incomplete',
      time: '2026-12-02 09:42',
      content: '今天三班的张三，呃那个什么……',
      errorMessage: '缺少评价对象或具体表现，请核对后重试',
      scope: 'student',
    },
  ], noop],
}, html => {
  const text = plainText(html);
  if (!text.includes('正在识别的课堂原始语音内容') || !text.includes('AI 正在识别并拆分记录')) {
    throw new Error('识别中状态应保留老师原文并展示识别提示');
  }
  if (!text.includes('识别未完成') || !text.includes('重试') || text.includes('手动补充')) {
    throw new Error('网络异常失败状态应复用统一报错卡展示「识别未完成」与「重试」入口，不再展示手动补充');
  }
  if (!text.includes('未识别到具体表现') || text.includes('编辑文案')) {
    throw new Error('语义不完整状态应复用统一报错卡展示「未识别到具体表现」与「重试」，不再外露编辑文案按钮');
  }
  if (!text.includes('未匹配到学生') || text.includes('事件 · 未匹配') || text.includes('选择学生') || text.includes('补录')) {
    throw new Error('未匹配学生应展示统一简洁标题「未匹配到学生」与「重试」按钮，不带事件前缀、不提供选学生按钮且不展示补录角标');
  }
  const unmatchedCardCount = html.split('data-record-unmatched-block').length - 1;
  if (!text.includes('主动整理讲台，热心服务班级。') || unmatchedCardCount !== 1) {
    throw new Error('只要有事件识别成功，整条录入即视为成功，不得在同一母卡内混出未匹配报错子卡');
  }
});

for (const scenario of [
  { scope: 'student', target: { id: 'student', name: '张三', className: '2025级1班' }, title: '记录学生', label: '学生', name: '张三(2025级1班)' },
  { scope: 'class', target: { id: 'class', name: '2025级1班' }, title: '记录班级', label: '班级', name: '2025级1班' },
  { scope: 'student', target: { id: 'group', name: '阳光组', className: '2025级1班', group: { classId: 'class', planId: 'plan', planName: '数学分组', memberIds: ['student'], members: [{ id: 'student', name: '张三' }] } }, title: '评价小组', label: '小组', name: '阳光组（2025级1班）', plan: '数学分组', studentLabel: '学生', studentSummary: '组员（1/1）' },
]) {
  await renderPage('记录首页（' + scenario.title + '）', () => import('../mobile-app/views/ClassRecordLogView'), {
    activeTab: scenario.scope, canRecordClass: true, isMainView: true, onBack: noop, onTabChange: noop, onViewIndicators: noop,
    logsState: [[{
      id: 'smoke-target-kind', scope: scenario.scope, type: 'text', status: 'done', time: '2026-12-04 09:30', content: '积极参与',
      events: [{ id: 'event', occurredDate: '2026-12-04', targets: [scenario.target], scores: [], aiSummary: '积极参与', theme: 'neutral' }],
    }], noop],
  }, html => {
    const output = plainText(html);
    if (!html.includes('>' + scenario.label + '</span>') || !output.includes(scenario.name) || (scenario.plan && !output.includes(scenario.plan))) {
      throw new Error('对象字段应按实际对象展示文案、名称和方案');
    }
    if (output.includes('记录 1') || !/data-record-event-badge[^>]*>记录<\/span>/.test(html)) {
      throw new Error('单条记录卡片角标只显示“记录”，不带序号');
    }
    if (scenario.studentLabel && (!html.includes('>' + scenario.studentLabel + '</span>') || !output.includes(scenario.studentSummary) || output.includes('张三'))) {
      throw new Error('评价小组的学生行应收拢展示组员（已选/总数），不直接展开具体学生姓名');
    }
  });
}

await renderPage('记录首页（有草稿时隐藏引导箭头）', () => import('../mobile-app/views/ClassRecordLogView'), {
  activeTab: 'student', isMainView: true, showFirstRecordGuide: true, showFirstRecordGuideArrow: false,
  onBack: noop, onTabChange: noop, onViewIndicators: noop,
}, html => {
  if (html.includes('teacher-record-onboarding-arrow') || !plainText(html).includes('试试通过语音描述一下内容：')) {
    throw new Error('有草稿时应隐藏箭头并保留首次录入示例');
  }
});

const { RECORD_DEMO_STUDENT_POOL } = await import('../mobile-app/domain/teacherRecordLogModel');
await renderPage('替换学生弹窗（方案 A · AI Top10 匹配度）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentSwapSheet')).RecordStudentSwapContent,
}), {
  swapTarget: { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
  existingTargets: [
    { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
    { id: 'stu_zzt', name: '张子彤', className: '小2025级2班' },
  ],
  candidates: RECORD_DEMO_STUDENT_POOL,
  initialTab: 'ai',
  onClose: noop,
  onSelect: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('替换学生') || !output.includes('AI 推荐') || !output.includes('按班级选') || !output.includes('data-sliding-indicator')) {
    throw new Error('替换学生弹窗应展示标题与丝滑滑块「AI 推荐 / 按班级选」双页签');
  }
  if (!output.includes('已添加') || !html.includes('data-swap-action-btn') || !output.includes('匹配度')) {
    throw new Error('替换学生弹窗应展示匹配度标签、轻量化图标替换按钮及统一「已添加」状态');
  }
  if (!output.includes('data-match-level="high"') || (!output.includes('data-match-level="medium"') && !output.includes('data-match-level="low"'))) {
    throw new Error('AI 推荐匹配度标签应按学评报表规范区分高中低颜色等级');
  }
  const percentMatches = output.match(/class="tm-numeral font-bold">\d{2}%</g) ?? [];
  if (percentMatches.length !== 10 || /\d+\.\d+%/.test(output)) {
    throw new Error('AI 推荐匹配度应为 10 条整数百分数且不含小数');
  }
});
await renderPage('替换班级弹窗（AI 推荐）', async () => ({
  default: (await import('../mobile-app/components/record/RecordClassSwapSheet')).RecordClassSwapContent,
}), {
  swapTarget: { id: 'c_2025_1', name: '2025级1班' },
  existingTargets: [
    { id: 'c_2025_1', name: '2025级1班' },
    { id: 'c_2025_2', name: '2025级2班' },
  ],
  candidates: [
    { id: 'c_2025_1', name: '2025级1班' },
    { id: 'c_2025_2', name: '2025级2班' },
    { id: 'c_2025_3', name: '2025级3班' },
    { id: 'c_2024_1', name: '2024级1班' },
    { id: 'c_2023_1', name: '2023级1班' },
  ],
  initialTab: 'ai',
  onClose: noop,
  onSelect: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('替换班级') || !output.includes('AI 推荐') || !output.includes('按年级选') || !output.includes('已添加') || !output.includes('匹配度')) {
    throw new Error('替换班级弹窗（AI 推荐）应展示双页签、匹配度标签及已添加状态');
  }
});
await renderPage('替换班级弹窗（按年级选左右分栏）', async () => ({
  default: (await import('../mobile-app/components/record/RecordClassSwapSheet')).RecordClassSwapContent,
}), {
  swapTarget: { id: 'c_2025_1', name: '2025级1班' },
  existingTargets: [{ id: 'c_2025_1', name: '2025级1班' }],
  candidates: [
    { id: 'c_2025_1', name: '2025级1班' },
    { id: 'c_2025_2', name: '2025级2班' },
    { id: 'c_2024_1', name: '2024级1班' },
  ],
  initialTab: 'grade',
  onClose: noop,
  onSelect: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('替换班级') || !output.includes('二年级') || !output.includes('三年级') || !output.includes('2025级2班')) {
    throw new Error('替换班级弹窗（按年级选）应展示左侧年级导航与右侧班级列表');
  }
});
await renderPage('替换学生弹窗（方案 A · 搜索空态）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentSwapSheet')).RecordStudentSwapContent,
}), {
  swapTarget: { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
  existingTargets: [{ id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' }],
  candidates: RECORD_DEMO_STUDENT_POOL,
  initialQuery: '不存在的学生姓名',
  onClose: noop,
  onSelect: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('无匹配结果') || !output.includes('按班级查找')) {
    throw new Error('搜索无结果时应展示「无匹配结果」及独立的「按班级查找」按钮');
  }
});
await renderPage('替换学生弹窗（方案 A · 按班级选统一列表）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentSwapSheet')).RecordStudentSwapContent,
}), {
  swapTarget: { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
  existingTargets: [
    { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
    { id: 'stu_zzt', name: '张子彤', className: '小2025级2班' },
  ],
  candidates: RECORD_DEMO_STUDENT_POOL,
  initialTab: 'class',
  onClose: noop,
  onSelect: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('小2025级2班') || !output.includes('已添加') || !html.includes('data-swap-action-btn')) {
    throw new Error('按班级选视图应默认定位当前班级并以统一长条列表展示替换与「已添加」状态');
  }
});
await renderPage('替换学生弹窗（方案 A · 按班级选浮动级联展开）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentSwapSheet')).RecordStudentSwapContent,
}), {
  swapTarget: { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
  existingTargets: [
    { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
  ],
  candidates: RECORD_DEMO_STUDENT_POOL,
  initialTab: 'class',
  initialCascadeOpen: true,
  onClose: noop,
  onSelect: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('data-swap-class-cascade') || !output.includes('二年级') || !output.includes('收起筛选')) {
    throw new Error('按班级选展开时应通过公共浮动遮罩层渲染年级班级级联选择器');
  }
});
const multiStudentDemoList = RECORD_DEMO_STUDENT_POOL.filter((_, index) => index % 2 === 0).slice(0, 8);
await renderPage('多人完整学生名单弹窗（查看全部与行内操作）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentListSheet')).RecordStudentListContent,
}), {
  students: multiStudentDemoList,
  candidates: RECORD_DEMO_STUDENT_POOL,
  onClose: noop,
  onSwapStudent: noop,
  onAddStudents: noop,
  onRemoveStudent: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('全部学生（8）') || !output.includes('data-student-list-row') || !output.includes('data-student-list-swap-icon') || !output.includes('追加学生')) {
    throw new Error('多人完整学生名单弹窗应展示全员人数、名单行、轻量替换图标及底部追加学生按钮');
  }
  if (!output.includes('搜索学生姓名')) {
    throw new Error('超过 6 人时多人完整名单应提供名单内姓名搜索框');
  }
});
await renderPage('多人完整学生名单弹窗（同弹窗切入替换学生视图）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentListSheet')).RecordStudentListContent,
}), {
  students: multiStudentDemoList,
  candidates: RECORD_DEMO_STUDENT_POOL,
  initialSwapTarget: multiStudentDemoList[0],
  onClose: noop,
  onSwapStudent: noop,
  onAddStudents: noop,
  onRemoveStudent: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('返回全部学生') || !output.includes('替换学生') || !output.includes('AI 推荐') || !output.includes('按班级选')) {
    throw new Error('多人名单点选替换时应在同弹窗切入替换学生视图并提供返回箭头');
  }
});
await renderPage('多人完整学生名单弹窗（同弹窗切入追加学生视图）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentListSheet')).RecordStudentListContent,
}), {
  students: multiStudentDemoList,
  candidates: RECORD_DEMO_STUDENT_POOL,
  initialMode: 'add',
  onClose: noop,
  onSwapStudent: noop,
  onAddStudents: noop,
  onRemoveStudent: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('返回全部学生') || !output.includes('追加学生') || !output.includes('已添加') || !html.includes('data-add-student-check')) {
    throw new Error('多人名单点选追加时应在同弹窗切入追加学生视图并展示多选防重');
  }
});
await renderPage('独立追加学生弹窗（方案 B · 搜姓名与按班级多选）', async () => ({
  default: (await import('../mobile-app/components/record/RecordStudentAddSheet')).RecordStudentAddContent,
}), {
  existingTargets: [
    { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
  ],
  candidates: RECORD_DEMO_STUDENT_POOL,
  onClose: noop,
  onConfirm: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('追加学生') || !output.includes('搜索学生姓名') || !output.includes('已添加') || !output.includes('取消') || !output.includes('确定')) {
    throw new Error('独立追加学生弹窗应展示标题、姓名搜索、防重状态及底部 1:1 取消/确定按钮');
  }
});
await renderPage('子记录更多操作抽屉（小组记录仅追加小组 + 追加指标 + 删除记录）', async () => ({
  default: (await import('../mobile-app/components/record/RecordActionSheets')).RecordEventActionContent,
}), {
  scope: 'student',
  isGroupEvent: true,
  onClose: noop,
  onAddGroups: noop,
  onAddStudents: noop,
  onAddIndicator: noop,
  onDeleteEvent: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('追加小组') || !output.includes('追加指标') || !output.includes('删除记录')) {
    throw new Error('小组子记录更多操作抽屉应展示追加小组、追加指标及独立删除记录按钮');
  }
  if (output.includes('追加学生')) {
    throw new Error('小组子记录更多操作抽屉不应允许追加组外学生');
  }
  if (output.includes('补充事件图片') || output.includes('修改描述重分析') || output.includes('重新分析')) {
    throw new Error('子记录更多操作抽屉不应包含补图或重分析入口');
  }
});
await renderPage('子记录更多操作抽屉（学生记录追加学生 + 追加指标 + 删除记录）', async () => ({
  default: (await import('../mobile-app/components/record/RecordActionSheets')).RecordEventActionContent,
}), {
  scope: 'student',
  isGroupEvent: false,
  onClose: noop,
  onAddStudents: noop,
  onAddIndicator: noop,
  onDeleteEvent: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('追加学生') || !output.includes('追加指标') || !output.includes('删除记录')) {
    throw new Error('学生子记录更多操作抽屉应展示追加学生、追加指标及独立删除记录按钮');
  }
});
await renderPage('班级子记录更多操作抽屉（追加班级 + 追加指标 + 删除记录）', async () => ({
  default: (await import('../mobile-app/components/record/RecordActionSheets')).RecordEventActionContent,
}), {
  scope: 'class',
  onClose: noop,
  onAddClasses: noop,
  onAddIndicator: noop,
  onDeleteEvent: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('追加班级') || !output.includes('追加指标') || !output.includes('删除记录')) {
    throw new Error('班级子记录更多操作抽屉应展示追加班级、追加指标与删除记录');
  }
});
await renderPage('单条指标修改弹窗（支持 0 分与小数自由输入）', async () => ({
  default: (await import('../mobile-app/components/record/RecordActionSheets')).RecordScoreEditContent,
}), {
  mode: 'edit',
  scope: 'student',
  scores: [
    { id: 'sc_1', label: '求知-独立思考-勇于创新', value: 0.5 },
    { id: 'sc_2', label: '乐创-科技实践-实验探究', value: 0 },
  ],
  focusScoreIndex: 0,
  onClose: noop,
  onSave: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('修改指标') || !html.includes('data-cascade-layout="proportional"') || !output.includes('加分') || !output.includes('扣分') || !html.includes('data-score-decimal-input') || !html.includes('value="0.5"') || !output.includes('取消') || !output.includes('确定')) {
    throw new Error('修改指标弹窗应展示非等宽级联、加扣分切换、自由小数步进输入及取消/确定按钮');
  }
  if (output.includes('>删除<')) {
    throw new Error('修改指标弹窗不应再内置删除按钮（已统一收拢至卡片指标行内移除）');
  }
  if (output.includes('data-score-live-preview')) {
    throw new Error('修改指标弹窗不应保留顶部冗余结果预览条');
  }
});
await renderPage('单条指标追加弹窗（去重聚焦）', async () => ({
  default: (await import('../mobile-app/components/record/RecordActionSheets')).RecordScoreEditContent,
}), {
  mode: 'add',
  scope: 'student',
  scores: [{ id: 'sc_1', label: '求知-独立思考-勇于创新', value: 1 }],
  onClose: noop,
  onSave: noop,
}, html => {
  const output = plainText(html);
  if (!output.includes('追加指标') || !output.includes('取消') || !output.includes('确定') || output.includes('添加另一条评价指标')) {
    throw new Error('追加指标弹窗应聚焦单条新增且采用统一取消/确定按钮');
  }
});

const inputBarProps = {
  showKeyboard: false, showTabBar: true, inputText: '', hasSelectionTarget: true,
  emptySelectionPrompt: '请选择学生', isMultiSelectMode: false, selectedTargetCount: 0, selectedTargetUnit: '人',
  voicePressState: 'idle', onCloseKeyboard: noop, onCameraClick: noop, onVoicePointerDown: noop,
  onKeyboardClick: noop, onVoiceKeyboardActivate: noop,
};
const recordDraftPhotos = Array.from({ length: 8 }, (_, index) => ({ id: String(index), url: '/record-photo.jpg' }));
for (const scenario of [
  { label: '玻璃待录音', props: {}, text: '按住说话' },
  { label: '无底部导航', props: { showTabBar: false }, text: '按住说话' },
  { label: '录音中', props: { voicePressState: 'listening' }, text: '松手发送，上移取消' },
  { label: '取消录音', props: { voicePressState: 'canceling' }, text: '松开取消' },
  { label: '未选择对象', props: { hasSelectionTarget: false, isMultiSelectMode: true }, text: '请选择学生' },
  { label: '多选对象', props: { isMultiSelectMode: true, selectedTargetCount: 12 }, text: '按住说话 · 12人' },
  { label: '键盘空内容', props: { showKeyboard: true }, text: '请输入' },
  { label: '键盘草稿', props: { showKeyboard: true, inputText: '全班同学积极参与劳动。' }, text: '全班同学积极参与劳动。' },
  { label: '有照片时悬浮在底部导航上方', props: { attachments: recordDraftPhotos, onRemoveAttachment: noop }, text: '按住说话' },
  { label: '无底部导航的照片面板', props: { showTabBar: false, showKeyboard: true, attachments: recordDraftPhotos, onRemoveAttachment: noop }, text: '输入内容或直接发送...' },
]) {
  await renderPage('悬浮录入条（' + scenario.label + '）', () => import('../mobile-app/components/TeacherRecordInputBar'), {
    ...inputBarProps, ...scenario.props,
  }, html => {
    if (!plainText(html).includes(scenario.text)) throw new Error('录入状态文案缺失：' + scenario.text);
    if (scenario.props.hasSelectionTarget === false && (html.match(/disabled=""/g) ?? []).length !== 2) throw new Error('没有选择对象时禁用拍照与语音提交，允许保留文字草稿');
    if (scenario.props.showKeyboard && !html.includes((scenario.props.inputText || scenario.props.attachments?.length) ? 'aria-label="发送记录"' : 'aria-label="切换到语音输入"')) throw new Error('文字形态应按草稿内容提供发送或语音入口');
    if (!html.includes('data-placement="floating"')) throw new Error('单行与多图录入条均应保持悬浮定位避免列表跳动');
    if (!html.includes(scenario.props.showTabBar === false ? 'bottom-4' : 'bottom-[82px]')) throw new Error('录入条应位于对应的悬浮高度');
    if (scenario.props.attachments?.length) {
      if (!html.includes('data-has-photos="true"') || !html.includes('mobile-input-composer__attachments-wrap') || !html.includes('预览待发送照片 8') || !html.includes('aria-label="拍照记录"') || html.includes('aria-label="继续添加照片"')) {
        throw new Error('有照片时应以一体化液态玻璃卡片展示大缩略图并保留底部相机入口、不展示队尾加号格');
      }
      if (scenario.props.showKeyboard && !scenario.props.inputText && !html.includes('aria-label="切换到语音输入"')) {
        throw new Error('有照片且文字为空时应保留语音切换入口');
      }
    } else if (html.includes('mobile-input-composer__attachments-wrap')) {
      throw new Error('无照片时应展示单行全胶囊悬浮录入条');
    }
  });
}
for (const scenario of [
  { mode: 'text', ids: ['record-student'], names: '演示学生' },
  { mode: 'voice', ids: ['record-student'], names: '演示学生' },
  { mode: 'camera', ids: ['record-student'], names: '演示学生' },
  { mode: 'camera', ids: [], names: '' },
]) {
  await renderPage('全屏录入（' + scenario.mode + '，已选' + scenario.ids.length + '人）', () => import('../mobile-app/views/RecordInputView'), {
    initialMode: scenario.mode, initialStudentIds: scenario.ids, studentNameList: scenario.names,
    onClose: noop, onAnalysisComplete: noop,
  }, html => {
    const text = plainText(html);
    const expected = scenario.mode === 'camera' ? '轻触拍照' : scenario.mode === 'text' ? '发送识别' : '按住 说话';
    if (!text.includes(expected)) throw new Error('录入模式缺少对应操作：' + expected);
    if (scenario.mode === 'camera' && scenario.ids.length === 0 && text.includes('未选择学生')) throw new Error('拍照无预选学生时不应显示占位姓名');
  });
}
for (const mode of ['voice', 'text']) {
  await renderPage('班级全屏录入（' + mode + '）', () => import('../mobile-app/views/RecordInputView'), {
    scope: 'class', initialMode: mode, initialStudentIds: [], studentNameList: '',
    onClose: noop, onAnalysisComplete: noop,
  }, html => {
    if (!plainText(html).includes('记录班级') || plainText(html).includes('未选择学生')) throw new Error('班级录入不得出现学生选择提示');
  });
}

const demoStudents = Array.from({ length: 6 }, (_, index) => ({
  id: 'render-smoke-student-' + (index + 1),
  name: '演示学生' + (index + 1),
  gender: index % 2 === 0 ? '男' : '女',
  grade: '三年级',
  class: '三年级1班',
  status: 'active',
  campusCoin: 120 - index * 5,
}));

const { createDemoCoinLedger } = await import('../mobile-app/data/campusCoinLedger');
const { expandCoinLedgerForStudent, expandCoinLedgerRefundsForStudent, applyCoinLedgerPatch, revokeCoinLedgerEntry, EMPTY_COIN_LEDGER_PATCH } = await import('../mobile-app/domain/campusCoinLedger');
const { DEFAULT_COIN_ISSUANCE_CONFIG, GET_MOCK_CAMPUS_COIN_DETAIL } = await import('../mobile-app/constants');

// 用真实演示流水渲染，才能覆盖到列表、批次、撤回等分支，而不只是空状态。
const ledgerEntries = createDemoCoinLedger({
  classId: 'render-smoke-class',
  students: demoStudents,
  operator: '演示老师',
  today: new Date(),
});

await renderPage('教师端首页（默认页面）', () => import('../mobile-app/App'), {});

const { teacherAppFeatures, resolveTeacherAppRecordScopes } = await import('../mobile-app/config/teacherAppFeatures');
const { TEACHER_SPACE_OPTIONS } = await import('../mobile-app/data/teacherSpaces');
const { filterAirecDevices, getAirecProgress } = await import('../mobile-app/domain/airecSync');
const { airecDemoAdapter } = await import('../mobile-app/services/airecDemoAdapter');
const { default: AirecDeviceConnectionCard } = await import('../mobile-app/components/airec/AirecDeviceConnectionCard');
const { default: AirecDeviceStatus } = await import('../mobile-app/components/AirecDeviceStatus');

const airecDevice = { id: 'airec-sn-001', name: 'AIREC_001' };
const airecManifest = airecDemoAdapter.manifest(airecDevice.id);
const airecBaseState = {
  connection: 'connected', device: airecDevice, devices: [], discovery: 'idle',
  knownDevices: [{ ...airecDevice, lastConnectedAt: '2026-11-05T00:00:00Z' }],
  manifest: airecManifest, local: [], cloud: [], stage: 'idle',
  networkOnline: true, message: '', error: '', newlySaved: 0,
};
const airecController = state => ({
  state, progress: getAirecProgress(state.manifest, state.local, state.cloud),
  scan: noop, connect: noop, sync: noop, disconnect: noop, pause: noop, stopDiscovery: noop,
});
for (const scenario of [
  { name: '从未添加', state: { knownDevices: [], device: null, connection: 'disconnected', manifest: [] }, label: '未添加' },
  { name: '连接且无任务', state: { manifest: [] }, label: '已连接' },
  { name: '连接且已同步', state: { cloud: airecManifest, stage: 'complete' }, label: '已连接' },
  { name: '接收阶段', state: { stage: 'receiving', local: airecManifest.slice(0, 4) }, label: '同步 0%', progress: 0 },
  { name: '上云阶段', state: { stage: 'uploading', local: airecManifest, cloud: airecManifest.slice(0, 6) }, label: '同步 60%', progress: 60 },
  { name: '历史设备未连接', state: { connection: 'disconnected', device: null, manifest: [] }, label: '未连接' },
  { name: '配对完成前保持未连接', state: { connection: 'connecting' }, label: '未连接' },
]) {
  await renderPage('顶部设备状态（' + scenario.name + '）', async () => ({ default: AirecDeviceStatus }), {
    controller: airecController({ ...airecBaseState, ...scenario.state }),
  }, html => {
    if (!plainText(html).includes(scenario.label)) throw new Error('缺少对应设备状态');
    if (html.includes('<button') || html.includes('打开我的设备')) throw new Error('顶部状态仅作展示，不能作为入口');
    if (scenario.progress !== undefined && (!html.includes('role="progressbar"') || !html.includes('aria-valuenow="' + scenario.progress + '"') || !html.includes('stroke-dashoffset="' + (100 - scenario.progress) + '"'))) throw new Error('环形进度需与真实完成量一致');
    if (scenario.progress === undefined && html.includes('role="progressbar"')) throw new Error('空闲和未连接不能显示虚假同步进度');
  });
}
const airecHistory = [
  { id: 'airec-sn-002', name: 'AIREC_002', lastConnectedAt: '2026-11-06T00:00:00Z' },
  { ...airecDevice, lastConnectedAt: '2026-11-05T00:00:00Z' },
];
for (const scenario of [
  { name: '空设备列表', state: { knownDevices: [], device: null, manifest: [], connection: 'disconnected' }, expected: ['还没有添加设备', '添加设备'] },
  { name: '已连接置顶并保留全部历史', state: { knownDevices: airecHistory }, expected: ['AIREC_001', 'AIREC_002', '已连接'] },
  { name: '离开设备页后仍展示同步', state: { knownDevices: airecHistory, stage: 'uploading', local: airecManifest, cloud: airecManifest.slice(0, 9) }, expected: ['同步中(9/10)'] },
]) {
  await renderPage('蓝牙设备子页面（' + scenario.name + '）', () => import('../mobile-app/views/AirecDevicesView'), {
    controller: airecController({ ...airecBaseState, ...scenario.state }), onAddDevice: noop,
  }, html => {
    for (const expected of scenario.expected) if (!plainText(html).includes(expected)) throw new Error('设备页缺少：' + expected);
    if (!html.includes('<footer') || !html.includes('添加设备')) throw new Error('设备列表须有底部添加按钮');
    const footer = html.split('<footer')[1]?.split('</footer>')[0] ?? '';
    if (/<p(?:\s|>)/.test(footer) || footer.includes('disabled=')) throw new Error('添加设备按钮始终可用，按钮上方不显示等待或限制提示');
    if (!html.includes('<img') || html.includes('录音与同步') || html.includes('role="dialog"')) throw new Error('设备列表保留插图及状态，不提供同步详情弹窗');
    if (html.includes('role="progressbar"') !== (scenario.state.stage === 'uploading')) throw new Error('同步状态应在设备卡内显示真实进度条');
    if (scenario.state.knownDevices.length > 0 && html.indexOf('data-device-id="airec-sn-001"') > html.indexOf('data-device-id="airec-sn-002"')) throw new Error('当前连接设备未置顶');
  });
}
for (const scenario of [
  { name: '涟漪扫描', state: { discovery: 'scanning', device: null, connection: 'disconnected', devices: [] }, expected: ['附近的设备', 'is-scanning', 'airec-scan-ring-three'] },
  { name: '扫描结果仅AIREC', state: { discovery: 'ready', devices: filterAirecDevices(airecDemoAdapter.discover()) }, expected: ['AIREC_001', 'AIREC_002', '重新扫描'] },
  { name: '无结果可恢复', state: { discovery: 'ready', device: null, connection: 'disconnected', devices: [] }, expected: ['暂未找到设备', '重新扫描'] },
  { name: '连接中防止重复点击', state: { discovery: 'idle', connection: 'connecting', devices: filterAirecDevices(airecDemoAdapter.discover()) }, expected: ['正在连接麦克风', 'disabled=""'] },
]) {
  await renderPage('添加设备子页面（' + scenario.name + '）', () => import('../mobile-app/views/AirecAddDeviceView'), {
    controller: airecController({ ...airecBaseState, ...scenario.state }), onConnected: noop,
  }, html => {
    for (const expected of scenario.expected) if (!plainText(html).includes(expected)) throw new Error('添加页缺少：' + expected);
    if (!html.includes('<img')) throw new Error('未接入生成的麦克风插图');
    if (html.includes('附近的 AIREC') || html.includes('>扫描中<')) throw new Error('扫描页应精简标题及重复扫描文字');
    if (html.includes('蓝牙耳机') || html.includes('办公室音箱')) throw new Error('不能展示非 AIREC 设备');
    if (scenario.state.discovery !== 'scanning' && html.includes('is-scanning')) throw new Error('扫描结束后必须停止扫描动效');
    if (scenario.state.discovery === 'scanning' && (html.match(/vector-effect="non-scaling-stroke"/g) ?? []).length !== 3) throw new Error('三层涟漪须保持固定细描边');
  });
}
for (const scenario of [
  { name: '无任务绿点已连接', state: { manifest: [] }, expected: '已连接', readonly: true, dot: '--tm-status-positive' },
  { name: '同步完成绿点已连接', state: { stage: 'complete', cloud: airecManifest }, expected: '已连接', readonly: true, dot: '--tm-status-positive' },
  { name: '连接后不展示手动开始', state: {}, expected: '已连接', readonly: true, dot: '--tm-status-positive' },
  { name: '接收中0条对应零进度', state: { stage: 'receiving', local: airecManifest.slice(0, 4) }, expected: '同步中(0/10)', percent: 0, readonly: true, dot: '--tm-brand-secondary' },
  { name: '已接收完但尚未保存对应零进度', state: { stage: 'uploading', local: airecManifest }, expected: '同步中(0/10)', percent: 0, readonly: true, dot: '--tm-brand-secondary' },
  { name: '保存6条对应百分之六十', state: { stage: 'uploading', local: airecManifest, cloud: airecManifest.slice(0, 6) }, expected: '同步中(6/10)', percent: 60, readonly: true, dot: '--tm-brand-secondary' },
  { name: '百分之百保留收尾进度', state: { stage: 'uploading', local: airecManifest, cloud: airecManifest }, expected: '同步中(10/10)', percent: 100, readonly: true, dot: '--tm-brand-secondary' },
  { name: '等待联网自动恢复', state: { stage: 'waiting-network', networkOnline: false, local: airecManifest }, expected: '等待联网', readonly: true },
  { name: '同步失败提供重试', state: { stage: 'error' }, expected: '重试' },
  { name: '连接中箭头替换为加载', state: { connection: 'connecting' }, expected: '连接中', disabled: true, connecting: true },
  { name: '断线只提供连接', state: { connection: 'disconnected', stage: 'paused' }, expected: '未连接', arrow: true },
]) {
  await renderPage('极速版设备状态卡（' + scenario.name + '）', async () => ({ default: AirecDeviceConnectionCard }), {
    device: airecBaseState.knownDevices[0], controller: airecController({ ...airecBaseState, ...scenario.state }),
  }, html => {
    if (!plainText(html).includes(scenario.expected)) throw new Error('设备卡缺少状态或原位操作：' + scenario.expected);
    if (['已同步', '无同步任务', '查看同步', '段待同步', '开始同步', '暂停'].some(text => plainText(html).includes(text))) throw new Error('设备卡不展示多余的提示、手动开始或暂停操作');
    if (html.includes('lucide-chevron-right') !== Boolean(scenario.arrow)) throw new Error('只有未连接设备提供连接箭头');
    if (html.includes('animate-spin') !== Boolean(scenario.connecting)) throw new Error('连接中须在原箭头位置显示旋转加载');
    if (scenario.readonly && html.includes('<button')) throw new Error('已连接或自动同步状态卡只作展示');
    if (scenario.dot && (!html.includes('airec-status-dot') || !html.includes(scenario.dot) || !html.includes('is-breathing'))) throw new Error('连接与同步须展示相应颜色的呼吸小点');
    if (html.includes('disabled=""') !== Boolean(scenario.disabled)) throw new Error('原位操作可用状态与恢复条件不一致');
    if (scenario.percent !== undefined && (!html.includes('role="progressbar"') || !html.includes('aria-valuenow="' + scenario.percent + '"') || !html.includes('scaleX(' + scenario.percent / 100 + ')'))) throw new Error('进度条和读屏数值必须反映真实总体进度');
    if (scenario.percent === 0 && !html.includes('data-empty="true"')) throw new Error('零进度应立即清空，不残留前一任务进度');
    if (scenario.percent === undefined && html.includes('role="progressbar"')) throw new Error('非同步状态不展示虚假进度');
  }, { minimumLength: 100 });
}
for (const state of [
  { ...airecBaseState, connection: 'disconnected', device: null, manifest: [] },
  airecBaseState,
  { ...airecBaseState, stage: 'receiving', local: airecManifest.slice(0, 4) },
]) {
  const starSpace = TEACHER_SPACE_OPTIONS.find(space => space.id === 'school-star');
  const qingheSpace = TEACHER_SPACE_OPTIONS.find(space => space.id === 'school-qinghe');
  const liteScopes = resolveTeacherAppRecordScopes('lite', starSpace);
  await renderPage('极速版班级记录（首版隐藏设备状态，' + state.stage + '，' + state.connection + '）', () => import('../mobile-app/views/ClassRecordLogView'), {
    activeTab: 'class', availableRecordScopes: liteScopes, canRecordClass: true,
    isMainView: true, onBack: noop, onTabChange: noop, onViewIndicators: noop,
  }, html => {
    if (liteScopes.join(',') !== 'class' || resolveTeacherAppRecordScopes('lite', qingheSpace).length !== 0) throw new Error('极速版须仅开放已有班级权限');
    if (resolveTeacherAppRecordScopes('full', starSpace).join(',') !== 'student,class') throw new Error('完整版评价范围不应受到影响');
    if (html.includes('aria-label="记录对象"')) throw new Error('极速版不应提供学生评价切换');
    if (html.includes('aria-label="蓝牙麦克风：') || html.includes('录音同步总体进度')) throw new Error('第一版记录页不展示设备状态及同步进度环');
    const tools = html.split('aria-label="记录工具"')[1]?.split('</div>')[0] ?? '';
    if (!tools.includes('查看班级指标')) throw new Error('记录页保留指标入口');
  });
}
for (const edition of ['full', 'lite']) {
  await renderPage('教师端登录（' + edition + '）', () => import('../mobile-app/App'), { edition }, html => {
    if (html.includes('>一键登录<') !== teacherAppFeatures[edition].wechatLogin) throw new Error('微信登录入口不符合版本范围');
    if (!html.includes('手机号登录/注册')) throw new Error('须保留手机号登录');
    const capsuleInset = teacherAppFeatures[edition].miniProgramCapsule ? 112 : 0;
    if (!html.includes('--mini-program-capsule-right-inset:' + capsuleInset + 'px')) throw new Error('小程序胶囊空间不符合版本范围');
  });
}
for (const deviceType of ['phone', 'tablet']) {
  for (const showDeviceFrame of [true, false]) {
    await renderPage('极速版模拟设备（' + deviceType + '，机身' + showDeviceFrame + '）', () => import('../components/PhoneMockup'), {
      deviceType, showDeviceFrame, hideCapsule: true, contentTopInsetMode: 'status-bar',
      screenOverlayRootId: 'teacher-mobile-overlay-root',
      children: React.createElement('main', null, '极速版原页面内容'),
    }, html => {
      const tablet = deviceType === 'tablet';
      if (!html.includes('width:' + (tablet ? 834 : 393) + 'px;height:' + (tablet ? 1194 : 852) + 'px')) throw new Error('模拟设备视口尺寸不正确');
      if (!html.includes('--mini-program-status-bar-height:' + (showDeviceFrame ? (tablet ? 28 : 54) : 0) + 'px')) throw new Error('模拟系统状态栏高度不正确');
      if (!html.includes('--mini-program-title-bar-height:44px')) throw new Error('业务标题栏高度应保持44像素');
      if (!html.includes('极速版原页面内容') || !html.includes('id="teacher-mobile-overlay-root"')) throw new Error('切换模拟设备应保留页面及公共弹窗挂载层');
    });
  }
}
await renderPage('极速版平板登录预览', () => import('../mobile-app/App'), { edition: 'lite', previewDevice: 'tablet' }, html => {
  if (!html.includes('data-preview-device="tablet"') || !html.includes('width:834px;height:1194px')) throw new Error('极速版未接入竖屏平板模拟视口');
  if (!html.includes('>一键登录<') || !html.includes('手机号登录/注册')) throw new Error('平板预览应继续使用极速版登录页');
  if (html.includes('教师端主要导航')) throw new Error('平板预览不得切换到教师Pad业务版本');
});
const previousAppSearch = window.location.search;
window.location.search = '?app=teacher-mobile-lite';
try {
  await renderPage('极速版直达链接', () => import('../App'), {}, html => {
    if (html.includes('aria-label="教师-手机端(极速版)"')) throw new Error('默认环境导航应隐藏极速版入口');
    if (html.includes('>教师-pad端<')) throw new Error('教师 Pad 入口仍在环境面板中展示');
    if (!html.includes('>一键登录<') || !html.includes('手机号登录/注册')) throw new Error('极速版须同时支持微信一键登录和手机号登录');
    if (!html.includes('role="switch" aria-checked="true" aria-label="模拟真机"')) throw new Error('应提供统一的模拟真机开关');
    if (!html.includes('aria-label="模拟设备"')) throw new Error('开启真机模拟后应提供设备选择');
    if (!html.includes('aria-label="真机模拟设备配置"') || !html.includes('>设备类型</h2>')) throw new Error('设备选择应沿用已有预览配置卡片');
    const deviceOptions = html.split('aria-label="模拟设备"')[1]?.split('</section>')[0] ?? '';
    if (!/aria-pressed="true"[^>]*>手机<\/button>/.test(deviceOptions) || !/aria-pressed="false"[^>]*>平板<\/button>/.test(deviceOptions)) throw new Error('真机模拟应默认选择手机');
    if (html.includes('aria-label="模拟真实手机"') || html.includes('aria-label="模拟真实平板"')) throw new Error('极速版不应再使用两个互斥开关');
  });
} finally {
  window.location.search = previousAppSearch;
}

for (const scenario of [
  { name: '关闭发放', enabled: false, budgetMode: 'per_student' },
  { name: '按人预算', enabled: true, budgetMode: 'per_student' },
  { name: '按班预算', enabled: true, budgetMode: 'per_class' },
  { name: '加分就发·日上限', enabled: true, mode: 'score', scoreRule: { coinsPerPoint: 1, limitEnabled: true, limitPeriod: 'daily', limitAmount: 10 } },
  { name: '加分就发·周上限', enabled: true, mode: 'score', scoreRule: { coinsPerPoint: 2, limitEnabled: true, limitPeriod: 'weekly', limitAmount: 20 } },
  { name: '加分就发·月上限', enabled: true, mode: 'score', scoreRule: { coinsPerPoint: 1, limitEnabled: true, limitPeriod: 'monthly', limitAmount: 80 } },
  { name: '加分就发·不限额', enabled: true, mode: 'score', scoreRule: { coinsPerPoint: 1, limitEnabled: false, limitPeriod: 'weekly', limitAmount: 20 } },
]) {
  await renderPage('成长币发放（' + scenario.name + '）', async () => ({
    default: (await import('../mobile-app/views/MeFeatureViews')).CoinIssuanceView,
  }), {
    config: { ...DEFAULT_COIN_ISSUANCE_CONFIG, ...scenario },
    onChange: noop,
    onSave: noop,
  }, html => {
    const text = plainText(html);
    verifyFormActionBar(html, '保存');
    if (scenario.mode === 'score') {
      if (text.includes('阳光保底比例') || text.includes('发放门槛')) throw new Error('加分就发不应展示定期发放参数');
      if (text.includes('加分后，币立即到账，扣分不扣币。') || !text.includes('1分=')) throw new Error('发放数量文案不正确');
      if (scenario.scoreRule.limitEnabled && (!text.includes('上限规则') || !html.includes('aria-label="发放上限周期，当前'))) throw new Error('缺少上限规则或周期选择入口');
      if (html.includes('<select')) throw new Error('手机端成长币配置应使用底部弹窗选择');
      if (text.includes('兑换不恢复额度') || text.includes('负分不影响')) throw new Error('不应展示已移除的提示文案');
      if (text.includes('aria-label="每人每周期发放上限"') !== scenario.scoreRule.limitEnabled) throw new Error('上限字段应随开关显示');
    } else if (scenario.enabled) {
      if (!text.includes('阳光保底比例')) throw new Error('旧配置应继续展示定期发放参数');
      if (html.includes('<select') || !html.includes('aria-label="发放周期，当前')) throw new Error('定期发放周期应通过底部弹窗选择');
    }
  });
}

const scoreCoinDetail = GET_MOCK_CAMPUS_COIN_DETAIL(demoStudents[0], { ...DEFAULT_COIN_ISSUANCE_CONFIG, mode: 'score' });
const legacyCoinDetail = GET_MOCK_CAMPUS_COIN_DETAIL(demoStudents[0]);
if (scoreCoinDetail.balance !== legacyCoinDetail.balance || scoreCoinDetail.bankDeposit !== legacyCoinDetail.bankDeposit
    || JSON.stringify(scoreCoinDetail.issueRecords) !== JSON.stringify(legacyCoinDetail.issueRecords)
    || JSON.stringify(scoreCoinDetail.consumeRecords) !== JSON.stringify(legacyCoinDetail.consumeRecords)) {
  throw new Error('更换规则不得改写历史余额、存款或流水');
}
await renderPage('学生成长币明细（加分就发）', () => import('../mobile-app/views/StudentCoinDetailView'), {
  student: demoStudents[0], coinDetail: scoreCoinDetail, onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('每人每周最多获得 20 币')) throw new Error('学生明细未展示加分规则');
  if (text.includes('预计可得') || text.includes('阳光保底')) throw new Error('即时发币不应继续显示周期结算预估');
  for (const label of ['兑换退还', '评价修改补发', '已撤回', '存款利息', '德育 / 文明礼仪 / 尊师孝亲，+2分；智育 / 学习习惯 / 专注听讲，+3分']) {
    if (!text.includes(label)) throw new Error('学生流水缺少展示规则：' + label);
  }
  if (html.includes('line-clamp-2')) throw new Error('学生流水不应截断完整指标');
});

// 学校货币外观：用独立存储验证各端读到名称/图标，结束后还原，不污染后续页面。
const coinStorageBefore = globalThis.localStorage;
const coinMemory = new Map();
define('localStorage', { ...storage(), getItem: key => coinMemory.get(key) ?? null, setItem: (key, value) => coinMemory.set(key, value) });
const { saveCoinBranding } = await import('../shared/growthCoinBrandingStore');
const { GrowthCoinScope } = await import('../components/GrowthCoinBranding');
saveCoinBranding('school-star', { name: '向阳币', iconUrl: '/assets/c4d_growth.png' });
const loadCoinScoped = async (load, schoolId = 'school-star') => {
  const module = await load();
  return { default: props => React.createElement(GrowthCoinScope, { schoolId }, React.createElement(module.default, props)) };
};
await renderPage('成长币发放（学校名称与图标）', () => loadCoinScoped(async () => ({ default: (await import('../mobile-app/views/MeFeatureViews')).CoinIssuanceView })), {
  config: DEFAULT_COIN_ISSUANCE_CONFIG, onChange: noop,
}, html => {
  if (!plainText(html).includes('开启成长币发放') || !html.includes('aria-label="修改货币名称，当前向阳币"') || !html.includes('/assets/c4d_growth.png')) throw new Error('学校设置未回显名称和图标');
  if (!html.includes('grid-template-columns:repeat(2, minmax(0, 1fr))')) throw new Error('成长币页签应等宽铺满100%');
  if (! /role="tabpanel" aria-label="名称与图标"[^>]*hidden=""/.test(html) || /role="tabpanel" aria-label="发放规则"[^>]*hidden/.test(html)) throw new Error('配置默认页签应展示发放规则、隐藏名称与图标');
});
await renderPage('学生明细（学校名称与图标）', () => loadCoinScoped(() => import('../mobile-app/views/StudentCoinDetailView')), {
  student: demoStudents[0], coinDetail: legacyCoinDetail, onBack: noop,
}, html => {
  if (!html.includes('校园币明细</h1>') || html.includes('向阳币明细</h1>') || !html.includes('向阳币') || !html.includes('/assets/c4d_growth.png')) throw new Error('学生明细标题应固定，卡片仍同步学校货币外观');
});
await renderPage('学生明细（学校隔离）', () => loadCoinScoped(() => import('../mobile-app/views/StudentCoinDetailView'), 'another-school'), {
  student: demoStudents[0], coinDetail: legacyCoinDetail, onBack: noop,
}, html => {
  if (html.includes('向阳币') || !html.includes('校园币明细</h1>')) throw new Error('其他学校读到了本校货币名称或页面标题不固定');
});
await renderPage('学校后台（自动发放配置）', () => import('../components/CoinIssuanceSettings'), {
  value: DEFAULT_COIN_ISSUANCE_CONFIG, onChange: noop,
}, html => {
  if (!plainText(html).includes('开启自动发放')) throw new Error('学校后台缺少自动发放配置');
});
await renderPage('学校后台（独立名称与图标配置）', async () => {
  const { default: BrandFields } = await import('../components/PcGrowthCoinBrandFields');
  const { useCoinBrandingEditor } = await import('../components/GrowthCoinBrandFields');
  return { default: () => React.createElement(BrandFields, { editor: useCoinBrandingEditor() }) };
}, {}, html => {
  if (!html.includes('id="pc-growth-coin-name"') || !html.includes('value="向阳币"')) throw new Error('后台名称编辑未读取学校配置');
});
// 家长日常行为录入：真实渲染底部公共输入栏及记录列表。
for (const hasContent of [false, true]) {
  await renderPage(`家长记录输入栏（内容${hasContent}）`, () => import('../components/parent-app/ParentBehaviorRecordComposer'), {
    draft: { content: hasContent ? '主动帮助奶奶整理餐桌' : '', occurredOn: '2026-11-03', images: hasContent ? ['/assets/c4d_growth.png'] : [] }, onChange: noop, onSave: () => true, showFirstRecordGuide: !hasContent,
  }, html => {
    if (!html.includes('按住说话') || !html.includes('切换到文字输入') || html.includes('parent-record-transcript') || html.includes('type="date"')) throw new Error('家长应直接使用公共输入栏，不再展示录入表单');
    if (hasContent && (!html.includes('发送记录') || !html.includes('最多 3 张'))) throw new Error('家长图片附件应支持发送且每条最多3张');
    if (html.includes('teacher-record-onboarding-arrow') !== !hasContent) throw new Error('仅首次家长记录时展示指向输入栏的箭头');
  });
  await renderPage(`家长记录列表（内容${hasContent}）`, () => import('../components/parent-app/ParentBehaviorRecordList'), {
    childName: '郑小磊', records: hasContent ? [{ id: 'parent-record-test', source: 'parent', guardianId: 'parent-a', author: '妈妈', subject: { schoolCode: 'school-a', studentNo: '001', name: '郑小磊' }, content: '主动帮助奶奶整理餐桌', occurredOn: '2026-11-03', createdAt: 1, images: ['/assets/c4d_growth.png'] }] : [],
  }, html => {
    if (hasContent && (!html.includes('妈妈') || !html.includes('记录更多操作') || !html.includes('查看记录图片第 1 张'))) throw new Error('家长记录卡缺少评价人或更多操作');
    if (!html.includes(hasContent ? '主动帮助奶奶整理餐桌' : '试试通过语音描述孩子的表现')) throw new Error('记录列表或首次记录引导未正确展示');
    if (!hasContent && (html.includes('评价时间范围') || html.includes('查看更早记录') || html.includes('aria-expanded'))) throw new Error('无家长记录时不展示时间筛选或月份入口');
    if (html.includes('记录表现') || html.includes('记录第一件事')) throw new Error('家长记录列表不得保留重复的新建按钮');
  });
}
for (const enabled of [false, true]) {
  await renderPage(`成长记录来源标签（家长评价${enabled}）`, () => import('../components/ParentApp'), {
    initialScreen: 'growthRecords', parentBehaviorRecordingEnabled: enabled,
  }, html => {
    if (html.includes('aria-label="记录来源"') !== enabled) throw new Error('来源标签仅在家长评价开启时展示');
    if (!html.includes('评价时间范围') || !html.includes('当天统计')) throw new Error('成长记录应默认展示学校记录');
  });
}
await renderPage('家长记录入口不依赖学校明细与成长币权限', () => import('../components/ParentApp'), {
  parentGrowthCoinEnabled: false, parentBehaviorRecordingEnabled: true,
  parentEvaluationVisibility: { positive: 'hidden', negative: 'hidden' },
}, html => {
  if (!html.includes('记录表现') || !html.includes('查看记录')) throw new Error('家长录入和历史查看不能被其他功能开关隐藏');
});
await renderPage('家长记录关闭后保留历史查看', () => import('../components/ParentApp'), {
  parentBehaviorRecordingEnabled: false,
}, html => {
  if (html.includes('记录表现') || !html.includes('查看记录')) throw new Error('录入权限关闭后应隐藏新建但保留历史查看');
});
// 成长币总开关和银行子开关独立验证，包含旧白屏问题所在的学生信息区域。
for (const enabled of [false, true]) {
  for (const bankEnabled of [false, true]) {
    for (const showPhoneShell of [false, true]) {
      await renderPage(`家长成长页（成长币${enabled}，银行${bankEnabled}，手机壳${showPhoneShell}）`, () => import('../components/ParentApp'), {
        parentGrowthCoinEnabled: enabled, parentBankFeatureEnabled: bankEnabled, showPhoneShell,
      }, html => {
        const text = plainText(html);
        if (!html.includes('pg-child-picker') || !html.includes('pg-messages')) throw new Error('身份与消息入口渲染失败');
        for (const label of ['本期预计可得', '收支明细', '兑换密码']) {
          if (text.includes(label) !== enabled) throw new Error(`成长币开放边界错误：${label}`);
        }
        if (text.includes('进入银行') !== (enabled && bankEnabled)) throw new Error('银行入口未遵循两级开关');
        if (text.includes('已存') !== (enabled && bankEnabled)) throw new Error('已存余额未遵循银行开关');
        if (enabled && !bankEnabled && !html.includes('pg-balances-single')) throw new Error('关闭银行后可用余额未铺满');
      });
    }
    await renderPage(`成长币预览配置（成长币${enabled}，银行${bankEnabled}）`, () => import('../components/ParentGrowthCoinFeaturePreviewControls'), {
      settings: { enabled, bankEnabled }, onChange: noop,
    }, html => {
      if (!html.includes('成长币功能开放')) throw new Error('主开关名称错误');
      if (html.includes('银行功能开放状态') !== enabled) throw new Error('银行子配置应仅在成长币开放后出现');
      const selectedCount = (html.match(/aria-pressed="true"/g) ?? []).length;
      if (selectedCount !== (enabled ? 2 : 1)) throw new Error('每组开关应只选中一个选项');
    });
  }
}
await renderPage('家长端（学校名称与图标）', () => import('../components/ParentApp'), {}, html => {
  if (!html.includes('向阳币') || !html.includes('/assets/c4d_growth.png')) throw new Error('家长端未同步当前孩子学校的名称与图标');
});
const { createDemoGrowthCoinFlows } = await import('../shared/demoGrowthCoinFlow');
const { ParentPageHeader } = await import('../components/parent-app/ParentUI');
const demoCoinFlows = createDemoGrowthCoinFlows(demoStudents[0].id);
for (const canViewEvaluationDetails of [true, false]) {
  await renderPage('家长收支列表（评价明细权限' + canViewEvaluationDetails + '）', () => import('../components/parent-app/ParentCoinFlowView'), {
    records: demoCoinFlows, header: React.createElement(ParentPageHeader, { title: '成长币明细', onBack: noop, backLabel: '返回成长页' }), canViewEvaluationDetails,
  }, html => {
    const text = plainText(html);
    if (!text.includes('成长嘉奖') || !text.includes('加分奖励') || !text.includes('每周奖励') || !text.includes('每月奖励')) throw new Error('家长流水缺少成长嘉奖奖励类型');
    if (canViewEvaluationDetails && !text.includes('加分奖励（德育 / 文明礼仪 / 尊师孝亲，+2分；智育 / 学习习惯 / 专注听讲，+3分）')) throw new Error('家长流水未展示完整指标及各项分值');
    if (!canViewEvaluationDetails && (text.includes('尊师孝亲') || text.includes('专注听讲') || text.includes('文明用餐'))) throw new Error('家长无明细权限时透出了评价指标');
    for (const label of ['兑换退还', '撤回兑换 · 班长体验券', '评价修改补发', '已撤回', '存款利息']) {
      if (!text.includes(label)) throw new Error('家长流水缺少展示规则：' + label);
    }
    if (html.includes('line-clamp-2')) throw new Error('家长流水不应截断完整指标');
    if (html.includes('aria-haspopup="dialog"')) throw new Error('本次不应新增单笔流水详情弹窗');
  });
}
await renderPage('货柜流水（周期与加分奖励）', () => import('../components/TransactionView'), {
  student: { ...demoStudents[0], campusCoins: 320, points: 100, level: 2 }, onBack: noop,
}, html => {
  const text = plainText(html);
  for (const label of ['成长嘉奖', '加分奖励（德育 / 文明礼仪 / 尊师孝亲，+2分；智育 / 学习习惯 / 专注听讲，+3分）', '每月奖励', '兑换退还', '撤回兑换 · 班长体验券', '班长体验券×1', '发币撤回', '评价修改补发', '已撤回', '已退还', '未出货退还 · 笔记本', '评价对象修改', '评价分数修改']) {
    if (!text.includes(label)) throw new Error('货柜流水缺少展示规则：' + label);
  }
  if (html.includes('line-clamp-2')) throw new Error('货柜流水不应截断完整指标');
});
await renderPage('货柜首页（学校名称与图标）', () => import('../components/Dashboard'), {
  student: { ...demoStudents[0], campusCoins: 320, points: 100, level: 2 }, bankBalance: 100, onNavigate: noop,
}, html => {
  if (!html.includes('向阳币') || !html.includes('/assets/c4d_growth.png')) throw new Error('货柜首页未同步名称与图标');
});
for (const [balance, bankDeposit] of [[320.5, 1200.25], [1234567.89, 98765432.12], [123456789012.34, 987654321098.76]]) {
  await renderPage('学生资料卡（完整小数金额' + balance + '）', () => loadCoinScoped(() => import('../mobile-app/components/student-detail/StudentDetailOverview')), {
    student: demoStudents[0], className: '三年级1班',
    medalCount: 3, archiveCount: 2, questionnaireCount: 4, reportCount: 0,
    campusCoinDetail: { ...legacyCoinDetail, balance, bankDeposit },
    onBack: noop, onEdit: noop, onOpenMedals: noop, onOpenArchive: noop, onOpenQuestionnaires: noop,
    onOpenCoins: noop, onOpenReports: noop, onOpenStudentActions: noop,
  }, html => {
    const plainHtml = plainText(html);
    const coinButton = plainHtml.match(/<button[^>]*student-detail-profile-metric\b[^>]*aria-label="查看向阳币明细[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
    const medalButton = plainHtml.match(/<button[^>]*student-detail-shortcut--medals\b[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
    const reportButton = plainHtml.match(/<button[^>]*student-detail-shortcut--reports\b[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
    const available = balance.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    const saved = bankDeposit.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    if (!coinButton.includes(`>${available}<`) || coinButton.includes(saved) || /truncate|line-clamp/.test(coinButton)) {
      throw new Error('成长币卡应完整显示可用余额并将存款收纳至明细：' + available);
    }
    if (!coinButton.includes('>向阳币<') || !coinButton.includes(`aria-label="查看向阳币明细，可用 ${available}"`)) {
      throw new Error('成长币入口应沿用学校名称与可访问的明细标签');
    }
    const metrics = Array.from(plainHtml.matchAll(/class="student-detail-profile-metric-value">([^<]+)<\/span><span class="student-detail-profile-metric-label">([^<]+)<\/span>/g), ([, value, label]) => `${label} ${value}`);
    if (metrics.join('/') !== `向阳币 ${available}/档案 2/问卷 4`) {
      throw new Error('资料卡应按顺序展示可用成长币、档案和问卷的实际数量');
    }
    if (!medalButton.includes('>获得奖章<') || !medalButton.includes('>3</strong>') || !medalButton.includes('aria-label="获得奖章，3枚"')) {
      throw new Error('奖章快捷入口应显示奖章枚数并提供完整的可访问标签');
    }
    if (!reportButton.includes('>成长报告<') || !reportButton.includes('>0</strong>') || !reportButton.includes('aria-label="成长报告，0份"')) {
      throw new Error('成长报告入口应显示报告数量并提供完整的可访问标签');
    }
    for (const shortcut of [medalButton, reportButton]) {
      if (/<img\b/.test(shortcut) || (shortcut.match(/<svg\b/g)?.length ?? 0) !== 1) {
        throw new Error('成长快捷入口只保留一个导航箭头');
      }
    }
  });
}
await renderPage('学生资料卡（待确认红点引导）', () => loadCoinScoped(() => import('../mobile-app/components/student-detail/StudentDetailOverview')), {
  student: demoStudents[0], className: '三年级1班',
  medalCount: 3, archiveCount: 2, questionnaireCount: 4, reportCount: 2,
  hasPendingTermReport: true,
  campusCoinDetail: { ...legacyCoinDetail, balance: 320, bankDeposit: 1200 },
  onBack: noop, onEdit: noop, onOpenMedals: noop, onOpenArchive: noop, onOpenQuestionnaires: noop,
  onOpenCoins: noop, onOpenReports: noop, onOpenStudentActions: noop,
}, html => {
  if (!html.includes('tm-pending-static-dot') || !html.includes('data-term-report-pending-dot') || html.includes('待确认')) {
    throw new Error('学生详情成长报告快捷卡待确认态应仅以红点引导打开，不显示待确认文字');
  }
});
define('localStorage', coinStorageBefore);

const { DEFAULT_SCHOOL_PARENT_EVALUATION_CONFIG } = await import('../mobile-app/domain/parentEvaluationVisibility');
for (const allowHomeroomTeacherCustomization of [true, false]) {
  await renderPage('家长端展示（' + (allowHomeroomTeacherCustomization ? '允许自主设置' : '学校统管') + '）', () => import('../mobile-app/views/ParentEvaluationVisibilityManagementView'), {
    initialConfig: { ...DEFAULT_SCHOOL_PARENT_EVALUATION_CONFIG, allowHomeroomTeacherCustomization },
    onSave: noop,
    onBack: noop,
  }, html => verifyFormActionBar(html, '保存'));
}
for (const draft of [
  { name: '空白', text: '', images: [] },
  { name: '已填写并添加图片', text: '希望支持按学期查看历史记录', images: ['反馈图片'] },
]) {
  await renderPage('建议反馈（' + draft.name + '）', async () => ({
    default: (await import('../mobile-app/views/MeFeatureViews')).SuggestionFeedbackView,
  }), {
    text: draft.text, images: draft.images,
    onTextChange: noop, onAddImage: noop, onRemoveImage: noop, onSubmit: noop,
  }, html => verifyFormActionBar(html, '提交'));
}

const loadFeatureView = name => async () => ({ default: (await import('../mobile-app/views/MeFeatureViews'))[name] });
const { defaultTeacherGradientPreview } = await import('../mobile-app/styles/teacherGradientPreview');
for (const authorized of [false, true]) {
  const recentLogins = (authorized ? [['19000000000', '刘飞'], ['19900008610', '陈雨']] : [['19000000000', '刘飞']]).map(([phone, name]) => ({
    account: { phone, schoolSpaceIds: ['school-star'], collaborationSpaceIds: [] },
    name, schoolName: '星河实验学校', spaceId: 'school-star',
  }));
  await renderPage(authorized ? '设置页（获排查授权）' : '设置页', loadFeatureView('MineSettingsView'), {
    onLogout: noop, loginPhone: '19000000000', onSwitchDemoAccount: authorized ? noop : undefined,
    recentLogins, onSwitchRecentAccount: noop,
    gradientPreview: defaultTeacherGradientPreview, onGradientPreviewChange: noop,
  }, html => {
    if (!html.includes('190****0000') || html.includes('19000000000')) throw new Error('设置页应展示当前登录账号的脱敏手机号');
    if (html.includes('打开问题排查') !== authorized) throw new Error('登录账号行只对已授权人员提供排查触发');
    if (html.includes('切换并登录')) throw new Error('进入设置页时，排查弹窗应保持关闭');
    if (html.includes('切换账号') !== (recentLogins.length > 1)) throw new Error('仅登录过多个账号时展示切换入口');
    if (recentLogins.length > 1 && html.indexOf('切换账号') > html.indexOf('退出登录')) throw new Error('切换账号应位于退出登录上方');
  });
}
for (const recentAccountsPreview of [true, false]) {
  await renderPage(`设置页（多账号预览${recentAccountsPreview ? '是' : '否'}）`, loadFeatureView('MineSettingsView'), {
    onLogout: noop, loginPhone: '19000000000', recentAccountsPreview,
    gradientPreview: defaultTeacherGradientPreview, onGradientPreviewChange: noop,
  }, html => {
    if (html.includes('切换账号') !== recentAccountsPreview) throw new Error('多账号预览开关应直接控制切换入口');
  });
}
await renderPage('教师手机端账号顶部预览卡片', () => import('../components/TeacherAccountSwitchPreviewControls'), {
  enabled: true, multipleAccounts: true, onChange: noop, onMultipleAccountsChange: noop,
}, html => {
  const role = html.indexOf('当前账号是排查人员');
  const accounts = html.indexOf('当前设备已登录多个账号');
  if (role < 0 || accounts <= role) throw new Error('多账号预览卡片应位于排查身份卡片下方');
  if (html.includes('输入的手机号是否注册')) throw new Error('注册状态卡片需独立渲染于右侧底部');
  if (html.includes('Preview2026')) throw new Error('身份卡片不得展示预览安全码');
});
for (const { registered, codeEntered } of [{ registered: false, codeEntered: false }, { registered: true }, { registered: true, codeEntered: true }, { registered: true, codeEntered: false }]) {
  await renderPage(`教师手机端注册状态底部预览（已注册${String(registered)}，已输入安全码${String(codeEntered)}）`, async () => ({
    default: (await import('../components/TeacherAccountSwitchPreviewControls')).TeacherSupportRegistrationPreviewControls,
  }), { registered, codeEntered, onChange: noop, onCodeEnteredChange: noop }, html => {
    if (!html.includes('输入的手机号是否注册') || html.includes('<svg') || /1[0-9]{10}/.test(html)) throw new Error('注册状态卡片不应展示图标或指定手机号');
    if (html.includes('是否输入过安全码') !== registered) throw new Error('仅注册状态为是时提供安全码预览选项');
    if (html.includes('预览安全码：Preview2026') !== (registered && codeEntered === false)) throw new Error('仅选择未输入过安全码时展示预览安全码');
  });
}
for (const empty of [false, true]) {
  await renderPage('科目管理（' + (empty ? '空列表' : '有科目') + '）', loadFeatureView('SubjectManagementView'), {
    subjects: empty ? [] : [{ id: 'subject-1', name: '语文' }, { id: 'subject-2', name: '数学' }],
    draggingSubjectId: null, onAdd: noop, onEdit: noop, onDelete: noop,
    onDragStart: noop, onDragOver: noop, onDragEnd: noop,
  }, html => verifyFormActionBar(html, '新增科目'));
  await renderPage('部门管理（' + (empty ? '空列表' : '有部门') + '）', loadFeatureView('DepartmentManagementView'), {
    departments: empty ? [] : [{ id: 'department-1', name: '教务处' }, { id: 'department-2', name: '学生发展中心' }],
    onAdd: noop, onEdit: noop, onDelete: noop,
  }, html => verifyFormActionBar(html, '新增部门'));
}
await renderPage('科目及部门名称编辑', loadFeatureView('TextEditSheet'), {
  title: '修改科目', value: '语文', placeholder: '请输入科目名称', onChange: noop, onCancel: noop, onConfirm: noop,
});
await renderPage('科目及部门删除确认', loadFeatureView('DeleteConfirmSheet'), {
  title: '确认删除该科目？', onCancel: noop, onConfirm: noop,
});

const { MOCK_CLASSES, GET_MOCK_STUDENTS_FOR_CLASS } = await import('../mobile-app/constants');
const { getClassDirectoryWithKindergartenPreview, KINDERGARTEN_DEMO_CLASS } = await import('../mobile-app/data/kindergartenDemo');
const kindergartenRoster = GET_MOCK_STUDENTS_FOR_CLASS(KINDERGARTEN_DEMO_CLASS.id);
const rosterClass = MOCK_CLASSES[0];
const rosterStudents = GET_MOCK_STUDENTS_FOR_CLASS(rosterClass.id).slice(0, 6);
const rosterTeacher = { id: 'roster-teacher', name: '演示老师', teachingAssignments: [{ classId: rosterClass.id, subject: '语文' }], homeroomClassIds: [rosterClass.id], gradeLeaderGrades: [] };
for (const classes of [[rosterClass], []]) {
  await renderPage('极速版班级目录（' + classes.length + '个班级）', () => import('../mobile-app/views/TeacherClassDirectoryView'), {
    classes, teacherProfile: rosterTeacher,
    currentSpace: { id: 'roster-school', title: '示范学校', type: 'school', role: 'teacher', schoolType: 'primary' },
  }, html => {
    if (classes.length === 0 && !html.includes('没有符合条件的班级')) throw new Error('空目录缺少反馈');
    if (['排行榜', '班级报告', '社团与团队', '更多操作'].some(label => html.includes(label))) throw new Error('只读目录泄露管理入口');
  });
}
const classListRenderProps = {
  classes: [rosterClass], teacherProfile: rosterTeacher,
  currentSpace: { id: 'roster-school', title: '示范学校', type: 'school', role: 'teacher', schoolType: 'primary' },
  classMembershipById: {}, activeListTab: 'class', studentTeams: [], studentTeamEditableClasses: [rosterClass],
  currentTeacherId: rosterTeacher.id, isSchoolManager: false, canCreateStudentTeam: true,
  getStudentsForClass: () => rosterStudents, searchStudentsByExactName: () => [], getStudentLabelById: noop,
  ...Object.fromEntries(['onCreateClass', 'onJoinClass', 'onSelectClass', 'onRestoreStudentStatus', 'onViewClassReport', 'onViewLeaderboard', 'onViewRewardVerification', 'onViewMedalIssuance', 'onBatchEditStudents', 'onViewFaceUpdate', 'onViewBankPassword', 'onViewHomeworkEntry', 'onEditClassInfo', 'onUpdateParentEvaluationVisibility', 'onListTabChange', 'onCreateStudentTeam', 'onUpdateStudentTeam', 'onSelectStudentTeam', 'onSelectStudentTeamInfo', 'onSelectStudentTeamReport'].map(name => [name, noop])),
};
await renderPage('班级列表', () => import('../mobile-app/views/ClassListView'), classListRenderProps);
const starClassListSpace = TEACHER_SPACE_OPTIONS.find(space => space.id === 'school-star');
const { INITIAL_TEACHER_PROFILES_BY_SPACE } = await import('../mobile-app/data/teacherProfile');
const starClassListTeacher = INITIAL_TEACHER_PROFILES_BY_SPACE[starClassListSpace.id];
const starClassDirectory = getClassDirectoryWithKindergartenPreview(starClassListSpace.id, MOCK_CLASSES);
const { getTeacherClassGradeOptions } = await import('../mobile-app/domain/teacherSpaceAccess');
const starClassGradeOptions = getTeacherClassGradeOptions(starClassListSpace, starClassDirectory.map(classInfo => classInfo.gradeLevel));
if (starClassGradeOptions.slice(0, 3).join('、') !== '小班、中班、大班') {
  throw new Error('默认学校班级列表的年级选择器缺少幼儿园年级');
}
await renderPage('星河实验学校班级列表（幼儿园预览）', () => import('../mobile-app/views/ClassListView'), {
  ...classListRenderProps, currentSpace: starClassListSpace, classes: starClassDirectory,
  teacherProfile: starClassListTeacher, currentTeacherId: starClassListTeacher.id,
  getStudentsForClass: GET_MOCK_STUDENTS_FOR_CLASS,
}, html => {
  if (!html.includes(KINDERGARTEN_DEMO_CLASS.name) || !html.includes('aria-label="按年级筛选班级"')) {
    throw new Error('默认学校班级列表缺少幼儿园预览班或筛选入口');
  }
});
await renderPage('我创建的班级（幼儿园预览）', () => import('../mobile-app/views/ClassListView'), {
  ...classListRenderProps,
  classes: [KINDERGARTEN_DEMO_CLASS],
  currentSpace: { id: 'personal', title: '我创建的班级', type: 'personal', role: 'owner' },
  classMembershipById: { [KINDERGARTEN_DEMO_CLASS.id]: 'created' },
  getStudentsForClass: () => kindergartenRoster,
}, html => {
  if (!html.includes(KINDERGARTEN_DEMO_CLASS.name)) throw new Error('个人班级列表缺少幼儿园预览班');
  if (!html.includes('aria-label="按年级筛选班级"')) throw new Error('幼儿园预览班缺少年级选择入口');
});
const { LIST_DEMO_LOAD_MS, classListLoadingPreviewSession, createClassListLoadingPreviewSession } = await import('../shared/classListLoadingPreview');
if (LIST_DEMO_LOAD_MS !== 500) throw new Error('演示默认应模拟首次加载0.5秒');
for (const preview of [
  { name: '默认首次加载', props: {
    demoLoadDuration: LIST_DEMO_LOAD_MS,
    demoInitialLoad: true,
  }, busy: true },
  { name: '模拟慢加载', props: { demoLoadDuration: 4500, demoLoadKey: 1 }, busy: true },
  { name: '保持骨架', props: { demoHoldLoading: true }, busy: true },
  { name: '显示内容', props: { demoLoadDuration: 0, demoHoldLoading: false }, busy: false },
]) {
  await renderPage('列表加载调试（' + preview.name + '）', () => import('../mobile-app/views/ClassListView'), {
    ...classListRenderProps, ...preview.props,
  }, html => {
    if (!html.includes(`aria-busy="${preview.busy}"`)) throw new Error('演示控制未正确切换列表加载状态');
    if (preview.busy !== html.includes('inert=""')) throw new Error('模拟加载状态与卡片交互状态不一致');
  });
}
const demoSessionProps = { ...classListRenderProps, demoLoadDuration: LIST_DEMO_LOAD_MS, demoInitialLoad: true };
const demoClassKey = `${rosterTeacher.id}:${classListRenderProps.currentSpace.id}:class:0`;
await renderPage('演示首次无数据标准占位', () => import('../mobile-app/views/ClassListView'), demoSessionProps, html => {
  if (!html.includes('aria-busy="true"') || !html.includes('loading-class-action-end-2') || html.includes(`class-action-end-${rosterClass.id}`)) throw new Error('首次演示必须使用三张标准占位，而非提前测量已知卡片');
});
classListLoadingPreviewSession.complete(demoClassKey);
for (const scenario of [
  { name: '返回已加载班级', props: {}, busy: false },
  { name: '首次切换团队', props: { activeListTab: 'team' }, busy: true },
  { name: '再次返回班级', props: {}, busy: false },
  { name: '切换来源', props: { currentSpace: { ...classListRenderProps.currentSpace, id: 'another-school' } }, busy: true },
  { name: '切换账号', props: { currentTeacherId: 'another-teacher' }, busy: true },
  { name: '手动重播', props: { demoLoadKey: 2, demoInitialLoad: false }, busy: true },
]) {
  await renderPage('演示缓存（' + scenario.name + '）', () => import('../mobile-app/views/ClassListView'), {
    ...demoSessionProps, ...scenario.props,
  }, html => {
    if (!html.includes(`aria-busy="${scenario.busy}"`)) throw new Error('演示已加载记录未按账号、来源、页签和手动重播隔离');
    if (!scenario.busy && (html.includes('mobile-skeleton-list__overlay') || !html.includes('data-phase="ready"'))) throw new Error('返回已加载列表不得重新展示骨架或播放入场动画');
  });
}
if (createClassListLoadingPreviewSession().hasLoaded(demoClassKey)) throw new Error('重新打开演示不应沿用上次的加载记录');
classListLoadingPreviewSession.complete(`${rosterTeacher.id}:${classListRenderProps.currentSpace.id}:team:0`);
await renderPage('演示缓存（返回已加载团队）', () => import('../mobile-app/views/ClassListView'), {
  ...demoSessionProps, activeListTab: 'team',
}, html => {
  if (!html.includes('aria-busy="false"') || html.includes('mobile-skeleton-list__overlay')) throw new Error('团队列表加载完成后再次进入应直接显示结果');
});
for (const activeListTab of ['class', 'team']) {
  const loadingTeam = { id: 'loading-team', name: '篮球社', ownerId: rosterTeacher.id, ownerName: rosterTeacher.name,
    collaboratorIds: [], collaboratorNames: [], memberIds: rosterStudents.map(student => student.id), visibility: 'management' };
  for (const scenario of [
    { name: '首次无数据', hasData: false, busy: true },
    { name: '另一页签有数据但当前未加载', hasData: false, otherTabHasData: true, busy: true },
    { name: '非空缓存后台刷新', hasData: true, busy: false },
    { name: '明确缓存已就绪', hasData: true, hasLoaded: true, busy: false },
    { name: '空结果后台刷新', hasData: false, hasLoaded: true, busy: false },
  ]) {
    await renderPage('列表请求状态（' + activeListTab + '，' + scenario.name + '）', () => import('../mobile-app/views/ClassListView'), {
      ...classListRenderProps, activeListTab, loading: true, hasLoaded: scenario.hasLoaded,
      classes: scenario.hasData || (scenario.otherTabHasData && activeListTab === 'team') ? [rosterClass] : [],
      studentTeams: scenario.hasData || (scenario.otherTabHasData && activeListTab === 'class') ? [loadingTeam] : [],
    }, html => {
      if (!scenario.busy) {
        if (!html.includes('aria-busy="false"') || html.includes('inert=""') || html.includes('mobile-skeleton-list__overlay')) throw new Error('后台刷新不能遮挡已有内容或禁止交互');
        if (!html.includes('data-phase="ready"')) throw new Error('缓存直接显示，不播放入场动画');
        if (!scenario.hasData && (!html.includes('共<!-- -->0<!-- -->个') || !html.includes(activeListTab === 'class' ? '没有符合条件的班级' : '暂无社团或团队'))) throw new Error('已确认的空结果应直接显示零值和空态');
        return;
      }
      if (!html.includes('aria-busy="true"') || !html.includes('inert=""')) throw new Error('加载期间必须标记忙碌状态并禁止卡片交互');
      if (!html.includes('data-skeleton-block="line"')) throw new Error('加载期间缺少标题及内容骨架占位');
      if (activeListTab === 'team' && !html.includes('data-skeleton-block="circle"')) throw new Error('团队加载期间缺少圆形头像占位');
      if (html.includes('暂无班级') || html.includes('暂无社团或团队') || html.includes('没有符合条件的班级')) throw new Error('加载中不能闪现空态');
      if ((html.match(/class="mobile-skeleton-list__light"/g) ?? []).length !== 1) throw new Error('列表所有骨架必须共享一道扫光');
      const countPosition = html.indexOf('data-skeleton-count');
      if (countPosition < html.indexOf('mobile-skeleton-list__layout') || countPosition > html.indexOf('mobile-skeleton-list__overlay')) throw new Error('数量统计必须与卡片位于同一骨架和扫光区域');
      if (!html.includes('data-skeleton-motion="fade"')) throw new Error('数量统计应原位淡入，不做上下位移');
    });
  }
}
for (const scenario of [
  { name: '普通教师', students: rosterStudents, isSelectionMode: false, canManage: false },
  { name: '幼儿园预览', classInfo: KINDERGARTEN_DEMO_CLASS, students: kindergartenRoster, isSelectionMode: false, canManage: true },
  { name: '班主任多选', students: rosterStudents, isSelectionMode: true, canManage: true },
  { name: '空班', students: [], isSelectionMode: false, canManage: true },
  {
    name: '旧设置未保存总分开关', students: rosterStudents, isSelectionMode: false, canManage: true,
    studentCardDisplaySettings: { levelForm: 'scoreWithBase' },
  },
  {
    name: '只开启完整学号', students: rosterStudents, isSelectionMode: false, canManage: true,
    studentCardDisplaySettings: {
      showLevel: false, levelForm: 'icon', showFullStudentNo: true,
      showEvaluation: false, showPraise: true, showCriticism: true,
    },
  },
  ...[
    { levelForm: 'score', name: '显示净得分', totalLabel: '总分（不含基础分）15分' },
    { levelForm: 'scoreWithBase', name: '显示净得分 + 基础分', totalLabel: '总分（含基础分）75分' },
  ].map(({ levelForm, name, totalLabel }) => ({
    name, totalLabel, students: [{ ...rosterStudents[0], baseScore: 60 }], isSelectionMode: false, canManage: true,
    studentCardDisplaySettings: {
      showLevel: true, levelForm, showFullStudentNo: false,
      showEvaluation: true, showPraise: true, showCriticism: true,
    },
  })),
]) {
  await renderPage('学生列表（' + scenario.name + '）', () => import('../mobile-app/views/ClassDetailView'), {
    classInfo: { ...(scenario.classInfo ?? rosterClass), studentCardDisplaySettings: scenario.studentCardDisplaySettings },
    students: scenario.students, currentTeacherName: rosterTeacher.name,
    levelNetScoreByStudentId: scenario.totalLabel ? { [scenario.students[0].id]: 15 } : undefined,
    isSelectionMode: scenario.isSelectionMode, selectedIds: new Set(),
    canAddStudent: scenario.canManage,
    onSelectStudent: noop, onToggleSelectionMode: noop, onSelectionChange: noop, onBack: noop, onAddStudent: noop,
    onUpdateStudentCardDisplaySettings: noop, onUpdateGroupCardDisplaySettings: noop,
  }, html => {
    if (scenario.classInfo === KINDERGARTEN_DEMO_CLASS && !kindergartenRoster.every(student => html.includes(student.avatar))) {
      throw new Error('幼儿园花名册未显示完整系统头像');
    }
    if (/累计表扬|累计待改进/.test(html)) throw new Error('正式模式应隐藏未上线的评价分值');
    if (scenario.totalLabel ? !html.includes(scenario.totalLabel) : html.includes('总分（')) {
      throw new Error('学生卡片应按配置展示总分和相应计分口径');
    }
    if (!scenario.students.length) return;
    const hasVisibleFullStudentNo = html.includes(`>${scenario.students[0].studentNo}</span>`);
    if (hasVisibleFullStudentNo !== Boolean(scenario.studentCardDisplaySettings?.showFullStudentNo)) {
      throw new Error('完整学号默认隐藏，仅开启后显示');
    }
    if (!html.includes(`data-gender-icon="${scenario.students[0].gender}"`)) {
      throw new Error('学生列表默认展示已登记性别的角标');
    }
  });
}
// 领取后的学生卡片必须实际渲染默认蛋，不能误用美术对比素材或历史经验。
const originalPetRosterGet = localStorage.getItem;
for (const claimed of [false, true]) {
  localStorage.getItem = key => {
    if (key === 'campus-school-class-pet:v1:claim-audit') return JSON.stringify({ enabled: true, claimMethod: 'teacher' });
    if (key === `campus-class-pet-roster:v1:claim-audit:${encodeURIComponent(rosterClass.id)}` && claimed) return JSON.stringify({ claimedAt: '2026-11-03T00:00:00.000Z', view: 'pet', students: Object.fromEntries(rosterStudents.map(student => [student.id, { evaluations: [], highestStage: 0 }])) });
    return originalPetRosterGet.call(localStorage, key);
  };
  await renderPage('学生列表（AI宠物' + (claimed ? '已领取' : '未领取') + '）', () => import('../mobile-app/views/ClassDetailView'), {
    schoolId: 'claim-audit', classInfo: rosterClass, students: rosterStudents, currentTeacherName: rosterTeacher.name,
    isSelectionMode: false, selectedIds: new Set(), canAddStudent: true,
    showUnreleasedStudentCardDisplay: true,
    onSelectStudent: noop, onToggleSelectionMode: noop, onSelectionChange: noop, onBack: noop, onAddStudent: noop,
    onUpdateStudentCardDisplaySettings: noop, onUpdateGroupCardDisplaySettings: noop,
  }, html => {
    const text = html.replace(/<!--.*?-->/g, '');
    if (claimed && (!text.includes('lv1') || !text.includes('初生蛋') || !text.includes('0/5'))) throw new Error('领取后应从1级0经验初生蛋开始');
    if (!claimed && html.includes('aria-label="孵化进度"')) throw new Error('未领取时不应直接切到宠物');
  });
  if (claimed) {
    await renderPage('学生列表（关闭未上线学生卡片展示预览）', () => import('../mobile-app/views/ClassDetailView'), {
      schoolId: 'claim-audit', classInfo: rosterClass, students: rosterStudents, currentTeacherName: rosterTeacher.name,
      isSelectionMode: false, selectedIds: new Set(), canAddStudent: true,
      showUnreleasedStudentCardDisplay: false,
      onSelectStudent: noop, onToggleSelectionMode: noop, onSelectionChange: noop, onBack: noop, onAddStudent: noop,
      onUpdateStudentCardDisplaySettings: noop, onUpdateGroupCardDisplaySettings: noop,
    }, html => {
      if (html.includes('aria-label="孵化进度"') || html.includes('初生蛋')) throw new Error('关闭未上线功能预览时不应展示未上线的宠物视图');
    });
  }
}
const { summarizeClassTermReportProgress } = await import('../mobile-app/domain/termReportParentReads');
const trackingProgress = summarizeClassTermReportProgress({
  students: rosterStudents,
  isStudentPendingConfirmation: id => id === rosterStudents[0]?.id,
  getStudentReadRecords: id => (id === rosterStudents[1]?.id
    ? { 'phone:13800002688': { guardianKey: 'phone:13800002688', readCount: 2, lastReadAt: '2026-12-18T09:42:00+08:00' } }
    : {}),
});
await renderPage('学生列表（期末报告吸顶引导与呼吸点）', () => import('../mobile-app/views/ClassDetailView'), {
  schoolId: 'term-track-audit', classInfo: rosterClass, students: rosterStudents, currentTeacherName: rosterTeacher.name,
  isSelectionMode: false, selectedIds: new Set(), canAddStudent: true,
  pendingTermReportStudentIds: new Set(rosterStudents[0] ? [rosterStudents[0].id] : []),
  termReportProgress: trackingProgress,
  onReviewPendingTermReports: noop,
  onOpenTermReportTracking: noop,
  onSelectStudent: noop, onToggleSelectionMode: noop, onSelectionChange: noop, onBack: noop, onAddStudent: noop,
  onUpdateStudentCardDisplaySettings: noop, onUpdateGroupCardDisplaySettings: noop,
}, html => {
  const text = plainText(html);
  if (!html.includes('data-term-report-sticky-bar') || !html.includes('data-term-report-bar-placement="content-full-bleed"') || !text.includes('人的期末报告待确认') || !text.includes('去确认') || !html.includes('data-term-report-pending-dot') || !html.includes('-right-1 -top-1')) {
    throw new Error('班级学生列表应在内容区渲染全宽无圆角待确认提醒条（含去确认纯文本箭头）与卡片右上顶点跨边红点');
  }
  if (html.includes('data-teacher-demo-context="student-roster-loading"')) {
    throw new Error('班级学生列表页应取消开发标注预览控件触发属性');
  }
});
await renderPage('期末报告管理页（已生成）', () => import('../mobile-app/views/TermReportTrackingView'), {
  classInfo: rosterClass,
  progress: trackingProgress,
  reportGenerated: true,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
    { value: '2025-spring', label: '2025-2026学年下学期', startDate: '2026-02-24', endDate: '2026-07-10', isCurrent: false },
  ],
  inviterName: rosterTeacher.name,
  schoolName: '草堂小学',
  onSelectedTermChange: noop,
  onBack: noop,
  onStartBatchReview: noop,
  onOpenStudentReport: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('期末报告管理') || !text.includes('2026-2027上学期（本学期）')) {
    throw new Error('期末报告管理页应渲染标题、学期筛选与状态切换');
  }
  if (!text.includes('待确认 ') || !text.includes('未看 ') || !text.includes('未绑 ') || !text.includes('已看 ')) {
    throw new Error('期末报告管理页应固定展示待确认、未看、未绑、已看四个状态页签');
  }
  if (!html.includes('data-sliding-indicator') || !html.includes('tm-scroll-header-edge')) {
    throw new Error('期末报告管理页状态切换应使用滑动滑块动效并接入吸顶滚动分界阴影');
  }
  if (text.includes('连续审阅待确认') || text.includes('搜索姓名、学号') || text.includes('全部 ') || text.includes('切换班级')) {
    throw new Error('期末报告管理页应取消概况卡片、搜索框、全部状态与班级切换');
  }
  if (html.includes('tm-pending-static-dot') || html.includes('divide-y')) {
    throw new Error('去确认操作不应展示小红点，列表应使用间距分隔而非线条');
  }
});
await renderPage('期末报告管理页（未生成）', () => import('../mobile-app/views/TermReportTrackingView'), {
  classInfo: rosterClass,
  progress: trackingProgress,
  reportGenerated: false,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
    { value: '2025-spring', label: '2025-2026学年下学期', startDate: '2026-02-24', endDate: '2026-07-10', isCurrent: false },
  ],
  inviterName: rosterTeacher.name,
  schoolName: '草堂小学',
  onSelectedTermChange: noop,
  onBack: noop,
  onStartBatchReview: noop,
  onOpenStudentReport: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('期末报告管理') || !html.includes('data-term-report-tracking-empty') || !text.includes('暂无期末报告')) {
    throw new Error('未生成态应展示期末报告管理标题与简洁的暂无期末报告缺省态');
  }
  if (text.includes('待确认 ') || text.includes('未看 ')) {
    throw new Error('未生成态不应展示四态分段页签');
  }
});
await renderPage('期末报告查看情况页（校领导只读态）', () => import('../mobile-app/views/TermReportTrackingView'), {
  classInfo: rosterClass,
  progress: trackingProgress,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
  ],
  onSelectedTermChange: noop,
  readOnly: true,
  accentTone: 'sky',
  onBack: noop,
  onStartBatchReview: noop,
  onOpenStudentReport: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('去确认') || text.includes('去邀请') || text.includes('班主任：')) {
    throw new Error('校领导只读查看班级报告管理页时不应展示去确认、去邀请或多余班主任文案');
  }
});
const schoolTermReportOverviewMock = {
  totalClassCount: 2,
  totalActiveCount: trackingProgress.totalActiveCount * 2,
  generatedReportCount: trackingProgress.generatedReportCount * 2,
  confirmedCount: trackingProgress.pushedCount * 2,
  pendingCount: trackingProgress.pendingCount,
  pendingClassCount: trackingProgress.pendingCount > 0 ? 1 : 0,
  allConfirmedClassCount: trackingProgress.pendingCount > 0 ? 1 : 2,
  readStudentCount: trackingProgress.readStudentCount * 2,
  unreadStudentCount: trackingProgress.unreadStudentCount * 2,
  unboundStudentCount: trackingProgress.unboundStudentCount * 2,
  totalReadCount: trackingProgress.totalReadCount * 2,
  generateRatePercent: 86,
  confirmRatePercent: 95,
  readRatePercent: 78,
  grades: [
    {
      gradeLevel: rosterClass.gradeLevel,
      totalClassCount: 1,
      totalActiveCount: trackingProgress.totalActiveCount,
      generatedReportCount: trackingProgress.generatedReportCount,
      confirmedCount: trackingProgress.pushedCount,
      pendingCount: trackingProgress.pendingCount,
      readStudentCount: trackingProgress.readStudentCount,
      unreadStudentCount: trackingProgress.unreadStudentCount,
      unboundStudentCount: trackingProgress.unboundStudentCount,
      totalReadCount: trackingProgress.totalReadCount,
      generateRatePercent: 86,
      confirmRatePercent: 92,
      readRatePercent: 72,
      classes: [
        {
          classInfo: rosterClass,
          headTeacherName: '张老师',
          totalActiveCount: trackingProgress.totalActiveCount,
          generatedReportCount: trackingProgress.generatedReportCount,
          confirmedCount: trackingProgress.pushedCount,
          pendingCount: trackingProgress.pendingCount,
          readStudentCount: trackingProgress.readStudentCount,
          unreadStudentCount: trackingProgress.unreadStudentCount,
          unboundStudentCount: trackingProgress.unboundStudentCount,
          totalReadCount: trackingProgress.totalReadCount,
          generateRatePercent: 86,
          confirmRatePercent: 92,
          readRatePercent: 72,
          allConfirmed: trackingProgress.allConfirmed,
          allRead: trackingProgress.allRead,
        },
      ],
    },
  ],
  classes: [
    {
      classInfo: rosterClass,
      headTeacherName: '张老师',
      totalActiveCount: trackingProgress.totalActiveCount,
      generatedReportCount: trackingProgress.generatedReportCount,
      confirmedCount: trackingProgress.pushedCount,
      pendingCount: trackingProgress.pendingCount,
      readStudentCount: trackingProgress.readStudentCount,
      unreadStudentCount: trackingProgress.unreadStudentCount,
      unboundStudentCount: trackingProgress.unboundStudentCount,
      totalReadCount: trackingProgress.totalReadCount,
      generateRatePercent: 86,
      confirmRatePercent: 92,
      readRatePercent: 72,
      allConfirmed: trackingProgress.allConfirmed,
      allRead: trackingProgress.allRead,
    },
  ],
};
await renderPage('校领导全校期末报告查看总览页（已申请·数据统计）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'school-1',
  schoolName: '草堂小学',
  currentSpace: { id: 'school-1', name: '草堂小学', type: 'school', role: 'leader' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
    { value: '2025-spring', label: '2025-2026学年下学期', startDate: '2026-02-24', endDate: '2026-07-10', isCurrent: false },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'applied',
  initialTab: 'stats',
  hasStatsData: true,
  termName: '2026-2027学年上学期',
  scopeSummary: '共 1,620 名在读学生',
  onSubmitApplication: noop,
  onSelectClass: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '数据统计');
  if (html.includes('data-accent-theme="sky"')) {
    throw new Error('期末报告整体应使用晨光晴金主色，不应套用蓝色主题');
  }
  if (!text.includes('2026-2027上学期（本学期）')) {
    throw new Error('数据统计页应默认按学生个人详情页规则展示本学期标签');
  }
  if (!html.includes('leader-report-screen') || !text.includes('报告配置') || !text.includes('报告生成率') || !text.includes('报告审核率') || !text.includes('报告查看率') || !html.includes('aria-label="报告生成率图表"') || !html.includes('aria-label="报告审核率图表"') || !html.includes('aria-label="报告查看率图表"')) {
    throw new Error('校领导全校期末报告页应展示双页签、整体统计与报告生成率、报告审核率、报告查看率图表');
  }
  if (text.includes('历史学期 · 全校') || text.includes('全校 2 班') || text.includes('申请状态') || text.includes('修改样式') || html.includes('leader-report-header-shell')) {
    throw new Error('顶部应使用标准标题栏且不展示申请状态入口，学期栏右侧应留空');
  }
});
await renderPage('校领导全校期末报告（数据统计·无数据空态）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'school-1',
  schoolName: '草堂小学',
  currentSpace: { id: 'school-1', name: '草堂小学', type: 'school', role: 'leader' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
    { value: '2025-spring', label: '2025-2026学年下学期', startDate: '2026-02-24', endDate: '2026-07-10', isCurrent: false },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'closed',
  initialTab: 'stats',
  hasStatsData: false,
  onSubmitApplication: noop,
  onSelectClass: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '数据统计');
  if (!html.includes('data-term-report-stats-empty') || !text.includes('2026-2027上学期（本学期）') || !text.includes('暂无期末报告') || text.includes('可切换往期学期查看历史统计数据')) {
    throw new Error('无数据空态应直接铺在背景上展示插图与「暂无期末报告」，不展示多余副文案');
  }
});
await renderPage('校领导全校期末报告（可申请·报告配置）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'school-1',
  schoolName: '草堂小学',
  currentSpace: { id: 'school-1', name: '草堂小学', type: 'school', role: 'leader' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
    { value: '2025-spring', label: '2025-2026学年下学期', startDate: '2026-02-24', endDate: '2026-07-10', isCurrent: false },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'open',
  initialTab: 'config',
  termName: '2026-2027学年上学期',
  scopeSummary: '共 1,620 名在读学生',
  onSubmitApplication: noop,
  onSelectClass: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '报告配置');
  if (!html.includes('tm-scroll-header-edge') || !html.includes('data-header-elevated=')) {
    throw new Error('顶部吸顶栏应接入滚动感知分界阴影');
  }
  if (!html.includes('data-notice-tone="info"') || !html.includes('data-notice-placement="bar"') || !text.includes('已开放期末报告申请，请先确认报告样式。') || html.includes('lucide-sparkles')) {
    throw new Error('可申请态报告配置页签应使用全宽无圆角晴空蓝提示条且禁止装饰性闪星图标');
  }
  const actionBar = html.match(/<footer(?=[^>]*data-school-term-report-action-bar)[^>]*>[\s\S]*?<\/footer>/)?.[0] ?? '';
  const barText = plainText(actionBar);
  if (!actionBar.includes('tm-bottom-action-safe-area') || !actionBar.includes('data-footer-elevated=') || !barText.includes('修改样式') || !barText.includes('提交生成申请')) {
    throw new Error('可申请态底部常驻操作栏应同时固定「修改样式」与「提交生成申请」双按钮并接入滚动感知分界阴影');
  }
});
await renderPage('校领导全校期末报告（已申请·报告配置）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'school-1',
  schoolName: '草堂小学',
  currentSpace: { id: 'school-1', name: '草堂小学', type: 'school', role: 'leader' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'applied',
  initialTab: 'config',
  termName: '2026-2027学年上学期',
  scopeSummary: '共 1,620 名在读学生',
  appliedSectionIds: ['student_overview'],
  onSubmitApplication: noop,
  onSelectClass: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '报告配置');
  if (text.includes('申请已提交，处理当中') || text.includes('本期无内容') || text.includes('本学期已锁定生成范围') || !html.includes('data-notice-tone="info"') || !html.includes('data-notice-placement="bar"') || !text.includes('“板块与顺序”的调整实时生效；“数据输入源”的调整仅在新生成报告时生效。')) {
    throw new Error('已申请态应开放全部板块与数据源设置，仅在顶部展示全宽蓝色单句提示条，不在子页签下重复提示');
  }
  const actionBar = html.match(/<footer(?=[^>]*data-school-term-report-action-bar)[^>]*>[\s\S]*?<\/footer>/)?.[0] ?? '';
  if (!plainText(actionBar).includes('预览当前样式')) {
    throw new Error('已申请态底部常驻操作栏应固定「预览当前样式」按钮');
  }
});
await renderPage('校领导全校期末报告（未开放·可提前配置板块）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'school-1',
  schoolName: '草堂小学',
  currentSpace: { id: 'school-1', name: '草堂小学', type: 'school', role: 'leader' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
    { value: '2025-spring', label: '2025-2026学年下学期', startDate: '2026-02-24', endDate: '2026-07-10', isCurrent: false },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'closed',
  initialTab: 'config',
  onSelectClass: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '报告配置');
  if (!html.includes('data-notice-tone="info"') || !html.includes('data-notice-placement="bar"') || !text.includes('还未到学期末，暂时无法生成报告，仅可提前设置报告样式。') || !text.includes('板块与顺序') || !text.includes('数据输入源')) {
    throw new Error('未开放态应展示全宽无圆角蓝色提示条并允许在报告配置页签提前编辑板块与数据源');
  }
  const actionBar = html.match(/<footer(?=[^>]*data-school-term-report-action-bar)[^>]*>[\s\S]*?<\/footer>/)?.[0] ?? '';
  if (!plainText(actionBar).includes('预览报告样例')) {
    throw new Error('未开放态底部常驻操作栏应提供「预览报告样例」按钮');
  }
});
await renderPage('个人版期末报告（统一双页签·数据统计）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'personal',
  schoolName: '个人版空间',
  edition: 'personal',
  currentSpace: { id: 'personal', name: '个人版空间', type: 'personal', role: 'owner' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'applied',
  initialTab: 'stats',
  hasStatsData: true,
  onSubmitApplication: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '数据统计');
  if (!text.includes('报告生成率') || !text.includes('报告审核率') || !text.includes('报告查看率') || !text.includes('查看明细')) {
    throw new Error('个人版数据统计应与学校版保持一致，外层按年级展示并提供查看明细入口');
  }
});
await renderPage('个人版期末报告（统一双页签·报告配置）', () => import('../mobile-app/views/SchoolTermReportOverviewView'), {
  schoolId: 'personal',
  schoolName: '个人版空间',
  edition: 'personal',
  currentSpace: { id: 'personal', name: '个人版空间', type: 'personal', role: 'owner' },
  overview: schoolTermReportOverviewMock,
  selectedTerm: '2026-fall',
  termOptions: [
    { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
  ],
  onSelectedTermChange: noop,
  lifecycleStatus: 'closed',
  initialTab: 'config',
  onSubmitApplication: noop,
  onBack: noop,
}, html => {
  const text = plainText(html);
  assertPageTabs(html, '切换期末报告页签', '报告配置');
  if (!text.includes('学校版') || !text.includes('板块与顺序')) {
    throw new Error('个人版报告配置应保留学校版专属功能角标限制');
  }
});
await renderPage('成长报告目录（待确认标贴标题旁引导）', () => import('../mobile-app/components/student-detail/StudentGrowthReportSection'), {
  spaceId: 'term-track-audit',
  studentId: rosterStudents[0]?.id ?? 's1',
  selectedTerm: '2026-fall',
  selectedTermOption: { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
  termOptions: [{ value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true }],
  onSelectedTermChange: noop,
  growthReports: [],
  onViewTermReport: noop,
}, html => {
  if (!html.includes('tm-pending-static-dot') || !html.includes('待确认') || !html.includes('student-growth-report-card__title-row')) {
    throw new Error('成长报告列表中的待确认期末报告应在报告名称旁展示待确认标签和红点');
  }
});
localStorage.getItem = key => {
  if (key === 'teacher-student-report-visibility:v1:term-track-audit:pushed-smoke-student:term-report') {
    return JSON.stringify({
      version: 1,
      visibleToParent: true,
      hasEverBeenPushed: true,
      updatedAt: '2026-12-17T10:00:00+08:00',
    });
  }
  return originalPetRosterGet.call(localStorage, key);
};
await renderPage('成长报告目录（已推送后隐藏状态标签）', () => import('../mobile-app/components/student-detail/StudentGrowthReportSection'), {
  spaceId: 'term-track-audit',
  studentId: 'pushed-smoke-student',
  selectedTerm: '2026-fall',
  selectedTermOption: { value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true },
  termOptions: [{ value: '2026-fall', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31', isCurrent: true }],
  onSelectedTermChange: noop,
  growthReports: [],
  onViewTermReport: noop,
}, html => {
  if (html.includes('待确认') || html.includes('已推送') || html.includes('家长未看') || html.includes('家长已看')) {
    throw new Error('成长报告列表在期末报告已推送后不应再展示任何推送或阅读状态提示');
  }
});
await renderPage('期末报告悬浮操作栏（未推送待确认）', () => import('../mobile-app/components/student-report/ReportParentVisibilityBar'), {
  spaceId: 'term-track-audit',
  studentId: 'unpushed-student-smoke',
  studentName: '张艺瀚',
  reportId: 'term-report',
  reportTitle: '期末报告',
  kind: 'term',
  onExport: noop,
}, html => {
  if (!html.includes('确认并推送给家长') || !html.includes('aria-haspopup="dialog"')) {
    throw new Error('未推送期末报告底栏应展示确认并推送按钮及弹窗触发语义');
  }
});
await renderPage('期末报告悬浮操作栏（已推送仅留导出）', () => import('../mobile-app/components/student-report/ReportParentVisibilityBar'), {
  spaceId: 'term-track-audit',
  studentId: 'pushed-smoke-student',
  reportId: 'term-report',
  reportTitle: '期末报告',
  kind: 'term',
  onExport: noop,
}, html => {
  if (!html.includes('导出') || html.includes('已推送') || html.includes('家长未看') || html.includes('家长已看')) {
    throw new Error('已推送期末报告底栏应隐藏推送与阅读提示，仅保留导出按钮');
  }
});
localStorage.getItem = originalPetRosterGet;
const { getClassroomDemoStudents: getScreenStudents, CLASSROOM_DEMO_CLASSES: screenClasses, getClassroomDemoClassId: getScreenClassId } = await import('../components/classroom/classroomDemoRoster');
const screenClassId = getScreenClassId(screenClasses[0]);
const screenStudents = getScreenStudents(screenClasses[0]);
const screenOriginalGetItem = localStorage.getItem;
for (const state of ['disabled', 'unclaimed', 'claimed']) {
  localStorage.getItem = key => {
    if (key === 'campus-school-class-pet:v1:screen-audit') return JSON.stringify({ enabled: state !== 'disabled', claimMethod: 'teacher' });
    if (key === `campus-class-pet-roster:v1:screen-audit:${encodeURIComponent(screenClassId)}` && state === 'claimed') return JSON.stringify({ claimedAt: '2026-11-03T00:00:00.000Z', view: 'pet', students: Object.fromEntries(screenStudents.map(student => [student.id, { evaluations: [], highestStage: 0 }])) });
    return screenOriginalGetItem.call(localStorage, key);
  };
  for (const showUnreleasedStudentCardDisplay of [false, true]) {
    await renderPage(`课堂大屏（AI宠物 ${state}，预览 ${showUnreleasedStudentCardDisplay}）`, () => import('../components/SmartBigScreen'), {
      onBack: noop, embedded: true, schoolId: 'screen-audit', showUnreleasedStudentCardDisplay,
    }, html => {
      const hasPets = html.includes('classroom-pet-card pet-interaction-target');
      if (hasPets !== (showUnreleasedStudentCardDisplay && state === 'claimed')) throw new Error('大屏宠物仅在未上线功能预览开启且已领取时展示');
    });
  }
}
localStorage.getItem = screenOriginalGetItem;
await renderPage('班级报告', () => import('../mobile-app/views/ClassReportView'), {
  classInfo: rosterClass, students: rosterStudents, currentTeacherName: rosterTeacher.name, onSelectStudent: noop,
}, html => {
  if (html.includes('对比详情') || html.includes('本周期以正向评价记录为主')) throw new Error('评价记录分布不应显示详情或分析');
  if (!html.includes('得分排行') || !html.includes('查看得分排行与进步幅度说明')) throw new Error('得分排行应提供规则说明入口');
  if (!html.includes('记录条数') || html.includes('按评价次数')) throw new Error('学生覆盖应使用记录条数口径');
  if (!html.includes('/' + rosterStudents.length)) throw new Error('覆盖人数应展示全班人数作为分母');
});

const { buildClassReportEvaluationRecords } = await import('../mobile-app/domain/classReportEvaluationRecords');
const reportDemoRecords = buildClassReportEvaluationRecords({
  classId: rosterClass.id,
  studentCounts: rosterStudents.slice(0, 2).map(student => ({ student, evaluationCount: 20 })),
  count: 40, positiveCount: 32, paths: [['体育', '运动', '积极锻炼']],
  teachers: [{ id: 'mine', name: rosterTeacher.name }], start: '2026-10-19', end: '2026-10-21',
});
for (const scenario of [
  { name: '完整列表', records: reportDemoRecords, selected: null },
  { name: '空列表', records: [], selected: null },
  { name: '记录详情', records: reportDemoRecords, selected: reportDemoRecords[0] },
]) {
  await renderPage('班级报告评价明细（' + scenario.name + '）', async () => ({ default: (await import('../mobile-app/components/report/ReportEvaluationRecords')).ReportEvaluationRecordsPage }), {
    records: scenario.records, selected: scenario.selected, onSelect: noop,
  }, html => {
    if (scenario.name === '完整列表' && (!html.includes('加载更多') || (html.match(/<li /g) ?? []).length !== 30)) throw new Error('完整列表应首批展示三十条并允许加载更多');
    if (scenario.name === '空列表' && !html.includes('当前筛选下暂无评价记录')) throw new Error('明细需提供空状态');
    if (scenario.selected && !html.includes(scenario.selected.studentName)) throw new Error('详情需展示学生姓名');
  });
}

await renderPage('公共评价明细页（多维筛选与跨班复用）', () => import('../mobile-app/views/SharedEvaluationRecordsPageView'), {
  records: reportDemoRecords.map((item, idx) => ({
    ...item,
    classId: idx % 2 === 0 ? 'c_1' : 'c_2',
    className: idx % 2 === 0 ? '三年级1班' : '三年级2班',
  })),
  initialFilter: {
    result: 'praise',
    authorId: 'school:mine',
    sortBy: 'score_desc',
  },
  rosterStudents: rosterStudents.slice(0, 4),
  currentTeacherName: rosterTeacher.name,
  showOwnHeader: true,
  onBack: noop,
}, html => {
  if (!html.includes('评价明细搜索与筛选')) throw new Error('公共评价明细页应包含吸顶搜索与筛选区');
  if (!html.includes('已选筛选条件')) throw new Error('公共评价明细页应回显已选深层筛选芯片');
  if (!html.includes('三年级1班')) throw new Error('跨班复用时应展示学生所属班级微标');
});

const { createDefaultClassReportOutline, toggleClassReportSection } = await import('../shared/classReportOutline');
const outlineDefault = createDefaultClassReportOutline();
const outlineHidden = toggleClassReportSection(outlineDefault, outlineDefault[1].id);
const outlineReselected = toggleClassReportSection(outlineHidden, outlineDefault[1].id);
if (outlineHidden.at(-1).visible || outlineHidden.at(-1).id !== outlineDefault[1].id) throw new Error('取消勾选应移至可选区末尾');
if (!outlineReselected.at(-1).visible || outlineReselected.at(-1).id !== outlineDefault[1].id) throw new Error('重新勾选应加入已选区末尾');

for (const scenario of [
  { name: '反向排序', outline: createDefaultClassReportOutline().reverse() },
  { name: '隐藏中间板块', outline: createDefaultClassReportOutline().map((item, index) => ({ ...item, visible: index % 2 === 0 })) },
  { name: '全部隐藏', outline: createDefaultClassReportOutline().map(item => ({ ...item, visible: false })) },
  { name: '恢复默认', outline: createDefaultClassReportOutline() },
  { name: '旧大纲补充新板块', outline: createDefaultClassReportOutline().filter(item => item.id !== 'education-distribution-title') },
]) {
  await renderPage('班级报告大纲（' + scenario.name + '）', () => import('../mobile-app/views/ClassReportView'), {
    classInfo: rosterClass, students: rosterStudents, currentTeacherName: rosterTeacher.name, onSelectStudent: noop,
    outline: scenario.outline,
  }, html => {
    if (scenario.name === '旧大纲补充新板块' && !html.includes('id="education-distribution-title"')) throw new Error('旧大纲应默认追加新五育分布板块');
    let previousIndex = -1;
    for (const item of scenario.outline) {
      const index = html.indexOf('<section aria-labelledby="' + item.id + '"');
      if (!item.visible && index !== -1) throw new Error('隐藏板块仍然渲染：' + item.id);
      if (item.visible) {
        if (index <= previousIndex) throw new Error('报告板块顺序未生效：' + item.id);
        previousIndex = index;
      }
    }
    if (!html.includes('报告时间范围')) throw new Error('调整大纲后日期筛选应保留');
  });
}
await renderPage('班级报告大纲预览控件', () => import('../components/ClassReportOutlinePreviewControls'), {
  value: createDefaultClassReportOutline(), onChange: noop,
}, html => {
  if ((html.match(/type="checkbox"/g) ?? []).length !== outlineDefault.length) throw new Error('大纲需提供五个显示开关');
  if (!html.includes('已选板块') || !html.includes('可选板块')) throw new Error('大纲缺少分组');
  if (html.includes('恢复默认') || html.includes('撤销')) throw new Error('大纲不应保留恢复按钮');
});


for (const schoolType of ['primary', 'middle']) {
  const dataReportSpace = { id: 'data-report-' + schoolType, title: '示范学校', type: 'school', role: 'administrator', schoolType };
  await renderPage('学生评价报表初始页（' + schoolType + '）', () => import('../mobile-app/views/LeaderReportView'), {
    onBack: noop, currentSpace: dataReportSpace,
  }, html => {
    assertPageTabs(html, '学生评价报表类型', '教师使用情况');
    for (const expected of ['data-color-theme="yellow"', 'data-accent-theme="sky"', 'leader-report-screen', 'leader-report-header-shell', 'leader-report-overview-tile', 'leader-report-section-title', 'leader-report-table-head', 'tm-report-sort-btn']) {
      if (!html.includes(expected)) throw new Error('学生评价报表缺少晴空澄蓝分析台主题结构：' + expected);
    }
  });
  const settlementCycle = schoolType === 'primary' ? 'week' : 'month';
  await renderPage('班级评价报表初始页（' + schoolType + '）', () => import('../mobile-app/views/MoralEducationCockpitView'), {
    onBack: noop,
    currentSpace: { ...dataReportSpace, classLeaderboardSettlementCycle: settlementCycle },
  }, html => {
    if (!html.includes('mobile-segmented-control--pill teacher-mobile-gold-period class-report-v2-glass class-report-v2-period') || !html.includes('class-report-v2-date class-report-v2-glass')) throw new Error('周期切换应复用成长曲线滑块，并与日期共用玻璃样式');
    if (!html.includes('class-report-v2-gradient tm-gold-header-surface') || !html.includes('class-report-v2-grades') || html.includes('aria-label="评价概况"')) throw new Error('班级评价报表应复用金色渐变头、收紧年级筛选并移除旧评价概况');
    const gradesIndex = html.indexOf('class-report-v2-grades');
    const scrollRootIndex = html.indexOf('data-view-scroll-root="true"');
    if (gradesIndex < 0 || scrollRootIndex < 0 || gradesIndex >= scrollRootIndex) throw new Error('年级切换应位于顶部筛选区、滚动内容区上方');
    const statsIndex = html.indexOf('aria-label="当前周期评价统计"');
    const rankingIndex = html.indexOf('>班级排行榜<');
    const trendIndex = html.indexOf('>周期趋势<');
    const detailsTabsIndex = html.indexOf('class-report-v2-direction-tabs');
    const detailsPanelIndex = html.indexOf('role="tabpanel" aria-label="待改进明细"');
    if (statsIndex < 0 || rankingIndex <= statsIndex || trendIndex <= rankingIndex || detailsTabsIndex <= trendIndex || detailsPanelIndex <= detailsTabsIndex) throw new Error('班级评价报表应按统计卡片→班级排行榜→周期趋势→底部吸顶表扬/待改进明细顺序展示');
    if (html.includes('已评班级') || html.includes('全校加分与扣分趋势')) throw new Error('班级评价报表应移除旧班级覆盖统计与旧双线趋势图');
    if (html.includes('class-report-v2-ribbon-title')) throw new Error('班级评价报表排行榜应取消飘带标题');
    if (!html.includes('class-report-v2-card class-report-v2-ranking-card') || !html.includes('class-report-v2-card class-report-v2-trend-card') || !html.includes('class-report-v2-section-title') || !html.includes('class-report-v2-details-sticky') || !html.includes('class-report-v2-cycle-badge')) throw new Error('班级评价报表应使用统一玻璃卡片、渐变竖标标题、考核方式浮标和底部表扬/待改进吸顶页签');
    if ((html.match(/class-report-v2-rules-trigger/g) ?? []).length !== 1 || html.includes('查看规则')) throw new Error('班级评价报表应只保留一个规则说明入口');
    if (/<h2[^>]*>(指标分布|评价明细)<\/h2>/.test(html)) throw new Error('班级评价报表应移除旧指标分布标题和独立评价明细板块');
    if (!html.includes('class-report-v2-compare-table') || !html.includes('具体指标') || !html.includes('涉及班级') || !html.includes('class-report-v2-class-tag')) throw new Error('班级评价报表应展示轻量化锁定对比表及同年级分行班级标签');
    for (const label of ['班级评价报表', '按日', '按周', '按月', '按学期', '规则说明', '周期趋势', '平均得分', '累计扣分', '表扬', '待改进', '导出']) {
      if (!plainText(html).includes(label)) throw new Error('班级评价报表缺少：' + label);
    }
    const dateLabel = settlementCycle === 'week' ? '选择周' : '选择月份';
    if (!html.includes('aria-label="' + dateLabel + '，当前')) throw new Error('日期入口应匹配学校考核周期');
    if (!html.includes('aria-label="统计周期"') || html.includes('aria-controls="class-report-period-menu"')) throw new Error('班级评价报表应直接显示周期切换');
  });
}
await renderPage('班级评价报表规则说明正文', async () => ({
  default: (await import('../mobile-app/components/report/ClassEvaluationRulesSheet')).ClassEvaluationRulesContent,
}), {}, html => {
  const text = plainText(html);
  for (const label of ['假设当前学校设置的考核方式 = 按周', '日榜、月榜、学期榜', '周榜', '所有榜', '净得分']) {
    if (!text.includes(label)) throw new Error('排行榜规则说明缺少：' + label);
  }
  for (const forbidden of ['本校共', '健体班级', '同分同名次']) {
    if (text.includes(forbidden)) throw new Error('排行榜规则说明不应包含：' + forbidden);
  }
});
await renderPage('班级排行榜非考核周期净得分模式', () => import('../mobile-app/components/report/ClassEvaluationRankingCard'), {
  items: [
    { id: 'c1', name: '一年级1班', rank: 1, score: 1.2, deduction: 0.5 },
    { id: 'c2', name: '一年级2班', rank: 2, score: -1.9, deduction: 2.3 },
  ],
  cycleLabel: '周',
  periodUnitLabel: '月',
  rankingBasis: 'net_flow',
  displayMode: 'score',
  onDisplayModeChange: noop,
  onOpenDetail: noop,
  onOpenRules: noop,
}, html => {
  const text = plainText(html);
  for (const label of ['净得分', '+1.2', '-1.9', '规则说明']) {
    if (!text.includes(label)) throw new Error('非考核周期班级排行榜缺少：' + label);
  }
  if (text.includes('查看规则') || (html.match(/class-report-v2-rules-trigger/g) ?? []).length !== 1) {
    throw new Error('班级排行榜应只保留一个规则说明入口');
  }
});
await renderPage('周期趋势非考核周期平均净得分模式', () => import('../mobile-app/components/report/ClassEvaluationTrendCard'), {
  points: [
    { periodId: '2026-10-01', label: '10月', fullLabel: '2026年10月', averageScore: 0.6, deduction: 4 },
    { periodId: '2026-11-01', label: '11月', fullLabel: '2026年11月', averageScore: -0.8, deduction: 9 },
  ],
  metric: 'averageScore',
  onMetricChange: noop,
  periodType: 'month',
  rankingBasis: 'net_flow',
  optionKey: 'smoke-net-flow',
}, html => {
  const text = plainText(html);
  for (const label of ['周期趋势', '平均净得分', '累计扣分']) {
    if (!text.includes(label)) throw new Error('非考核周期趋势卡缺少：' + label);
  }
});
for (const settlementCycle of ['week', 'month']) {
  await renderPage('班级排行榜（' + settlementCycle + '）', () => import('../mobile-app/views/ClassLeaderboardView'), {
    settlementCycle, currentSpace: { id: 'ranking-school', title: '示范学校', type: 'school', role: 'administrator', schoolType: 'primary' },
    classes: MOCK_CLASSES, onOpenEvaluationRecords: noop,
  });
}

await renderPage('添加学生', () => import('../mobile-app/views/AddStudentView'), {
  existingStudents: rosterStudents, onBack: noop, onSave: noop,
});
for (const students of [rosterStudents, []]) {
  await renderPage('批量修改学生（' + (students.length ? '有学生' : '空列表') + '）', () => import('../mobile-app/views/StudentBatchEditView'), {
    students, onBack: noop, onSave: noop,
  }, html => verifyFormActionBar(html, '保存修改'));
}
await renderPage('学生基本资料', () => import('../mobile-app/views/StudentBasicEditView'), {
  student: rosterStudents[0], classes: MOCK_CLASSES,
  currentSpace: { id: 'student-profile-school', title: '示范学校', type: 'school', role: 'homeroomTeacher', schoolType: 'primary' },
  onBack: noop, onChange: noop,
});

const profileSpace = { id: 'profile-school', title: '示范学校', type: 'school', role: 'teacher', schoolType: 'primary' };
for (const classRole of ['headTeacher', 'teacher']) {
  await renderPage('班级详情（' + classRole + '）', () => import('../mobile-app/views/ClassInfoView'), {
    classInfo: rosterClass, classRole, spaceType: 'school', currentSpace: profileSpace,
    teacherProfile: rosterTeacher, students: rosterStudents, onBack: noop, onSave: noop,
  });
}
await renderPage('教师个人资料', () => import('../mobile-app/views/TeacherProfileEditView'), {
  profile: { ...rosterTeacher, schoolName: '示范学校', departmentId: '', departmentName: '' },
  classes: [rosterClass], subjects: ['语文', '数学'], departments: [], currentSpace: profileSpace,
  onBack: noop, onChange: noop,
});
for (const canManage of [true, false]) {
  await renderPage('团队详情（' + (canManage ? '负责人' : '协作老师') + '）', () => import('../mobile-app/views/student-team/StudentTeamInfoView'), {
    team: { id: 'profile-team', name: '篮球社', ownerId: rosterTeacher.id, ownerName: rosterTeacher.name,
      collaboratorIds: ['collaborator'], collaboratorNames: ['协作老师'], memberIds: rosterStudents.map(student => student.id), visibility: 'management' },
    canManage, classes: [rosterClass], getStudentsForClass: () => rosterStudents,
    searchStudentsByExactName: () => [], getStudentLabelById: noop, currentSpace: profileSpace,
    onBack: noop, onUpdate: noop, onRemoveCollaborator: noop, onTransferOwner: noop, onArchive: noop,
  });
}

const teamStyleFixture = { id: 'style-team', name: '跨年级篮球社与课后兴趣活动团队', ownerId: rosterTeacher.id,
  ownerName: rosterTeacher.name, collaboratorIds: [], collaboratorNames: [],
  memberIds: rosterStudents.map(student => student.id), visibility: 'management' };
const teamStyleProps = {
  classes: [rosterClass], getStudentsForClass: () => rosterStudents, searchStudentsByExactName: () => [],
  getStudentLabelById: id => { const student = rosterStudents.find(item => item.id === id); return student ? { ...student, classLabel: rosterClass.name } : undefined; },
  currentSpace: profileSpace, onBack: noop, onClose: noop, onSave: noop,
};
for (const mode of ['create', 'add']) {
  await renderPage('团队创建流程（' + mode + '）', () => import('../mobile-app/views/student-team/StudentTeamCreateView'), {
    ...teamStyleProps, mode, initialTeam: mode === 'add' ? teamStyleFixture : undefined,
  }, html => verifyFormActionBar(html, mode === 'add' ? '添加（0人）' : '选择学生'));
}
await renderPage('团队添加学生（无班级）', () => import('../mobile-app/views/student-team/StudentTeamCreateView'), {
  ...teamStyleProps, mode: 'add', classes: [], getStudentsForClass: () => [], initialTeam: teamStyleFixture,
});
// 团队设置与拍照来源为挂载后的公共弹层，服务端渲染无法覆盖其内容。
for (const mode of ['members']) {
  await renderPage('团队编辑初始页（' + mode + '）', () => import('../mobile-app/views/student-team/StudentTeamEditorView'), {
    ...teamStyleProps, open: true, mode, team: teamStyleFixture,
  }, html => verifyFormActionBar(html, '保存修改'));
}
for (const scenario of [
  { label: '普通列表', students: rosterStudents, isSelectionMode: false },
  { label: '多选', students: rosterStudents, isSelectionMode: true },
  { label: '空列表', students: [], isSelectionMode: false },
]) {
  await renderPage('团队学生列表（' + scenario.label + '）', () => import('../mobile-app/views/student-team/StudentTeamDetailView'), {
    team: teamStyleFixture, students: scenario.students, isSelectionMode: scenario.isSelectionMode,
    selectedIds: new Set([rosterStudents[0].id]), canManage: true, getStudentLabelById: teamStyleProps.getStudentLabelById,
    onBack: noop, onSelectStudent: noop, onToggleSelectionMode: noop, onSelectionChange: noop,
  });
}


await renderPage('兑换核销页', () => import('../mobile-app/views/reward-verification/RewardVerificationView'), {
  classInfo: { id: 'render-smoke-class', name: '三年级1班', gradeLevel: '三年级' },
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  students: demoStudents,
  onBack: noop,
  onViewExchangeRecords: noop,
  onRecordCoinRedeem: noop,
  onRecordCoinClear: noop,
});

await renderPage('兑换记录（无货柜机）', () => import('../mobile-app/views/ClassExchangeRecordView'), {
  students: demoStudents,
  entries: ledgerEntries,
  onRevokeEntry: noop,
  onBack: noop,
}, html => {
  if (html.includes('role="tablist"') || html.includes('role="tabpanel"')) throw new Error('无货柜机时应直接显示班级列表');
  if (!html.includes('aria-label="选择日期，') || !plainText(html).includes('兑换记录')) throw new Error('班级兑换记录与日期筛选应仍可见');
});

await renderPage('学生成长币明细页', () => import('../mobile-app/views/StudentCoinDetailView'), {
  student: demoStudents[0],
  coinDetail: {
    balance: 100,
    issueRecords: GET_MOCK_CAMPUS_COIN_DETAIL(demoStudents[0]).issueRecords,
    consumeRecords: expandCoinLedgerForStudent(ledgerEntries, demoStudents[0].id),
    settlementEstimate: { period: 'weekly', amount: 0 },
  },
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('成长嘉奖')) throw new Error('成长嘉奖应作为收入分类展示');
  if (!text.includes('每周奖励（10月26日—11月1日）')) throw new Error('按周发放时成长嘉奖应展示每周奖励与所属周期');
  if (!text.includes('兑换退还') || !text.includes('撤回兑换 · 班长体验券')) throw new Error('教师流水应展示班级兑换撤回收入');
});

const studentClassExchange = ledgerEntries.find(entry => entry.type === 'redeem' && entry.shares.some(share => share.studentId === demoStudents[0].id));
const classRevokeTime = '2026-11-18 10:00';
const revokedClassLedger = applyCoinLedgerPatch(ledgerEntries, revokeCoinLedgerEntry(EMPTY_COIN_LEDGER_PATCH, studentClassExchange.id, classRevokeTime));
const classRefundIncome = expandCoinLedgerRefundsForStudent(revokedClassLedger, demoStudents[0].id);
await renderPage('学生成长币明细（班级兑换撤回退还）', () => import('../mobile-app/views/StudentCoinDetailView'), {
  student: demoStudents[0],
  coinDetail: { balance: 100, bankDeposit: 0, issueRecords: classRefundIncome,
    consumeRecords: expandCoinLedgerForStudent(revokedClassLedger, demoStudents[0].id), settlementEstimate: { enabled: false } },
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('兑换退还') || !text.includes(`撤回兑换 · ${studentClassExchange.productName}`)) throw new Error('真实班级撤回未生成独立退还收入');
  if (!text.includes('11月18日 10:00') || !text.includes(`+${classRefundIncome[0].amount}`)) throw new Error('退还金额或实际撤回时间展示不正确');
  if (text.includes(`撤回兑换 · ${studentClassExchange.productName}×`)) throw new Error('撤回兑换描述不应追加数量');
});

await renderPage('学生成长币明细页（按月发放）', () => import('../mobile-app/views/StudentCoinDetailView'), {
  student: demoStudents[0],
  coinDetail: {
    balance: 100,
    issueRecords: GET_MOCK_CAMPUS_COIN_DETAIL(demoStudents[0], { ...DEFAULT_COIN_ISSUANCE_CONFIG, period: 'monthly' }).issueRecords,
    consumeRecords: expandCoinLedgerForStudent(ledgerEntries, demoStudents[0].id),
    settlementEstimate: { period: 'monthly', amount: 0 },
  },
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('每月奖励（2026年10月）') || !text.includes('每周奖励（10月26日—11月1日）') || !text.includes('加分奖励（德育 / 文明礼仪 / 尊师孝亲，+2分；智育 / 学习习惯 / 专注听讲，+3分）')) throw new Error('切换当前周期后，历史月/周/加分奖励应继续按各自快照展示');
});

await renderPage('兑换奖励（空班）', () => import('../mobile-app/views/reward-verification/RewardVerificationView'), {
  classInfo: rosterClass, currentSpace: profileSpace, students: [], onBack: noop,
  onViewExchangeRecords: noop, onRecordCoinRedeem: noop, onRecordCoinClear: noop,
});
await renderPage('兑换记录（无流水）', () => import('../mobile-app/views/ClassExchangeRecordView'), {
  students: rosterStudents, entries: [], onRevokeEntry: noop, onBack: noop,
});
for (const scenario of [
  { label: '未开启自动发放', estimate: { enabled: false } },
  { label: '评价次数不足', estimate: { enabled: true, eligible: false, periodEvaluationCount: 1, minimumEvaluationCount: 5 } },
  { label: '符合发放条件', estimate: { enabled: true, eligible: true, estimatedTotal: 30, sunshineReward: 10, rankingReward: 20 } },
]) {
  await renderPage('成长币明细空流水（' + scenario.label + '）', () => import('../mobile-app/views/StudentCoinDetailView'), {
    student: rosterStudents[0], onBack: noop,
    coinDetail: { ...GET_MOCK_CAMPUS_COIN_DETAIL(rosterStudents[0]), issueRecords: [], consumeRecords: [],
      settlementEstimate: { period: 'weekly', ...scenario.estimate } },
  });
}

const archiveDesignProps = {
  onBack: noop, teacherProfile: rosterTeacher, spaceId: 'style-archive-design', classes: [rosterClass],
  currentSpace: profileSpace, getStudentsForClass: () => rosterStudents,
};
await renderPage('档案设计（空列表）', () => import('../mobile-app/views/archive-design/ArchiveDesignView'), archiveDesignProps, html => {
  if (!plainText(html).includes('暂无档案')) throw new Error('档案设计空列表应显示缺省内容');
});
// 仅在本次服务端渲染中注入档案数据，完成后恢复环境桩，不写入真实浏览器存储。
const archiveDesignOriginalStorage = globalThis.localStorage;
try {
  const entries = new Map();
  define('localStorage', { ...storage(), getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) });
  const { readArchiveWorkspace, persistArchiveWorkspace } = await import('../shared/studentArchiveStore');
  const workspace = readArchiveWorkspace({ ...archiveDesignProps, teacherName: rosterTeacher.name, homeroomClassIds: rosterTeacher.homeroomClassIds });
  const template = workspace.templates[0];
  workspace.templates.push(...['ready', 'published', 'disabled'].map((status, index) => ({
    ...template, id: 'style-archive-design-' + status, origin: 'school', status,
    name: ['待启用的学生成长档案', '跨学段综合素养与实践活动成长档案', '已停用的历史档案'][index],
    gradeScopes: ['一年级', '二年级', '三年级'],
  })));
  persistArchiveWorkspace(workspace);
  await renderPage('档案设计（待启用、使用中、已停用）', () => import('../mobile-app/views/archive-design/ArchiveDesignView'), archiveDesignProps, html => {
    for (const expected of ['待启用', '使用中', '已停用', '跨学段综合素养与实践活动成长档案']) {
      if (!plainText(html).includes(expected)) throw new Error('档案列表未展示预期内容：' + expected);
    }
  });
} finally {
  define('localStorage', archiveDesignOriginalStorage);
}

await renderPage('学生成长档案首页', () => import('../mobile-app/views/archive-design/StudentArchiveView'), {
  onBack: noop, student: rosterStudents[0], classInfo: rosterClass, teacherProfile: rosterTeacher,
  spaceId: 'style-archive-school', classes: [rosterClass], getStudentsForClass: () => rosterStudents, onOpenPendingCollection: noop,
}, html => {
  if (!plainText(html).includes('暂无档案')) throw new Error('尚未建立档案时应展示空态');
});
const archiveStyleFields = ['text', 'number', 'date', 'rating', 'single', 'multiple', 'multi_fill'].map((type, index) => ({
  id: type, semanticKey: type, label: '档案字段' + (index + 1), type, sectionId: 'style-section', required: false,
  options: ['选项一', '其他'], customAnswerOptions: ['其他'],
  subFields: type === 'multi_fill' ? [{ id: 'item', label: '补充项目', required: false }] : undefined,
}));
const archiveStyleAnswers = {
  text: '保持每天阅读的习惯。', number: '150', date: '2026-10-20', rating: '3',
  single: { selectedOptions: ['其他'], customText: { 其他: '课后参加合唱训练' } },
  multiple: { selectedOptions: ['选项一'], customText: {} }, multi_fill: { fillValues: { item: '补充内容' } },
};
const editorStyleFieldTypes = archiveStyleFields.map(field => ({
  value: field.type, label: field.label, choice: ['single', 'multiple'].includes(field.type),
  rating: field.type === 'rating', subFields: field.type === 'multi_fill',
}));
for (const itemLabel of ['字段', '题目']) {
  for (const layoutMode of ['flat', 'grouped']) {
    for (const readOnly of [false, true]) {
      await renderPage('共享编辑器（' + itemLabel + '，' + layoutMode + '，' + (readOnly ? '只读' : '编辑') + '）', () => import('../mobile-app/components/form-builder/FormBuilder'), {
        shape: 'subtle', layoutMode, sections: [{ id: 'style-section', label: '成长信息' }, { id: 'style-empty', label: '待补充分组' }],
        fields: archiveStyleFields, itemLabel, readOnly, fieldTypes: editorStyleFieldTypes,
        createField: () => archiveStyleFields[0], onChange: noop,
        lockedFieldIds: new Set(['number']), fixedContentFieldIds: new Set(['date']),
        fieldErrors: { text: { label: '请输入完整内容' } }, listError: readOnly ? '' : '请检查未完成内容',
      }, html => {
        for (const expected of ['档案字段1', '档案字段7']) {
          if (!plainText(html).includes(expected)) throw new Error('共享编辑器缺少字段：' + expected);
        }
        if (!readOnly && !plainText(html).includes('请检查未完成内容')) throw new Error('编辑器应保留表单错误提示');
        if (readOnly && html.includes('title="拖动排序' + itemLabel + '"')) throw new Error('只读预览不应提供拖动编辑入口');
      });
    }
    await renderPage('共享大纲排序（' + itemLabel + '，' + layoutMode + '）', () => import('../mobile-app/components/form-builder/FormOutlineSorter'), {
      shape: 'subtle', layoutMode, sections: [{ id: 'style-section', label: '成长信息' }, { id: 'style-empty', label: '待补充分组' }],
      fields: archiveStyleFields, itemLabel, onChange: noop,
    }, html => {
      if (!html.includes('aria-label="拖动排序' + itemLabel + '：档案字段1"')) throw new Error('排序器应保留带名称的拖动入口');
      if (layoutMode === 'grouped' && !plainText(html).includes('待补充分组')) throw new Error('排序器应保留空分组作为移动目标');
    });
  }
}
await renderPage('共享编辑器默认形态兼容', () => import('../mobile-app/components/form-builder/FormBuilder'), {
  layoutMode: 'flat', sections: [], fields: archiveStyleFields, itemLabel: '字段', readOnly: true,
  fieldTypes: editorStyleFieldTypes, createField: () => archiveStyleFields[0], onChange: noop,
});
await renderPage('共享排序器默认形态兼容', () => import('../mobile-app/components/form-builder/FormOutlineSorter'), {
  layoutMode: 'flat', sections: [], fields: archiveStyleFields, itemLabel: '字段', onChange: noop,
});

for (const layoutMode of ['flat', 'grouped']) {
  for (const mode of ['preview', 'fill', 'readonly']) {
    await renderPage('成长档案表单（' + layoutMode + '，' + mode + '）', () => import('../mobile-app/views/archive-design/ArchiveFormRenderer'), {
      definition: { layoutMode, sections: [{ id: 'style-section', label: '成长信息' }], fields: archiveStyleFields, growthFields: [] },
      mode, shape: mode === 'preview' ? 'default' : 'subtle', answers: archiveStyleAnswers, onAnswersChange: noop,
    }, html => {
      if (!plainText(html).includes('档案字段7')) throw new Error('档案表单应完整渲染各字段类型');
      if (mode === 'readonly' && !plainText(html).includes('保持每天阅读的习惯。')) throw new Error('只读档案应展示已保存内容');
      if (mode === 'fill' && !html.includes('aria-checked="true"')) throw new Error('档案填写应保留已有选项状态');
    });
  }
}

await renderPage('值周安排月份概览', () => import('../mobile-app/views/WeeklyDutyScheduleView'), {
  onBack: noop,
}, html => {
  if (!plainText(html).includes('值周安排') || !plainText(html).includes('只看未安排')) throw new Error('值周安排应展示标题与筛选入口');
});

// 临时补齐默认月份的排班，验证周卡中的多人摘要与未安排状态；不改动应用演示数据。
const dutyStyleData = await import('../mobile-app/data/weeklyDutySchedule');
const dutyStyleDomain = await import('../mobile-app/domain/weeklyDutySchedule');
const dutyStyleOriginalWeeks = [...dutyStyleData.DUTY_TERM_WEEKS];
const dutyStyleOriginalSchedules = { ...dutyStyleData.INITIAL_DUTY_SCHEDULES };
try {
  const today = new Date();
  const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const fixtureWeeks = dutyStyleDomain.createDutyWeeks(monthStart, 4);
  dutyStyleData.DUTY_TERM_WEEKS.splice(0, dutyStyleData.DUTY_TERM_WEEKS.length, ...fixtureWeeks);
  Object.assign(dutyStyleData.INITIAL_DUTY_SCHEDULES, {
    [fixtureWeeks[1].id]: ['teacher-li-lian', 'teacher-liu-chang'],
    [fixtureWeeks[2].id]: ['teacher-zhang-quanyou', 'teacher-liu-fei', 'teacher-chen-simin'],
  });
  await renderPage('值周安排周卡与多人摘要', () => import('../mobile-app/views/WeeklyDutyScheduleView'), {
    onBack: noop,
  }, html => {
    for (const label of [dutyStyleDomain.formatDutyWeekRange(fixtureWeeks[0]), dutyStyleDomain.formatDutyWeekRange(fixtureWeeks[3]), '李连、刘畅', '张全有等3人', '未安排']) {
      if (!plainText(html).includes(label)) throw new Error('值周安排未完整展示周次或教师摘要：' + label);
    }
  });
} finally {
  dutyStyleData.DUTY_TERM_WEEKS.splice(0, dutyStyleData.DUTY_TERM_WEEKS.length, ...dutyStyleOriginalWeeks);
  for (const key of Object.keys(dutyStyleData.INITIAL_DUTY_SCHEDULES)) delete dutyStyleData.INITIAL_DUTY_SCHEDULES[key];
  Object.assign(dutyStyleData.INITIAL_DUTY_SCHEDULES, dutyStyleOriginalSchedules);
}

const questionnaireStyleProps = {
  onBack: noop, teacherId: rosterTeacher.id, teacherName: rosterTeacher.name, teacherAvatar: '',
  spaceId: 'style-questionnaire-school', homeroomClassIds: [rosterClass.id], classes: [rosterClass],
  currentSpace: profileSpace, getStudentsForClass: () => rosterStudents,
};
const questionnaireStyleOriginalStorage = globalThis.localStorage;
try {
  const entries = new Map();
  define('localStorage', { ...storage(), getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) });
  const { writeQuestionnaires } = await import('../shared/questionnaireStore');
  writeQuestionnaires([]);
  for (const initialMode of ['owned', 'assigned']) {
    await renderPage('问卷采集空列表（' + initialMode + '）', () => import('../mobile-app/views/questionnaire/QuestionnaireManagementView'), {
      ...questionnaireStyleProps, initialMode,
    });
  }
  const target = { studentId: rosterStudents[0].id, studentNo: rosterStudents[0].studentNo ?? rosterStudents[0].id,
    studentName: rosterStudents[0].name, classId: rosterClass.id, className: rosterClass.name, reachable: true };
  const record = {
    id: 'style-questionnaire-guardian', title: '学生课外阅读与综合实践活动情况问卷', description: '请按实际情况记录。',
    creatorName: rosterTeacher.name, creatorTeacherId: rosterTeacher.id, spaceId: questionnaireStyleProps.spaceId,
    createdAt: '2026-10-20 08:00:00', suggestedDeadline: '', status: 'active', collectionMode: 'guardian_questionnaire',
    respondentRole: 'guardian', layoutMode: 'grouped', sections: [{ id: 'style-section', label: '成长信息' }],
    questions: archiveStyleFields.map(field => ({ ...field, title: field.label })), targets: [target],
    submissions: [{ id: 'style-submission', studentNo: target.studentNo, studentName: target.studentName,
      guardianRelation: '妈妈', submittedAt: '2026-10-20 09:00:00', answers: archiveStyleAnswers }],
  };
  const teacherRecord = { ...record, id: 'style-questionnaire-teacher', title: '教师采集学生成长情况',
    collectionMode: 'student_information', respondentRole: 'teacher', studentAssignmentMode: 'creator', submissions: [],
    studentRecords: [{ ...target, id: 'style-student-record', status: 'completed', updatedAt: '2026-10-20 09:00:00',
      answers: archiveStyleAnswers, assigneeTeacherId: rosterTeacher.id, assigneeTeacherName: rosterTeacher.name }],
  };
  const endedRecord = { ...record, id: 'style-questionnaire-ended', status: 'ended' };
  const emptyRecord = { ...record, id: 'style-questionnaire-empty-results', submissions: [] };
  writeQuestionnaires([record, teacherRecord, endedRecord, emptyRecord]);
  for (const initialMode of ['owned', 'assigned']) {
    await renderPage('问卷采集列表（' + initialMode + '）', () => import('../mobile-app/views/questionnaire/QuestionnaireManagementView'), {
      ...questionnaireStyleProps, initialMode,
    }, html => {
      if (initialMode === 'owned') assertPageTabs(html, '采集状态', '收集中');
    });
  }
  for (const detailRecord of [record, teacherRecord, endedRecord, emptyRecord]) {
    await renderPage('问卷详情及题目统计（' + detailRecord.id + '）', () => import('../mobile-app/views/questionnaire/QuestionnaireManagementView'), {
      ...questionnaireStyleProps, initialRecordId: detailRecord.id,
    }, html => {
      for (const expected of ['采集详情', detailRecord.title, '档案字段7']) {
        if (!plainText(html).includes(expected)) throw new Error('问卷详情缺少预期内容：' + expected);
      }
    });
  }
} finally {
  define('localStorage', questionnaireStyleOriginalStorage);
}

const collectionStyleItem = {
  id: 'style-collection', questionnaireId: 'style-questionnaire', collectionMode: 'guardian_questionnaire',
  title: '本学期学生课外阅读与体育活动情况采集', description: '请根据实际情况填写。',
  creatorName: '演示老师', respondentLabel: '学生家长', completedAt: '2026-10-19 09:00',
  questions: [
    { id: 'reading', type: 'text', title: '近期阅读情况', required: true, options: [] },
    { id: 'notes', type: 'text', title: '其他补充', required: false, options: [] },
  ], answers: { reading: '每天阅读半小时。' },
};
for (const collectionMode of ['guardian_questionnaire', 'student_information']) {
  await renderPage('采集记录详情（' + collectionMode + '）', () => import('../mobile-app/views/student-collection/StudentCollectionRecordDetailView'), {
    item: { ...collectionStyleItem, collectionMode }, onBack: noop,
  }, html => {
    for (const expected of ['每天阅读半小时。', '未填写', collectionMode === 'guardian_questionnaire' ? '家长问卷' : '学生采集']) {
      if (!plainText(html).includes(expected)) throw new Error('采集详情缺少预期内容：' + expected);
    }
  });
}
for (const hasItems of [true, false]) {
  await renderPage('采集记录列表（' + (hasItems ? '有记录' : '空态') + '）', () => import('../mobile-app/views/student-collection/StudentCollectionHistoryTab'), {
    items: hasItems ? [collectionStyleItem] : [], selectedTerm: 'style-term',
    termOptions: [{ value: 'style-term', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31' }],
    onSelectedTermChange: noop, onOpen: noop,
  }, html => {
    const expected = hasItems ? '2026年10月' : '暂无采集记录';
    if (!plainText(html).includes(expected)) throw new Error('采集列表缺少预期内容：' + expected);
  });
}
for (const scenario of [
  { label: '可管理', classes: MOCK_CLASSES, canEditRecords: true, canDeleteRecords: true },
  { label: '只读', classes: MOCK_CLASSES, canEditRecords: false, canDeleteRecords: false },
  { label: '无班级', classes: [], canEditRecords: false, canDeleteRecords: false },
]) {
  await renderPage('班级评价记录查询（' + scenario.label + '）', () => import('../mobile-app/views/EvaluationRecordsLogView'), {
    currentSpace: profileSpace, ...scenario,
  }, html => {
    if (scenario.classes.length === 0 && !plainText(html).includes('暂无评价记录')) throw new Error('无班级时应展示评价记录空态');
  });
}
await renderPage('班级评价三级指标编辑器', () => import('../mobile-app/components/evaluation/EvaluationIndicatorCascadePicker'), {
  value: ['德育', '团结友爱', '主动帮助同学'], options: [['德育', '体育'], ['团结友爱'], ['主动帮助同学']], onChange: noop,
}, html => {
  if (!html.includes('aria-selected="true"') || !html.includes('aria-selected="false"')) throw new Error('指标编辑器应保留选中和未选中状态');
});

const evaluationStyleRecord = {
  id: 'style-evaluation-positive', evaluation_date: '2026-10-19',
  indicatorPath: ['德育', '团结友爱', '主动帮助同学解决学习中的困难'],
  scoreChange: 2, isBad: false, aiComment: '主动帮助同学整理学习资料，并耐心讲解不理解的内容。',
  description: '今天主动帮助同桌整理复习资料。', teacherId: 'style-teacher', teacherName: '负责跨学科教学的演示老师',
};
const evaluationStyleNegative = {
  ...evaluationStyleRecord, id: 'style-evaluation-negative', evaluation_date: '2026-09-18',
  scoreChange: -1, isBad: true, teacherId: 'style-other-teacher', teacherName: '另一位老师',
  aiComment: '需要按时完成课堂练习，遇到困难可以主动寻求帮助。',
  revisions: [{ id: 'style-revision', editedAt: '2026-10-19T09:00:00',
    editedByTeacherId: 'style-teacher', editedByTeacherName: '演示老师', reason: '核对原始记录后修正指标。', previous: evaluationStyleRecord }],
};
for (const scenario of [
  { label: '独立列表跨月记录', expected: '2026年9月' },
  { label: '学生详情嵌入列表', embedded: true, expected: evaluationStyleRecord.aiComment },
  { label: '家长评价只读详情', records: [{ ...evaluationStyleRecord, source: 'parent', indicatorPath: [], scoreChange: 0 }], initialRecordId: evaluationStyleRecord.id, expected: evaluationStyleRecord.aiComment, editable: false, parentRecord: true },
  { label: '可删除评价菜单', embedded: true, onDeleteRecord: noop, expected: '评价记录', deletable: true },
  { label: '空列表', records: [], expected: '没有符合条件的评价记录' },
  { label: '本人评价详情', initialRecordId: evaluationStyleRecord.id, expected: '原始记录', editable: true },
  { label: '他人评价只读详情', initialRecordId: evaluationStyleNegative.id, expected: '原始记录', editable: false },
  { label: '修改本人评价', initialRecordId: evaluationStyleRecord.id, initialRecordPage: 'edit', expected: '评价分值' },
  { label: '班主任修改他人评价', initialRecordId: evaluationStyleNegative.id, initialRecordPage: 'edit', canEditOtherTeachersRecords: true, expected: '评价分值' },
]) {
  await renderPage('学生评价记录（' + scenario.label + '）', () => import('../mobile-app/views/StudentEvaluationRecordsView'), {
    records: [evaluationStyleRecord, evaluationStyleNegative], selectedTerm: 'style-term',
    termOptions: [{ value: 'style-term', label: '2026-2027学年上学期', startDate: '2026-09-01', endDate: '2027-01-31' }],
    currentTeacherId: 'style-teacher', currentTeacherName: '演示老师', canEditOtherTeachersRecords: false,
    onSelectedTermChange: noop, onUpdateRecord: noop, onBack: noop, ...scenario,
  }, html => {
    if (!plainText(html).includes(scenario.expected)) throw new Error('评价记录缺少预期内容：' + scenario.expected);
    if (scenario.deletable && !html.includes('aria-label="更多评价操作"')) throw new Error('可删除评价缺少更多菜单');
    if (scenario.parentRecord && (plainText(html).includes('原始记录') || plainText(html).includes('AI 智能解读') || plainText(html).includes('诚实守信'))) throw new Error('家长评价详情不应展示学校指标或固定标题');
    if (scenario.embedded && (plainText(html).includes('AI 智能解读') || plainText(html).includes(evaluationStyleRecord.indicatorPath.join(' / ')))) throw new Error('列表不应显示固定标题或指标路径');
    if (scenario.editable !== undefined && html.includes('aria-label="修改评价"') !== scenario.editable) {
      throw new Error('评价详情修改入口与当前教师权限不符');
    }
  });
}

const { DEFAULT_PLATFORM_MEDALS } = await import('../mobile-app/domain/medal');
const { STUDENT_TERM_OPTIONS } = await import('../mobile-app/domain/studentTerms');
const chronologicalMedalTerms = STUDENT_TERM_OPTIONS.toReversed();
const studentMedals = DEFAULT_PLATFORM_MEDALS.map((definition, index) => ({
  definition, quantity: [1, 2, 3, 10, 100][index], awards: [],
}));
for (const medals of [studentMedals, []]) {
  await renderPage(
    medals.length ? '我的奖章（已获奖章）' : '我的奖章（无奖章）',
    () => import('../mobile-app/views/StudentMedalDetailView'),
    {
      studentName: demoStudents[0].name,
      medalTerms: chronologicalMedalTerms.map(term => ({ term, medals: term.isCurrent ? medals : [] })),
      onBack: noop,
    },
    html => {
      const header = html.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? '';
      if (!/<h1\b[^>]*><img\b[^>]*\balt="我的奖章"/.test(header)
        || !html.includes('aria-label="返回学生详情"')
        || !header.includes('absolute inset-0 block h-full w-full max-w-none object-cover')
        || html.includes('role="dialog"')) {
        throw new Error('我的奖章应以带有图片标题和返回按钮的独立页面展示');
      }
      const headerClipId = header.match(/clip-path:url\(#([^)]*)\)/)?.[1];
      if (!header.includes('pt-[min(var(--tm-space-6),max(var(--mini-program-status-bar-height,0px),env(safe-area-inset-top,0px)))]')
        || !header.includes('origin-top -scale-y-100')
        || !headerClipId
        || !html.includes(`<clipPath id="${headerClipId}" clipPathUnits="objectBoundingBox">`)) {
        throw new Error('我的奖章头图应保留顶部安全区、金色背景和底边弧线');
      }
      const content = plainText(html);
      if (!content.includes('（本学期）') || !html.includes('inert=""')) {
        throw new Error('我的奖章应默认打开本学期，往期卡片可切换查看');
      }
      const termPagination = html.match(/<nav\b[^>]*aria-label="切换奖章学期"[\s\S]*?<\/nav>/)?.[0] ?? '';
      if ((termPagination.match(/<button\b/g) ?? []).length !== chronologicalMedalTerms.length
        || !termPagination.includes('aria-label="2026-2027学年 上学期" aria-current="page"')
        || !termPagination.includes('h-0.5 w-full rounded-full')
        || !termPagination.includes('bg-[#18647950]')
        || !termPagination.includes('bg-[#18647920]')
        || /aria-label="[上下]一学期"/.test(html)
        || !html.includes('pb-[max(var(--tm-space-2),var(--mini-program-bottom-safe-area,0px),env(safe-area-inset-bottom,0px))]')) {
        throw new Error('底部应按学期展示细分页条并突出本学期，白卡和分页条应避开手机底部安全区');
      }
      const termCards = html.match(/<article\b[\s\S]*?<\/article>/g) ?? [];
      if (termCards.length !== chronologicalMedalTerms.length
        || termCards.some((card, index) => {
          const term = chronologicalMedalTerms[index];
          const heading = card.match(/<h2\b[^>]*>([^<]*)<\/h2>/)?.[1];
          return !card.includes(`aria-label="${term.label}"`)
            || heading !== `${term.label.replace(/\s+/g, '')}${term.isCurrent ? '（本学期）' : ''}`;
        })
        || !termCards.at(-1)?.includes('data-view-scroll-root="true"')
        || termCards.some(card => !card.includes('h-full w-full min-w-0 shrink-0 overflow-x-hidden overflow-y-auto'))
        || !html.includes('select-none overflow-clip')
        || !html.includes('[touch-action:pan-y_pinch-zoom]')
        || !html.includes(`transform:translateX(calc(${-(chronologicalMedalTerms.length - 1)} * (100% - 2 * var(--medal-term-card-gutter) + var(--medal-term-card-gap))))`)
        || !html.includes('--medal-term-card-gap:var(--tm-space-2);--medal-term-card-gutter:var(--tm-space-6)')) {
        throw new Error('学期卡片应按时间顺序展示卡内学期标题，每次只停靠一张卡片');
      }
      if (medals.length) {
        const tiles = html.match(/<li\b[\s\S]*?<\/li>/g) ?? [];
        if (!html.includes('grid grid-cols-3')
          || !html.includes('max-w-[var(--tm-medal-grid-icon-size)]')
          || !medals.every(({ definition, quantity }, index) => {
            const tile = tiles[index] ?? '';
            const layers = Array.from(tile.matchAll(/style="transform:translateX\((\d+)px\)"/g), match => Number(match[1]));
            const countLabel = tile.match(/>\*(\d+)<\/span>/)?.[1];
            return tile.includes(definition.name)
              && tile.includes('aria-haspopup="dialog"')
              && tile.includes('items-baseline justify-center')
              && tile.includes('min-w-0 truncate')
              && layers.join(',') === [8, 4, 0].slice(-Math.min(quantity, 3)).join(',')
              && countLabel === (quantity > 1 ? String(quantity) : undefined);
          })) {
          throw new Error('三列奖章应水平向右叠放，最多三层，名称和多枚数量应在同一行');
        }
      } else if (!content.includes('本学期暂无奖章')) {
        throw new Error('无奖章的学期应显示空状态文字');
      }
    },
  );
}

const { MOCK_BEHAVIOR_RECORDS, MOCK_MULTI_INDICATOR_STUDENT_EVALUATION } = await import('../mobile-app/constants');
await renderPage('学生详情（实际积分）', () => import('../mobile-app/views/DashboardView'), {
  student: { ...demoStudents[0], gender: 'male', studentNo: '00301' },
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  scores: [
    { category: 'moral', label: '德育', score: 1250 },
    { category: 'intellectual', label: '智育', score: -25 },
    { category: 'physical', label: '体育', score: 0 },
    { category: 'aesthetic', label: '美育', score: 10 },
    { category: 'labor', label: '劳育', score: 15 },
  ],
  growthReports: [],
  collectionHistory: [],
  evaluationRecords: [MOCK_MULTI_INDICATOR_STUDENT_EVALUATION, ...MOCK_BEHAVIOR_RECORDS],
  currentTeacherId: 'render-smoke-teacher',
  currentTeacherName: '演示老师',
  canEditOtherTeachersEvaluationRecords: false,
  campusCoinDetail: { balance: 0, issueRecords: [], consumeRecords: [], settlementEstimate: { period: 'weekly', amount: 0 } },
  onBack: noop,
  onEditBasicInfo: noop,
  onUpdateStudentStatus: noop,
  onViewCampusCoins: noop,
  onViewMedals: noop,
  onUpdateEvaluationRecord: noop,
  onViewCollectionRecord: noop,
  onOpenStudentArchive: noop,
}, html => {
  const plainHtml = plainText(html);
  const studentDetailRoot = plainHtml.match(/<div class="student-detail-page\b[^>]*>/)?.[0] ?? '';
  if (!studentDetailRoot.includes('data-color-theme="yellow"')
      || !studentDetailRoot.includes('--student-detail-growth-indicator-active-bg:#FFCE26')
      || !studentDetailRoot.includes('--student-detail-action-text:#9E5D00')
      || /--tm-status-(?:negative|positive)/.test(studentDetailRoot)) {
    throw new Error('学生详情首页应继承全局晨光晴金底座并仅注入页面专属变量');
  }
  const profileMetrics = plainHtml.match(/<ul class="student-detail-profile-metrics"[^>]*>[\s\S]*?<\/ul>/)?.[0] ?? '';
  const metricLabels = Array.from(profileMetrics.matchAll(/class="student-detail-profile-metric-label">([^<]+)<\/span>/g), match => match[1]);
  if (metricLabels.join('/') !== '成长币/档案/问卷'
      || !plainHtml.includes('class="student-detail-profile-edit">编辑信息')) {
    throw new Error('资料卡应展示右上角编辑信息及成长币、档案、问卷三列概况');
  }
  const glass = plainHtml.match(/<svg[^>]*class="student-detail-profile-glass"[^>]*>([\s\S]*?)<\/svg>/)?.[1] ?? '';
  const coveredPath = glass.match(/<mask\b[\s\S]*?<path d="([^"]+)" fill="black"/)?.[1];
  const frontPath = glass.match(/<\/defs>[\s\S]*?<path d="([^"]+)" fill="url\(/)?.[1];
  if (!frontPath || frontPath !== coveredPath || !/<\/defs><rect\b[^>]+mask="url\(/.test(glass)) {
    throw new Error('资料卡填充和后层遮罩应共用一条连续轮廓');
  }
  const profileName = plainHtml.match(/<h1\b[^>]*id="student-detail-profile-name"[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '';
  if (/<header\b[^>]*class="student-detail-header(?:\s|")|>学生详情</.test(plainHtml)
      || !/<button\b[^>]*aria-label="演示学生1，编辑学生信息"[^>]*>演示学生1<\/button>/.test(profileName)
      || !/<button\b[^>]*class="student-detail-profile-back"[^>]*aria-label="返回"/.test(plainHtml)) {
    throw new Error('学生详情首页应直接显示姓名主标题和资料卡上方的返回按钮');
  }
  const profileToolbar = plainHtml.match(/<div class="student-detail-profile-toolbar">([\s\S]*?)<section class="student-detail-profile\b/)?.[1] ?? '';
  if (!profileToolbar || /<select\b/.test(profileToolbar)) {
    throw new Error('学生详情首页暂不展示学期切换胶囊');
  }
  const profileAvatar = plainHtml.match(/<button\b[^>]*student-detail-profile-avatar-frame[^>]*aria-label="编辑头像和性别，男生"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
  const profileGenderBadge = profileAvatar.match(/<span aria-hidden="true"[^>]*><svg data-gender-icon="male"[^>]*>/)?.[0] ?? '';
  const profileMeta = plainHtml.match(/<button\b[^>]*student-detail-profile-meta[^>]*aria-label="三年级1班，学号 00301，编辑学生信息"[^>]*>([\s\S]*?)<\/button>/)?.[1] ?? '';
  if (!profileGenderBadge.includes('h-3.5 w-3.5')
      || !profileGenderBadge.includes('[background-image:var(--tm-student-card-gender-male-bg)]')
      || !profileGenderBadge.includes('h-2.5 w-2.5 text-white')
      || !plainHtml.includes('aria-label="在校，查看学籍状态操作"')
      || !profileMeta) {
    throw new Error('资料卡的头像与性别、班级与学号应可点按编辑，学籍状态保留独立入口');
  }
  if (profileMeta !== '<span>三年级<span class="tm-numeral">1</span>班</span><span><span class="tm-numeral">00301</span></span>') {
    throw new Error('班级及学号的数字应使用统一数字字体，并保留学号前导零');
  }
  for (const text of ['获得奖章', '成长报告', '五育成长曲线', '按周', '按月', '筛选']) {
    if (!plainHtml.includes(text)) throw new Error('学生详情缺少：' + text);
  }
  if (!/<h2\b[^>]*id="student-detail-timeline-title"[^>]*>动态<\/h2>/.test(plainHtml)
      || plainHtml.includes('student-detail-timeline-total')
      || plainHtml.includes('里程碑')) {
    throw new Error('学生详情应直接展示动态板块且动态标题后不展示统计数字');
  }
  const growthHeader = plainHtml.match(/<div class="student-detail-growth-header">([\s\S]*?)<div class="student-detail-growth-indicators"/)?.[1] ?? '';
  if (!growthHeader.includes('<div class="student-detail-growth-title-row">')
      || !growthHeader.includes('aria-label="成长曲线统计周期"')
      || !growthHeader.includes('<p class="student-detail-growth-total">总分 <strong>1613</strong></p>')
      || !growthHeader.includes('role="switch" aria-checked="true"')) {
    throw new Error('成长曲线头部应同行展示标题与周期切换，下方默认展示含基础分总分与含基础分开关');
  }
  const indicatorLabels = Array.from(
    plainHtml.matchAll(/class="student-detail-growth-indicator"[^>]*><span class="student-detail-growth-indicator-pill"><span class="student-detail-growth-indicator-name">([^<]+)<\/span><span class="student-detail-growth-indicator-score">([^<]+)<\/span><\/span>/g),
    ([, name, score]) => `${name.trim()} ${score}`,
  );
  if (indicatorLabels.join('/') !== '崇德 1312/求知 36/向阳 60/尚美 70/躬行 75/乐创 60') {
    throw new Error('成长曲线默认含基础分模式应按目录顺序展示各一级指标基础分与净得分之和');
  }
  if (!plainHtml.includes('aria-label="崇德按周含基础分累计积分') || !plainHtml.includes('1312 分')) throw new Error('成长曲线应保留含基础分的实际分项积分');
  const multiIndicatorEvents = [...plainHtml.matchAll(/<article class="student-detail-timeline-card is-entry">([\s\S]*?)<\/article>/g)]
    .map(([, article]) => article)
    .filter(article => article.includes(MOCK_MULTI_INDICATOR_STUDENT_EVALUATION.description));
  const [multiIndicatorCard] = multiIndicatorEvents;
  if (multiIndicatorEvents.length !== 1
      || (multiIndicatorCard.match(/class="student-detail-timeline-path"/g) ?? []).length !== 2
      || !/友善交往[\s\S]*?>\+2<span class="sr-only">分<\/span>[\s\S]*?科学学科[\s\S]*?>\+1<span class="sr-only">分<\/span>/.test(multiIndicatorCard)
      || (multiIndicatorCard.match(/student-detail-timeline-score is-positive/g) ?? []).length !== 2) {
    throw new Error('同一事件应在一张动态卡片内展示两条独立的、方向一致的指标计分');
  }
  if (!plainHtml.includes('dateTime="2026-11-03"') || !plainHtml.includes('主动收拾餐桌，认真完成清洁任务。')) throw new Error('首页动态应呈现实际评价记录及日期');
});

await renderPage('学生详情（净得分口径）', () => import('../mobile-app/views/DashboardView'), {
  student: { ...demoStudents[0], gender: 'male', studentNo: '00301' },
  classInfo: {
    ...rosterClass,
    studentCardDisplaySettings: {
      showLevel: true,
      levelForm: 'score',
      showFullStudentNo: false,
      showGender: true,
      showEvaluation: false,
      showPraise: true,
      showCriticism: true,
    },
  },
  onUpdateStudentCardDisplaySettings: noop,
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  scores: [
    { category: 'moral', label: '德育', score: 1250 },
    { category: 'intellectual', label: '智育', score: -25 },
    { category: 'physical', label: '体育', score: 0 },
    { category: 'aesthetic', label: '美育', score: 10 },
    { category: 'labor', label: '劳育', score: 15 },
  ],
  growthReports: [],
  collectionHistory: [],
  evaluationRecords: [MOCK_MULTI_INDICATOR_STUDENT_EVALUATION, ...MOCK_BEHAVIOR_RECORDS],
  currentTeacherId: 'render-smoke-teacher',
  currentTeacherName: '演示老师',
  canEditOtherTeachersEvaluationRecords: false,
  campusCoinDetail: { balance: 0, issueRecords: [], consumeRecords: [], settlementEstimate: { period: 'weekly', amount: 0 } },
  onBack: noop,
  onEditBasicInfo: noop,
  onUpdateStudentStatus: noop,
  onViewCampusCoins: noop,
  onViewMedals: noop,
  onUpdateEvaluationRecord: noop,
  onViewCollectionRecord: noop,
  onOpenStudentArchive: noop,
}, html => {
  const plainHtml = plainText(html);
  const growthHeader = plainHtml.match(/<div class="student-detail-growth-header">([\s\S]*?)<div class="student-detail-growth-indicators"/)?.[1] ?? '';
  if (!growthHeader.includes('<p class="student-detail-growth-total">总分 <strong>1253</strong></p>')
      || !growthHeader.includes('role="switch" aria-checked="false"')) {
    throw new Error('班级卡片设为净得分时，学生详情应同步关闭含基础分开关，仍显示“总分”且非负数不带加号');
  }
  const indicatorLabels = Array.from(
    plainHtml.matchAll(/class="student-detail-growth-indicator"[^>]*><span class="student-detail-growth-indicator-pill"><span class="student-detail-growth-indicator-name">([^<]+)<\/span><span class="student-detail-growth-indicator-score">([^<]+)<\/span><\/span>/g),
    ([, name, score]) => `${name.trim()} ${score}`,
  );
  if (indicatorLabels.join('/') !== '崇德 1252/求知 -24/向阳 0/尚美 10/躬行 15/乐创 0') {
    throw new Error('关闭含基础分时应展示各一级指标净得分，非负数不带加号、负数保留负号');
  }
  if (!plainHtml.includes('aria-label="崇德按周不含基础分累计积分') || !plainHtml.includes('1252 分')) {
    throw new Error('关闭含基础分时折线图应展示不含基础分的累计积分');
  }
});

const { teacherIndicatorCatalogs } = await import('../mobile-app/data/teacherIndicatorCatalog');
await renderPage('学生五育成长曲线（零净分含基础分）', () => import('../mobile-app/components/student-detail/StudentDetailGrowthChart'), {
  indicators: teacherIndicatorCatalogs.student.levels,
  scores: [], records: [], term: STUDENT_TERM_OPTIONS[1], totalScore: 360,
  includeBaseScore: true, onIncludeBaseScoreChange: noop,
}, html => {
  const text = plainText(html);
  const baseChart = text.match(/aria-label="崇德按周含基础分累计积分，([^"]+)"/)?.[1] ?? '';
  if (!text.includes('总分 <strong>360</strong></p>')
      || !text.includes('role="switch" aria-checked="true"')
      || !/(?:\d{2}\/\d{2} 60 分，){4}\d{2}\/\d{2} 60 分/.test(baseChart)) {
    throw new Error('零净分且含基础分时应展示基础分总分、开启态开关与五个 60 分基础分点');
  }
});

await renderPage('学生五育成长曲线（零积分关闭基础分）', () => import('../mobile-app/components/student-detail/StudentDetailGrowthChart'), {
  indicators: teacherIndicatorCatalogs.student.levels,
  scores: [], records: [], term: STUDENT_TERM_OPTIONS[1], totalScore: 0,
  includeBaseScore: false, onIncludeBaseScoreChange: noop,
}, html => {
  const text = plainText(html);
  const zeroChart = text.match(/aria-label="崇德按周不含基础分累计积分，([^"]+)"/)?.[1] ?? '';
  if (!text.includes('总分 <strong>0</strong></p>')
      || !text.includes('role="switch" aria-checked="false"')
      || !/(?:\d{2}\/\d{2} 0 分，){4}\d{2}\/\d{2} 0 分/.test(zeroChart)) {
    throw new Error('关闭含基础分且零积分时应展示 0 分总分和带五个零分点的折线图');
  }
});

await renderPage('学生五育成长曲线（无基础分自动隐藏开关）', () => import('../mobile-app/components/student-detail/StudentDetailGrowthChart'), {
  indicators: teacherIndicatorCatalogs.student.levels.map(item => ({ ...item, baseScore: 0 })),
  scores: [], records: [], term: STUDENT_TERM_OPTIONS[1], totalScore: 0,
  includeBaseScore: true, onIncludeBaseScoreChange: noop,
}, html => {
  const text = plainText(html);
  const zeroChart = text.match(/aria-label="崇德按周不含基础分累计积分，([^"]+)"/)?.[1] ?? '';
  if (!text.includes('总分 <strong>0</strong></p>')
      || text.includes('role="switch"')
      || !/(?:\d{2}\/\d{2} 0 分，){4}\d{2}\/\d{2} 0 分/.test(zeroChart)) {
    throw new Error('学校未配置基础分时应自动隐藏含基础分开关并展示 0 分总分');
  }
});

for (const scenario of [
  { label: '有学生', students: rosterStudents },
  { label: '空班', students: [] },
]) {
  await renderPage('发放奖章（' + scenario.label + '）', () => import('../mobile-app/views/MedalIssuanceView'), {
    classInfo: rosterClass, students: scenario.students, onBack: noop,
  });
}
const { createDefaultSchoolMedalSettings, getManuallyIssuableMedals } = await import('../mobile-app/domain/schoolMedals');
const defaultSchoolMedals = createDefaultSchoolMedalSettings();
for (const { label, medals } of [
  { label: '平台奖章默认开放', medals: getManuallyIssuableMedals(defaultSchoolMedals) },
  { label: '暂无可发放奖章', medals: [] },
]) {
  await renderPage('发放奖章（' + label + '）', () => import('../mobile-app/views/MedalIssuanceView'), {
    classInfo: rosterClass, students: rosterStudents, onBack: noop,
    schoolMedals: medals, onIssueSchoolMedals: async () => '发放成功',
  }, html => {
    assertPageTabs(html, '奖章分类', '平台奖章');
    if (!html.includes('学校特色奖章')) throw new Error('学校奖章为空时仍应显示分类页签');
    if (!html.includes('overflow-y-auto bg-[var(--tm-page-plain-content-bg)]')) throw new Error('奖章页签下方应使用公共内容背景');
    if (!medals.length && !html.includes('暂无可发放的奖章')) throw new Error('暂无可发放奖章时应展示缺省态');
  });
}
const configuredSchoolMedals = {
  ...defaultSchoolMedals,
  availableMedalIds: [],
  customMedals: [{ id: 'school-reading-star', name: '悦读之星', scope: 'school', icon: 'book', quantity: 1 }],
};
for (const { label, settings } of [
  { label: '默认配置', settings: defaultSchoolMedals },
  { label: '保留已有学校发放配置', settings: configuredSchoolMedals },
]) {
  await renderPage('奖章设置（' + label + '）', () => import('../mobile-app/views/SchoolMedalSettingsView'), {
    settings, onBack: noop, onSaveCustomMedal: async () => {}, onDeleteCustomMedal: async () => {},
  }, html => {
    assertPageTabs(html, '奖章类型', '平台奖章');
    const surfaces = ['bg-[var(--tm-page-plain-header-bg)]', 'bg-[var(--tm-page-plain-content-bg)]'];
    const gallery = [
      'bg-[var(--tm-bg-surface)]', 'grid-cols-4 gap-y-[var(--tm-space-2)]', '进步之星', '三好学生', '五育之星',
      'space-y-[var(--tm-layout-card-gap)]',
      'pt-[var(--tm-layout-first-card-gap)]',
      'h-[var(--tm-medal-settings-icon-size)]', 'w-[var(--tm-medal-settings-icon-size)]',
    ];
    for (const text of ['平台奖章', '学校特色奖章', 'role="tablist"', ...surfaces, ...gallery]) {
      if (!html.includes(text)) throw new Error('奖章设置缺少：' + text);
    }
    for (const text of ['奖章库', '>移除<', '新增奖章', '悦读之星', 'role="switch"']) {
      if (html.includes(text)) throw new Error('奖章设置出现多余内容：' + text);
    }
  });
}
await renderPage('发放奖章（旧版停用的学校特色奖章）', () => import('../mobile-app/views/MedalIssuanceView'), {
  classInfo: rosterClass, students: rosterStudents, onBack: noop,
  schoolMedals: getManuallyIssuableMedals(configuredSchoolMedals),
  onIssueSchoolMedals: async () => '发放成功',
}, html => {
  if (!html.includes('悦读之星')) throw new Error('应展示旧版停用的学校特色奖章');
  if (['进步之星', '新增奖章', '班级奖章'].some(label => html.includes(label))) throw new Error('该场景应只展示学校特色奖章');
});
await renderPage('设置兑换密码（空班）', () => import('../mobile-app/views/bank-password/BankPasswordView'), {
  classInfo: rosterClass, currentSpace: profileSpace, students: [], onBack: noop,
});
await renderPage('更新人脸（空班）', () => import('../mobile-app/views/face-update/FaceUpdateView'), {
  classInfo: { ...rosterClass, id: 'style-face-empty' }, currentSpace: profileSpace, students: [], onBack: noop,
});

const homeworkFixture = {
  id: 'style-homework', schoolId: profileSpace.id, schoolName: profileSpace.title,
  classId: rosterClass.id, className: rosterClass.name, subject: '语文', teacherName: rosterTeacher.name,
  date: '2026-10-19', title: '阅读课文并完成课后练习，记录需要讲解的问题', source: 'manual', creatorName: rosterTeacher.name,
  createdAt: '2026-10-19T08:00:00', updatedAt: '2026-10-19T08:00:00',
  results: rosterStudents.map((student, index) => ({ studentId: student.id, studentNo: String(index + 1), studentName: student.name, status: 'good' })),
};
for (const scenario of [
  { label: '有作业', assignments: [homeworkFixture], subjects: ['语文', '数学'] },
  { label: '暂无作业', assignments: [], subjects: ['语文'] },
  { label: '未配置学科', assignments: [], subjects: [] },
]) {
  await renderPage('作业录入（' + scenario.label + '）', () => import('../mobile-app/views/HomeworkEntryView'), {
    schoolId: profileSpace.id, schoolName: profileSpace.title, classInfo: rosterClass, currentSpace: profileSpace,
    students: rosterStudents, subjects: scenario.subjects, teacherName: rosterTeacher.name,
    assignments: scenario.assignments, onSaveAssignment: noop, onBack: noop,
  });
}
for (const scenario of [
  { label: '无任务', tasks: [] },
  { label: '待核对与已完成', tasks: [
    { id: 'style-import-pending', fileName: '作业记录表.jpg', className: rosterClass.name, subject: '语文', teacherName: rosterTeacher.name,
      assignments: [homeworkFixture], issues: [{ id: 'style-issue', type: 'low_confidence', message: '请核对学生等级', resolved: false }] },
    { id: 'style-import-done', fileName: '已核对记录表.jpg', className: rosterClass.name, subject: '数学', teacherName: rosterTeacher.name,
      assignments: [homeworkFixture], issues: [] },
  ] },
]) {
  await renderPage('批量作业录入（' + scenario.label + '）', () => import('../mobile-app/views/HomeworkBatchImportView'), {
    schoolId: profileSpace.id, schoolName: profileSpace.title, operatorName: rosterTeacher.name,
    rosters: [], assignments: [homeworkFixture], tasks: scenario.tasks,
    classes: [rosterClass], currentSpace: profileSpace, onChangeTasks: noop,
    onSubmitAssignments: () => ({ saved: 0, skipped: 0 }), onSyncAssignments: noop, onDeleteTask: noop, onBack: noop,
  });
}

const growthStyleRecord = { id: 'style-growth', studentId: rosterStudents[0].id, recordedAt: '2026-10-19',
  values: { height_cm: 150, weight_kg: 40 }, sourceType: 'mobile-entry', sourceLabel: '教师手机端新增',
  sourceRecordId: 'style-source', version: 1, createdAt: '2026-10-19', updatedAt: '2026-10-19' };
const healthStyleRecord = { id: 'style-health', studentId: rosterStudents[0].id, examDate: '2026-10-19',
  heightCm: 150, weightKg: 40, bmi: 17.8, nakedVisionLeft: '5.0', nakedVisionRight: '5.0',
  correctedVisionLeft: '', correctedVisionRight: '', glassesType: '不戴镜', conclusion: '演示体检记录', conclusionTags: [],
  sourceType: 'mobile-entry', sourceLabel: '教师手机端新增', version: 1, createdAt: '2026-10-19', updatedAt: '2026-10-19', corrections: [] };
for (const scenario of [
  { label: '有记录可编辑', empty: false, canEdit: true },
  { label: '有记录只读', empty: false, canEdit: false },
  { label: '无记录可编辑', empty: true, canEdit: true },
  { label: '无记录只读', empty: true, canEdit: false },
]) {
  const growthProps = { studentId: rosterStudents[0].id, studentName: rosterStudents[0].name,
    canEdit: scenario.canEdit, operator: rosterTeacher.name, onBack: noop, onSaved: noop };
  await renderPage('成长数据（' + scenario.label + '）', () => import('../mobile-app/views/student-growth/StudentBodyMeasurementsView'), {
    ...growthProps, records: scenario.empty ? [] : [growthStyleRecord],
  });
  await renderPage('体检记录（' + scenario.label + '）', () => import('../mobile-app/views/student-growth/StudentHealthRecordsView'), {
    ...growthProps, records: scenario.empty ? [] : [healthStyleRecord],
  });
}
await renderPage('学生详情（成长报告目录）', () => import('../mobile-app/views/DashboardView'), {
  student: rosterStudents[0], classInfo: rosterClass, currentSpace: profileSpace, initialSection: 'report',
  scores: [], growthReports: [{ id: 'render-smoke-student-report', title: '11月成长报告', date: '2026-11' }], collectionHistory: [], evaluationRecords: [],
  campusCoinDetail: GET_MOCK_CAMPUS_COIN_DETAIL(rosterStudents[0]), currentTeacherId: rosterTeacher.id,
  currentTeacherName: rosterTeacher.name, canEditOtherTeachersEvaluationRecords: false,
  onBack: noop, onEditBasicInfo: noop, onUpdateStudentStatus: noop, onViewCampusCoins: noop, onViewMedals: noop, onViewTermReport: noop, onViewInitialImagingReport: noop, onViewGrowthReport: noop,
  onUpdateEvaluationRecord: noop, onViewCollectionRecord: noop, onOpenStudentArchive: noop,
}, html => {
  const reportHtml = plainText(html);
  if (!reportHtml.includes('data-color-theme="yellow"') || reportHtml.includes('--tm-brand-primary:#FFD700')) {
    throw new Error('成长报告子页面应继承最新晨光晴金设计令牌底座');
  }
  if (/<select\b/.test(reportHtml)) {
    throw new Error('成长报告学期筛选应升级为轻盈工具行与晨光晴金底部抽屉，不再使用原生 select');
  }
  if (!/<h1\b[^>]*>成长报告<\/h1>/.test(reportHtml) || !reportHtml.includes('aria-label="返回"')) {
    throw new Error('成长报告子页面应保留标题与返回按钮');
  }
  for (const label of ['初成像', '2026年10月30日 生成', '期末报告', '2026年11月30日 生成', '月度报告（2026年11月）', '2026年12月1日 生成']) {
    if (!reportHtml.includes(label)) throw new Error('成长报告目录缺少：' + label);
  }
  if ((reportHtml.match(/class="student-growth-report-card__art"/g)?.length ?? 0) !== 3) {
    throw new Error('成长报告目录每张报告卡片应展示对应的晴光微瓷主体直出图标');
  }
  if ((reportHtml.match(/class="student-growth-report-card__date tm-numeral"/g)?.length ?? 0) !== 3) {
    throw new Error('成长报告目录每张报告卡片均应统一展示生成时间');
  }
  if (!/>共 <span[^>]*class="[^"]*tm-numeral[^"]*"[^>]*>3<\/span> 份</.test(reportHtml)) {
    throw new Error('成长报告目录应使用等宽数字展示本学期报告份数');
  }
  for (const forbidden of ['阶段与专项报告', '月度成长报告', '学期报告', '本月在德育方面表现优异', '吴浩 · 示例报告']) {
    if (reportHtml.includes(forbidden)) {
      throw new Error('成长报告目录不应展示冗余分组、重复徽标或硬编码假摘要：' + forbidden);
    }
  }
});
await renderPage('学生详情（成长报告目录·往期空学期）', () => import('../mobile-app/views/DashboardView'), {
  student: rosterStudents[0], classInfo: rosterClass, currentSpace: profileSpace, initialSection: 'report', initialTerm: '2025-spring',
  scores: [], growthReports: [], collectionHistory: [], evaluationRecords: [],
  campusCoinDetail: GET_MOCK_CAMPUS_COIN_DETAIL(rosterStudents[0]), currentTeacherId: rosterTeacher.id,
  currentTeacherName: rosterTeacher.name, canEditOtherTeachersEvaluationRecords: false,
  onBack: noop, onEditBasicInfo: noop, onUpdateStudentStatus: noop, onViewCampusCoins: noop, onViewMedals: noop, onViewTermReport: noop, onViewInitialImagingReport: noop, onViewGrowthReport: noop,
  onUpdateEvaluationRecord: noop, onViewCollectionRecord: noop, onOpenStudentArchive: noop,
}, html => {
  const reportHtml = plainText(html);
  if (!reportHtml.includes('该学期暂无成长报告') || !reportHtml.includes('role="status"')) {
    throw new Error('无报告的历史学期应复用公共 MobileEmptyState 展示空状态');
  }
});
const termReportCoverAssets = await import('../mobile-app/assets/termReportCovers');
const expectedPrimaryLowerGirlCover = termReportCoverAssets.getTermReportCover({ gender: 'female', grade: '一年级' }).src;
await renderPage('学生初成像（通用报告卡片体系·女生自动适配封面与每板块编辑入口）', () => import('../mobile-app/views/StudentInitialImagingReportView'), {
  spaceId: profileSpace.id,
  studentId: 'smoke-girl-initial',
  student: { id: 'smoke-girl-initial', name: '于思涵', gender: 'female', grade: '一年级', class: '2026级1班', studentNo: '01' },
  currentSpace: profileSpace,
  onBack: noop,
}, html => {
  if (html.includes('<iframe')) throw new Error('重构后的初成像页不应再使用 iframe 嵌套静态页');
  if (!html.includes('data-color-theme="yellow"')) throw new Error('通用报告骨架应保持晨光晴金主题标记并继承全局设计令牌');
  if (!html.includes(expectedPrimaryLowerGirlCover)) throw new Error('女生初成像封面应自动匹配一年级女生插画');
  const text = plainText(html);
  for (const label of [
    '初成像',
    '倾听那些正在发生且千姿百态的成长叙事……',
    '家长问卷 × 学生访谈 × 教师观察',
    '于思涵',
    '一、基础信息汇总',
    '二、成像卡',
    '五育初印象',
    '文明习惯与交往方式',
    '三力小萌芽',
    '光芒图初始方向',
    '需要留意的“待观察区”',
    '成像寄语（给老师自己的一句话提醒）',
    '（此为“待验证的假设”，而非定论。）',
  ]) {
    if (!text.includes(label)) throw new Error('初成像页面缺少校方确认内容：' + label);
  }
  for (const noise of ['待老师核对', '核对提示', '演示模式', '三方对照', '一年级专属画像', '学籍锁定', '报告板块目录']) {
    if (text.includes(noise)) throw new Error('报告页不应展示多余提示或目录废话：' + noise);
  }
  const categoryCount = (html.match(/class="tm-sr-category"/g) ?? []).length;
  if (categoryCount !== 7) throw new Error('报告正文应按 7 个分类层组织，实际为：' + categoryCount);
  const categoryHeaders = html.match(/<header class="tm-sr-category__header">[\s\S]*?<\/header>/g) ?? [];
  if (categoryHeaders.length !== 7 || categoryHeaders.some(header => header.includes('tm-sr-edit-btn'))) {
    throw new Error('编辑按钮应挂在卡片上，而非分类标题行');
  }
  const editButtonCount = (html.match(/tm-sr-edit-btn/g) ?? []).length;
  if (editButtonCount !== 17) throw new Error('封面及全页 16 张内容卡片应各挂 1 个专注编辑按钮（共 17 个），实际为：' + editButtonCount);
  if (!html.includes('data-surface="highlight"') || !html.includes('data-surface="accent"')) {
    throw new Error('初成像应复用统一 ReportSectionCard 轻量化三档表面（highlight / accent）');
  }
  if (!text.includes('新增待观察卡片')) throw new Error('待观察区应支持新增卡片入口');
  if (!html.includes('tm-sr-bottom-bar') || !text.includes('导出') || text.includes('推送给家长')) throw new Error('学生初成像底部操作栏应仅提供导出操作，不展示推送给家长');
});

await renderPage('设置兑换密码页', () => import('../mobile-app/views/bank-password/BankPasswordView'), {
  classInfo: { id: 'render-smoke-class', name: '三年级1班', gradeLevel: '三年级' },
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  students: demoStudents,
  onBack: noop,
}, html => {
  if (!html.includes('••••••')) throw new Error('兑换密码默认应以掩码展示。');
  const doubleQuote = String.fromCharCode(34);
  const revealLabel = 'aria-label=' + doubleQuote + '查看演示学生1兑换密码' + doubleQuote;
  if (!html.includes(revealLabel)) throw new Error('密码掩码时显隐按钮的无障碍名称应为查看加学生姓名加兑换密码。');
});

const faceStudentsWithAvatar = demoStudents.map((student, index) => ({
  ...student,
  avatar: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  studentNo: '0' + (index + 1),
}));

// 人脸页按待录入和已录入分页：默认停在待录入、标签带人数、待录入用卡通头像、已录入用采集照头像。
await renderPage('更新人脸数据页（部分已录入）', () => import('../mobile-app/views/face-update/FaceUpdateView'), {
  classInfo: { id: 'render-smoke-class', name: '三年级1班', gradeLevel: '三年级' },
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  students: faceStudentsWithAvatar,
  onBack: noop,
}, html => {
  const text = html.replace(/<!--[\s\S]*?-->/g, '');
  if (!text.includes('待录入（2）')) throw new Error('待录入标签应显示还剩多少待录入人数。');
  if (!text.includes('已录入（4）')) throw new Error('已录入标签应显示已录入人数。');
  if (!text.includes('录入演示学生5人脸')) throw new Error('默认应停在待录入页，并给出未录入学生的录入入口。');
  if (html.includes('更新演示学生1人脸')) throw new Error('默认待录入页不应渲染已录入学生。');
  if (html.includes('data:image/jpeg')) throw new Error('待录入学生应继续使用默认卡通头像，不使用采集照。');
  if (text.includes('还剩')) throw new Error('已取消顶部统计和进度条，不应再出现剩余人数。');
});

await renderPage('更新人脸数据页（全班已录入）', () => import('../mobile-app/views/face-update/FaceUpdateView'), {
  classInfo: { id: 'render-smoke-class-recorded', name: '三年级2班', gradeLevel: '三年级' },
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  students: faceStudentsWithAvatar.slice(0, 2),
  onBack: noop,
}, html => {
  const text = html.replace(/<!--[\s\S]*?-->/g, '');
  if (!text.includes('待录入（0）')) throw new Error('全班录完后待录入标签应显示 0。');
  if (!text.includes('更新演示学生1人脸')) throw new Error('待录入为空时应直接展示已录入名单。');
  if (!text.includes('清空演示学生1人脸数据') || !text.includes('清空</button>')) throw new Error('已录入学生应直接展示垃圾桶与清空文字入口。');
  if (!html.includes('data:image/jpeg')) throw new Error('已录入学生应展示采集照风格头像。');
});

const faceLibrary = await import('../mobile-app/domain/studentFaceLibrary');
const clearFaceStudents = faceStudentsWithAvatar.slice(0, 2).map(student => ({ ...student, id: 'clear-face-' + student.id }));
faceLibrary.seedClassFaceLibrary('render-smoke-clear-face', clearFaceStudents);
const projectedClearFaceStudents = faceLibrary.applyFaceAvatars(clearFaceStudents);
faceLibrary.clearStudentFace(clearFaceStudents[0].id);
await renderPage('更新人脸数据页（清除后重新进入）', () => import('../mobile-app/views/face-update/FaceUpdateView'), {
  classInfo: { id: 'render-smoke-clear-face', name: '三年级3班', gradeLevel: '三年级' },
  currentSpace: { id: 'render-smoke-space', name: '示范学校' },
  students: projectedClearFaceStudents,
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('待录入（1）') || !text.includes('已录入（1）')) throw new Error('清除后两个页签人数应同步更新。');
  if (!text.includes('录入演示学生1人脸')) throw new Error('清除后的学生应回到待录入名单。');
  if (text.includes('清空演示学生1人脸数据')) throw new Error('待录入学生不应展示清空入口。');
  if (html.includes('data:image/jpeg')) throw new Error('清除后的学生不应继续显示旧采集照。');
});

const meStyleActions = Object.fromEntries([
  'onNavigateToFiles', 'onEditTeacherProfile', 'onOpenTermGenerateModal', 'onViewLeaderReport',
  'onOpenMoralEducationCockpit', 'onOpenWeeklyDutySchedule', 'onOpenParentEvaluationVisibility',
  'onOpenHomeworkBatchImport', 'onOpenSettings', 'onOpenSubjectManagement', 'onOpenDepartmentManagement',
  'onOpenCoinIssuance', 'onOpenSuggestionFeedback', 'onOpenQuestionnaire', 'onOpenAssignedCollections',
  'onOpenArchiveDesign', 'onOpenReportManagement', 'onOpenAiHeadteacherAssistant', 'onOpenAiPrincipalAssistant',
  'onToggleSpaceSheet', 'onOpenBluetoothDevices',
].map(name => [name, noop]));
await renderPage('极速版我的（管理员同样遵守产品范围）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: rosterTeacher, isSpaceSheetOpen: false, pendingCollectionCount: 0,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' },
  availableTools: teacherAppFeatures.lite.meTools, showUnreleasedTools: true,
}, html => {
  if (!html.includes('蓝牙设备') || !html.includes('aria-label="设置"')) throw new Error('极速版缺少蓝牙设备或设置入口');
  if (html.includes('建议反馈')) throw new Error('极速版不再展示建议反馈');
  if (['管理工具', '班主任助理', '校长助理', '报表', '期末报告', '值周安排', '档案设计', '科目管理', '部门管理', '成长币发放'].some(label => html.includes(label))) throw new Error('极速版泄露非核心工具');
});
for (const scenario of [
  { role: 'administrator', type: 'school', pending: 3 },
  { role: 'teacher', type: 'school', pending: 0 },
  { role: 'owner', type: 'personal', pending: 1 },
]) {
  await renderPage('我的页面（' + scenario.role + '）', () => import('../mobile-app/views/MeView'), {
    ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
    currentSpace: { ...profileSpace, role: scenario.role, type: scenario.type }, pendingCollectionCount: scenario.pending,
  }, html => {
    const text = plainText(html);
    if (!text.includes('演示老师') || !html.includes('aria-label="设置"')) throw new Error('我的页面应保留个人资料及设置入口');
    if (html.includes('蓝牙设备')) throw new Error('完整版不新增极速版蓝牙工具');
    if (text.includes('待填写采集') !== (scenario.pending > 0)) throw new Error('采集待办应按待办数量显示');
    if (scenario.role === 'administrator' && !html.includes('aria-label="成长币发放"')) throw new Error('管理员应保留成长币发放入口');
    if (scenario.role === 'teacher' && html.includes('aria-label="成长币发放"')) throw new Error('普通老师不应出现管理配置入口');
    if (html.includes('aria-label="班评报表2.0"')) throw new Error('旧班评报表已下线，管理工具不应保留独立的班评报表2.0临时入口');
    if (scenario.role === 'administrator' && !html.includes('aria-label="班级评价报表"')) throw new Error('管理员应保留统一的班级评价报表入口');
  });
}

await renderPage('我的页面（合并四列 · 全功能）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' }, pendingCollectionCount: 0,
  coreLayoutMode: 'unified', rolePreviewMode: 'account', termReportApplyEnabled: true,
}, html => {
  if (!html.includes('tm-me-unified-grid') || !html.includes('tm-me-unified-divider')) throw new Error('合并四列方案应渲染四列网格与第二行分隔线');
  if (!html.includes('aria-label="助理与评价报表"') || !html.includes('aria-label="期末报告"')) throw new Error('合并四列方案应将期末报告独立放入第二行');
  if (!html.includes('班主任助理') || !html.includes('校长助理') || !html.includes('学评报表') || !html.includes('班评报表')) throw new Error('全功能角色合并四列第一行应完整展示4项');
});

await renderPage('我的页面（合并四列 · 班主任场景）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' }, pendingCollectionCount: 0,
  coreLayoutMode: 'unified', rolePreviewMode: 'headteacher', termReportApplyEnabled: true,
}, html => {
  if (!html.includes('班主任助理')) throw new Error('班主任预览应保留班主任助理');
  if (html.includes('校长助理') || html.includes('班评报表') || html.includes('学评报表')) throw new Error('班主任预览不应展示领导层报表或校长助理');
});

await renderPage('我的页面（自适应 · 班主任单助理横幅）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' }, pendingCollectionCount: 0,
  coreLayoutMode: 'adaptive', rolePreviewMode: 'headteacher', termReportApplyEnabled: true,
}, html => {
  if (!html.includes('tm-me-ai-banner') || !html.includes('班主任助理')) throw new Error('自适应方案下班主任单助理应切换为极简全宽横幅卡');
  if (html.includes('每日学情总结')) throw new Error('单助理全宽横幅不应堆砌多余说明文案');
  if (html.includes('aria-label="报表与报告"') || html.includes('更多工具')) throw new Error('学校版班主任无报表与更多工具权限时不应渲染空卡片');
});

await renderPage('我的页面（自适应 · 仅学评校领导 2x2 对称）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' }, pendingCollectionCount: 0,
  coreLayoutMode: 'adaptive', rolePreviewMode: 'leader-student', termReportApplyEnabled: true,
}, html => {
  if (!html.includes('tm-me-ai-grid') || !html.includes('tm-me-report-pair-grid')) throw new Error('仅学评校领导在自适应方案下应渲染双助理 + 双报表 2x2 矩阵');
  if (html.includes('班评报表')) throw new Error('仅学评校领导不应展示班评报表');
});

await renderPage('我的页面（自适应 · 仅班评校领导单报表横条）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' }, pendingCollectionCount: 0,
  coreLayoutMode: 'adaptive', rolePreviewMode: 'leader-class', termReportApplyEnabled: true,
}, html => {
  if (!html.includes('tm-me-report-banner') || !html.includes('班级评价报表')) throw new Error('仅班评校领导在自适应方案下应渲染全宽班评报表横条');
  if (html.includes('学评报表') || html.includes('期末报告')) throw new Error('仅班评校领导不应展示学评报表与期末报告');
});

await renderPage('我的页面（自适应 · 任课老师零空洞）', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, teacherProfile: { ...rosterTeacher, name: '演示老师' }, isSpaceSheetOpen: false,
  currentSpace: { ...profileSpace, role: 'administrator', type: 'school' }, pendingCollectionCount: 0,
  coreLayoutMode: 'adaptive', rolePreviewMode: 'subject-teacher', termReportApplyEnabled: true,
}, html => {
  if (html.includes('aria-label="AI 助理"') || html.includes('aria-label="报表与报告"') || html.includes('更多工具')) throw new Error('学校版任课老师无助理、报表和更多工具时应全部隐藏');
});

await renderPage('教师手机端登录页', () => import('../mobile-app/views/TeacherLoginView'), {
  onLogin: noop,
});

await renderPage('教师手机端演示登录浮层', () => import('../mobile-app/components/ui/MobileGlassActionDialog'), {
  title: '模拟用户场景',
  returnFocusRef: { current: null },
  onClose: noop,
  actions: [
    { label: '已加入学校版', onSelect: noop },
    { label: '未加入学校版', onSelect: noop },
  ],
}, html => {
  if (!html.includes('role="dialog"') || !html.includes('aria-modal="true"') || !html.includes('aria-labelledby=')) {
    throw new Error('演示登录浮层缺少可访问的弹窗名称');
  }
  if ((html.match(/<button\b/g) ?? []).length !== 2) {
    throw new Error('演示登录浮层只应显示两条分支操作');
  }
  const text = plainText(html);
  for (const copy of ['模拟用户场景', '已加入学校版', '未加入学校版']) {
    if (!text.includes(copy)) throw new Error('演示登录浮层缺少文案：' + copy);
  }
});

await renderPage('教师手机端未关联学校引导页', () => import('../mobile-app/views/TeacherSchoolAccessView'), {
  phone: '15200001332',
  onEnterPersonal: noop,
  onReturnToLogin: noop,
}, html => {
  const text = plainText(html);
  for (const copy of ['暂未关联学校', '请联系学校负责人添加账号，避免重新建班、导入学生。', '个人版与学校版有什么不同？', 'AI助理不限额度', '自定义评价指标', '问卷采集', '档案设计', '个人版（免费试用）', '学校版（登录）']) {
    if (!text.includes(copy)) throw new Error('学校关联引导缺少必要信息：' + copy);
  }
  if (text.includes('15200001332')) throw new Error('学校关联页不应展示完整手机号');
  if (!html.includes('aria-label="学校关联提醒"') || !text.includes('学校已统一使用？')) throw new Error('学校关联指引应展示可识别的引用提醒块');
  const images = html.match(/<img\b[^>]*>/g) || [];
  if (images.filter(image => image.includes('alt=""')).length !== 8) throw new Error('两版的四项能力应各展示对应图标');
  if (!images.some(image => image.includes('alt="学校版咨询联系二维码"')) || !text.includes('扫码咨询学校版')) throw new Error('学校版功能下方应展示联系二维码及咨询文案');
  for (const copy of ['AI语音与拍照记录', '通用评价指标', '期末综合报告', '基础班级管理', 'AI班主任助理', '有限额度的AI对话', '全校统一管理', '班级、年级多维对比']) {
    if (!text.includes(copy)) throw new Error('版本对比缺少基础能力说明：' + copy);
  }
  for (const copy of ['内置常用评价标准', '汇总学期评价记录', '日常管理更轻松', '辅助班级管理与育人']) {
    if (!text.includes(copy)) throw new Error('个人版能力缺少对应说明：' + copy);
  }
});

await renderPage('教师手机端个人版完善信息页', () => import('../mobile-app/views/TeacherProfileSetupView'), {
  onBack: noop,
  onSubmit: noop,
}, html => {
  const text = plainText(html);
  for (const copy of ['完善信息', '姓名', '学校', '请输入姓名', '请输入学校名称', '填写学校后，可更快找到同校老师创建的班级', '进入体验']) {
    if (!text.includes(copy)) throw new Error('个人版完善信息页缺少必要信息：' + copy);
  }
  const header = html.match(/<header\b[^>]*>/)?.[0];
  if (!header?.includes('bg-[var(--tm-page-plain-header-bg)]') || header.includes('border-b')) {
    throw new Error('完善信息页应使用白色无分隔线的标题栏');
  }
  verifyFormActionBar(html, '进入体验', 'submit');
  if (!html.includes('disabled')) throw new Error('姓名和学校为空时进入体验按钮应不可用');
  const schoolInput = html.match(/<input\b[^>]*placeholder="请输入学校名称"[^>]*>/)?.[0];
  if (!schoolInput?.includes('autoComplete="off"') || schoolInput.includes('aria-autocomplete') || schoolInput.includes('list=')) {
    throw new Error('学校名称应使用手填文本框');
  }
});

// 班主任助理三种能力组合都要能打开：少挂一个能力分支就会出现打开即白屏。
const assistantClasses = [
  { id: 'c_2025_4', name: '2025级四班', gradeLevel: '四年级', educationStage: 'primary' },
  { id: 'c_2025_1', name: '2025级一班', gradeLevel: '四年级', educationStage: 'primary' },
];

for (const combination of [
  { name: '仅班级评价', showClassEvaluation: true, showStudentEvaluation: false },
  { name: '仅学生评价', showClassEvaluation: false, showStudentEvaluation: true },
  { name: '学生评价和班级评价', showClassEvaluation: true, showStudentEvaluation: true },
]) {
  await renderPage(
    `班主任助理页（${combination.name}）`,
    () => import('../mobile-app/views/AiHeadteacherAssistantV2View'),
    {
      onBack: noop,
      homeroomClasses: assistantClasses,
      activeClassId: 'c_2025_4',
      onClassChange: noop,
      showStudentEvaluation: combination.showStudentEvaluation,
      showClassEvaluation: combination.showClassEvaluation,
      onOpenWeeklyActionAdvice: noop,
      onOpenEvaluationReview: noop,
    },
    html => {
      if (!html.includes('按住说话')) {
        throw new Error('班主任助理底部语音输入控件缺失');
      }
      if (combination.showStudentEvaluation && !combination.showClassEvaluation && !html.includes('哪些学生需要我重点关注？')) {
        throw new Error('仅开通学生评价时应给出学生评价建议问题');
      }
      if (combination.showClassEvaluation && !html.includes('班级评比主要在哪些方面待改进？')) {
        throw new Error('开通班级评价时应给出班级评比建议问题');
      }
    },
  );
}

const {
  CLASS_EVALUATION_WEEKS: assistantEvaluationWeeks,
  getClassEvaluationRecords: getAssistantEvaluationRecords,
} = await import('../mobile-app/data/classEvaluationAssistantV2');
for (const week of assistantEvaluationWeeks) {
  await renderPage(`班主任助理周数据（${week.label}，加分与扣分）`, async () => ({
    default: (await import('../mobile-app/views/AiHeadteacherAssistantV2View')).WeekDataDetailPage,
  }), {
    weekId: week.id, classId: 'c_2025_4', initialDimension: '健体班级', activeClass: assistantClasses[0],
    getClassLabel: classInfo => classInfo.name, onBack: noop, onClassPickerOpen: noop, onWeekChange: noop,
  }, html => {
    const recordsHtml = html.slice(html.indexOf('id="week-records-title"'));
    const text = plainText(recordsHtml);
    if (!text.includes('评价明细') || text.includes('待改进明细')) throw new Error('明细标题应统一为评价明细');
    if (!text.includes('>+0.2</div>') || !/>-[0-9]+\.[0-9]<\/div>/.test(text)) throw new Error('同一指标下的加分、扣分应同时展示，保留符号并省略分值单位');
    if (!recordsHtml.includes('--tm-record-positive-text') || !recordsHtml.includes('--tm-score-negative')) throw new Error('加减分应复用已有正负分值颜色');
    if (!text.includes('健体班级 /') || text.includes('>原文<')) throw new Error('评价明细应保留完整指标路径并省略原文标签');
    if (week.id === assistantEvaluationWeeks[0].id && (!recordsHtml.includes('评价图片') || !recordsHtml.includes('morning-exercise-queue.jpg'))) throw new Error('评价记录有配图时应展示图片缩略图');
  });
}
await renderPage('班主任助理周数据（其他班级无记录）', async () => ({
  default: (await import('../mobile-app/views/AiHeadteacherAssistantV2View')).WeekDataDetailPage,
}), {
  weekId: assistantEvaluationWeeks[0].id, classId: 'c_2025_1', activeClass: assistantClasses[1],
  getClassLabel: classInfo => classInfo.name, onBack: noop, onClassPickerOpen: noop, onWeekChange: noop,
}, html => {
  if (!plainText(html).includes('该周此指标暂无评价记录')) throw new Error('无评价时应显示统一空态');
  if (html.includes('<article')) throw new Error('其他班级不得看到示范班级的加减分记录');
});

const loadAssistantEvaluationDetails = async () => ({
  default: (await import('../mobile-app/views/AiHeadteacherAssistantV2View')).ClassEvaluationDetailsPage,
});
await renderPage('班主任助理独立评价明细', loadAssistantEvaluationDetails, {
  classId: 'c_2025_4', onBack: noop,
}, html => {
  const text = plainText(html);
  const week = assistantEvaluationWeeks[0];
  const records = getAssistantEvaluationRecords('c_2025_4', week.id);
  if (!text.includes('>评价明细</h1>') || !text.includes(week.label)) throw new Error('独立明细应展示标题并默认打开最新评价周');
  if (!html.includes('aria-label="查看上一周"') || !html.includes('aria-label="查看下一周"')) throw new Error('独立明细应支持切换日期');
  for (const copy of ['周数据概览', '本周总分', '年级排名', '分类数据', 'aria-label="一级指标"', '>原文<']) {
    if (text.includes(copy)) throw new Error('独立明细出现额外内容：' + copy);
  }
  const recordArticles = text.match(/<article\b.*?<\/article>/gs) ?? [];
  if (recordArticles.length !== records.length) throw new Error('独立明细应展示当前班级本周所有指标的记录');
  for (const [index, record] of records.entries()) {
    const article = recordArticles[index];
    const findingIndex = article.indexOf(record.finding);
    const pathIndex = article.indexOf(record.indicatorPath.join(' / '));
    if (findingIndex < 0 || pathIndex <= findingIndex) throw new Error('明细应按日期倒序展示正文及其下方的指标');
    for (const image of record.images ?? []) {
      const imageIndex = article.indexOf(image);
      if (imageIndex <= findingIndex || imageIndex >= pathIndex) throw new Error('配图应位于正文之后、指标之前');
    }
  }
  if (!text.includes('>+0.2</div>') || !text.includes('>-0.4</div>')) throw new Error('独立明细应显示带符号且无单位的分值');
});
await renderPage('班主任助理独立评价明细（无记录）', loadAssistantEvaluationDetails, {
  classId: 'c_2025_1', onBack: noop,
}, html => {
  if (!html.includes('该周暂无评价记录') || html.includes('<article')) throw new Error('无记录的班级应显示空状态');
});

for (const replying of [false, true]) {
  await renderPage('助理输入区（' + (replying ? '回复中' : '可提问') + '）', () => import('../mobile-app/components/assistant-chat/AssistantComposer'), {
    draft: '', replying, suggestedQuestions: ['本周哪些方面需要重点关注？'],
    placeholder: '输入问题', onDraftChange: noop, onSubmit: noop,
  }, html => {
    if (!html.includes('aria-label="切换到文字输入"') || !html.includes('aria-label="按住说话"')) throw new Error('助理输入区应保留语音和文字入口');
    const disabledCount = (html.match(/disabled=""/g) ?? []).length;
    if (disabledCount !== (replying ? 2 : 0)) throw new Error('回复中应同时禁用语音提交与快捷问题，保留模式切换');
  });
}

// 同一公共组件：能力参数、语音状态、文字草稿与发送约束。
for (const camera of [false, true]) {
  for (const scenario of [
    { name: '语音待输入', mode: 'voice', state: 'idle', value: '' },
    { name: '按住说话', mode: 'voice', state: 'listening', value: '' },
    { name: '上移取消', mode: 'voice', state: 'canceling', value: '' },
    { name: '文字空白', mode: 'text', state: 'idle', value: '' },
    { name: '文字草稿', mode: 'text', state: 'idle', value: '今天积极参与劳动。' },
    { name: '回复中', mode: 'text', state: 'idle', value: '本周表现如何？', disabled: true },
  ]) {
    await renderPage('统一输入（' + (camera ? '含拍照' : '无拍照') + '，' + scenario.name + '）', () => import('../mobile-app/components/ui/MobileInputComposer'), {
      mode: scenario.mode, voiceState: scenario.state, value: scenario.value, disabled: scenario.disabled,
      onModeChange: noop, onChange: noop, onSubmit: noop, ...(camera ? { onCameraClick: noop } : {}),
    }, html => {
      if (html.includes('aria-label="拍照记录"') !== camera) throw new Error('拍照入口必须只由能力参数决定');
      if (!html.includes('mobile-input-composer')) throw new Error('必须使用同一玻璃面板');
      if (scenario.mode === 'text') {
        if (!html.includes('<textarea') || !html.includes('>' + scenario.value + '</textarea>')) throw new Error('文字态必须完整保留草稿');
        if (html.includes('aria-label="发送问题"') !== Boolean(scenario.value.trim())) throw new Error('空文字不得展示发送按钮');
      }
      if (scenario.state === 'canceling' && !plainText(html).includes('松开取消')) throw new Error('取消录音状态必须可辨识');
      if (scenario.disabled && !html.includes('disabled=""')) throw new Error('回复中应禁止再次发送');
    });
  }
}

// 校长助理：三个报告入口和自由对话都在同一页，缺一块就会出现打开即白屏。
await renderPage('校长助理页', () => import('../mobile-app/views/AiPrincipalAssistantView'), {
  onBack: noop,
  termConfig: { id: 'render-smoke-term', name: '2026学年第一学期', startDate: '2026-03-01', endDate: '2026-07-10' },
  hasTermReportTask: false,
  onOpenWeeklyReport: noop,
  onOpenMonthlyReport: noop,
  onOpenTermReport: noop,
}, html => {
  if (!html.includes('按住说话')) {
    throw new Error('校长助理底部语音输入控件缺失');
  }
  for (const question of ['本周学校需要重点关注什么？', '上月复盘发现了哪些持续问题？', '哪些班级需要重点关注？']) {
    if (!html.includes(question)) throw new Error('校长助理缺少建议问题：' + question);
  }
  if (!html.includes('ai-assistant-typewriter-shine')) {
    throw new Error('校长助理开场白应保留打字机光效容器');
  }
  if (html.includes('你好，我是校长助理')) {
    throw new Error('校长助理不应再展示旧版自我介绍开场白');
  }
  if (!html.includes('assistant-context-card')) {
    throw new Error('校长助理三个报告入口应放在助理玻璃卡里');
  }
  if (html.includes('学期学校报告')) {
    throw new Error('期末报告入口当前应隐藏');
  }
  for (const entry of ['本周管理建议', '上月学校复盘']) {
    if (!html.includes(entry)) throw new Error('校长助理缺少报告入口：' + entry);
  }
});

// 班主任助理报告页：底部说明与往期列表标题收敛后，页面仍要能正常渲染。
await renderPage('本周行动建议页', () => import('../mobile-app/views/WeeklyActionAdviceView'), {
  onBack: noop,
  onOpenHistory: noop,
  homeroomClasses: assistantClasses,
  activeClassId: 'c_2025_4',
  onClassChange: noop,
  simulateLoading: false,
}, html => {
  if (plainText(html).includes('内容由AI基于已授权的评价数据生成')) throw new Error('报告底部不应出现AI来源声明');
  if (plainText(html).includes('生成时间')) throw new Error('报告底部不应出现生成时间');
  if (!plainText(html).includes('根据7月7日-13日评价记录生成')) throw new Error('报告应保留数据来源');
});

const adviceStyleData = await import('../mobile-app/data/weeklyActionAdvice');
await renderPage('本周行动建议示例正文', () => import('../mobile-app/views/WeeklyActionAdviceView'), {
  onBack: noop, report: adviceStyleData.WEEKLY_ACTION_ADVICE_SAMPLE_REPORT, simulateLoading: false,
}, html => {
  if (!plainText(html).includes('查看依据')) throw new Error('示例正文应保留查看依据入口');
});
await renderPage('本周行动建议数据不足', () => import('../mobile-app/views/WeeklyActionAdviceView'), {
  onBack: noop, data: adviceStyleData.WEEKLY_ACTION_ADVICE_CURRENT_BY_CLASS.c_2025_1, simulateLoading: false,
}, html => {
  if (!plainText(html).includes('上周数据不足，暂时无法生成本周行动建议。')) throw new Error('数据不足状态应保留完整无障碍提示');
});
await renderPage('本周行动建议异常与重试入口', () => import('../mobile-app/views/WeeklyActionAdviceView'), {
  onBack: noop, reportPayload: {}, onRetry: noop, simulateLoading: false,
}, html => {
  for (const label of ['报告暂时无法展示', '重新加载']) {
    if (!plainText(html).includes(label)) throw new Error('报告异常状态缺少：' + label);
  }
});
await renderPage('往期建议空列表', () => import('../mobile-app/views/WeeklyActionAdviceHistoryView'), {
  onBack: noop, classes: [], initialClassId: 'empty-class',
}, html => {
  if (!plainText(html).includes('暂无往期建议')) throw new Error('往期建议无记录时应显示缺省提示');
});

await renderPage('往期建议页', () => import('../mobile-app/views/WeeklyActionAdviceHistoryView'), {
  onBack: noop,
  classes: assistantClasses,
  initialClassId: 'c_2025_4',
  onClassChange: noop,
}, html => {
  if (!plainText(html).includes('本周建议（7月7日-13日）')) throw new Error('往期建议标题应为本周建议加建议日期范围');
  if (plainText(html).includes('评价记录')) throw new Error('往期建议不应展示数据周期副文本');
});

await renderPage('我的评价复盘页', () => import('../mobile-app/views/TeacherEvaluationReviewView'), {
  onBack: noop,
  onOpenHistory: noop,
  homeroomClasses: assistantClasses,
  activeClassId: 'c_2025_4',
  onClassChange: noop,
  simulateLoading: false,
}, html => {
  if (plainText(html).includes('生成时间')) throw new Error('复盘底部不应出现生成时间');
  if (!plainText(html).includes('根据你在6月的评价记录生成')) throw new Error('复盘数据来源应按自然月表述');
});

const reviewStyleData = await import('../mobile-app/data/teacherEvaluationReview');
const insufficientReview = reviewStyleData.TEACHER_EVALUATION_REVIEW_CURRENT_BY_CLASS.c_2025_1;
await renderPage('我的评价复盘记录不足', () => import('../mobile-app/views/TeacherEvaluationReviewView'), {
  onBack: noop, data: insufficientReview, simulateLoading: false,
}, html => {
  for (const label of ['暂时无法生成评价复盘。', '查看报告示例', `还差${Math.max(0, insufficientReview.targetRecords - insufficientReview.overview.records)}条`]) {
    if (!plainText(html).includes(label)) throw new Error('记录不足状态缺少：' + label);
  }
});
await renderPage('我的评价复盘异常与重试', () => import('../mobile-app/views/TeacherEvaluationReviewView'), {
  onBack: noop, onRetry: noop, reportPayload: {}, simulateLoading: false,
}, html => {
  if (!plainText(html).includes('报告暂时无法展示') || !plainText(html).includes('重新加载')) throw new Error('复盘异常应展示错误与重试入口');
});
await renderPage('往期复盘空列表', () => import('../mobile-app/views/TeacherEvaluationReviewHistoryView'), {
  onBack: noop, classes: [], initialClassId: 'empty-class',
}, html => {
  if (!plainText(html).includes('暂无往期复盘')) throw new Error('复盘无记录时应展示缺省提示');
});

await renderPage('往期复盘页', () => import('../mobile-app/views/TeacherEvaluationReviewHistoryView'), {
  onBack: noop,
  classes: assistantClasses,
  initialClassId: 'c_2025_4',
  onClassChange: noop,
}, html => {
  if (!plainText(html).includes('4月复盘')) throw new Error('往期复盘标题应为x月复盘');
  if (plainText(html).includes('评价记录')) throw new Error('往期复盘不应展示数据周期副文本');
});


// 校长报告页：去掉页脚声明与徽章后，正文和数据来源仍要能正常渲染。
const { getPrincipalWeeklyReport } = await import('../mobile-app/data/principalPeriodicReports');
const weeklyReportForAudit = getPrincipalWeeklyReport(new Date('2026-11-16T09:29:01+08:00').getTime());
await renderPage('本周管理建议页', () => import('../mobile-app/views/PrincipalPeriodicReportView'), {
  kind: 'weekly',
  reportData: weeklyReportForAudit,
  schoolName: '示范小学',
  generated: true,
  onBack: noop,
  onOpenHistory: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('生成时间')) throw new Error('校长报告底部不应出现生成时间');
  if (text.includes('仅供教育管理与工作复盘参考')) throw new Error('校长报告底部不应出现AI声明');
  if (text.includes('AI周度管理分析')) throw new Error('校长报告页不应展示AI来源徽章');
  if (text.includes('本周学校管理建议')) throw new Error('校长报告页不应再展示固定的报告标题文案');
  if (text.includes('示范小学')) throw new Error('校长报告页不应再展示学校名字');
  if (text.includes('用于指导')) throw new Error('校长报告页不应再展示周期说明文案');
  if (!text.includes('根据11月9日-15日评价记录生成')) throw new Error('校长报告页应只保留一句对应报告周的数据来源');
});

await renderPage('上月学校复盘页', () => import('../mobile-app/views/PrincipalPeriodicReportView'), {
  kind: 'monthly',
  schoolName: '示范小学',
  generated: true,
  onBack: noop,
  onOpenHistory: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('生成时间')) throw new Error('校长月度复盘不应出现生成时间');
  if (text.includes('AI月度运营复盘')) throw new Error('校长月度复盘不应展示AI来源徽章');
});

await renderPage('学期学校报告页', () => import('../mobile-app/views/PrincipalTermReportView'), {
  schoolName: '示范小学',
  term: { id: 'render-smoke-term', name: '2025-2026学年上学期', startDate: '2025-09-01', endDate: '2026-01-20' },
  generated: true,
  onBack: noop,
  onOpenHistory: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('生成时间')) throw new Error('学期报告不应出现生成时间');
  if (text.includes('AI学期综合分析')) throw new Error('学期报告不应展示AI来源徽章');
  if (text.includes('学生综合素质评价系统学期运营报告')) throw new Error('学期报告不应再展示固定的报告标题文案');
  if (!text.includes('根据2025-2026学年上学期评价记录生成')) throw new Error('学期报告应只保留一句数据来源');
});

for (const reportKind of ['weekly', 'monthly', 'term']) {
  const loadReport = reportKind === 'term'
    ? () => import('../mobile-app/views/PrincipalTermReportView')
    : () => import('../mobile-app/views/PrincipalPeriodicReportView');
  const reportProps = {
    kind: reportKind, schoolName: '示范学校', onBack: noop, onRetry: noop,
    term: { id: 'render-smoke-term', name: '2025-2026学年上学期', startDate: '2025-09-01', endDate: '2026-01-20' },
  };
  for (const reportState of ['empty', 'failed', 'invalid']) {
    await renderPage('校长报告状态（' + reportKind + '，' + reportState + '）', loadReport, {
      ...reportProps, status: reportState === 'invalid' ? 'generated' : reportState,
      ...(reportState === 'invalid' ? { reportPayload: {} } : {}),
    }, html => {
      const text = plainText(html);
      if (reportState === 'empty' && (!text.includes('暂无可分析数据') || text.includes('重新生成'))) throw new Error('无数据状态应明确提示且不提供重新生成');
      if (reportState === 'failed' && (!text.includes('生成失败') || !text.includes('重新生成'))) throw new Error('生成失败应保留重试入口');
      if (reportState === 'invalid' && (!text.includes('报告暂时无法展示') || !text.includes('重新加载'))) throw new Error('不完整报告应展示异常与重新加载入口');
    });
  }
}

await renderPage('往期学校复盘页', () => import('../mobile-app/views/PrincipalReportHistoryView'), {
  kind: 'monthly',
  schoolName: '示范小学',
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('2026年5月')) throw new Error('月度卡片标题不应重复分组标签里的年份');
  if (!text.includes('5月学校复盘')) throw new Error('月度卡片应展示x月复盘');
});

await renderPage('往期学期报告页', () => import('../mobile-app/views/PrincipalReportHistoryView'), {
  kind: 'term',
  schoolName: '示范小学',
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('2025-2026学年上学期报告')) throw new Error('学期卡片标题不应重复分组标签里的学年');
  if (!text.includes('上学期报告')) throw new Error('学期卡片应展示学期名称');
});
await renderPage('往期学校报告页', () => import('../mobile-app/views/PrincipalReportHistoryView'), {
  kind: 'weekly',
  schoolName: '示范小学',
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (text.includes('生成于')) throw new Error('往期学校报告不应展示生成日期');
  if (text.includes('基于')) throw new Error('往期列表不应展示基于xx数据一类的周期副文本');
  if (!text.includes('往期管理建议')) throw new Error('往期学校报告页应保留列表标题');
});

await renderPage('团队报告页', () => import('../mobile-app/views/ClassReportView'), {
  classInfo: { id: 'team-report-smoke', name: '篮球社', classCode: '', gradeLevel: '', studentCount: 6, tags: [] },
  students: demoStudents,
  currentTeacherName: '演示老师',
  onSelectStudent: noop,
});


const termReportStudent = {
  id: 'term-report-student',
  name: '演示学生',
  gender: 'male',
  grade: '三年级',
  class: '三年级1班',
  status: 'active',
};
const termReportClassInfo = { id: 'c_2025_3', name: '三年级1班', classCode: '20250003', gradeLevel: '三年级', studentCount: 6, tags: [], educationStage: 'primary' };

const { getSchoolTermReportProfile } = await import('../mobile-app/data/schoolTermReportProfiles');
const qingheTermReportProfile = getSchoolTermReportProfile('school-qinghe');
if (!qingheTermReportProfile) throw new Error('青禾实验小学应配置学校期末报告画像');

await renderPage('期末报告页（学校五育指标）', () => import('../mobile-app/views/TermReportView'), {
  student: termReportStudent,
  classInfo: termReportClassInfo,
  currentSpace: { id: 'school-qinghe', title: '青禾实验小学', type: 'school', schoolType: 'primary' },
  onBack: noop,
  hiddenSections: qingheTermReportProfile.hiddenSections,
  radarDimensions: qingheTermReportProfile.radarDimensions,
}, html => {
  const text = plainText(html);
  for (const dimension of ['健康向上', '乐学善思', '实践创新', '自主担当']) {
    if (!text.includes(dimension)) throw new Error('学校期末报告应展示一级维度：' + dimension);
  }
  if (text.includes('五育成长表现')) throw new Error('青禾实验小学期末报告不应展示五育成长表现');
  if (text.includes('五育发展亮点')) throw new Error('青禾实验小学期末报告不应展示五育发展亮点');
  if (text.includes('学科学习')) throw new Error('青禾实验小学期末报告不应展示学科学习');
  if (text.includes('高光时刻')) throw new Error('青禾实验小学期末报告不应展示高光时刻');
  if (text.includes('成长印记')) throw new Error('隐藏高光时刻后成长印记分类应自动隐藏');
  const qingheCategories = (html.match(/class="tm-sr-category"/g) ?? []).length;
  if (qingheCategories !== 2) throw new Error('普通版青禾实验小学隐藏高光后应保留 2 个有效分类（成长概览 / 成长寄语），实际为：' + qingheCategories);
  if (text.includes('成长留言')) throw new Error('普通版期末报告不应展示成长留言板块');
  if (text.includes('End of Report')) throw new Error('期末报告末尾不应再显示 End of Report 标记');
  if (text.includes('Future Education System') || text.includes('Semester Growth Report')) throw new Error('期末报告封面不应再显示英文小字');
});

await renderPage('期末报告页（普通版 · 平台默认）', () => import('../mobile-app/views/TermReportView'), {
  student: termReportStudent,
  classInfo: termReportClassInfo,
  currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!html.includes('data-color-theme="yellow"')) throw new Error('普通版期末报告页应注入最新金色系设计令牌');
  if (!text.includes('发展雷达图') || !text.includes('学期结束') || !text.includes('学期开始')) {
    throw new Error('普通版期末报告应直接展示发展雷达图与学期开始/学期结束图例');
  }
  if (!html.includes('viewBox="0 0 340 326"')) {
    throw new Error('普通版五维发展雷达图应使用放大后的 340x326 紧凑画布，减少四周留白');
  }
  for (const desc of ['德育', '智育', '体育', '美育', '劳育']) {
    if (!text.includes(desc)) throw new Error('普通版发展雷达图应展示一级指标通俗育人描述：' + desc);
  }
  if (html.includes('data-growth-radiance-chart=""') || html.includes('data-growth-nebula=""')) {
    throw new Error('普通版期末报告不应展示成长星云');
  }
  if (text.includes('班级平均')) throw new Error('普通版雷达图不应展示班级平均横向比较');
  const termCategories = (html.match(/class="tm-sr-category"/g) ?? []).length;
  if (termCategories !== 3) throw new Error('普通版期末报告应按 3 个核心分类层组织（成长概览 / 成长印记 / 成长寄语），实际为：' + termCategories);
  for (const requiredCategory of ['成长概览', '成长印记', '成长寄语']) {
    if (!text.includes(requiredCategory)) throw new Error('普通版期末报告应包含分类：' + requiredCategory);
  }
  if (text.includes('成长留言') || text.includes('家长留言') || text.includes('学生留言')) {
    throw new Error('普通版期末报告不应展示成长留言板块');
  }
  if (!html.includes('tm-sr-highlight-list')) throw new Error('高光时刻多条内容应收拢在同一张高光时刻卡片内');
  if (!html.includes('tm-sr-highlight-item__num')) throw new Error('普通版高光时刻应带清晰编号展示数量');
  const standardHighlightImgCount = (html.match(/tm-sr-highlight-item__media/g) ?? []).length;
  if (standardHighlightImgCount !== 2) throw new Error('普通版无图片高光时刻不应渲染默认占位图（男生 3 条应仅 2 条带图），实际为：' + standardHighlightImgCount);
  if (text.includes('五力分析')) throw new Error('普通版不应展示川大附小专属五力分析');
  if (!html.includes('data-surface="highlight"') || !html.includes('data-term-card="overall"')) {
    throw new Error('总体评价应复用统一 ReportSectionCard 总评金线表面（surface="highlight"）');
  }
  if (!html.includes('tm-sr-inline-list')) throw new Error('成长建议与亲子活动多条内容应分别收拢在各自单张卡片内');
  for (const requiredSection of ['成长概览', '学科学习', '高光时刻', '老师眼中的你', '成长建议', '家校共育']) {
    if (!text.includes(requiredSection)) throw new Error('普通版期末报告应保留板块：' + requiredSection);
  }
  if (text.includes('总体评价')) throw new Error('普通版期末报告不应再出现「总体评价」');
  for (const hiddenMaleExtendedSection of ['老师关注榜', '五育发展亮点', '教师寄语', '潜能与未来', '优势拔高', '差项补足', '假期安排', '家长自评', '学生自评']) {
    if (text.includes(hiddenMaleExtendedSection)) throw new Error('男生期末报告已隐藏旧版全功能扩展板块，不应展示：' + hiddenMaleExtendedSection);
  }
  if (text.includes('End of Report')) throw new Error('期末报告末尾不应再显示 End of Report 标记');
  if (text.includes('Future Education System') || text.includes('Semester Growth Report')) throw new Error('期末报告封面不应再显示英文小字');
});

const { setTermReportVersionMode, setTermReportViewerRole } = await import('../shared/termReportVersionPreviewStore');
const { setTermReportNebulaArmShape, resetTermReportNebulaOverride } = await import('../shared/termReportNebulaPreviewStore');

setTermReportVersionMode('chuanda');
setTermReportViewerRole('teacher');
try {
  await renderPage('期末报告页（川大附小定制版 · 成长星云 + 成长留言）', () => import('../mobile-app/views/TermReportView'), {
    student: termReportStudent,
    classInfo: termReportClassInfo,
    currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
    onBack: noop,
  }, html => {
    const text = plainText(html);
    if (!html.includes('data-color-theme="yellow"')) throw new Error('川大附小定制版应沿用标准金色主题，不改颜色');
    if (!html.includes('data-growth-radiance-chart=""') || !html.includes('data-growth-nebula=""')) {
      throw new Error('川大附小定制版应将雷达图改为成长星云');
    }
    if (!text.includes('成长星云') || !text.includes('对比学期开始')) {
      throw new Error('川大附小定制版成长星云应展示标题与对比学期开始按钮');
    }
    if (!text.includes('发展雷达图') || !text.includes('学期结束') || !text.includes('学期开始')) {
      throw new Error('川大附小定制版应同时展示成长星云和发展雷达图');
    }
    for (const desc of ['智育', '体育', '美育', '群育', '德育', '劳育']) {
      if (html.includes(`>${desc}</text>`)) {
        throw new Error('川大附小定制版雷达图不应展示每一育的标签解释：' + desc);
      }
    }
    for (const dim of ['求真', '乐健', '尚美', '悦群', '从善', '学活']) {
      if (!text.includes(dim)) throw new Error('川大附小定制版成长星云应使用川大附小六维指标，缺少：' + dim);
    }
    if (text.includes('学科学习')) {
      throw new Error('川大附小定制版不应展示期末学科学习');
    }
    if (!html.includes('tm-sr-highlight-item__num')) {
      throw new Error('川大附小定制版高光时刻应带清晰编号展示数量');
    }
    const chuandaHighlightImgCount = (html.match(/tm-sr-highlight-item__media/g) ?? []).length;
    if (chuandaHighlightImgCount !== 2) {
      throw new Error('川大附小定制版无图片高光时刻不应渲染默认占位图，实际图数为：' + chuandaHighlightImgCount);
    }
    for (const force of ['五力分析', '生活力', '共情力', '内驱力', '思辨力', '创造力']) {
      if (!text.includes(force)) throw new Error('川大附小定制版综合评价与建议应包含五力分析：' + force);
    }
    const chuandaCategories = (html.match(/class="tm-sr-category"/g) ?? []).length;
    if (chuandaCategories !== 3) {
      throw new Error('川大附小定制版应包含 3 个分类（成长概览 / 成长印记 / 成长寄语），实际为：' + chuandaCategories);
    }
    for (const requiredMessage of ['成长寄语', '老师对我说', '家长对我说', '我对自己说']) {
      if (!text.includes(requiredMessage)) throw new Error('川大附小定制版应展示三方寄语卡片：' + requiredMessage);
    }
  });

  await renderPage('期末报告页（川大附小定制版 · A4固定5页）', () => import('../mobile-app/views/TermReportView'), {
    student: termReportStudent,
    classInfo: termReportClassInfo,
    currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
    initialViewMode: 'a4',
    onBack: noop,
  }, html => {
    const text = plainText(html);
    if (!text.includes('1 / 5')) throw new Error('川大附小定制版 A4 应固定为 5 页（含成长留言），实际未命中 1 / 5');
  });

  setTermReportNebulaArmShape('radar');
  await renderPage('期末报告页（川大附小定制版 · 预览切换雷达图）', () => import('../mobile-app/views/TermReportView'), {
    student: termReportStudent,
    classInfo: termReportClassInfo,
    currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
    onBack: noop,
  }, html => {
    const text = plainText(html);
    if (!text.includes('发展雷达图') || !text.includes('学期结束') || !text.includes('学期开始')) {
      throw new Error('川大附小定制版预览切换至雷达图后应渲染发展雷达图与学期开始/学期结束图例');
    }
    if (text.includes('5维度发展雷达图') || text.includes('5维度发展对比图')) {
      throw new Error('雷达图标题应统一命名为「发展雷达图」');
    }
    if (text.includes('班级平均')) throw new Error('雷达图不应展示班级平均');
    for (const desc of ['智育', '体育', '美育', '群育', '德育', '劳育']) {
      if (html.includes(`>${desc}</text>`)) throw new Error('川大附小雷达图不应展示六维通俗育人标签解释：' + desc);
    }
  });

  resetTermReportNebulaOverride();
  setTermReportViewerRole('parent');
  await renderPage('期末报告页（川大附小定制版 · 家长端只读无编辑按钮）', () => import('../mobile-app/views/TermReportView'), {
    student: termReportStudent,
    classInfo: termReportClassInfo,
    currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
    onBack: noop,
  }, html => {
    const text = plainText(html);
    if (html.includes('term-report-cover__edit') || html.includes('tm-sr-msg-trigger') || html.includes('aria-label="编辑') || text.includes('写下家长留言') || text.includes('写下学生留言')) {
      throw new Error('家长端期末报告不应展示任何编辑按钮或留言编写入口');
    }
  });
} finally {
  resetTermReportNebulaOverride();
  setTermReportVersionMode('standard');
  setTermReportViewerRole('teacher');
}

setTermReportVersionMode('caotang');
setTermReportViewerRole('teacher');
try {
  await renderPage('期末报告页（草堂小学定制版 · 教师端）', () => import('../mobile-app/views/TermReportView'), {
    student: termReportStudent,
    classInfo: termReportClassInfo,
    currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
    onBack: noop,
  }, html => {
    const text = plainText(html);
    for (const requiredText of [
      '成长足迹',
      '2026-2027 学年度上期',
      '开篇导语',
      '发展雷达图',
      '德行合一', '勤学乐创', '健体润心', '诗情雅趣', '博观笃行',
      '德育', '智育', '体育', '美育', '劳育',
      '学科学习',
      '语文', '数学', '英语', '音乐', '道德与法治', '美术', '科学', '体育与健康', '劳动',
      '高光时刻', '成长寄语', '老师眼中的你', '成长建议', '家校共育',
    ]) {
      if (!text.includes(requiredText)) throw new Error('定制版教师端缺少关键内容：' + requiredText);
    }
    if (text.includes('总体评价')) throw new Error('草堂小学定制版不应再展示「总体评价」');
    if (text.includes('学科成绩分布') || text.includes('各学科总评')) throw new Error('草堂小学定制版不应展示「学科成绩分布」或「各学科总评」');
    if (text.includes('草堂小学')) throw new Error('定制版封面不应展示草堂小学文字');
    if (text.includes('5维度发展雷达图')) throw new Error('定制版雷达图标题应统一命名为「发展雷达图」');
    if (text.includes('成长留言')) throw new Error('定制版不应开放成长留言板块');
    if (text.includes('班级平均')) throw new Error('定制版雷达图不应展示班级平均');
    if (text.includes('轻点图片可替换照片')) throw new Error('教师端不应展示家长替换封面提示');
    if (text.includes('点击任意学科查看评价维度星星榜与学科评价')) throw new Error('学科成绩分布不应展示多余提示文案');
    if (!html.includes('编辑身高体重与视力') || !html.includes('编辑开篇导语') || !html.includes('编辑学科等级')) {
      throw new Error('教师端应展示体格、导语与学科等级编辑按钮');
    }
    if (html.includes('预览A4报告')) throw new Error('定制版暂不应展示顶部A4切换按钮');
  });

  setTermReportViewerRole('parent');
  await renderPage('期末报告页（学校定制版 · 家长端）', () => import('../mobile-app/views/TermReportView'), {
    student: termReportStudent,
    classInfo: termReportClassInfo,
    currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
    onBack: noop,
  }, html => {
    const text = plainText(html);
    if (!text.includes('轻点图片可替换照片')) throw new Error('家长端应支持替换封面照片并展示克制轻提示');
    if (text.includes('成长留言')) throw new Error('定制版家长端不应开放成长留言板块');
    if (html.includes('编辑身高体重与视力') || html.includes('编辑开篇导语') || html.includes('编辑老师眼中的你')) {
      throw new Error('家长端不应展示任何教师编辑按钮');
    }
  });
} finally {
  setTermReportVersionMode('standard');
  setTermReportViewerRole('teacher');
}

const { buildCustomFootprintReportData, resolveCustomFootprintGradeLevel } = await import('../mobile-app/components/term-report/custom-footprint/customFootprintData');
const customFootprintData = buildCustomFootprintReportData(termReportStudent, '2026 级 1 班');
const expectedDimsBySubject = {
  chinese: ['课堂习惯', '作业质量及习惯', '拼音拼读与运用', '认字写字', '日积月累与古诗文诵读', '口语交际与看图写话'],
  math: ['课堂习惯', '作业质量及习惯', '10以内数加减法及解决问题', '立体图形的认识', '合理分类', '综合实践与数学好玩'],
  english: ['课堂学习习惯', '作业完成质量及习惯', '听音跟读习惯', '主题单词认读', '指读复述表达', '口语交际运用'],
  morality: ['文明好习惯', '规则小公民', '集体小主人'],
  science: ['课程学习', '实践活动', '展示分享'],
  music: ['课程学习', '艺术活动', '展示分享'],
  art: ['课程学习', '艺术活动', '展示分享'],
  labor: ['劳动态度', '劳动技能', '展示分享'],
  pe: ['课程学习', '体质健康', '体锻活动'],
};
for (const [subId, expectedLabels] of Object.entries(expectedDimsBySubject)) {
  const sub = customFootprintData.subjects.find(item => item.id === subId);
  if (!sub) throw new Error(`草堂学科明细缺少学科：${subId}`);
  const actualLabels = sub.dimensions.map(item => item.label);
  if (JSON.stringify(actualLabels) !== JSON.stringify(expectedLabels)) {
    throw new Error(`草堂学科 ${sub.name} 明细指标不匹配：实际 ${actualLabels.join('、')}`);
  }
}
const chineseSubject = customFootprintData.subjects.find(item => item.id === 'chinese');
const mathSubject = customFootprintData.subjects.find(item => item.id === 'math');
const moralitySubject = customFootprintData.subjects.find(item => item.id === 'morality');
if (
  resolveCustomFootprintGradeLevel(25, chineseSubject.gradeThresholds) !== '优'
  || resolveCustomFootprintGradeLevel(20, chineseSubject.gradeThresholds) !== '良'
  || resolveCustomFootprintGradeLevel(15, chineseSubject.gradeThresholds) !== '合格'
  || resolveCustomFootprintGradeLevel(14, chineseSubject.gradeThresholds) !== '待合格'
  || resolveCustomFootprintGradeLevel(25, mathSubject.gradeThresholds) !== '优'
  || resolveCustomFootprintGradeLevel(21, mathSubject.gradeThresholds) !== '良'
  || resolveCustomFootprintGradeLevel(20, mathSubject.gradeThresholds) !== '合格'
  || resolveCustomFootprintGradeLevel(18, mathSubject.gradeThresholds) !== '合格'
  || resolveCustomFootprintGradeLevel(17, mathSubject.gradeThresholds) !== '待合格'
  || resolveCustomFootprintGradeLevel(11, moralitySubject.gradeThresholds) !== '优'
  || resolveCustomFootprintGradeLevel(8, moralitySubject.gradeThresholds) !== '良'
  || resolveCustomFootprintGradeLevel(5, moralitySubject.gradeThresholds) !== '合格'
  || resolveCustomFootprintGradeLevel(4, moralitySubject.gradeThresholds) !== '待合格'
) {
  throw new Error('草堂学科星级换算等级阈值校验失败');
}
await renderPage(
  '期末报告定制版（学科星星榜详情 · 数学 6 项明细）',
  async () => ({ default: (await import('../mobile-app/components/term-report/custom-footprint/CustomFootprintSubjectSheet')).CustomFootprintSubjectDetailContent }),
  {
    canEdit: true,
    activeSubject: mathSubject,
    isBonusApplied: false,
    evaluationText: mathSubject.evaluationText,
    onToggleParentBonus: noop,
    onChangeDimensionStar: noop,
    onChangeGrade: noop,
    onChangeEvaluation: noop,
  },
  html => {
    const text = plainText(html);
    for (const requiredText of expectedDimsBySubject.math) {
      if (!text.includes(requiredText)) throw new Error('数学学科星星榜详情缺少指标：' + requiredText);
    }
    if (html.includes('tm-cf-sheet-eval') || text.includes(mathSubject.evaluationText.slice(0, 12))) {
      throw new Error('草堂学科明细详情不应展示下方学科评语');
    }
  },
);
const laborSubject = customFootprintData.subjects.find(item => item.id === 'labor');
await renderPage(
  '期末报告定制版（学科星星榜详情 · 劳动）',
  async () => ({ default: (await import('../mobile-app/components/term-report/custom-footprint/CustomFootprintSubjectSheet')).CustomFootprintSubjectDetailContent }),
  {
    canEdit: true,
    activeSubject: laborSubject,
    isBonusApplied: true,
    evaluationText: laborSubject.evaluationText,
    onToggleParentBonus: noop,
    onChangeDimensionStar: noop,
    onChangeGrade: noop,
    onChangeEvaluation: noop,
  },
  html => {
    const text = plainText(html);
    for (const requiredText of ['劳动态度', '劳动技能', '展示分享', '家长助力 · 已满 5★']) {
      if (!text.includes(requiredText)) throw new Error('学科星星榜详情缺少内容：' + requiredText);
    }
    if (text.includes('家长助力 +1★') || text.includes('展示分享 +1★')) {
      throw new Error('方案 A 不应再出现重复的「家长助力 +1★」或「维度名 +1★」双标签');
    }
    if (!html.includes('tm-cf-dim-attachment') || !html.includes('tm-cf-dim-attachment__photo')) {
      throw new Error('支持家长加星的学科详情应将家长上传满宽大图内嵌在对应维度行内');
    }
    for (const forbiddenText of ['学科评价', '评定标准', '待学校最终确认', 'AI 学科学习反馈', '家务小能手', '2026-12-', '上传家务劳动成果照片', '上传童年']) {
      if (text.includes(forbiddenText)) throw new Error('学科星星榜详情不应展示：' + forbiddenText);
    }
    if (!html.includes('tm-cf-star--filled') || !html.includes('tm-cf-star--empty')) {
      throw new Error('学科星星榜应同时清晰渲染实心星与空心星');
    }
  },
);

const musicSubject = customFootprintData.subjects.find(item => item.id === 'music');
await renderPage(
  '期末报告定制版（家长端未上传直传闭环 · 音乐）',
  async () => ({ default: (await import('../mobile-app/components/term-report/custom-footprint/CustomFootprintSubjectSheet')).CustomFootprintSubjectDetailContent }),
  {
    canEdit: false,
    isParentViewer: true,
    activeSubject: musicSubject,
    isBonusApplied: false,
    evaluationText: '',
    onToggleParentBonus: noop,
    onUploadParentPhoto: noop,
  },
  html => {
    const text = plainText(html);
    if (!html.includes('tm-cf-dim-attachment__upload-btn') || !text.includes('上传照片')) {
      throw new Error('家长端未上传时应直接展示可点击的上传照片按钮实现闭环');
    }
    if (text.includes('上传童年') || text.includes('课外活动照片')) {
      throw new Error('未上传态不应出现多余的规则长文案');
    }
  },
);

const peSubject = customFootprintData.subjects.find(item => item.id === 'pe');
await renderPage(
  '期末报告定制版（学科星星榜详情 · 体育与健康）',
  async () => ({ default: (await import('../mobile-app/components/term-report/custom-footprint/CustomFootprintSubjectSheet')).CustomFootprintSubjectDetailContent }),
  {
    canEdit: true,
    studentGender: termReportStudent.gender,
    studentGrade: termReportStudent.grade,
    activeSubject: peSubject,
    bodyStats: customFootprintData.bodyStats,
    isBonusApplied: true,
    evaluationText: peSubject.evaluationText,
    onToggleParentBonus: noop,
    onChangeBodyStats: noop,
    onChangePhysicalMetric: noop,
  },
  html => {
    const text = plainText(html);
    for (const requiredText of ['体质健康记录', 'BMI指数', '肺活量', '50米跑', '1分钟跳绳', '坐位体前屈']) {
      if (!text.includes(requiredText)) throw new Error('体育与健康体测数据缺少指标：' + requiredText);
    }
    if (!html.includes('编辑体质健康记录')) throw new Error('教师端体育与健康应支持编辑体质健康记录');
    for (const forbiddenText of ['身高', '体重', '体质健康监测与体检数据', '已导入', '正常', '良好', '优秀']) {
      if (text.includes(forbiddenText)) throw new Error('体育与健康默认展示态不应展示：' + forbiddenText);
    }
  },
);

await renderPage(
  '期末报告定制版（体育与健康 · 点击查看 BMI 与肺活量国家标准）',
  async () => ({ default: (await import('../mobile-app/components/term-report/custom-footprint/CustomFootprintSubjectSheet')).CustomFootprintSubjectDetailContent }),
  {
    canEdit: false,
    studentGender: termReportStudent.gender,
    studentGrade: termReportStudent.grade,
    activeSubject: peSubject,
    bodyStats: customFootprintData.bodyStats,
    isBonusApplied: true,
    evaluationText: peSubject.evaluationText,
    initialSelectedHealthMetric: 'bmi',
    onToggleParentBonus: noop,
  },
  html => {
    const text = plainText(html);
    if (!html.includes('tm-cf-health-list') || !html.includes('tm-cf-health-panel')) {
      throw new Error('体育与健康体质健康记录应采用点击就地展开/收起的手风琴列表');
    }
    for (const requiredText of ['正常', '低体重', '超重', '肥胖', '体格匀称健康', '依据教育部《国家学生体质健康标准（2014年修订）》', '标准评定']) {
      if (!text.includes(requiredText)) throw new Error('展开 BMI 指数后缺少国家标准客观区间、建议或依据说明：' + requiredText);
    }
    if (text.includes('小学一年级') || text.includes('小学二年级')) {
      throw new Error('体质健康依据说明中无需重复显示「小学」二字');
    }
    if (text.includes('方向建议') || text.includes('正常范围')) {
      throw new Error('展开国家标准面板不应展示多余标题或右侧备注');
    }
  },
);

await renderPage('期末报告页（A4固定4页·普通版默认）', () => import('../mobile-app/views/TermReportView'), {
  student: termReportStudent,
  classInfo: termReportClassInfo,
  currentSpace: { id: 'school-star', title: '星河实验学校', type: 'school', schoolType: 'twelveYear' },
  initialViewMode: 'a4',
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('1 / 4')) throw new Error('普通版期末报告 A4 版应固定为 4 页（封面 + 3 分类，不含成长留言），实际未命中 1 / 4');
});

await renderPage('期末报告页（A4固定3页·青禾实验小学隐藏高光）', () => import('../mobile-app/views/TermReportView'), {
  student: termReportStudent,
  classInfo: termReportClassInfo,
  currentSpace: { id: 'school-qinghe', title: '青禾实验小学', type: 'school', schoolType: 'primary' },
  hiddenSections: qingheTermReportProfile.hiddenSections,
  radarDimensions: qingheTermReportProfile.radarDimensions,
  initialViewMode: 'a4',
  onBack: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('1 / 3')) throw new Error('普通版隐藏高光时刻后 A4 版应自动收口为固定 3 页，实际未命中 1 / 3');
});


const { getSchoolStudentReportContent } = await import('../mobile-app/data/schoolTermReportProfiles');

const renderStudentReport = (reportCase, content) => ({
  student: { id: 'demo-' + reportCase.name, name: reportCase.name, gender: 'female', grade: reportCase.grade, class: reportCase.className, status: 'active' },
  classInfo: { id: reportCase.classId, name: reportCase.className, classCode: '', gradeLevel: reportCase.grade, studentCount: 6, tags: [], educationStage: 'primary' },
  currentSpace: { id: 'school-qinghe', title: '青禾实验小学', type: 'school', schoolType: 'primary' },
  onBack: noop,
  hiddenSections: qingheTermReportProfile.hiddenSections,
  radarDimensions: content.dimensions ?? qingheTermReportProfile.radarDimensions,
  studentReportContent: content,
});

const studentReportCases = [
  { name: '杨悠然', className: '2024级一班', classId: 'c_2024_1', grade: '三年级', advice: '把想法讲出来', tag: '心思细腻' },
  { name: '邹艾琳', className: '2024级一班', classId: 'c_2024_1', grade: '三年级', advice: '给阅读留固定时段', tag: '行动力强' },
  { name: '高奕可', className: '2026级一班', classId: 'c_2026_1', grade: '一年级', advice: '举手说一说', tag: '识字小达人' },
  { name: '廖堇汐', className: '2026级一班', classId: 'c_2026_1', grade: '一年级', advice: '每天读十分钟', tag: '运动小达人' },
];

const renderedStudentReports = new Map();

for (const reportCase of studentReportCases) {
  const content = getSchoolStudentReportContent('school-qinghe', reportCase.name);
  if (!content) throw new Error(reportCase.name + '应配置期末报告内容');

  await renderPage('期末报告页（' + reportCase.name + '）', () => import('../mobile-app/views/TermReportView'), renderStudentReport(reportCase, content), html => {
    const text = plainText(html);
    if (!text.includes(reportCase.advice)) throw new Error(reportCase.name + '的报告应使用自己的成长建议');
    if (!text.includes(reportCase.tag)) throw new Error(reportCase.name + '的报告应使用自己的封面标签');
    for (const other of studentReportCases) {
      if (other.name === reportCase.name) continue;
      if (text.includes(other.advice)) throw new Error(other.name + '的成长建议不应出现在' + reportCase.name + '的报告里');
    }
    renderedStudentReports.set(reportCase.name, html);
  });
}

if (new Set(renderedStudentReports.values()).size !== studentReportCases.length) {
  throw new Error('每位学生的期末报告内容应各不相同');
}

for (const scope of ['student', 'class']) {
  await renderPage('教师手机端指标导图（' + scope + '）', () => import('../mobile-app/views/TeacherIndicatorCatalogView'), { scope, onBack: noop });
}


const reportAppearanceDomain = await import('../mobile-app/domain/termReportAppearance');
const reportAppearanceStore = await import('../mobile-app/services/termReportAppearanceStore');
const reportSpace = { id: 'cover-config-smoke', title: '星河实验学校', type: 'school', role: 'administrator', schoolType: 'nineYear' };
const personalReportSpace = { id: 'personal-report-config-smoke', title: '个人版空间', type: 'personal', role: 'owner' };
await renderPage('报告配置（学校版未申请）', () => import('../mobile-app/views/ReportManagementView'), { currentSpace: reportSpace, dataSourcesLocked: false, onBack: noop }, html => {
  for (const label of ['报告配置', '预览效果', '板块与顺序', '数据输入源', '五育发展画像']) if (!html.includes(label)) throw new Error('缺少：' + label);
  if (html.includes('个性化封面配置')) throw new Error('不应再展示未实装的个性化封面配置');
});
await renderPage('报告配置（学校版已申请锁定数据源）', () => import('../mobile-app/views/ReportManagementView'), { currentSpace: reportSpace, dataSourcesLocked: true, onBack: noop }, html => {
  for (const label of ['报告配置', '板块与顺序', '数据输入源', '修改名称']) if (!html.includes(label)) throw new Error('已申请态应仍可调整板块与顺序，缺少：' + label);
});
const termReportConfigModule = await import('../shared/termReportConfig');
await renderPage('期末报告配置编辑器（个人版）', () => import('../mobile-app/components/term-report/TermReportConfigEditor'), { config: termReportConfigModule.createDefaultTermReportConfig('personal'), edition: 'personal', dataSourcesLocked: false, onConfigChange: noop }, html => {
  for (const label of ['板块与顺序', '数据输入源', '五育发展画像', '星云图', '光芒图', '含学科明细报告', '学校版']) if (!html.includes(label)) throw new Error('个人版缺少：' + label);
});
const imageAsset = { src: 'data:image/png;base64,c2FtcGxl', width: 1600, height: 1600, name: 'cover.png' };
const customAppearance = { ...reportAppearanceDomain.createReportAppearance('星河实验学校'), enabled: true, assets: { ip: imageAsset }, defaultCover: { ...reportAppearanceDomain.DEFAULT_COVER_STYLE, artwork: 'custom', theme: 'blue', imageId: 'ip', imageScale: 85, imageOffsetX: 5, imageOffsetY: -3, imageRotation: 25 } };
await renderPage('独立封面编辑页（默认展开图片）', () => import('../mobile-app/components/term-report/SchoolCoverSettings'), { config: customAppearance, draft: null, grade: '一年级', onChange: noop, onSave: noop, onBusyChange: noop }, html => {
  for (const label of ['封面实时预览', '缩放封面图', '旋转封面图', '取消选中封面图', '封面图设置', '封面工具', '校徽', '背景', '保存']) if (!html.includes(label)) throw new Error('编辑页缺少：' + label);
  if (html.includes('编辑封面') || html.includes('返回编辑') || html.includes('个性化封面配置')) throw new Error('编辑页不应出现预览页入口');
  if (html.includes('type="range"')) throw new Error('缩放直接在画布完成，不应显示底部滑杆');
  const toolbar = html.slice(html.indexOf('school-cover-workspace__toolbar'), html.indexOf('school-cover-workspace__panel'));
  if (toolbar.includes('<svg')) throw new Error('底部工具应为纯文字');
  if (html.indexOf('school-cover-workspace__toolbar') > html.indexOf('school-cover-workspace__panel')) throw new Error('选项必须在工具按钮下方');
  if (html.indexOf('school-cover-workspace__save') < html.indexOf('school-cover-workspace__panel')) throw new Error('保存必须独立放在面板下方');
});
for (const gender of ['male', 'female']) for (const grade of ['一年级', '五年级', '七年级']) {
  await renderPage('统一封面（' + gender + ' / ' + grade + '）', () => import('../mobile-app/components/term-report/TermReportCover'), { student: { id: 'cover', name: '陈子涵', gender, grade, class: '1班' }, appearance: customAppearance, tags: ['勤学', '善思', '合作'] }, html => {
    if (!html.includes(imageAsset.src) || !html.includes('--cover-image-scale:0.85') || !html.includes('--cover-image-x:5%') || !html.includes('--cover-image-rotation:25deg')) throw new Error('不同学段及性别必须应用统一图片及位置');
  });
}
await renderPage('学校封面默认预览（无上传图片）', () => import('../mobile-app/components/term-report/SchoolCoverSettings'), {
  config: { ...reportAppearanceDomain.createReportAppearance('星河实验学校'), enabled: true }, draft: null, grade: '一年级', onChange: noop, onSave: noop, onBusyChange: noop,
}, html => {
  for (const text of ['成长手册', '陈子涵', '好奇善问', 'term-report-cover__wash']) if (!html.includes(text)) throw new Error('无图片时仍须展示完整封面：' + text);
  if (!html.includes('<img')) throw new Error('无上传图片时应回退展示平台默认插画');
  if (html.includes('请上传')) throw new Error('无图片时不得出现阻断占位提示');
  if (html.includes('星河实验学校')) throw new Error('期末报告封面不应展示学校名称');
});
await renderPage('女生学期报告封面（开启个性化但未上传封面图回退默认女生插画）', () => import('../mobile-app/components/term-report/TermReportCover'), {
  student: { id: 'cover-girl-fallback', name: '李亦洋', gender: 'female', grade: '一年级', class: '2025级1班' },
  appearance: { ...reportAppearanceDomain.createReportAppearance('星河实验学校'), enabled: true },
  tags: ['好奇善问', '乐于分享', '细心专注'],
}, html => {
  if (!html.includes('<img') || !html.includes(expectedPrimaryLowerGirlCover)) throw new Error('女生未上传自定义封面图时必须回退对应学段默认女生插画');
  if (html.includes('星河实验学校')) throw new Error('期末报告封面不应展示学校名称');
});
await renderPage('期末报告可配置板块演示页（女生李亦洋）', () => import('../components/TermReportRedesignDemo'), {}, html => {
  const text = plainText(html);
  for (const label of ['李亦洋', '学期成长手册', '封面']) if (!text.includes(label)) throw new Error('期末报告板块演示页缺少：' + label);
  if (!html.includes(expectedPrimaryLowerGirlCover)) throw new Error('期末报告演示页女生封面图缺失');
});

await renderPage('公共组件库：录入控件', () => import('../components/PublicInputComposerDemo'), {}, html => {
  for (const label of ['录入控件', '预览配置', '阴影加强', '核心入参', '使用示例', '拍照记录', '按住说话']) {
    if (!plainText(html).includes(label)) throw new Error('公共输入预览缺少：' + label);
  }
  if (!html.includes('mobile-input-composer') || !html.includes('data-shadow="subtle"')) throw new Error('组件库必须复用正式输入控件与场景参数');
});

const petSettingsOriginalGetItem = localStorage.getItem;
for (const enabled of [false, true]) {
  localStorage.getItem = key => key === 'campus-school-class-pet:v1:pet-audit' ? JSON.stringify({ enabled, levelPoints: [5, 10, 10, 10, 10, 20, 20, 40, 40] }) : petSettingsOriginalGetItem.call(localStorage, key);
  await renderPage('AI宠物配置（' + (enabled ? '开启' : '默认关闭') + '）', () => import('../mobile-app/views/ClassPetSettingsView'), { schoolId: 'pet-audit' }, html => {
    const text = plainText(html);
    if (text.includes('个性化宠物') || text.includes('允许学生自定义初始蛋') || text.includes('允许学生控制进化方向')) throw new Error('已取消的个性化宠物仍显示');
    if (!text.includes('开启AI宠物')) throw new Error('缺少宠物主开关');
    for (const label of ['基础设置', '领取方式', '班主任领取', '学生领取', '扣分处理', '高级设置', '升级经验']) {
      if (text.includes(label) !== enabled) throw new Error('宠物设置未按主开关渐进展示：' + label);
    }
  });
}
localStorage.getItem = petSettingsOriginalGetItem;

await renderPage('教师Pad班级评价工作台', () => import('../components/teacher-pad/TeacherPad'), {}, html => {
  const text = plainText(html);
  for (const label of ['查看班级指标', '教师端主要导航', '班级', '我的', '按住说话', '切换到文字输入']) {
    if (!text.includes(label)) throw new Error('Pad缺少班级评价入口：' + label);
  }
  if (text.includes('记录学生') || text.includes('记录班级') || text.includes('提交评价')) throw new Error('Pad不应出现记录类型标题、学生入口或独立评分草稿');
});

for (const initialPage of ['class', 'me', 'ranking', 'report', 'assistant', 'indicators', 'duty', 'details', 'profile', 'settings', 'feedback']) {
  await renderPage('教师Pad页面（' + initialPage + '）', () => import('../components/teacher-pad/TeacherPad'), { initialPage }, html => {
    if (!html.includes('pad-page-' + initialPage)) throw new Error('Pad页面路由未挂载');
    const text = plainText(html);
    if (initialPage === 'class') {
      if (html.includes('aria-label="班级内容分类"')) throw new Error('Pad单一班级板块不应展示顶部分类');
      for (const label of ['任教班级', '按年级筛选班级', '班主任', '60人']) {
        if (!text.includes(label)) throw new Error('Pad班级缺少共用内容：' + label);
      }
      if (text.includes('学生列表') || text.includes('评价明细') || text.includes('查看班级排行榜')) throw new Error('首期班级页不展示学生操作或排行榜');
    }
    if (initialPage === 'feedback') {
      for (const label of ['建议反馈', '反馈内容', '上传反馈图片', '提交']) {
        if (!text.includes(label)) throw new Error('Pad建议反馈缺少共用内容：' + label);
      }
      if (!/disabled=""[^>]*>提交|disabled=""[^>]*>\s*提交/.test(html)) throw new Error('空反馈应禁止提交');
    }
    if (initialPage === 'me') {
      for (const label of ['编辑教师信息', '设置', '切换班级来源', '建议反馈']) {
        if (!text.includes(label)) throw new Error('Pad我的缺少共用入口：' + label);
      }
      if (['管理工具', '班主任助理', '班级评价报表', '值周安排', '班级评价指标', '管理者'].some(label => text.includes(label))) throw new Error('Pad我的展示了首期不需要的工具或角色文字');
    }
  });
}

for (const initialPage of ['class', 'me']) {
  await renderPage('教师Pad后续功能开启（' + initialPage + '）', () => import('../components/teacher-pad/TeacherPad'), {
    initialPage, features: { managementTools: true, weeklyDutySchedule: true, classLeaderboard: true, wechatQuickLogin: true },
  }, html => {
    const text = plainText(html);
    const labels = initialPage === 'class'
      ? ['查看班级排行榜']
      : ['班主任助理', '班级评价报表', '值周安排', '建议反馈'];
    for (const label of labels) if (!text.includes(label)) throw new Error('开启后应恢复符合学校权限的入口：' + label);
  });
}

await renderPage('班级记录演示分析不混入学生指标', async () => {
  const { buildClassRecordDemoAnalysis } = await import('../mobile-app/domain/classRecordDemoAnalysis');
  const { MOCK_CLASSES } = await import('../mobile-app/constants');
  const result = buildClassRecordDemoAnalysis('三年级二班，晨检发现教室桌椅摆放不整齐。', MOCK_CLASSES);
  if (result.students[0]?.id !== 'c_2024_2' || !result.score.label.includes('内务整理') || result.score.value !== -1) throw new Error('班级记录的对象、指标或扣分不正确');
  return import('../mobile-app/views/ClassRecordLogView');
}, { activeTab: 'class', onTabChange: noop, onBack: noop, onViewIndicators: noop });

await renderPage('教师Pad设备壳与预览控件', () => import('../components/teacher-pad/TeacherPadPreview'), {}, html => {
  for (const label of ['模拟真实Pad', '切换Pad横竖屏', 'Pad尺寸', 'pad-device-shell', '教师端主要导航', 'Pad功能预览设置', '第一期', '第二期']) {
    if (!html.includes(label)) throw new Error('Pad设备预览缺少：' + label);
  }
  if (!html.includes('aria-pressed="true">第一期') || !html.includes('aria-pressed="false">第二期')) throw new Error('Pad预览应默认选择第一期');
});

for (const showWechatLogin of [false, true]) {
  await renderPage('教师Pad登录入口（' + (showWechatLogin ? '第二期' : '第一期') + '）', () => import('../mobile-app/views/TeacherLoginView'), {
    onLogin: noop, showWechatLogin,
  }, html => {
    const text = plainText(html);
    for (const label of ['最近登录', '手机号登录/注册']) {
      if (!text.includes(label)) throw new Error('Pad登录页缺少入口：' + label);
    }
    if (text.includes('一键登录') !== showWechatLogin) throw new Error('一键登录应仅在第二期展示');
    if (text.includes('微信授权登录')) throw new Error('登录按钮名称应为一键登录');
  });
}

// 货柜管理：覆盖真实列表渲染、空结果和演示适配，权限校验必须先于展示。
await renderPage('手机栏下筛选（单列展开与选中态）', async () => {
  const { default: Dropdown, MobileDropdownOptionList } = await import('../mobile-app/components/ui/MobileFilterDropdown');
  return { default: () => React.createElement(Dropdown, { open: true, id: 'dropdown-smoke', label: '选择货柜', triggerRef: { current: null }, onClose: noop },
    React.createElement(MobileDropdownOptionList, { options: [{ value: 'first', label: '一楼货柜' }, { value: 'second', label: '二楼货柜' }], value: 'second', onChange: noop })) };
}, {}, html => {
  if (!html.includes('role="dialog"') || !html.includes('aria-label="收起筛选"')) throw new Error('栏下筛选缺少面板或遮罩关闭入口');
  if (!html.includes('data-dropdown-selected="true"') || !html.includes('二楼货柜') || !html.includes('lucide-check')) throw new Error('单列选项缺少当前值或勾选标识');
});
for (const empty of [false, true]) {
  await renderPage('手机商品级联（' + (empty ? '空分类' : '恢复具体商品') + '）', () => import('../mobile-app/components/ui/MobileCascadePicker'), {
    groups: empty ? [] : [{ value: 'stationery', label: '文具', options: [{ value: 'notebook', label: '笔记本' }] }],
    value: empty ? { groupValue: '', optionValue: '' } : { groupValue: 'stationery', optionValue: 'notebook' },
    allOptionsLabel: '全部商品', optionLabel: '商品', onChange: noop,
  }, html => {
    if (!html.includes('全部分类') || !html.includes('全部商品')) throw new Error('空分类或全范围入口不可用');
    if (!html.includes('data-dropdown-selected="true"')) throw new Error('级联重新展开应恢复已生效项');
    if (!empty && !html.includes('文具下的商品')) throw new Error('未恢复具体商品所属分类');
  });
}
const vendingSample = {
  id: 'vending-smoke', orderNo: 'HG20261105001', schoolId: 'school-vending',
  studentId: 'student-vending', studentName: '张雨桐', studentNo: '20260101',
  classId: 'vending-class', className: '2026级1班', gradeName: '一年级',
  productId: 'vending-product', productName: '卡通笔袋', categoryId: 'stationery', categoryName: '文具',
  quantity: 1, unitPrice: 20, chargedAmount: 20,
  terminalDeviceId: 'terminal-1', terminalDeviceName: '人北华侨城一楼', channelName: '0101',
  time: '2026-11-05 10:32:00', status: 'failed', refundStatus: 'refunded', refundedAmount: 20,
};
const exchangeTabClass = { id: 'vending-class', name: '2026级1班', gradeLevel: '一年级' };
const exchangeTabRecords = [
  { ...vendingSample, id: 'exchange-tab-record', classId: exchangeTabClass.id, status: 'completed', refundStatus: 'none', refundedAmount: 0 },
  { ...vendingSample, id: 'exchange-tab-failed', classId: exchangeTabClass.id, studentName: '失败记录学生', time: '2026-11-04 10:32:00' },
];
await renderPage('成长币记录页（班级与货柜兑换记录页签）', () => import('../mobile-app/views/ClassExchangeRecordView'), {
  students: demoStudents, entries: ledgerEntries, onRevokeEntry: noop, onBack: noop,
  cabinet: { schoolId: 'school-vending', classInfo: exchangeTabClass, records: exchangeTabRecords },
}, html => {
  const text = plainText(html);
  for (const label of ['兑换记录', '班级兑换记录', '货柜兑换记录']) if (!text.includes(label)) throw new Error('兑换记录页签缺少：' + label);
  if (!html.includes('aria-label="兑换记录分类"') || !html.includes('aria-selected="true"')) throw new Error('兑换记录页签缺少标准页签语义');
  if (!html.includes('aria-label="货柜兑换记录"') || !html.includes('hidden=""')) throw new Error('非当前页签内容应隐藏');
});

for (const authorized of [true, false]) {
  await renderPage('货柜管理（' + (authorized ? '默认全部状态' : '无授权班级') + '）', () => import('../mobile-app/views/VendingExchangeView'), {
    schoolId: 'school-vending', today: '2026-11-05', onBack: noop,
    authorizedClasses: authorized ? [{ id: 'vending-class', name: '2026级1班', gradeLevel: '一年级' }] : [],
    records: [{ ...vendingSample, status: 'completed', refundStatus: 'none', refundedAmount: 0 }, { ...vendingSample, id: 'other-vending', schoolId: 'other-school', studentName: '未授权学生' }],
  }, html => {
    const text = plainText(html);
    for (const label of ['货柜管理', '商品库存', '兑换记录', '全部分类']) if (!text.includes(label)) throw new Error('货柜管理缺少：' + label);
    assertPageTabs(html, '货柜管理内容', '商品库存');
    if (text.includes('搜索学生姓名') || html.includes('type="search"')) throw new Error('兑换记录应移除搜索功能');
    if (!html.includes('aria-selected="true"') || !html.includes('aria-label="商品库存"')) throw new Error('默认应进入商品库存');
    if (text.includes('未授权学生')) throw new Error('兑换明细泄露其他学校数据');
    if (text.includes('张雨桐') !== authorized) throw new Error('兑换明细没有按授权班级过滤');
    if (authorized && !['兑换成功', '张雨桐', '2026年11月'].every(label => text.includes(label))) throw new Error('兑换明细缺少记录状态、学生或月份入口');
    if (authorized && !text.includes('共 1 笔')) throw new Error('货柜兑换记录应展示当前月份笔数');
    if (text.includes('清除筛选') || /共\s*\d+\s*条/.test(text)) throw new Error('兑换记录不应显示条数与清除筛选');
    if (!authorized && !text.includes('暂无兑换记录')) throw new Error('无权限数据时应展示空状态');
  });
}
const vendingCabinetSample = {
  id: 'inventory-first', name: '默认一楼货柜', schoolId: 'school-vending', products: [
    { productId: 'inventory-only', productName: '未兑换过的笔记本', categoryId: 'stationery', categoryName: '文具', stock: 8 },
    { productId: 'sold-out', productName: '已售罄橡皮', categoryId: 'stationery', categoryName: '文具', stock: 0 },
  ],
};
await renderPage('货柜库存（默认首柜、零库存及学校隔离）', () => import('../mobile-app/views/VendingExchangeView'), {
  schoolId: 'school-vending', authorizedClasses: [], records: [], today: '2026-11-05', onBack: noop,
  cabinets: [vendingCabinetSample, { ...vendingCabinetSample, id: 'inventory-second', name: '二楼货柜', products: [] }, { ...vendingCabinetSample, id: 'foreign', schoolId: 'other-school', name: '其他学校货柜' }],
}, html => {
  const text = plainText(html);
  for (const label of ['默认一楼货柜', '未兑换过的笔记本', '已售罄橡皮', '全部库存', '库存数量']) if (!text.includes(label)) throw new Error('库存缺少：' + label);
  const filterBar = html.match(/<div role="group" aria-label="货柜与分类筛选"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
  if (!plainText(filterBar).includes('全部库存') || /共\s*\d+\s*[种件]/.test(text)) throw new Error('库存筛选应在同一行且不展示统计信息');
  if (text.includes('其他学校货柜')) throw new Error('货柜库存泄露其他学校数据');
  if ((html.match(/data-view-scroll-root/g) ?? []).length !== 1) throw new Error('只应标记当前页签的滚动容器');
});
await renderPage('货柜兑换记录（月份分组与集中筛选入口）', () => import('../mobile-app/views/vending-exchange/VendingExchangeRecordsPanel'), {
  schoolId: 'school-vending', today: '2026-11-05', authorizedClasses: [{ id: 'vending-class' }],
  records: [
    { ...vendingSample, id: 'completed', status: 'completed', refundStatus: 'none' },
    { ...vendingSample, id: 'failed', studentName: '失败记录学生', time: '2026-11-04 10:32:00' },
    { ...vendingSample, id: 'last-month', studentName: '上月记录学生', status: 'completed', time: '2026-10-31 10:32:00' },
    { ...vendingSample, id: 'other-terminal', studentName: '其他货柜学生', terminalDeviceId: 'terminal-2', terminalDeviceName: '二楼货柜' },
  ],
}, html => {
  const text = plainText(html);
  for (const label of ['2026年11月', '2026年10月', '兑换成功', '兑换失败', '张雨桐', '失败记录学生', '上月记录学生']) if (!text.includes(label)) throw new Error('默认兑换记录缺少：' + label);
  if (!(text.indexOf('张雨桐') < text.indexOf('失败记录学生') && text.indexOf('失败记录学生') < text.indexOf('2026年10月') && text.indexOf('2026年10月') < text.indexOf('上月记录学生'))) throw new Error('月份和记录都应按时间倒序');
  if (!text.includes('共 2 笔')) throw new Error('货柜兑换记录应统计当前展示月份的笔数');
  if (text.includes('清除筛选') || /共\s*\d+\s*条/.test(text) || text.includes('本月')) throw new Error('不应显示条数、清除筛选或“本月”筛选值');
  const filterBar = html.match(/<div role="group" aria-label="兑换记录筛选"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
  if ((filterBar.match(/<button\b/g) ?? []).length !== 2 || !filterBar.includes('选择日期，2026年11月') || !filterBar.includes('筛选兑换记录')) throw new Error('兑换记录外层应展示日期与统一筛选入口');
  if (['选择货柜机', '兑换状态'].some(label => filterBar.includes(label))) throw new Error('货柜机和状态应收纳到筛选弹窗');
  if (text.includes('其他货柜学生')) throw new Error('默认应显示首台货柜的全部状态记录');
  if (text.includes('全部分类') || text.includes('自定义') || text.includes('处理中')) throw new Error('外层不再展示分类或日期快捷菜单');
  if (!html.includes('商品单价20') || !html.includes('<img')) throw new Error('商品价格应使用公共图标并保留读屏名称');
});
await renderPage('货柜兑换记录（默认货柜、货柜顺序与学校隔离）', () => import('../mobile-app/views/vending-exchange/VendingExchangeRecordsPanel'), {
  schoolId: 'school-vending', today: '2026-11-05', authorizedClasses: [{ id: 'vending-class' }],
  cabinets: [{ ...vendingCabinetSample, id: 'terminal-2', name: '二楼货柜' }, { ...vendingCabinetSample, id: 'foreign', schoolId: 'other-school', name: '其他学校货柜' }],
  records: [
    { ...vendingSample, id: 'first', studentName: '一楼学生' },
    { ...vendingSample, id: 'second', studentName: '二楼学生', terminalDeviceId: 'terminal-2', terminalDeviceName: '二楼货柜' },
    { ...vendingSample, id: 'foreign', schoolId: 'other-school', studentName: '其他学校学生' },
  ],
}, html => {
  const text = plainText(html);
  if (!text.includes('二楼学生') || text.includes('一楼学生')) throw new Error('默认货柜应按当前学校的货柜顺序选择，不按记录顺序选择');
  if (text.includes('其他学校学生')) throw new Error('不得混入其他学校的数据');
});
await renderPage('货柜兑换流水行（学生班级及商品单价）', () => import('../mobile-app/views/vending-exchange/VendingExchangeRecordCard'), {
  record: { ...vendingSample, studentName: '林天雅', className: '小2025级3班', productName: '铅笔*12', productImage: '/assets/product-snapshot.png', quantity: 2, chargedAmount: 40, status: 'completed', refundStatus: 'none' }, today: '2026-11-05', onOpen: noop,
}, html => {
  const text = plainText(html);
  for (const label of ['铅笔*12', '林天雅（小2025级3班）', '今天 10:32', '兑换成功']) if (!text.includes(label)) throw new Error('兑换卡片缺少：' + label);
  if (text.includes('×2')) throw new Error('历史货柜记录也不应在配置的商品名后追加数量');
  if (!html.includes('/assets/product-snapshot.png') || !html.includes('alt="铅笔*12商品图"')) throw new Error('应展示记录中的商品图并保留替代文字');
  if (!html.includes('商品单价20') || html.includes('实际扣币40') || text.includes('人北华侨城一楼')) throw new Error('列表展示商品单价和必要摘要，实际扣币与货柜在详情中查看');
});
await renderPage('货柜兑换失败流水行（保留退币状态）', () => import('../mobile-app/views/vending-exchange/VendingExchangeRecordCard'), {
  record: vendingSample, today: '2026-11-05', onOpen: noop,
}, html => {
  if (!['兑换失败', '已退币'].every(label => plainText(html).includes(label))) throw new Error('失败记录应分别展示兑换状态与退币状态');
  if (!html.includes('/assets/c4d_shop.png')) throw new Error('历史记录未保存商品图时应使用公共默认商品图');
});
await renderPage('货柜管理演示适配', () => import('../mobile-app/views/vending-exchange/VendingExchangeDemoView'), {
  space: { id: 'school-vending', type: 'school', role: 'teacher' },
  teacher: { homeroomClassIds: ['vending-class'], teachingAssignments: [], gradeLeaderGrades: [] },
  classes: [{ id: 'vending-class', name: '2026级1班', gradeLevel: '一年级' }],
  getStudents: () => [{ id: 'student-vending', name: '张雨桐', studentNo: '20260101' }], onBack: noop,
}, html => {
  if (!plainText(html).includes('张雨桐')) throw new Error('演示兑换没有接入花名册');
});
for (const role of ['administrator', 'homeroomTeacher', 'teacher', 'owner']) {
  await renderPage('更多工具货柜入口（' + role + '）', () => import('../mobile-app/views/MeView'), {
    ...meStyleActions, onOpenVendingExchange: noop, teacherProfile: rosterTeacher,
    isSpaceSheetOpen: false, pendingCollectionCount: 0,
    currentSpace: { ...profileSpace, type: role === 'owner' ? 'personal' : 'school', role },
  }, html => {
    if (html.includes('aria-label="货柜管理"') !== (role !== 'owner')) throw new Error('货柜入口学校权限不正确');
  });
}
await renderPage('极速版不开放货柜管理', () => import('../mobile-app/views/MeView'), {
  ...meStyleActions, onOpenVendingExchange: noop, teacherProfile: rosterTeacher,
  isSpaceSheetOpen: false, pendingCollectionCount: 0,
  currentSpace: { ...profileSpace, type: 'school', role: 'administrator' },
  availableTools: teacherAppFeatures.lite.meTools,
}, html => {
  if (html.includes('aria-label="货柜管理"')) throw new Error('极速版泄露货柜入口');
});
for (const role of ['administrator', 'leader', 'teacher', 'owner']) {
  await renderPage('更多工具奖章设置入口（' + role + '）', () => import('../mobile-app/views/MeView'), {
    ...meStyleActions, onOpenMedalSettings: noop, teacherProfile: rosterTeacher,
    isSpaceSheetOpen: false, pendingCollectionCount: 0,
    currentSpace: { ...profileSpace, type: role === 'owner' ? 'personal' : 'school', role },
  }, html => {
    if (html.includes('aria-label="奖章设置"') !== ['administrator', 'leader'].includes(role)) throw new Error('奖章设置入口权限不正确');
  });
}
const { createDefaultSchoolRecordTagConfig } = await import('../shared/recordTags');
await renderPage('学校记录标签管理页', () => import('../mobile-app/views/RecordTagManagementView'), {
  config: createDefaultSchoolRecordTagConfig(),
  usedTagIds: new Set(['tag_typical_event']),
  onChangeConfig: noop,
  onNotify: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('典型事件') || !text.includes('新建标签')) {
    throw new Error('记录标签管理页缺少默认标签或新建入口');
  }
  if (html.includes('aria-label="删除「典型事件」"') || !html.includes('aria-label="删除「进步亮点」"')) {
    throw new Error('记录标签管理页应仅对未使用的标签展示删除按钮');
  }
  if (text.includes('标签颜色') || html.includes('background-color:')) {
    throw new Error('记录标签管理页不应再展示自定义颜色配置或彩色底块');
  }
});
await renderPage('记录标签多选抽屉', async () => ({
  default: (await import('../mobile-app/components/record/RecordTagPickerSheet')).RecordTagPickerContent,
}), {
  allTags: createDefaultSchoolRecordTagConfig().tags,
  draftIds: ['tag_typical_event'],
  onToggle: noop,
}, html => {
  const text = plainText(html);
  if (!text.includes('典型事件') || !html.includes('aria-checked="true"')) {
    throw new Error('记录标签多选抽屉未正确渲染已选状态');
  }
  if (html.includes('background-color:') || text.includes('手动标记后将同步用于')) {
    throw new Error('记录标签多选抽屉不应再渲染彩色圆点、彩底或顶部冗余提示文案');
  }
});

// 渲染结束后主动退出：个别模块会留下常驻定时器。
process.exit(0);
