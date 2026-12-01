import assert from "node:assert/strict";
import { buildXlsxWorkbook } from "./xlsxBinaryBuilder.ts";

// 解析 ZIP STORE 归档并校验所有 OOXML 与嵌入图片文件项
function readZipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder("utf-8");
  const map = new Map();
  let offset = 0;
  while (offset + 4 <= bytes.byteLength) {
    const sig = view.getUint32(offset, true);
    if (sig !== 0x04034b50) break;
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
    const dataStart = nameStart + nameLen + extraLen;
    map.set(name, bytes.subarray(dataStart, dataStart + compSize));
    offset = dataStart + compSize;
  }
  return map;
}

const sampleJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9]);

const xlsxBytes = buildXlsxWorkbook([
  {
    name: "待改进明细",
    columnWidths: [10, 18, 36, 20],
    rows: [
      { cells: [{ value: "标题", style: "title", mergeAcross: 3 }], heightPt: 26 },
      { cells: [{ value: "一、健体班级", style: "groupL1", mergeAcross: 3 }], heightPt: 22 },
      {
        cells: [
          { value: 1, style: "cellCenter", type: "number" },
          { value: "一年级1班", style: "cell" },
          { value: "地面有纸屑", style: "negativeText" },
          { value: "", style: "cellCenter" },
        ],
        heightPt: 68,
      },
      {
        cells: [
          { value: 2, style: "cellCenter", type: "number" },
          { value: "一年级2班", style: "cell" },
          { value: "桌椅未对齐", style: "negativeText" },
          { value: "", style: "cellCenter" },
        ],
        heightPt: 68,
      },
    ],
    images: [
      { assetKey: "photo-a", jpegBytes: sampleJpeg, col: 3, row: 2, widthPx: 76, heightPx: 58 },
      // 同一张照片复用应只写入一份 xl/media/image1.jpg
      { assetKey: "photo-a", jpegBytes: sampleJpeg, col: 3, row: 3, widthPx: 76, heightPx: 58 },
    ],
  },
]);

const entries = readZipEntries(xlsxBytes);
const decoder = new TextDecoder("utf-8");

assert.ok(entries.has("[Content_Types].xml"));
assert.ok(entries.has("_rels/.rels"));
assert.ok(entries.has("xl/workbook.xml"));
assert.ok(entries.has("xl/styles.xml"));
assert.ok(entries.has("xl/worksheets/sheet1.xml"));
assert.ok(entries.has("xl/worksheets/_rels/sheet1.xml.rels"));
assert.ok(entries.has("xl/drawings/drawing1.xml"));
assert.ok(entries.has("xl/drawings/_rels/drawing1.xml.rels"));
assert.ok(entries.has("xl/media/image1.jpg"));
assert.equal(entries.has("xl/media/image2.jpg"), false, "同资源键图片应去重复用");
assert.deepEqual(entries.get("xl/media/image1.jpg"), sampleJpeg);

const drawingXml = decoder.decode(entries.get("xl/drawings/drawing1.xml"));
assert.equal((drawingXml.match(/<xdr:oneCellAnchor>/g) ?? []).length, 2, "两行均应锚定图片");
assert.match(drawingXml, /r:embed="rId1"/);

const sheetXml = decoder.decode(entries.get("xl/worksheets/sheet1.xml"));
assert.match(sheetXml, /<mergeCell ref="A1:D1"\/>/);
assert.match(sheetXml, /<mergeCell ref="A2:D2"\/>/);
assert.match(sheetXml, /<drawing r:id="rId1"\/>/);

console.log("纯前端可嵌图 OOXML (.xlsx) 生成器与 ZIP/Drawing 结构校验通过");
