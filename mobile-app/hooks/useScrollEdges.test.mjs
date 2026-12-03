import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['mobile-app/hooks/useScrollEdges.ts'],
  platform: 'node',
  format: 'esm',
  bundle: true,
  write: false,
});
const { measureScrollEdges } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

const noEdges = { hasOverflowAbove: false, hasOverflowBelow: false };
const aboveOnly = { hasOverflowAbove: true, hasOverflowBelow: false };
const belowOnly = { hasOverflowAbove: false, hasOverflowBelow: true };

test('普通滚动区仅在相应边缘仍有内容时显示分界', () => {
  const scroller = { clientHeight: 400, scrollHeight: 750, scrollTop: 0 };
  assert.deepEqual(measureScrollEdges(scroller), belowOnly);
  scroller.scrollTop = 150;
  assert.deepEqual(measureScrollEdges(scroller), { hasOverflowAbove: true, hasOverflowBelow: true });
  scroller.scrollTop = 350;
  assert.deepEqual(measureScrollEdges(scroller), aboveOnly);
  scroller.scrollHeight = 400;
  scroller.scrollTop = -2;
  assert.deepEqual(measureScrollEdges(scroller), noEdges);
  scroller.scrollTop = 10;
  assert.deepEqual(measureScrollEdges(scroller), noEdges, '无滚动范围时忽略橡皮筋回弹');
});

test('页面以悬浮录入条上沿为下边界，并排除列表末尾的避让留白', () => {
  const top = 80;
  const scale = 0.75;
  const scroller = { clientHeight: 600, scrollHeight: 616, scrollTop: 0, getBoundingClientRect: () => ({ top, height: 600 * scale }) };
  let contentHeight = 456;
  const content = { getBoundingClientRect: () => ({ bottom: top + (contentHeight - scroller.scrollTop) * scale }) };
  let footerTop = top + 500 * scale;
  const footer = { getBoundingClientRect: () => ({ top: footerTop }) };

  assert.deepEqual(measureScrollEdges(scroller, content, footer), noEdges);
  scroller.scrollTop = 16;
  assert.deepEqual(measureScrollEdges(scroller, content, footer), aboveOnly);

  scroller.scrollTop = 0;
  footerTop = top + 430 * scale;
  assert.deepEqual(measureScrollEdges(scroller, content, footer), belowOnly);

  contentHeight = 750;
  footerTop = top + 500 * scale;
  scroller.scrollHeight = 950;
  scroller.scrollTop = 250;
  assert.deepEqual(measureScrollEdges(scroller, content, footer), aboveOnly);
});

test('分组工具栏与弹窗在固定区表面上方绘制同一层滚动分界', () => {
  const detail = readFileSync(new URL('../views/ClassDetailView.tsx', import.meta.url), 'utf8');
  const sheet = readFileSync(new URL('../components/ui/MobileBottomSheet.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

  assert.match(detail, /data-header-elevated=\{hasOverflowAbove\}\s+className="tm-scroll-header-edge /);
  assert.match(detail, /renderGroupToolbar\(\)\}\s*<\/div>\s*\{activeView === 'student' \? renderStudentGrid\(\) : renderGroupList\(\)\}/);
  assert.match(sheet, /data-header-elevated=\{showHeaderElevation[^\n]*\}\s+className="tm-scroll-header-edge /);
  assert.match(css, /\.tm-scroll-header-edge::after\s*\{[^}]*position: absolute;[^}]*z-index: 1;[^}]*pointer-events: none;/);
  assert.match(css, /\.tm-scroll-header-edge\[data-header-elevated='true'\]::after\s*\{\s*box-shadow: var\(--tm-sheet-header-scroll-shadow\);/);
});
