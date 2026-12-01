import assert from "node:assert/strict";
import { buildPdfFromJpegPages } from "./pdfBinaryBuilder.ts";

// 构造最小占位 JPEG 字节，验证多页 PDF 二进制结构与精确 xref 偏移
const fakeJpeg1 = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
const fakeJpeg2 = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x11, 0x42, 0xff, 0xd9]);

const pdfBytes = buildPdfFromJpegPages([
  { jpegBytes: fakeJpeg1, widthPx: 1588, heightPx: 2246 },
  { jpegBytes: fakeJpeg2, widthPx: 1588, heightPx: 2246 },
]);

const text = new TextDecoder("latin1").decode(pdfBytes);

assert.ok(text.startsWith("%PDF-1.4\n"), "PDF 应以标准 %PDF-1.4 头开头");
assert.ok(text.includes("/Type /Catalog /Pages 2 0 R"), "应包含 Catalog 根对象");
assert.ok(text.includes("/Type /Pages /Kids [3 0 R 6 0 R] /Count 2"), "应准确记录 2 页对象引用");
assert.ok(text.includes("/Width 1588 /Height 2246"), "应写入页面图像像素尺寸");
assert.ok(text.includes("/Filter /DCTDecode /Length 8"), "第 1 页图像长度应精确匹配");
assert.ok(text.includes("/Filter /DCTDecode /Length 9"), "第 2 页图像长度应精确匹配");
assert.ok(text.endsWith("%%EOF\n"), "PDF 应以 %%EOF 结尾");

// 校验 startxref 与每条 xref 字节偏移完全指向对应 obj 起点
const startxrefMatch = text.match(/startxref\n(\d+)\n%%EOF/);
assert.ok(startxrefMatch, "应包含合法 startxref 偏移");
const xrefOffset = Number(startxrefMatch[1]);
assert.equal(
  text.slice(xrefOffset, xrefOffset + 4),
  "xref",
  "startxref 偏移应精确指向 xref 表起始位置",
);

const xrefLines = text.slice(xrefOffset).split("\n");
// xref / "0 9" / "0000000000 65535 f " / obj 1..8
for (let objId = 1; objId <= 8; objId += 1) {
  const entry = xrefLines[2 + objId];
  assert.equal(entry.length, 19, `xref 条目 #${objId}（不含换行）应为 19 字节`);
  const offset = Number(entry.slice(0, 10));
  assert.ok(
    text.slice(offset, offset + 8).startsWith(`${objId} 0 obj`),
    `xref 偏移 ${offset} 应精确指向对象 ${objId} 0 obj`,
  );
}

assert.throws(() => buildPdfFromJpegPages([]), /至少需要一页/);

console.log("纯前端多页 PDF 1.4 二进制封装与 xref 字节偏移校验通过");
