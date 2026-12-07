import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './mobile-app/domain/groupCardDisplay.ts'; export * from './mobile-app/services/groupCardDisplayPreferenceStore.ts';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  HIDDEN_GROUP_CARD_DISPLAY_STATE,
  getGroupCardDisplaySettings,
  getMobileGroupCardDisplayState,
  updateMobileGroupCardDisplaySettings,
  groupCardDisplayPreferenceKey,
  readGroupCardDisplayPreference,
  saveGroupCardDisplayPreference,
} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

// 1. 教师手机端和课堂大屏未配置时仅显示总分
const defaultDisplayState = getMobileGroupCardDisplayState();
assert.deepEqual(defaultDisplayState, {
  showNetScore: true,
  showPraise: false,
  showCriticism: false,
}, '教师手机端和课堂大屏未配置时应仅显示总分');
assert.deepEqual(HIDDEN_GROUP_CARD_DISPLAY_STATE, {
  showNetScore: false,
  showPraise: false,
  showCriticism: false,
}, '课堂大屏进入分组多选时应隐藏分值');
assert.deepEqual(
  getMobileGroupCardDisplayState({ showEvaluation: false }),
  defaultDisplayState,
  '旧设置缺少总分开关时应采用总分默认值',
);

// 2. 8 种组合独立切换与回读完全一致
for (const showNetScore of [false, true]) {
  for (const showPraise of [false, true]) {
    for (const showCriticism of [false, true]) {
      const saved = updateMobileGroupCardDisplaySettings(undefined, {
        showNetScore,
        showPraise,
        showCriticism,
      });
      assert.equal(saved.showLevel, false, '保存小组配置时应固定关闭等级');
      assert.deepEqual(
        getMobileGroupCardDisplayState(saved),
        { showNetScore, showPraise, showCriticism },
        `组合(${showNetScore},${showPraise},${showCriticism})回读应与保存一致`,
      );
    }
  }
}

// 3. 修改单个开关时，其他项目应保留其默认值或已保存设置
let config = updateMobileGroupCardDisplaySettings(undefined, { showPraise: true });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: true, showPraise: true, showCriticism: false });
config = updateMobileGroupCardDisplaySettings(config, { showNetScore: false });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: false, showPraise: true, showCriticism: false });
config = updateMobileGroupCardDisplaySettings(config, { showPraise: false });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: false, showPraise: false, showCriticism: false });
config = updateMobileGroupCardDisplaySettings(config, { showCriticism: true });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: false, showPraise: false, showCriticism: true });

// 4. 兼容旧版配置结构
assert.equal(getGroupCardDisplaySettings().showLevel, true);
assert.equal(getGroupCardDisplaySettings().showNetScore, true);

// A teacher's switches are cached independently of other teachers, classes and schools.
const preferenceStorage = new Map();
globalThis.window = { localStorage: {
  getItem: key => preferenceStorage.get(key) ?? null,
  setItem: (key, value) => preferenceStorage.set(key, value),
} };
const firstTeacherKey = groupCardDisplayPreferenceKey('teacher-a', 'school-a', 'class-a');
const secondTeacherKey = groupCardDisplayPreferenceKey('teacher-b', 'school-a', 'class-a');
const firstTeacherSettings = { showNetScore: false, showPraise: true, showCriticism: false };
const secondTeacherSettings = { showNetScore: true, showPraise: false, showCriticism: true };
saveGroupCardDisplayPreference(firstTeacherKey, updateMobileGroupCardDisplaySettings(undefined, firstTeacherSettings));
assert.equal(readGroupCardDisplayPreference(secondTeacherKey), undefined);
saveGroupCardDisplayPreference(secondTeacherKey, updateMobileGroupCardDisplaySettings(undefined, secondTeacherSettings));
assert.deepEqual(getMobileGroupCardDisplayState(readGroupCardDisplayPreference(firstTeacherKey)), firstTeacherSettings);
assert.deepEqual(getMobileGroupCardDisplayState(readGroupCardDisplayPreference(secondTeacherKey)), secondTeacherSettings);
assert.equal(readGroupCardDisplayPreference(groupCardDisplayPreferenceKey('teacher-a', 'school-a', 'class-b')), undefined);
assert.equal(readGroupCardDisplayPreference(groupCardDisplayPreferenceKey('teacher-a', 'school-b', 'class-a')), undefined);
preferenceStorage.set(firstTeacherKey, '{');
assert.equal(readGroupCardDisplayPreference(firstTeacherKey), undefined);
delete globalThis.window;

// 5. 真实渲染检验小组设置弹窗与右侧数据区
const renderBundle = await build({
  stdin: {
    contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server.browser';
      import GroupSettings from './mobile-app/components/group/GroupCardDisplaySettings';
      import GroupMeta from './mobile-app/components/group/GroupPerformanceMeta';
      export const render = (name, props) => renderToStaticMarkup(React.createElement({ GroupSettings, GroupMeta }[name], props));
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
});

const { render } = await import(`data:text/javascript;base64,${Buffer.from(renderBundle.outputFiles[0].text).toString('base64')}`);

const settingsHtml = render('GroupSettings', {
  value: { showNetScore: true, showPraise: true, showCriticism: false },
  onChange: () => {},
});
assert.equal((settingsHtml.match(/role="switch"/g) ?? []).length, 3, '小组展示设置应渲染三个扁平开关');
assert.ok(settingsHtml.includes('显示总分') && settingsHtml.includes('显示表扬') && settingsHtml.includes('显示待改进'));
assert.ok(!settingsHtml.includes('显示等级') && !settingsHtml.includes('显示净得分') && !settingsHtml.includes('显示内容'), '不应出现等级、净得分或二级折叠选项');

const sampleSummary = { netScore: 18, praiseCount: 7, criticismCount: 1, praiseScore: 21, criticismScore: 3 };
assert.equal(render('GroupMeta', { summary: sampleSummary, showNetScore: false, showPraise: false, showCriticism: false }), '', '全关时应不渲染占位节点');

const allOpenHtml = render('GroupMeta', { summary: sampleSummary, showNetScore: true, showPraise: true, showCriticism: true });
assert.ok(allOpenHtml.includes('aria-label="小组总分18分，累计表扬21分，累计待改进3分"'));
assert.ok(allOpenHtml.includes('tm-numeral') && allOpenHtml.includes('items-end'));
assert.ok(allOpenHtml.includes('>18</span>') && allOpenHtml.includes('>分</span>'));
assert.ok(allOpenHtml.includes('bg-[var(--tm-student-praise-soft)]') && allOpenHtml.includes('>+21</span>'));
assert.ok(allOpenHtml.includes('bg-[var(--tm-student-criticism-soft)]') && allOpenHtml.includes('>-3</span>'));

const netOnlyHtml = render('GroupMeta', { summary: sampleSummary, ...defaultDisplayState });
assert.ok(netOnlyHtml.includes('aria-label="小组总分18分"') && netOnlyHtml.includes('text-[20px]') && netOnlyHtml.includes('>分</span>'));

const negativeNetHtml = render('GroupMeta', {
  summary: { netScore: -4, praiseCount: 1, criticismCount: 2, praiseScore: 2, criticismScore: 6 },
  showNetScore: true,
  showPraise: false,
  showCriticism: false,
});
assert.ok(negativeNetHtml.includes('>-4</span>') && negativeNetHtml.includes('text-[var(--tm-student-criticism)]'), '负净得分应切为警示红');

const zeroNetHtml = render('GroupMeta', {
  summary: { netScore: 0, praiseCount: 0, criticismCount: 0, praiseScore: 0, criticismScore: 0 },
  showNetScore: true,
  showPraise: true,
  showCriticism: true,
});
assert.ok(
  zeroNetHtml.includes('>0</span>')
  && zeroNetHtml.includes('text-[var(--tm-text-tertiary)]')
  && zeroNetHtml.includes('bg-[var(--tm-bg-surface-muted)]'),
  '零分应显性展示为中性灰，零分明细微色片应切为极浅冷灰底',
);

const praiseAndCriticismOnlyHtml = render('GroupMeta', { summary: sampleSummary, showNetScore: false, showPraise: true, showCriticism: true });
assert.ok(
  praiseAndCriticismOnlyHtml.includes('flex-col items-end justify-center gap-1')
  && praiseAndCriticismOnlyHtml.includes('h-[18px]'),
);

const praiseOnlyHtml = render('GroupMeta', { summary: sampleSummary, showNetScore: false, showPraise: true, showCriticism: false });
assert.ok(
  praiseOnlyHtml.includes('h-[22px]')
  && praiseOnlyHtml.includes('text-[12px]')
  && praiseOnlyHtml.includes('>+21</span>'),
);

console.log('小组卡片展示三开关与右侧统一数据区校验通过。');
process.exit(0);
