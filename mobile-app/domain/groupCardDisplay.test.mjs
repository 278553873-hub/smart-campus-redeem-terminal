import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './mobile-app/domain/groupCardDisplay.ts';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  getGroupCardDisplaySettings,
  getMobileGroupCardDisplayState,
  updateMobileGroupCardDisplaySettings,
} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

// 1. 未配置班级默认全关
assert.deepEqual(getMobileGroupCardDisplayState(undefined), {
  showNetScore: false,
  showPraise: false,
  showCriticism: false,
}, '未配置班级的小组卡片展示三项开关应默认关闭');

// 2. 8 种组合独立切换与回读完全一致
for (const showNetScore of [false, true]) {
  for (const showPraise of [false, true]) {
    for (const showCriticism of [false, true]) {
      const saved = updateMobileGroupCardDisplaySettings(undefined, {
        showNetScore,
        showPraise,
        showCriticism,
      });
      assert.equal(saved.showLevel, false, '教师手机端保存小组配置时应固定关闭等级');
      assert.deepEqual(
        getMobileGroupCardDisplayState(saved),
        { showNetScore, showPraise, showCriticism },
        `组合(${showNetScore},${showPraise},${showCriticism})回读应与保存一致`,
      );
    }
  }
}

// 3. 连续交互：开启表扬 -> 关闭表扬 -> 单独开启待改进，不应误开表扬
let config;
config = updateMobileGroupCardDisplaySettings(config, { showPraise: true });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: false, showPraise: true, showCriticism: false });
config = updateMobileGroupCardDisplaySettings(config, { showPraise: false });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: false, showPraise: false, showCriticism: false });
config = updateMobileGroupCardDisplaySettings(config, { showCriticism: true });
assert.deepEqual(getMobileGroupCardDisplayState(config), { showNetScore: false, showPraise: false, showCriticism: true });

// 4. 兼容电脑端默认读取，不破坏已有配置结构
assert.equal(getGroupCardDisplaySettings().showLevel, true);
assert.equal(getGroupCardDisplaySettings().showNetScore, false);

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

const netOnlyHtml = render('GroupMeta', { summary: sampleSummary, showNetScore: true, showPraise: false, showCriticism: false });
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
