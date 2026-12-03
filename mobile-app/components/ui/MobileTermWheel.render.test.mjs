import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import {
  buildTermWheelGroups,
  resolveSelectedTermWheelOption,
  resolveTermForSchoolYearChange,
} from './mobileTermWheelModel.ts';
import { STUDENT_TERM_OPTIONS, toStudentTermWheelOption } from '../../domain/studentTerms.ts';

// 1. 纯模型单测：按时间升序归组（旧学年在上、新学年在下；上学期在上、下学期在下）与跨学年防选空联动。
const wheelTerms = STUDENT_TERM_OPTIONS.map(toStudentTermWheelOption);
const groups = buildTermWheelGroups(wheelTerms);
assert.deepEqual(
  groups.map(group => [group.key, group.label, group.terms.map(term => term.semesterLabel)]),
  [
    ['2023-2024', '2023-2024学年', ['上学期', '下学期']],
    ['2024-2025', '2024-2025学年', ['上学期', '下学期']],
    ['2025-2026', '2025-2026学年', ['上学期', '下学期']],
    ['2026-2027', '2026-2027学年', ['上学期']],
  ],
  '双列学期滚轮应按时间升序排列，且本学年仅展示已开启的上学期。',
);

const term2025Spring = resolveSelectedTermWheelOption(groups, '2025-spring');
assert.equal(term2025Spring?.value, '2025-spring');
assert.equal(
  resolveTermForSchoolYearChange(groups, term2025Spring, '2024-2025')?.value,
  '2024-spring',
  '切换到同样包含下学期的学年时应优先保留下学期。',
);
assert.equal(
  resolveTermForSchoolYearChange(groups, term2025Spring, '2026-2027')?.value,
  '2026-fall',
  '切换到仅有上学期的本学年时应平滑回落到上学期，不选空。',
);

const partialEarlierGroups = buildTermWheelGroups([
  ...wheelTerms,
  {
    value: '2022-spring',
    schoolYearKey: '2022-2023',
    schoolYearLabel: '2022-2023学年',
    semesterKey: 'spring',
    semesterLabel: '下学期',
    sortKey: '2023-03-01',
  },
]);
const term2023Fall = resolveSelectedTermWheelOption(partialEarlierGroups, '2023-fall');
assert.equal(
  resolveTermForSchoolYearChange(partialEarlierGroups, term2023Fall, '2022-2023')?.value,
  '2022-spring',
  '向更早学年滑动且最早学年仅有下学期时应回落到该学年最晚可用学期。',
);

// 2. 真实 SSR 渲染测试：校验 StudentTermPickerSheet 双列滚轮、快捷回跳胶囊、确认按钮与空态。
const result = await build({
  stdin: {
    contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server.browser';
      import StudentTermPickerSheet from './mobile-app/components/student-detail/StudentTermPickerSheet';
      import { STUDENT_TERM_OPTIONS } from './mobile-app/domain/studentTerms';
      export const render = props => renderToStaticMarkup(
        React.createElement(StudentTermPickerSheet, {
          open: true,
          value: '2026-fall',
          options: STUDENT_TERM_OPTIONS,
          onSelect() {},
          onClose() {},
          ...props,
        }),
      );
    `,
    resolveDir: fileURLToPath(new URL('../../../', import.meta.url)),
    loader: 'tsx',
  },
  plugins: [{
    name: 'term-sheet-shell',
    setup(builder) {
      builder.onLoad({ filter: /[/\\]MobileBottomSheet\.tsx$/ }, () => ({
        contents: `import React from 'react'; export default ({ header, title, children, footer }) => <section aria-label={title}>{header ?? <header>{title}</header>}{children}<footer>{footer}</footer></section>;`,
        loader: 'tsx',
      }));
    },
  }],
  bundle: true,
  platform: 'node',
  format: 'esm',
  loader: { '.css': 'empty', '.png': 'dataurl' },
  banner: { js: `import { createRequire } from 'node:module'; const require = createRequire(${JSON.stringify(import.meta.url)});` },
  write: false,
  logLevel: 'silent',
});

const { render } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

// 本学期打开：两列滚轮（左学年 4 项升序，右仅上学期），顶部「本学期」胶囊禁用，底部含取消/确定。
const currentHtml = render({ value: '2026-fall' });
assert.equal((currentHtml.match(/role="listbox"/g) ?? []).length, 2, '学期滚轮应包含学年和学期两列。');
assert.match(currentHtml, /aria-label="学年"/);
assert.match(currentHtml, /aria-label="学期"/);
assert.match(currentHtml, /flex-grow:1\.5/, '左列学年应分配更宽权重，避免小屏折行。');
assert.match(currentHtml, /aria-selected="true"[^>]*>2026-2027学年</);
assert.match(currentHtml, /aria-selected="true"[^>]*>上学期</);
assert.doesNotMatch(currentHtml, /role="option"[^>]*>下学期</, '本学年尚未开启下学期时右列不应显示下学期。');
assert.match(currentHtml, /<button[^>]*disabled=""[^>]*class="tm-gold-picker-shortcut"[^>]*><span>本学期<\/span><\/button>/, '当前已是本学期时顶部「本学期」胶囊应置灰禁用。');
assert.match(currentHtml, />取消<\/button>/);
assert.match(currentHtml, />确定<\/button>/);
const yearOrder = [...currentHtml.matchAll(/>(\d{4}-\d{4}学年)</g)].map(match => match[1]);
assert.deepEqual(yearOrder, ['2023-2024学年', '2024-2025学年', '2025-2026学年', '2026-2027学年'], '左列学年应按旧在上、新在下升序排列。');

// 往期学期打开：右列同时展示上学期/下学期且选中下学期，顶部「本学期」胶囊可点击。
const historyHtml = render({ value: '2025-spring' });
assert.match(historyHtml, /aria-selected="true"[^>]*>2025-2026学年</);
assert.match(historyHtml, /aria-selected="false"[^>]*>上学期</);
assert.match(historyHtml, /aria-selected="true"[^>]*>下学期</);
assert.doesNotMatch(historyHtml, /<button[^>]*disabled=""[^>]*class="tm-gold-picker-shortcut"/, '查看往期学期时顶部「本学期」快捷胶囊应可点击。');

// 空学期列表：显示空态且禁用确定按钮。
const emptyHtml = render({ options: [] });
assert.match(emptyHtml, /暂无可选学期/);
assert.match(emptyHtml, /<button[^>]*disabled=""[^>]*>确定<\/button>/);

console.log('双列学期滚轮与弹层单测及 SSR 渲染验证全部通过。');
process.exit(0);
