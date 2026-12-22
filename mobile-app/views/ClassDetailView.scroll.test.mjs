import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);
const bundle = buildSync({
  entryPoints: [fileURLToPath(new URL('./ClassDetailView.tsx', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  packages: 'external',
  loader: { '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.css': 'empty' },
}).outputFiles[0].text;

function findElement(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = findElement(child, predicate);
      if (match) return match;
    }
    return null;
  }
  if (!node?.props) return null;
  return predicate(node.props) ? node.props : findElement(node.props.children, predicate);
}

function createClassView(overrides = {}, groupCount = 6) {
  const noop = () => {};
  const hooks = [];
  const layoutEffects = [];
  let hookIndex = 0;
  const react = {
    ...require('react'),
    useState(initial) {
      const index = hookIndex++;
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial;
      return [hooks[index], update => {
        hooks[index] = typeof update === 'function' ? update(hooks[index]) : update;
      }];
    },
    useRef(initial) {
      const index = hookIndex++;
      return hooks[index] ??= { current: initial };
    },
    useEffect: noop,
    useLayoutEffect: effect => layoutEffects.push(effect),
    useMemo: evaluate => evaluate(),
    useCallback: callback => callback,
    useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
  };

  const students = Array.from({ length: 6 }, (_, index) => ({ id: String(index), name: `学生${index}`, studentNo: String(index) }));
  const groups = students.slice(0, groupCount).map(student => ({ id: `g${student.id}`, name: `小组${student.id}`, memberIds: [student.id] }));
  const groupingSnapshot = JSON.stringify({
    activePlanId: 'plan',
    plans: [{ id: 'plan', name: '已有分组', ownerName: '刘飞', groups }],
  });
  const module = { exports: {} };
  runInNewContext(bundle, {
    btoa,
    module,
    require: name => name === 'react' ? react : require(name),
    window: { localStorage: { getItem: key => key === 'campus-class-grouping:v1:teacher-mobile:school:class' ? groupingSnapshot : null } },
  });
  const props = {
    schoolId: 'school',
    classInfo: { id: 'class', name: '一班' },
    students,
    currentTeacherName: '刘飞',
    selectedIds: new Set(),
    onSelectionChange: noop,
    ...overrides,
  };
  function render() {
    hookIndex = 0;
    const view = module.exports.default(props);
    for (const effect of layoutEffects.splice(0)) effect();
    return view;
  }

  const tab = (view, label) => findElement(view, props => props.role === 'tab' && props.children === label);
  return { render, tab };
}

test('从小组成员进入学生详情后返回原小组，关闭后仍显示分组列表', () => {
  let origin;
  const { render, tab } = createClassView({
    onSelectStudent(student, group) {
      assert.equal(student.id, '3');
      origin = group;
    },
  });
  tab(render(), '分组').onClick();
  findElement(render(), props => props['aria-label'] === '查看小组3').onClick();
  const sheet = view => findElement(view, props => props.open && props.title === '小组3');
  findElement(sheet(render()).children, props => props.student?.id === '3').onClick();
  assert.equal(origin.planId, 'plan');
  assert.equal(origin.groupId, 'g3');

  const returned = createClassView({ initialGroup: origin });
  const restored = returned.render();
  assert.equal(tab(restored, '分组')['aria-selected'], true);
  sheet(restored).onClose();
  assert.equal(sheet(returned.render()), null);
  assert.equal(tab(returned.render(), '分组')['aria-selected'], true);
  assert.equal(tab(createClassView().render(), '学生')['aria-selected'], true);

  const changedPlan = createClassView({ initialGroup: { ...origin, planId: 'other' } });
  assert.equal(sheet(changedPlan.render()), null, '分组方案已改变时不打开同编号小组');
});

test('学生和分组切换时各自恢复滚动位置，并同步显示工具栏分界', () => {
  const { render, tab } = createClassView();
  const getList = view => findElement(view, props => props['data-record-scroll']);
  const top = 120;
  const scale = 1.5;
  const scroller = {
    clientHeight: 600,
    scrollHeight: 745,
    scrollTop: 112,
    getBoundingClientRect: () => ({ top, height: 600 * scale }),
  };
  const studentView = render();
  assert.equal(tab(studentView, '学生')['aria-selected'], true);
  getList(studentView).ref.current = scroller;
  tab(studentView, '分组').onClick();

  const groupView = render();
  assert.equal(tab(groupView, '分组')['aria-selected'], true);
  assert.equal(scroller.scrollTop, 0, '首次进入分组从顶部开始');
  const firstCard = findElement(groupView, props => props['aria-label'] === '查看小组0');
  assert.ok(firstCard, '加载真实的分组卡片');
  const list = getList(groupView);
  const cardList = findElement(list.children, props => props.ref && props.children.flat().some(child => child?.props === firstCard));
  cardList.ref.current = {
    getBoundingClientRect: () => ({ bottom: top + (585 - scroller.scrollTop) * scale }),
  };
  const isToolbarElevated = () => findElement(render(), props => 'data-header-elevated' in props)['data-header-elevated'];

  assert.equal(isToolbarElevated(), false);
  scroller.scrollTop = 90;
  list.onScroll({ currentTarget: scroller });
  assert.equal(isToolbarElevated(), true, '末尾有避让留白时，仍应识别已滑过顶边的卡片');

  tab(groupView, '学生').onClick();
  const restoredStudentView = render();
  assert.equal(scroller.scrollTop, 112, '回到学生页时恢复学生列表的位置');
  tab(restoredStudentView, '分组').onClick();
  render();
  assert.equal(scroller.scrollTop, 90, '回到分组页时恢复分组列表的位置');
  assert.equal(isToolbarElevated(), true);

  scroller.scrollTop = 0;
  list.onScroll({ currentTarget: scroller });
  assert.equal(isToolbarElevated(), false);
});


test('只有当前分组为空时隐藏录入条，切回学生页立即恢复', () => {
  for (const groupCount of [0, 2]) {
    let hidden;
    const { render, tab } = createClassView({ onInputBarHiddenChange: value => { hidden = value; } }, groupCount);
    const student = render();
    assert.equal(hidden, false);
    tab(student, '分组').onClick();
    const group = render();
    assert.equal(hidden, groupCount === 0);
    assert.equal(Boolean(findElement(group, props => props.title === '还没有分组')), groupCount === 0);
    tab(group, '学生').onClick();
    render();
    assert.equal(hidden, false);
  }
});
