export interface PdfJpegPage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  /** PDF 页面宽度（pt），默认 A4 竖版 595.28pt。 */
  pageWidthPt?: number;
  /** PDF 页面高度（pt），默认 A4 竖版 841.89pt。 */
  pageHeightPt?: number;
}

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

const encoder = new TextEncoder();

function encodeAscii(text: string): Uint8Array {
  return encoder.encode(text);
}

function concatUint8Arrays(chunks: readonly Uint8Array[]): Uint8Array {
  let totalLength = 0;
  for (const chunk of chunks) totalLength += chunk.byteLength;
  const output = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

/**
 * 将一组 JPEG 页面图像封装为标准多页 PDF 1.4 二进制文件（不依赖外部 PDF 库或字体包）。
 * 所有交叉引用表（xref）字节偏移均按实际 Uint8Array 长度精确计算，确保主流 PDF 阅读器直接打开。
 */
export function buildPdfFromJpegPages(
  pages: ReadonlyArray<PdfJpegPage>,
): Uint8Array {
  if (!pages.length) {
    throw new Error("至少需要一页内容才能生成 PDF 文件");
  }

  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
  };

  const pushText = (text: string) => {
    pushBytes(encodeAscii(text));
  };

  // PDF 1.4 文件头 + 二进制注释标识（4 个 >127 字节，提示阅读器内含二进制流）
  pushText("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const totalObjects = 2 + pages.length * 3;
  const objectOffsets = new Array<number>(totalObjects + 1).fill(0);

  const beginObject = (id: number) => {
    objectOffsets[id] = byteOffset;
    pushText(`${id} 0 obj\n`);
  };

  const endObject = () => {
    pushText("\nendobj\n");
  };

  // 1 0 obj: Catalog
  beginObject(1);
  pushText("<< /Type /Catalog /Pages 2 0 R >>");
  endObject();

  // 2 0 obj: Pages
  const pageObjIds = pages.map((_, index) => 3 + index * 3);
  beginObject(2);
  pushText(
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  endObject();

  pages.forEach((page, index) => {
    const pageObjId = 3 + index * 3;
    const imgObjId = 4 + index * 3;
    const contentObjId = 5 + index * 3;
    const pageW = (page.pageWidthPt ?? A4_WIDTH_PT).toFixed(2);
    const pageH = (page.pageHeightPt ?? A4_HEIGHT_PT).toFixed(2);
    const imgName = `Im${index}`;

    // Page object
    beginObject(pageObjId);
    pushText(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /${imgName} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`,
    );
    endObject();

    // Image XObject (DCTDecode raw JPEG)
    beginObject(imgObjId);
    pushText(
      `<< /Type /XObject /Subtype /Image /Width ${Math.round(page.widthPx)} /Height ${Math.round(page.heightPx)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.byteLength} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushText("\nendstream");
    endObject();

    // Content stream drawing the image full-bleed across the A4 page box
    const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/${imgName} Do\nQ\n`;
    const contentBytes = encodeAscii(contentStream);
    beginObject(contentObjId);
    pushText(`<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushText("endstream");
    endObject();
  });

  // Cross-reference table
  const xrefOffset = byteOffset;
  pushText(`xref\n0 ${totalObjects + 1}\n`);
  pushText("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjects; id += 1) {
    pushText(`${String(objectOffsets[id]).padStart(10, "0")} 00000 n \n`);
  }

  pushText(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return concatUint8Arrays(chunks);
}

/** 将 data:image/jpeg;base64,... 解码为原始字节数组，用于嵌入 PDF /DCTDecode 流。 */
export function jpegDataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1) {
    throw new Error("无效的 JPEG 数据地址");
  }
  const base64 = dataUrl.slice(commaIndex + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
