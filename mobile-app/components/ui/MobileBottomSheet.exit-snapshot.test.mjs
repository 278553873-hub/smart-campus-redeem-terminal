import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildSync } from 'esbuild';

// 模拟 React Hooks 与浏览器帧/定时器，直接驱动真实 MobileBottomSheet 完整开关生命周期。
function createSheetHarness() {
  const states = [];
  const refs = [];
  const effects = [];
  const cleanups = [];
  const rafCallbacks = new Map();
  const timers = new Map();
  let nextRafId = 1;
  let nextTimerId = 1;
  let stateCursor = 0;
  let refCursor = 0;
  let effectCursor = 0;
  let pendingLayoutEffects = [];
  let pendingPassiveEffects = [];
  let currentProps = null;
  let tree = null;
  let reducedMotion = false;

  const overlayRoot = { id: 'teacher-mobile-overlay-root' };

  const react = {
    createElement: (type, props, ...children) => ({
      type,
      props: {
        ...(props ?? {}),
        ...(children.length === 1 ? { children: children[0] } : children.length > 1 ? { children } : {}),
      },
    }),
    useState(initial) {
      const index = stateCursor++;
      if (!(index in states)) {
        states[index] = typeof initial === 'function' ? initial() : initial;
      }
      return [
        states[index],
        value => {
          const next = typeof value === 'function' ? value(states[index]) : value;
          states[index] = next;
        },
      ];
    },
    useRef(initial) {
      const index = refCursor++;
      if (!(index in refs)) refs[index] = { current: initial };
      return refs[index];
    },
    useCallback(fn, deps) {
      const memo = react.useRef(null);
      if (!memo.current || deps.some((value, index) => !Object.is(value, memo.current.deps[index]))) {
        memo.current = { fn, deps };
      }
      return memo.current.fn;
    },
    useLayoutEffect(fn, deps) {
      const index = effectCursor++;
      const prevDeps = effects[index];
      if (!prevDeps || !deps || deps.some((v, i) => !Object.is(v, prevDeps[i]))) {
        pendingLayoutEffects.push({ index, fn });
      }
      effects[index] = deps;
    },
    useEffect(fn, deps) {
      const index = effectCursor++;
      const prevDeps = effects[index];
      if (!prevDeps || !deps || deps.some((v, i) => !Object.is(v, prevDeps[i]))) {
        pendingPassiveEffects.push({ index, fn });
      }
      effects[index] = deps;
    },
  };

  const reactDom = {
    createPortal: (node, container) => ({ type: 'PORTAL', props: { container, children: node } }),
  };

  const code = buildSync({
    entryPoints: [fileURLToPath(new URL('./MobileBottomSheet.tsx', import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    tsconfigRaw: { compilerOptions: { jsx: 'react' } },
    external: ['react', 'react-dom', 'lucide-react'],
  }).outputFiles[0].text;

  const win = {
    matchMedia: () => ({ matches: reducedMotion }),
    requestAnimationFrame: fn => {
      const id = nextRafId++;
      rafCallbacks.set(id, fn);
      return id;
    },
    cancelAnimationFrame: id => {
      rafCallbacks.delete(id);
    },
    setTimeout: (fn, delay) => {
      const id = nextTimerId++;
      timers.set(id, { fn, delay });
      return id;
    },
    clearTimeout: id => {
      timers.delete(id);
    },
    addEventListener() {},
    removeEventListener() {},
  };

  const context = {
    module: { exports: {} },
    require: name => {
      if (name === 'react') return react;
      if (name === 'react-dom') return reactDom;
      if (name === 'lucide-react') return { X: 'XIcon' };
      throw new Error(`Unexpected import: ${name}`);
    },
    window: win,
    document: {
      activeElement: null,
      body: { id: 'body' },
      getElementById: id => (id === 'teacher-mobile-overlay-root' ? overlayRoot : null),
    },
    HTMLElement: class HTMLElement {},
  };

  vm.runInNewContext(code, context);
  const MobileBottomSheet = context.module.exports.default;

  const renderOnce = props => {
    currentProps = props;
    stateCursor = 0;
    refCursor = 0;
    effectCursor = 0;
    pendingLayoutEffects = [];
    pendingPassiveEffects = [];
    tree = MobileBottomSheet(currentProps);
    return tree;
  };

  const flushEffects = () => {
    let rounds = 0;
    while (pendingLayoutEffects.length > 0 || pendingPassiveEffects.length > 0) {
      assert.ok(++rounds < 15, '组件不应陷入无限刷新');
      const batch = [...pendingLayoutEffects, ...pendingPassiveEffects];
      pendingLayoutEffects = [];
      pendingPassiveEffects = [];
      for (const { index, fn } of batch) {
        if (typeof cleanups[index] === 'function') cleanups[index]();
        cleanups[index] = fn();
      }
      renderOnce(currentProps);
    }
    return tree;
  };

  const update = props => {
    renderOnce(props);
    return flushEffects();
  };

  const flushNextRaf = () => {
    const entries = [...rafCallbacks.entries()];
    rafCallbacks.clear();
    for (const [, fn] of entries) fn();
    renderOnce(currentProps);
    return flushEffects();
  };

  const flushTimers = () => {
    const entries = [...timers.entries()];
    timers.clear();
    for (const [, entry] of entries) entry.fn();
    renderOnce(currentProps);
    return flushEffects();
  };

  const collectText = node => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(collectText).join('');
    if (typeof node === 'object') return collectText(node.props?.children);
    return '';
  };

  const find = (predicate, node = tree) => {
    if (!node || typeof node !== 'object') return undefined;
    if (!Array.isArray(node) && predicate(node)) return node;
    const children = Array.isArray(node) ? node : [node.props?.children].flat();
    for (const child of children) {
      if (child === undefined || child === null) continue;
      const hit = find(predicate, child);
      if (hit) return hit;
    }
    return undefined;
  };

  return {
    el: react.createElement,
    renderOnce,
    flushEffects,
    update,
    flushNextRaf,
    flushTimers,
    collectText: () => collectText(tree),
    find,
    getTree: () => tree,
    timerCount: () => timers.size,
    setReducedMotion: value => { reducedMotion = value; },
  };
}

// 场景 1：学生列表页「更多操作」关闭时，父组件立刻将 moreActionTarget 置空，
// 退出动画期间弹窗应保留「学生卡片展示」菜单项并立即开始下滑淡出，不得闪现只有标题的空弹窗。
{
  const h = createSheetHarness();
  const makeProps = target => ({
    open: Boolean(target),
    title: '更多操作',
    contentInset: 'none',
    header: h.el('header', null, h.el('h2', null, '更多操作')),
    onClose() {},
    children: h.el(
      'div',
      { className: 'tm-gold-sheet-body' },
      target
        ? h.el('button', { type: 'button' }, target === 'group' ? '小组卡片展示' : '学生卡片展示')
        : null,
    ),
  });

  // 初始关闭
  assert.equal(h.update(makeProps(null)), null);

  // 打开学生更多操作
  h.update(makeProps('student'));
  h.flushNextRaf();
  h.flushNextRaf();
  const openedDialog = h.find(n => n.type === 'section' && n.props.role === 'dialog');
  assert.ok(openedDialog, '打开后应渲染弹窗主体');
  assert.match(openedDialog.props.className, /translate-y-0 opacity-100/);
  assert.match(h.collectText(), /学生卡片展示/);

  // 点击关闭：检查触发关闭的首次渲染（useEffect 执行前），不应出现只有标题的空弹窗，且立即进入退场态
  h.renderOnce(makeProps(null));
  const firstCloseDialog = h.find(n => n.type === 'section' && n.props.role === 'dialog');
  const firstCloseBackdrop = h.find(n => n.type === 'div' && typeof n.props.className === 'string' && n.props.className.includes('z-[1000]'));
  assert.ok(firstCloseDialog, '关闭首帧应保留退出动画 DOM');
  assert.match(h.collectText(), /学生卡片展示/, '关闭首帧必须保留原操作项，不得瞬间退化为只有标题的弹窗');
  assert.match(firstCloseDialog.props.className, /translate-y-full opacity-0/, '关闭首帧应立即切换为退场位移与透明度');
  assert.match(firstCloseBackdrop.props.className, /pointer-events-none opacity-0/, '关闭首帧应立即禁用遮罩点击并开始淡出');

  // 执行关闭副作用，退场动画 220ms 期间仍保留完整内容
  h.flushEffects();
  assert.ok(h.timerCount() > 0, '关闭后应启动退场卸载定时器');
  assert.match(h.collectText(), /学生卡片展示/, '退场动画期间必须保持原内容不塌陷');

  // 退场定时器完成后彻底卸载
  h.flushTimers();
  assert.equal(h.getTree(), null, '退场动画结束后应卸载弹窗');
}

// 场景 2：动态标题/自定义头部/底部操作区在关闭瞬间（如小组卡片展示、班级更多操作）也必须保持原貌
{
  const h = createSheetHarness();
  h.update({
    open: true,
    title: '小组卡片展示',
    header: h.el('header', null, '一年级1班 · 详情'),
    footer: h.el('button', null, '保存设置'),
    onClose() {},
    children: h.el('div', null, '小组等级与加扣分开关'),
  });
  h.flushNextRaf();
  h.flushNextRaf();

  // 打开态内部内容实时更新不应被冻结
  h.update({
    open: true,
    title: '小组卡片展示',
    header: h.el('header', null, '一年级1班 · 已修改'),
    footer: h.el('button', null, '保存设置'),
    onClose() {},
    children: h.el('div', null, '已开启小组加扣分'),
  });
  assert.match(h.collectText(), /已修改/);
  assert.match(h.collectText(), /已开启小组加扣分/);

  // 关闭时父组件清空数据、标题回退默认、header/footer 变空
  h.update({
    open: false,
    title: '学生卡片展示',
    header: undefined,
    footer: undefined,
    onClose() {},
    children: null,
  });
  const closingDialog = h.find(n => n.type === 'section' && n.props.role === 'dialog');
  assert.equal(closingDialog.props['aria-label'], '小组卡片展示', '关闭期间标题不应跳变为回退文案');
  assert.match(h.collectText(), /一年级1班 · 已修改/, '关闭期间自定义头部不应回退为默认标题栏');
  assert.match(h.collectText(), /已开启小组加扣分/, '关闭期间正文内容不应被清空');
  assert.match(h.collectText(), /保存设置/, '关闭期间底部操作区不应突然消失');

  // 退场中途重新打开新内容，应立即切到新内容并取消旧退场定时器
  h.update({
    open: true,
    title: '学生卡片展示',
    header: h.el('header', null, '学生卡片展示'),
    onClose() {},
    children: h.el('div', null, '显示完整学号'),
  });
  assert.equal(h.timerCount(), 0, '退场中途重新打开应取消退场卸载定时器');
  assert.match(h.collectText(), /显示完整学号/, '重新打开后应立即显示最新内容');
  assert.doesNotMatch(h.collectText(), /已开启小组加扣分/);
}

{
  const h = createSheetHarness();
  const props = { open: true, title: '选择学生', footer: h.el('button', {}, '完成'), children: h.el('div', {}, '学生列表'), onClose() {} };
  h.update(props);
  const scroller = { scrollTop: 0, scrollHeight: 500, clientHeight: 300 };
  h.find(node => typeof node.props?.onScroll === 'function').props.ref.current = scroller;
  const assertEdges = (scrollTop, above, below) => {
    scroller.scrollTop = scrollTop;
    h.find(node => typeof node.props?.onScroll === 'function').props.onScroll();
    h.update(props);
    assert.equal(h.find(node => node.props?.['data-header-elevated'] !== undefined).props['data-header-elevated'], String(above));
    assert.equal(h.find(node => node.props?.['data-footer-elevated'] !== undefined).props['data-footer-elevated'], String(below));
  };
  assertEdges(0, false, true);
  assertEdges(100, true, true);
  assertEdges(200, true, false);
}

console.log('MobileBottomSheet 退场快照、动效与滚动边界校验通过。');
