import {
  buildLeaderReportExportFileBaseName,
  buildLeaderReportPreviewHtml,
  buildLeaderReportXlsxBytes,
  type LeaderReportExportPayload,
} from "../domain/leaderReportExport";
import { buildPdfFromJpegPages } from "../domain/pdfBinaryBuilder";
import type {
  ReportExportDocument,
  ReportExportFormat,
  ReportExportProgress,
} from "../components/report/ReportExportPreview";
import { renderLeaderReportPdfPagesCanvas } from "./leaderReportPdfCanvas";

interface LeaderReportExportOptions {
  signal: AbortSignal;
  onProgress: (progress: ReportExportProgress) => void;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

export async function generateLeaderReportFile(
  payload: LeaderReportExportPayload,
  format: ReportExportFormat,
  options: LeaderReportExportOptions,
): Promise<ReportExportDocument> {
  const { signal, onProgress } = options;
  signal.throwIfAborted();
  const fileBaseName = buildLeaderReportExportFileBaseName(payload);

  onProgress({ label: format === "excel" ? "正在生成表格" : "正在排版" });
  await yieldToMainThread();
  signal.throwIfAborted();

  if (format === "excel") {
    const bytes = buildLeaderReportXlsxBytes(payload);
    const file = new File([bytes], `${fileBaseName}.xlsx`, {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    return {
      file,
      preview: {
        format: "excel",
        getHtml: () => buildLeaderReportPreviewHtml(payload),
      },
    };
  }

  const pdfPages = await renderLeaderReportPdfPagesCanvas(
    payload,
    signal,
    (completedPages, totalPages) => {
      onProgress({
        label: "正在生成 PDF 页面",
        percent:
          totalPages > 0
            ? Math.floor((completedPages / totalPages) * 100)
            : undefined,
      });
    },
  );

  onProgress({ label: "正在整理 PDF 文件" });
  await yieldToMainThread();
  signal.throwIfAborted();
  const pdfBytes = buildPdfFromJpegPages(pdfPages);
  return {
    file: new File([pdfBytes], `${fileBaseName}.pdf`, {
      type: "application/pdf",
    }),
    preview: { format: "pdf", pages: pdfPages },
  };
}
