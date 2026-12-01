import {
  buildClassReportExportFileBaseName,
  buildClassReportXlsxBytes,
  collectClassReportExportImageUrls,
  type ClassReportExportPayload,
} from "../domain/classEvaluationReportExport";
import {
  buildPdfFromJpegPages,
  jpegDataUrlToBytes,
} from "../domain/pdfBinaryBuilder";
import {
  renderClassReportPdfPagesCanvas,
  type CanvasExportImageAsset,
  type CanvasExportImageMap,
} from "./classEvaluationReportPdfCanvas";

const MAX_EXPORT_IMAGE_EDGE_PX = 420;
const IMAGE_FETCH_CONCURRENCY = 6;

export interface ClassReportExportOptions {
  onProgress?: (statusText: string) => void;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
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
): Promise<CanvasExportImageAsset | null> {
  let objectUrl: string | null = null;
  try {
    let loadSrc = url;
    if (!url.startsWith("data:")) {
      const response = await fetch(url);
      if (!response.ok) return null;
      const blob = await response.blob();
      objectUrl = URL.createObjectURL(blob);
      loadSrc = objectUrl;
    }

    const img = await loadImageElement(loadSrc);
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
  onProgress?: (statusText: string) => void,
): Promise<CanvasExportImageMap> {
  const urls = collectClassReportExportImageUrls(payload);
  if (!urls.length) return {};

  const map: Record<string, CanvasExportImageAsset> = {};
  let nextIndex = 0;
  let completed = 0;
  const workerCount = Math.min(IMAGE_FETCH_CONCURRENCY, urls.length);

  const runWorker = async () => {
    while (nextIndex < urls.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      const url = urls[currentIndex];
      const resolved = await resolveSingleExportImage(url, includeJpegBytes);
      if (resolved) map[url] = resolved;
      completed += 1;
      if (urls.length > 8 && (completed % 4 === 0 || completed === urls.length)) {
        onProgress?.(`加载图片 ${completed}/${urls.length}`);
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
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

/**
 * 导出标准 `.xlsx` 电子表格（按一级/二级指标分层展示明细，并真实嵌入现场照片）。
 */
export async function exportClassReportExcel(
  payload: ClassReportExportPayload,
  options?: ClassReportExportOptions,
) {
  const imageAssets = await resolveExportImageMap(
    payload,
    true,
    options?.onProgress,
  );
  options?.onProgress?.("生成表格...");
  await yieldToMainThread();

  const xlsxBytes = buildClassReportXlsxBytes(payload, imageAssets);
  const fileName = `${buildClassReportExportFileBaseName(payload)}.xlsx`;
  const blob = new Blob([xlsxBytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(blob, fileName);
  return { fileName };
}

/**
 * 直接在前端生成并下载标准多页 A4 `.pdf` 文件，不弹窗调用浏览器打印对话框；
 * 采用直绘 Canvas 2D 分页引擎（恒定显存 + 主线程分段让出），全校整学期上千条记录亦流畅无卡顿。
 */
export async function exportClassReportPdf(
  payload: ClassReportExportPayload,
  options?: ClassReportExportOptions,
) {
  const fileName = `${buildClassReportExportFileBaseName(payload)}.pdf`;
  const imageAssets = await resolveExportImageMap(
    payload,
    false,
    options?.onProgress,
  );

  try {
    const pdfPages = await renderClassReportPdfPagesCanvas(
      payload,
      imageAssets,
      (progress) => {
        if (progress.phase === "render" && progress.totalPages > 6) {
          options?.onProgress?.(`生成中 ${progress.percent}%`);
        }
      },
    );

    const pdfBytes = buildPdfFromJpegPages(pdfPages);
    const pdfBlob = new Blob([pdfBytes], { type: "application/pdf" });
    downloadBlob(pdfBlob, fileName);
    return { fileName, pageCount: pdfPages.length };
  } finally {
    releaseDrawableAssets(imageAssets);
  }
}
