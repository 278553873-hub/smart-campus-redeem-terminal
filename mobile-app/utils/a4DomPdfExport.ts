import { domToJpeg } from 'modern-screenshot';
import {
  buildPdfFromJpegPages,
  jpegDataUrlToBytes,
  type PdfJpegPage,
} from '../domain/pdfBinaryBuilder';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const EXPORT_SCALE = 2;

function yieldToMainThread(): Promise<void> {
  return new Promise(resolve => window.setTimeout(resolve, 0));
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** 将外链/静态资源图片转为 dataURL，避免离屏截图时图片未就绪或跨域空白。 */
export async function resolveImageToDataUrl(src: string): Promise<string> {
  if (!src || src.startsWith('data:')) return src;
  try {
    const response = await fetch(src);
    if (!response.ok) return src;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : src);
      reader.onerror = () => reject(new Error('图片读取失败'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return src;
  }
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(async img => {
      if (img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') {
          try { await img.decode(); } catch { /* 忽略个别浏览器 decode 告警 */ }
        }
        return;
      }
      await new Promise<void>(resolve => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    }),
  );
}

export interface ExportA4PagesPdfOptions {
  pagesHtml: readonly string[];
  stylesCss: string;
  fileName: string;
  pageSelector?: string;
}

/**
 * 通用多页 A4 PDF 直接导出引擎：
 * 离屏渲染标准 A4 页面 → 高清截图 → 复用 pdfBinaryBuilder 组装标准 %PDF-1.4 文件并直接下载，
 * 不弹浏览器打印对话框，可供月报、期末报告及各类校本定制报告统一复用。
 */
export async function exportA4PagesAsPdf(options: ExportA4PagesPdfOptions): Promise<{ fileName: string; pageCount: number }> {
  const { pagesHtml, stylesCss, fileName, pageSelector = '[data-a4-page]' } = options;
  if (!pagesHtml.length) {
    throw new Error('没有可导出的报告页面');
  }

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-12000px';
  host.style.top = '0';
  host.style.width = `${A4_WIDTH_PX}px`;
  host.style.background = '#ffffff';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  host.innerHTML = `<style>${stylesCss}</style>${pagesHtml.join('')}`;
  document.body.appendChild(host);

  try {
    if (document.fonts?.ready) {
      try { await document.fonts.ready; } catch { /* 忽略字体就绪异常 */ }
    }
    await waitForImages(host);
    await yieldToMainThread();

    const pageNodes = Array.from(host.querySelectorAll<HTMLElement>(pageSelector));
    if (!pageNodes.length) {
      throw new Error('未找到可导出的 A4 页面节点');
    }

    const pdfPages: PdfJpegPage[] = [];
    for (const pageNode of pageNodes) {
      const actualHeightPx = Math.max(A4_HEIGHT_PX, Math.ceil(pageNode.scrollHeight));
      pageNode.style.height = `${actualHeightPx}px`;
      const dataUrl = await domToJpeg(pageNode, {
        width: A4_WIDTH_PX,
        height: actualHeightPx,
        scale: EXPORT_SCALE,
        quality: 0.92,
        backgroundColor: '#ffffff',
      });
      const jpegBytes = jpegDataUrlToBytes(dataUrl);
      const pageHeightPt = actualHeightPx === A4_HEIGHT_PX
        ? A4_HEIGHT_PT
        : Number(((A4_WIDTH_PT * actualHeightPx) / A4_WIDTH_PX).toFixed(2));

      pdfPages.push({
        jpegBytes,
        widthPx: A4_WIDTH_PX * EXPORT_SCALE,
        heightPx: actualHeightPx * EXPORT_SCALE,
        pageWidthPt: A4_WIDTH_PT,
        pageHeightPt,
      });
      await yieldToMainThread();
    }

    const pdfBytes = buildPdfFromJpegPages(pdfPages);
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    downloadBlob(pdfBlob, fileName);
    return { fileName, pageCount: pdfPages.length };
  } finally {
    host.remove();
  }
}
