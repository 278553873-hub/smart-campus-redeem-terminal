import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildSync } from 'esbuild';

function createReportBarHarness() {
  const memoryStorage = new Map();
  const componentInstances = new Map();
  let activeKey = null;
  let stateCursor = 0;
  let refCursor = 0;
  let effectCursor = 0;
  let pendingEffects = [];

  const getInstance = key => {
    if (!componentInstances.has(key)) {
      componentInstances.set(key, { states: [], refs: [], effects: [], cleanups: [] });
    }
    return componentInstances.get(key);
  };

  const react = {
    Fragment: Symbol.for('react.fragment'),
    createElement(type, props, ...children) {
      const normalizedChildren = children.length === 0
        ? undefined
        : children.length === 1
          ? children[0]
          : children;
      return {
        type,
        props: {
          ...(props ?? {}),
          ...(normalizedChildren !== undefined ? { children: normalizedChildren } : {}),
        },
      };
    },
    useState(initial) {
      const inst = getInstance(activeKey);
      const index = stateCursor++;
      if (!(index in inst.states)) {
        inst.states[index] = typeof initial === 'function' ? initial() : initial;
      }
      return [
        inst.states[index],
        value => {
          inst.states[index] = typeof value === 'function' ? value(inst.states[index]) : value;
        },
      ];
    },
    useRef(initial) {
      const inst = getInstance(activeKey);
      const index = refCursor++;
      if (!(index in inst.refs)) inst.refs[index] = { current: initial };
      return inst.refs[index];
    },
    useCallback(fn, deps) {
      const memo = react.useRef(null);
      if (!memo.current || deps.some((v, i) => !Object.is(v, memo.current.deps[i]))) {
        memo.current = { fn, deps };
      }
      return memo.current.fn;
    },
    useMemo(fn, deps) {
      const memo = react.useRef(null);
      if (!memo.current || deps.some((v, i) => !Object.is(v, memo.current.deps[i]))) {
        memo.current = { value: fn(), deps };
      }
      return memo.current.value;
    },
    useEffect(fn, deps) {
      const inst = getInstance(activeKey);
      const index = effectCursor++;
      const prevDeps = inst.effects[index];
      if (!prevDeps || !deps || deps.some((v, i) => !Object.is(v, prevDeps[i]))) {
        pendingEffects.push({ inst, index, fn });
      }
      inst.effects[index] = deps;
    },
    useLayoutEffect(fn, deps) {
      react.useEffect(fn, deps);
    },
  };

  const renderElement = (node, path = 'root') => {
    if (node == null || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') {
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((item, idx) => renderElement(item, `${path}[${idx}]`));
    }
    if (typeof node.type === 'function') {
      const key = `${path}:${node.type.name || 'fn'}`;
      activeKey = key;
      stateCursor = 0;
      refCursor = 0;
      effectCursor = 0;
      const output = node.type(node.props ?? {});
      return renderElement(output, key);
    }
    const nextProps = { ...(node.props ?? {}) };
    if (nextProps.children !== undefined) {
      nextProps.children = renderElement(nextProps.children, path);
    }
    if (nextProps.header !== undefined) {
      nextProps.header = renderElement(nextProps.header, `${path}.header`);
    }
    return { ...node, props: nextProps };
  };

  const code = buildSync({
    entryPoints: [fileURLToPath(new URL('./ReportParentVisibilityBar.tsx', import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    loader: { '.css': 'empty' },
    tsconfigRaw: { compilerOptions: { jsx: 'react' } },
    external: ['react', 'react-dom', 'lucide-react'],
  }).outputFiles[0].text;

  const overlayRoot = { id: 'teacher-mobile-overlay-root' };
  const localStorageStub = {
    getItem: key => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
    setItem: (key, value) => { memoryStorage.set(key, String(value)); },
    removeItem: key => { memoryStorage.delete(key); },
    clear: () => { memoryStorage.clear(); },
  };
  const win = {
    localStorage: localStorageStub,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: fn => { fn(); return 1; },
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    addEventListener() {},
    removeEventListener() {},
  };

  const context = {
    module: { exports: {} },
    require: name => {
      if (name === 'react') return { __esModule: true, default: react, ...react };
      if (name === 'react-dom') return { createPortal: (node, container) => ({ type: 'PORTAL', props: { container, children: node } }) };
      if (name === 'lucide-react') {
        const icon = iconName => props => ({ type: 'svg', props: { 'data-icon': iconName, ...props } });
        return { Download: icon('Download'), Loader2: icon('Loader2'), AlertCircle: icon('AlertCircle'), CheckCircle2: icon('CheckCircle2'), X: icon('X') };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
    window: win,
    localStorage: localStorageStub,
    document: {
      activeElement: null,
      body: { id: 'body' },
      getElementById: id => (id === 'teacher-mobile-overlay-root' ? overlayRoot : null),
    },
    HTMLElement: class HTMLElement {},
  };

  vm.runInNewContext(code, context);
  const { default: ReportParentVisibilityBar } = context.module.exports;

  const renderBar = props => {
    let rendered = null;
    let rounds = 0;
    do {
      assert.ok(++rounds < 15, '组件渲染循环次数异常');
      pendingEffects = [];
      rendered = renderElement({ type: ReportParentVisibilityBar, props });
      const batch = pendingEffects;
      pendingEffects = [];
      for (const { inst, index, fn } of batch) {
        if (typeof inst.cleanups[index] === 'function') inst.cleanups[index]();
        inst.cleanups[index] = fn();
      }
    } while (rounds === 1 || pendingEffects.length > 0);
    return renderElement({ type: ReportParentVisibilityBar, props });
  };

  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join('');
    return collectText(node.props?.header) + collectText(node.props?.children);
  };

  const findAll = (node, predicate, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) {
      node.forEach(item => findAll(item, predicate, acc));
      return acc;
    }
    if (predicate(node)) acc.push(node);
    if (node.props?.header) findAll(node.props.header, predicate, acc);
    if (node.props?.children) findAll(node.props.children, predicate, acc);
    return acc;
  };

  return { renderBar, collectText, findAll, memoryStorage };
}

const { renderBar, collectText, findAll, memoryStorage } = createReportBarHarness();
const toasts = [];
const stateChanges = [];
const baseProps = {
  spaceId: 'school-1',
  studentId: 's1',
  studentName: '张梓童',
  hasSubjectSection: false,
  reportId: 'term-report',
  reportTitle: '期末报告',
  kind: 'term',
  generatedAt: '2026-11-30',
  onExport: () => {},
  onToast: message => toasts.push(message),
  onStateChange: state => {
    stateChanges.push(state);
    return '已确认并推送，已切至下一位：张艺瀚';
  },
};

// 1. 初始未推送：底部仅显示「导出」和「确认并推送给家长」，二次确认抽屉未打开
let tree = renderBar(baseProps);
assert.equal(findAll(tree, n => n.type === 'section' && n.props?.role === 'dialog').length, 0);
const primaryBtn = findAll(tree, n => n.type === 'button' && collectText(n).includes('确认并推送给家长'))[0];
assert.ok(primaryBtn, '未推送态应渲染「确认并推送给家长」主按钮');

// 2. 点击「确认并推送给家长」（无成绩板块）：只弹出精简二次确认抽屉，尚未提交推送
primaryBtn.props.onClick();
tree = renderBar(baseProps);
const dialogs = findAll(tree, n => n.type === 'section' && n.props?.role === 'dialog');
assert.equal(dialogs.length, 1, '点击确认并推送后应打开公共二次确认底部抽屉');
const dialogText = collectText(dialogs[0]);
assert.ok(dialogText.includes('确认推送「张梓童」的期末报告'), '弹窗标题应融合展示当前学生姓名');
assert.ok(dialogText.includes('学生姓名、学号等基本信息准确'));
assert.ok(dialogText.includes('评价内容完整得体，无错别字或不当表述'));
assert.equal(dialogText.includes('学科成绩评价无误'), false, '无成绩板块时不应展示学科成绩核对项');
assert.ok(dialogText.includes('确认后不可撤回，已绑定家长可立即查看全部内容'));
assert.equal(stateChanges.length, 0, '打开二次确认抽屉时尚不应触发提交');
assert.equal(memoryStorage.size, 0, '打开二次确认抽屉时尚不应写入已推送状态');

// 3. 点击「再检查一下」：关闭抽屉且不提交推送
const cancelBtn = findAll(dialogs[0], n => n.type === 'button' && collectText(n) === '再检查一下')[0];
assert.ok(cancelBtn, '二次确认弹窗应提供「再检查一下」按钮');
cancelBtn.props.onClick();
tree = renderBar(baseProps);
assert.equal(findAll(tree, n => n.type === 'section' && n.props?.role === 'dialog').length, 0, '点击再检查一下应关闭抽屉');
assert.equal(stateChanges.length, 0, '取消后不应推送');

// 4. 在弹窗打开时切换学生，应自动收起未完成的确认弹窗，防止误推到下一位学生
findAll(tree, n => n.type === 'button' && collectText(n).includes('确认并推送给家长'))[0].props.onClick();
tree = renderBar(baseProps);
assert.equal(findAll(tree, n => n.type === 'section' && n.props?.role === 'dialog').length, 1);
tree = renderBar({ ...baseProps, studentId: 's2', studentName: '张艺瀚', hasSubjectSection: true });
assert.equal(findAll(tree, n => n.type === 'section' && n.props?.role === 'dialog').length, 0, '切换学生应关闭遗留确认抽屉');

// 5. 对包含成绩板块的 s2 点击「确认并推送给家长」-> 验证展示「学科成绩评价无误」-> 点「确认推送」
findAll(tree, n => n.type === 'button' && collectText(n).includes('确认并推送给家长'))[0].props.onClick();
tree = renderBar({ ...baseProps, studentId: 's2', studentName: '张艺瀚', hasSubjectSection: true });
const s2Dialogs = findAll(tree, n => n.type === 'section' && n.props?.role === 'dialog');
assert.ok(collectText(s2Dialogs[0]).includes('学科成绩评价无误'), '有成绩板块时应展示学科成绩核对项');
const confirmBtn = findAll(tree, n => n.type === 'button' && collectText(n) === '确认推送')[0];
assert.ok(confirmBtn, '二次确认弹窗应提供「确认推送」按钮');
confirmBtn.props.onClick();
tree = renderBar({ ...baseProps, studentId: 's2', studentName: '张艺瀚', hasSubjectSection: true });
assert.equal(stateChanges.length, 1);
assert.equal(stateChanges[0].visibleToParent, true);
assert.equal(toasts[0], '已确认并推送，已切至下一位：张艺瀚');
const afterText = collectText(tree);
assert.ok(afterText.includes('导出'), '已推送后底栏应保留导出按钮');
assert.equal(afterText.includes('确认并推送给家长'), false);
assert.equal(afterText.includes('已推送'), false, '已推送后底栏不应再展示已推送标签');

// 6. 校领导只读权限（canConfirmPush=false）：即使是未推送学生，也绝不展示「确认并推送给家长」按钮，仅保留导出
const readOnlyTree = renderBar({
  ...baseProps,
  studentId: 's3-leader-readonly',
  studentName: '林诗涵',
  canConfirmPush: false,
});
const readOnlyText = collectText(readOnlyTree);
assert.ok(readOnlyText.includes('导出'), '校领导只读模式应保留导出按钮');
assert.equal(readOnlyText.includes('确认并推送给家长'), false, '校领导只读模式禁止出现确认推送按钮');
assert.equal(findAll(readOnlyTree, n => n.type === 'section' && n.props?.role === 'dialog').length, 0);

console.log('ReportParentVisibilityBar secondary confirm assertions passed');
