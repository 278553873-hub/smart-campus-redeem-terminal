import assert from "node:assert/strict";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const result = await build({
  stdin: {
    contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server.browser';
      import Sheet from './mobile-app/components/ui/MobileSunlitDatePickerSheet';
      export const render = props => renderToStaticMarkup(React.createElement(Sheet, { open: true, onClose() {}, onConfirm() {}, ...props }));
    `,
    resolveDir: fileURLToPath(new URL("../../../", import.meta.url)),
    loader: "tsx",
  },
  plugins: [
    {
      name: "sunlit-date-sheet-shell",
      setup(builder) {
        builder.onLoad({ filter: /[/\\]MobileBottomSheet\.tsx$/ }, () => ({
          contents: `import React from 'react'; export default ({ header, title, children }) => <section aria-label={title}>{header}{children}</section>;`,
          loader: "tsx",
        }));
      },
    },
  ],
  bundle: true,
  platform: "node",
  format: "esm",
  loader: { ".css": "empty", ".png": "dataurl" },
  banner: {
    js: `import { createRequire } from 'node:module'; const require = createRequire(${JSON.stringify(import.meta.url)});`,
  },
  write: false,
  logLevel: "silent",
});

const { render } = await import(
  `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`
);

// 1. 按月选择 9 月（当前月为 11 月）：整张网格仅 9 月有选中态，11 月不得出现第二选中底色
const monthHtml = render({
  mode: "month",
  value: "2026-09-01",
  currentPeriodId: "2026-11-01",
  periods: [
    { id: "2026-09-01", type: "month", label: "2026年9月", startDate: "2026-09-01", endDate: "2026-09-30" },
    { id: "2026-10-01", type: "month", label: "2026年10月", startDate: "2026-10-01", endDate: "2026-10-31" },
    { id: "2026-11-01", type: "month", label: "2026年11月", startDate: "2026-11-01", endDate: "2026-11-30" },
  ],
});
assert.doesNotMatch(monthHtml, /当前：/, "标题下方不应重复显示“当前：”副标题");
assert.equal((monthHtml.match(/is-selected/g) ?? []).length, 1, "月份网格只应有一个选中态");
assert.doesNotMatch(monthHtml, /is-current/, "月份网格不应再给当前月添加浅色第二选中态");
assert.match(monthHtml, />本月</, "标题旁应保留一键回跳“本月”胶囊");

// 2. 按学期：不写死起止月份区间，仅展示第一学期/第二学期且单选中
const termHtml = render({
  mode: "term",
  value: "2026-09-01",
  currentPeriodId: "2026-09-01",
  periods: [
    { id: "2026-02-01", type: "term", label: "2025-2026学年第二学期", startDate: "2026-02-01", endDate: "2026-08-31", schoolYear: 2025 },
    { id: "2026-09-01", type: "term", label: "2026-2027学年第一学期", startDate: "2026-09-01", endDate: "2027-01-31", schoolYear: 2026 },
  ],
});
assert.doesNotMatch(termHtml, /9月–次年1月|2月–8月/, "学期选项不应写死固定月份区间");
assert.doesNotMatch(termHtml, /is-current/, "学期网格不应出现第二选中态");

// 3. 按日：无原生 <select>，有对称上个月/下个月按钮
const dayHtml = render({
  mode: "single",
  value: "2026-10-01",
  min: "2025-11-01",
  max: "2026-11-28",
});
assert.doesNotMatch(dayHtml, /<select/, "按日日历不应使用浏览器原生 select");
assert.doesNotMatch(dayHtml, /当前：/, "按日标题下方不应显示“当前：”副标题");
assert.match(dayHtml, /aria-label="上个月"/);
assert.match(dayHtml, /aria-label="下个月"/);
assert.equal((dayHtml.match(/is-selected/g) ?? []).length, 1, "日历只应有一个选中日");

console.log("晨光晴金日期与周期选择弹窗渲染校验通过");
process.exit(0);
