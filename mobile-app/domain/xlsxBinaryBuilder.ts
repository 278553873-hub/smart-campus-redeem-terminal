/**
 * 纯前端零依赖 OOXML (.xlsx) 二进制生成器：
 * - 内置标准 CRC-32 与 ZIP STORE 封装（符合 ECMA-376 标准，Excel / WPS / Numbers / 微信文档均可原生打开，无格式警告）；
 * - 支持多工作表、合并单元格、表头与分层底色样式、精确行高列宽，以及锚定至单元格内的真实 JPEG 现场照片。
 */

export type XlsxStyleName =
  | "default"
  | "title"
  | "meta"
  | "header"
  | "groupL1"
  | "groupL2"
  | "cell"
  | "cellCenter"
  | "cellRight"
  | "positive"
  | "negative"
  | "negativeText"
  | "empty";

export interface XlsxCell {
  value: string | number;
  style?: XlsxStyleName;
  type?: "string" | "number";
  /** 横向合并额外列数（0 表示不合并）。 */
  mergeAcross?: number;
}

export interface XlsxRow {
  cells: ReadonlyArray<XlsxCell>;
  /** 行高（pt）。 */
  heightPt?: number;
}

export interface XlsxSheetImage {
  /** 唯一资源键（同一张照片跨多行复用时只打包一份媒体文件，大幅减小文件体积）。 */
  assetKey: string;
  jpegBytes: Uint8Array;
  /** 0-based 锚定列索引。 */
  col: number;
  /** 0-based 锚定行索引。 */
  row: number;
  /** 单元格内横向偏移（px）。 */
  offsetXPx?: number;
  /** 单元格内纵向偏移（px）。 */
  offsetYPx?: number;
  /** 渲染宽度（px）。 */
  widthPx: number;
  /** 渲染高度（px）。 */
  heightPx: number;
}

export interface XlsxSheetSpec {
  name: string;
  columnWidths: ReadonlyArray<number>;
  rows: ReadonlyArray<XlsxRow>;
  images?: ReadonlyArray<XlsxSheetImage>;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const STYLE_INDEX: Record<XlsxStyleName, number> = {
  default: 0,
  title: 1,
  meta: 2,
  header: 3,
  groupL1: 4,
  groupL2: 5,
  cell: 6,
  cellCenter: 7,
  cellRight: 8,
  positive: 9,
  negative: 10,
  negativeText: 11,
  empty: 12,
};

const EMU_PER_PIXEL = 9525;
const encoder = new TextEncoder();

// 标准 IEEE 802.3 CRC-32 查表
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.byteLength; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function createZipArchive(entries: readonly ZipEntry[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const checksum = crc32(data);
    const size = data.byteLength;

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.byteLength);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // local file header signature
    lv.setUint16(4, 20, true); // version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression method: 0 (STORE)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5921, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.byteLength, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.byteLength);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // central directory signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // method: STORE
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5921, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.byteLength, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, localOffset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    localOffset += localHeader.byteLength + size;
  }

  const centralDirectory = concatBytes(centralParts);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // end of central dir signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralDirectory.byteLength, true);
  ev.setUint32(16, localOffset, true);
  ev.setUint16(20, 0, true);

  return concatBytes([...localParts, centralDirectory, eocd]);
}

function escapeXml(value: string | number) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(name: string, used: Set<string>): string {
  const base = (name.replace(/[\\/?*[\]:]/g, "-").trim() || "工作表").slice(
    0,
    31,
  );
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  for (let i = 2; i < 99; i += 1) {
    const suffix = `(${i})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return base;
}

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="8">
    <font><sz val="10"/><color rgb="FF1F2937"/><name val="PingFang SC"/></font>
    <font><b/><sz val="14"/><color rgb="FF111827"/><name val="PingFang SC"/></font>
    <font><sz val="9.5"/><color rgb="FF64748B"/><name val="PingFang SC"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF1E293B"/><name val="PingFang SC"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF16794B"/><name val="PingFang SC"/></font>
    <font><b/><sz val="10.5"/><color rgb="FFC81E1E"/><name val="PingFang SC"/></font>
    <font><sz val="10"/><color rgb="FFB42318"/><name val="PingFang SC"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF4A2B04"/><name val="PingFang SC"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2F8"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF8DC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF7F9FB"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="thin"><color rgb="FF94A3B8"/></top>
      <bottom style="thin"><color rgb="FF94A3B8"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="13">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="6" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
}

export function buildXlsxWorkbook(
  sheets: ReadonlyArray<XlsxSheetSpec>,
): Uint8Array {
  if (!sheets.length) {
    throw new Error("至少需要一个工作表才能生成 Excel 文件");
  }

  const zipEntries: ZipEntry[] = [];
  const usedSheetNames = new Set<string>();
  const mediaRegistry = new Map<string, { index: number; bytes: Uint8Array }>();
  const drawingSheetIndices: number[] = [];

  const registerMedia = (assetKey: string, bytes: Uint8Array): number => {
    const existing = mediaRegistry.get(assetKey);
    if (existing) return existing.index;
    const index = mediaRegistry.size + 1;
    mediaRegistry.set(assetKey, { index, bytes });
    return index;
  };

  const sheetMetas = sheets.map((sheet, idx) => ({
    sheetIndex: idx + 1,
    safeName: sanitizeSheetName(sheet.name, usedSheetNames),
    spec: sheet,
  }));

  for (const meta of sheetMetas) {
    const { sheetIndex, spec } = meta;
    const colsXml = spec.columnWidths
      .map(
        (width, index) =>
          `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
      )
      .join("");

    const mergeRefs: string[] = [];
    const rowsXml = spec.rows
      .map((row, rowIdx) => {
        const rowNumber = rowIdx + 1;
        const heightAttr = row.heightPt
          ? ` ht="${row.heightPt}" customHeight="1"`
          : "";
        let colCursor = 0;
        const cellsXml: string[] = [];

        for (const cell of row.cells) {
          const styleId = STYLE_INDEX[cell.style ?? "cell"];
          const startCol = colCursor;
          const span = Math.max(0, cell.mergeAcross ?? 0);
          const ref = `${colIndexToLetter(startCol)}${rowNumber}`;

          if (cell.type === "number" && typeof cell.value === "number") {
            cellsXml.push(`<c r="${ref}" s="${styleId}"><v>${cell.value}</v></c>`);
          } else {
            cellsXml.push(
              `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`,
            );
          }

          if (span > 0) {
            const endRef = `${colIndexToLetter(startCol + span)}${rowNumber}`;
            mergeRefs.push(`${ref}:${endRef}`);
            // 为被合并的附属单元格写入同一样式，确保外框完整闭合
            for (let extra = 1; extra <= span; extra += 1) {
              const extraRef = `${colIndexToLetter(startCol + extra)}${rowNumber}`;
              cellsXml.push(`<c r="${extraRef}" s="${styleId}"/>`);
            }
          }

          colCursor += 1 + span;
        }

        return `<row r="${rowNumber}"${heightAttr}>${cellsXml.join("")}</row>`;
      })
      .join("");

    const mergeXml = mergeRefs.length
      ? `<mergeCells count="${mergeRefs.length}">${mergeRefs.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`
      : "";

    const images = spec.images ?? [];
    let drawingRefXml = "";

    if (images.length > 0) {
      const drawingId = drawingSheetIndices.length + 1;
      drawingSheetIndices.push(drawingId);
      drawingRefXml = `<drawing r:id="rId1"/>`;

      // 按当前工作表去重媒体关系 rId，支持同一照片跨多行复用
      const drawingRelsMap = new Map<number, string>();
      const drawingRelEntries: string[] = [];
      const getDrawingRelId = (mediaIndex: number) => {
        const existing = drawingRelsMap.get(mediaIndex);
        if (existing) return existing;
        const rId = `rId${drawingRelEntries.length + 1}`;
        drawingRelsMap.set(mediaIndex, rId);
        drawingRelEntries.push(
          `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${mediaIndex}.jpg"/>`,
        );
        return rId;
      };

      const anchorsXml = images
        .map((img, imgIdx) => {
          const mediaIndex = registerMedia(img.assetKey, img.jpegBytes);
          const relId = getDrawingRelId(mediaIndex);
          const colOff = Math.round((img.offsetXPx ?? 4) * EMU_PER_PIXEL);
          const rowOff = Math.round((img.offsetYPx ?? 4) * EMU_PER_PIXEL);
          const cx = Math.round(img.widthPx * EMU_PER_PIXEL);
          const cy = Math.round(img.heightPx * EMU_PER_PIXEL);
          const picId = imgIdx + 2;
          return `<xdr:oneCellAnchor><xdr:from><xdr:col>${img.col}</xdr:col><xdr:colOff>${colOff}</xdr:colOff><xdr:row>${img.row}</xdr:row><xdr:rowOff>${rowOff}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${picId}" name="Photo${picId}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
        })
        .join("");

      const drawingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchorsXml}</xdr:wsDr>`;

      const drawingRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRelEntries.join("")}</Relationships>`;

      const sheetRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingId}.xml"/></Relationships>`;

      zipEntries.push(
        {
          name: `xl/drawings/drawing${drawingId}.xml`,
          data: encoder.encode(drawingXml),
        },
        {
          name: `xl/drawings/_rels/drawing${drawingId}.xml.rels`,
          data: encoder.encode(drawingRelsXml),
        },
        {
          name: `xl/worksheets/_rels/sheet${sheetIndex}.xml.rels`,
          data: encoder.encode(sheetRelsXml),
        },
      );
    }

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><cols>${colsXml}</cols><sheetData>${rowsXml}</sheetData>${mergeXml}${drawingRefXml}</worksheet>`;

    zipEntries.push({
      name: `xl/worksheets/sheet${sheetIndex}.xml`,
      data: encoder.encode(sheetXml),
    });
  }

  // Media JPEG files
  for (const media of mediaRegistry.values()) {
    zipEntries.push({
      name: `xl/media/image${media.index}.jpg`,
      data: media.bytes,
    });
  }

  // Content Types
  const hasMedia = mediaRegistry.size > 0;
  const contentTypeOverrides = [
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`,
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
    ...sheetMetas.map(
      (meta) =>
        `<Override PartName="/xl/worksheets/sheet${meta.sheetIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    ),
    ...drawingSheetIndices.map(
      (drawingId) =>
        `<Override PartName="/xl/drawings/drawing${drawingId}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
    ),
  ].join("");

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${hasMedia ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : ""}${contentTypeOverrides}</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

  const workbookSheetsXml = sheetMetas
    .map(
      (meta) =>
        `<sheet name="${escapeXml(meta.safeName)}" sheetId="${meta.sheetIndex}" r:id="rId${meta.sheetIndex}"/>`,
    )
    .join("");

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${workbookSheetsXml}</sheets></workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetMetas
    .map(
      (meta) =>
        `<Relationship Id="rId${meta.sheetIndex}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${meta.sheetIndex}.xml"/>`,
    )
    .join("")}<Relationship Id="rId${sheetMetas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

  zipEntries.unshift(
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
    { name: "_rels/.rels", data: encoder.encode(rootRelsXml) },
    { name: "xl/workbook.xml", data: encoder.encode(workbookXml) },
    { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(workbookRelsXml) },
    { name: "xl/styles.xml", data: encoder.encode(buildStylesXml()) },
  );

  return createZipArchive(zipEntries);
}
