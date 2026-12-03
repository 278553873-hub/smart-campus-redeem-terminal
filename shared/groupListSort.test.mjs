import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `
      export { useState, createElement } from 'react';
      export { renderToStaticMarkup } from 'react-dom/server.node';
      export { default as MobileGroupSortControl } from './mobile-app/components/group/MobileGroupSortControl';
      export * from './shared/groupListSort';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(process.cwd() + '/package.json');" },
});

const {
  GROUP_SORT_OPTIONS, MobileGroupSortControl, createElement, renderToStaticMarkup,
  sortGroupList, useGroupListSort, useState,
} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

const groups = Object.freeze([
  { id: 'ten', name: '蓝鲸10组' },
  { id: 'white', name: '白鹭组' },
  { id: 'two', name: '蓝鲸2组' },
  { id: 'second-white', name: '白鹭组' },
]);
const scores = { ten: 12.341, white: -4, two: 12.344, 'second-white': 0 };
const ids = items => items.map(group => group.id);

test('五种排序均保留原列表，同分与同名按添加顺序，名称按拼音及数字排序', () => {
  const expected = {
    added: ['ten', 'white', 'two', 'second-white'],
    'score-desc': ['ten', 'two', 'second-white', 'white'],
    'score-asc': ['white', 'second-white', 'ten', 'two'],
    'name-asc': ['white', 'second-white', 'two', 'ten'],
    'name-desc': ['ten', 'two', 'white', 'second-white'],
  };
  assert.deepEqual(GROUP_SORT_OPTIONS.map(({ value }) => value), Object.keys(expected));
  assert.equal(GROUP_SORT_OPTIONS[0].label, '默认顺序');
  for (const [sort, expectedIds] of Object.entries(expected)) {
    assert.deepEqual(ids(sortGroupList(groups, sort, groupId => scores[groupId])), expectedIds);
  }
  assert.deepEqual(ids(groups), expected.added);
});

test('多选期间保持卡片次序，退出后重新排序，各方案独立记住排序方式', () => {
  const steps = [
    { sort: 'added', order: ['ten', 'white', 'two', 'second-white'] },
    { sort: 'score-desc', order: ['ten', 'two', 'second-white', 'white'] },
    { sort: 'score-desc', order: ['ten', 'two', 'second-white', 'white'], multi: true },
    { sort: 'score-desc', order: ['ten', 'two', 'second-white', 'white'], multi: true, newScore: 50 },
    { sort: 'score-desc', order: ['white', 'ten', 'two', 'second-white'], newScore: 50 },
    { sort: 'added', order: ['ten', 'white', 'two', 'second-white'], scope: '另一个方案' },
    { sort: 'score-desc', order: ['white', 'ten', 'two', 'second-white'], newScore: 50 },
  ];

  const Scenario = () => {
    const [stepIndex, setStepIndex] = useState(0);
    const { sort, order, multi, scope, newScore } = steps[stepIndex];
    const current = useGroupListSort(groups, scope ?? '当前方案', Boolean(multi), groupId => (
      groupId === 'white' && newScore !== undefined ? newScore : scores[groupId]
    ));
    assert.equal(current.sort, sort);
    assert.deepEqual(ids(current.displayedGroups), order);

    if (stepIndex === 0) current.setSort('score-desc');
    if (stepIndex < steps.length - 1) setStepIndex(stepIndex + 1);
    return '完成';
  };
  assert.equal(renderToStaticMarkup(createElement(Scenario)), '完成');
});

test('手机入口回显当前排序且多选时停用', () => {
  const props = { value: 'name-desc', onChange() {} };
  const html = renderToStaticMarkup(createElement(MobileGroupSortControl, { ...props, disabled: false }));
  assert.match(html, /aria-label="小组排序，当前组名倒序"/);
  assert.doesNotMatch(html, />排序</);
  assert.match(html, />组名倒序</);
  assert.match(html, /--tm-font-size-meta/);
  assert.match(html, /min-h-\[var\(--tm-size-touch\)\]/);
  const defaultHtml = renderToStaticMarkup(createElement(MobileGroupSortControl, { ...props, value: 'added', disabled: false }));
  assert.match(defaultHtml, />默认顺序</);
  const disabledHtml = renderToStaticMarkup(createElement(MobileGroupSortControl, { ...props, disabled: true }));
  assert.match(disabledHtml, /<button[^>]+\sdisabled=""/);
});

test('两端有第一个小组时就在卡片区显示排序入口', () => {
  const mobile = readFileSync(new URL('../mobile-app/views/ClassDetailView.tsx', import.meta.url), 'utf8');
  const classroom = readFileSync(new URL('../components/SmartBigScreen.tsx', import.meta.url), 'utf8');

  const mobileGroupList = mobile.slice(mobile.indexOf('const renderGroupList'), mobile.indexOf('const sunlitSheetProps'));
  assert.match(mobileGroupList, /<div[^>\n]*\bdata-record-scroll\b[^>]*>\s*\{activeGroupPlan && hasActiveStudentGroups \? \(\s*<>\s*<div className="flex items-center justify-between gap-2">\s*<span[^>]*>共\{activeGroupPlan.groups.length\}个小组<\/span>\s*<MobileGroupSortControl/);
  assert.match(mobileGroupList, /onChange=\{setGroupSort\}\s*\/>\s*<\/div>\s*<div className="space-y-3"[^>]*>\s*\{displayedGroups.map/);
  assert.match(classroom, /\) : groups.length > 0 \? \(\s*<>\s*<div className="col-span-full flex justify-end">\s*<Select\s+aria-label="小组排序"/);
  const classroomSort = classroom.match(/<Select\s+aria-label="小组排序"[\s\S]*?\/>/)?.[0] ?? '';
  assert.match(classroomSort, /size="mini"\s+autoWidth\s+bordered=\{false\}/);
  assert.doesNotMatch(classroomSort, /prefix=|width:/);
});
