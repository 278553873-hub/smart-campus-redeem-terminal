import {
  buildClassReportExportFileBaseName,
  buildClassReportPdfHtml,
  buildClassReportXlsxBytes,
  collectClassReportExportImageUrls,
  type ClassReportExportPayload,
} from "../domain/classEvaluationReportExport";
import {
  buildPdfFromJpegPages,
  jpegDataUrlToBytes,
  type PdfJpegPage,
} from "../domain/pdfBinaryBuilder";
import {
  renderClassReportPdfPagesCanvas,
  type CanvasExportImageAsset,
  type CanvasExportImageMap,
} from "./classEvaluationReportPdfCanvas";
import { downloadReportFile } from "./reportFileDownload";

const MAX_EXPORT_IMAGE_EDGE_PX = 420;
const IMAGE_FETCH_CONCURRENCY = 6;

export type ClassReportExportFormat = "excel" | "pdf";

export type ClassReportExportPreview =
  | { format: "pdf"; pages: PdfJpegPage[] }
  | { format: "excel"; getHtml: () => string };

export interface ClassReportExportDocument {
  file: File;
  preview: ClassReportExportPreview;
}

export interface ClassReportExportProgress {
  label: string;
  percent?: number;
}

interface ClassReportExportOptions {
  signal: AbortSignal;
  onProgress: (progress: ClassReportExportProgress) => void;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

export function downloadClassReportFile(file: File) {
  downloadReportFile(file);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`图片加载失败: ${src}`));
    img.src = src;
  });
}

async function resolveSingleExportImage(
  url: string,
  includeJpegBytes: boolean,
  signal: AbortSignal,
): Promise<CanvasExportImageAsset | null> {
  let objectUrl: string | null = null;
  try {
    let loadSrc = url;
    if (!url.startsWith("data:")) {
      const response = await fetch(url, { signal });
      if (!response.ok) return null;
      const blob = await response.blob();
      objectUrl = URL.createObjectURL(blob);
      loadSrc = objectUrl;
    }

    const img = await loadImageElement(loadSrc);
    if (signal.aborted) return null;
    const naturalW = img.naturalWidth || img.width || 320;
    const naturalH = img.naturalHeight || img.height || 240;
    const scale = Math.min(
      1,
      MAX_EXPORT_IMAGE_EDGE_PX / Math.max(naturalW, naturalH),
    );
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    if (includeJpegBytes) {
      const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
      const bytes = jpegDataUrlToBytes(dataUrl);
      // Excel 仅需二进制字节，立即释放离屏画布显存
      canvas.width = 0;
      canvas.height = 0;
      return { bytes, dataUrl, width, height };
    }

    // PDF 直绘直接复用缩放后的离屏画布，无需重复编码与解码 base64
    return {
      bytes: new Uint8Array(0),
      dataUrl: "",
      width,
      height,
      drawable: canvas,
    };
  } catch {
    return null;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

async function resolveExportImageMap(
  payload: ClassReportExportPayload,
  includeJpegBytes: boolean,
  { signal, onProgress }: ClassReportExportOptions,
): Promise<CanvasExportImageMap> {
  const urls = collectClassReportExportImageUrls(payload);
  if (!urls.length) return {};

  const map: Record<string, CanvasExportImageAsset> = {};
  let nextIndex = 0;
  let completed = 0;
  const workerCount = Math.min(IMAGE_FETCH_CONCURRENCY, urls.length);
  onProgress({ label: "正在加载现场照片", percent: 0 });

  const runWorker = async () => {
    while (!signal.aborted && nextIndex < urls.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      const url = urls[currentIndex];
      const resolved = await resolveSingleExportImage(url, includeJpegBytes, signal);
      if (resolved) map[url] = resolved;
      completed += 1;
      if (!signal.aborted) {
        onProgress({ label: "正在加载现场照片", percent: Math.floor((completed / urls.length) * 100) });
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  if (signal.aborted) releaseDrawableAssets(map);
  signal.throwIfAborted();
  return map;
}

function releaseDrawableAssets(imageAssets: CanvasExportImageMap) {
  for (const asset of Object.values(imageAssets)) {
    if (asset.drawable instanceof HTMLCanvasElement) {
      asset.drawable.width = 0;
      asset.drawable.height = 0;
    }
  }
}

export async function generateClassReportFile(
  payload: ClassReportExportPayload,
  format: ClassReportExportFormat,
  options: ClassReportExportOptions,
): Promise<ClassReportExportDocument> {
  const { signal, onProgress } = options;
  signal.throwIfAborted();
  const fileBaseName = buildClassReportExportFileBaseName(payload);
  const imageAssets = await resolveExportImageMap(
    payload,
    format === "excel",
    options,
  );

  try {
    onProgress({ label: format === "excel" ? "正在生成表格" : "正在排版" });
    await yieldToMainThread();
    signal.throwIfAborted();

    if (format === "excel") {
      const bytes = buildClassReportXlsxBytes(payload, imageAssets);
      const file = new File([bytes], `${fileBaseName}.xlsx`, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      return {
        file,
        preview: { format, getHtml: () => buildClassReportPdfHtml(payload, imageAssets) },
      };
    }

    const pdfPages = await renderClassReportPdfPagesCanvas(
      payload,
      imageAssets,
      signal,
      (completedPages, totalPages) => {
        onProgress({
          label: "正在生成 PDF 页面",
          percent: totalPages > 0 ? Math.floor((completedPages / totalPages) * 100) : undefined,
        });
      },
    );

    onProgress({ label: "正在整理 PDF 文件" });
    await yieldToMainThread();
    signal.throwIfAborted();
    const pdfBytes = buildPdfFromJpegPages(pdfPages);
    return {
      file: new File([pdfBytes], `${fileBaseName}.pdf`, { type: "application/pdf" }),
      preview: { format, pages: pdfPages },
    };
  } finally {
    releaseDrawableAssets(imageAssets);
  }
}
