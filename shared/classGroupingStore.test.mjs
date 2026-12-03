import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['shared/classGroupingStore.ts'],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const moduleUrl = `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`;
const { getClassGroupingStorageKey, readClassGrouping, updateClassGrouping } = await import(moduleUrl);

function setupBrowser(context) {
  const storage = new Map();
  const original = globalThis.window;
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  context.after(() => {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  return storage;
}

const plan = {
  id: 'plan-1', name: '午间阅读', ownerName: '王老师', subject: '语文',
  groups: [{ id: 'group-1', name: '蓝鲸组', avatarKey: 'windmill', memberIds: ['student-1', 'student-2'] }],
};

test('重新打开教师手机端会恢复已完成分组，并按学校、班级隔离', async context => {
  setupBrowser(context);
  const key = getClassGroupingStorageKey('teacher-mobile', 'school-a', 'class-a');
  assert.deepEqual(readClassGrouping(key).plans, []);

  updateClassGrouping(key, [], current => ({ ...current, plans: [plan], activePlanId: plan.id }));
  updateClassGrouping(key, [], current => ({
    ...current,
    plans: current.plans.map(item => ({
      ...item, groups: [{ ...item.groups[0], name: '飞鸟组', avatarKey: 'compass', memberIds: ['student-3'] }],
    })),
  }));

  const reopened = await import(`${moduleUrl}#reopened`);
  const restored = reopened.readClassGrouping(key);
  assert.equal(restored.activePlanId, plan.id);
  assert.deepEqual(restored.plans[0].groups, [{
    id: 'group-1', name: '飞鸟组', avatarKey: 'compass', memberIds: ['student-3'],
  }]);
  for (const differentScope of [
    ['teacher-mobile', 'school-a', 'class-b'],
    ['teacher-mobile', 'school-b', 'class-a'],
    ['classroom', 'school-a', 'class-a'],
  ]) {
    assert.deepEqual(reopened.readClassGrouping(getClassGroupingStorageKey(...differentScope)).plans, []);
  }
});

test('课堂演示方案只在无记录时读取，重新进入不会复活已删除的小组或方案', context => {
  const storage = setupBrowser(context);
  const key = getClassGroupingStorageKey('classroom', 'school-a', 'class-a');
  assert.deepEqual(readClassGrouping(key, [plan]).plans, [plan]);
  assert.equal(storage.size, 0);

  const summary = { netScore: -2, praiseScore: 2, criticismScore: 4, praiseCount: 1, criticismCount: 1 };
  updateClassGrouping(key, [plan], current => ({ ...current, performanceByGroupId: { 'group-1': summary } }));
  assert.deepEqual(readClassGrouping(key, [plan]).performanceByGroupId['group-1'], summary);

  updateClassGrouping(key, [plan], current => ({ ...current, plans: [{ ...plan, groups: [] }] }));
  assert.deepEqual(readClassGrouping(key, [plan]).plans, [{ ...plan, groups: [] }]);

  updateClassGrouping(key, [plan], current => ({ ...current, plans: [], activePlanId: null }));
  assert.deepEqual(readClassGrouping(key, [plan]).plans, []);
});
