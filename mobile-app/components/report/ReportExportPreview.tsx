import React, { useEffect, useMemo, useState } from "react";
import type { PdfJpegPage } from "../../domain/pdfBinaryBuilder";

export type ReportExportFormat = "excel" | "pdf";

export type ReportExportPreviewData =
  | { format: "pdf"; pages: PdfJpegPage[] }
  | { format: "excel"; getHtml: () => string };

export interface ReportExportDocument {
  file: File;
  preview: ReportExportPreviewData;
}

export interface ReportExportProgress {
  label: string;
  percent?: number;
}

function PdfReportPages({ pages }: { pages: PdfJpegPage[] }) {
  const [pageUrls, setPageUrls] = useState<string[]>([]);

  useEffect(() => {
    const urls = pages.map(({ jpegBytes }) =>
      URL.createObjectURL(new Blob([jpegBytes], { type: "image/jpeg" })),
    );
    setPageUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [pages]);

  return (
    <div
      role="region"
      aria-label="PDF 报表内容"
      tabIndex={0}
      className="tm-bottom-action-safe-area min-h-0 flex-1 overflow-y-auto bg-[var(--tm-bg-surface-muted)] px-3 pt-3"
    >
      {pageUrls.map((url, index) => (
        <img
          key={url}
          src={url}
          alt={`报表第 ${index + 1} 页，共 ${pages.length} 页`}
          width={pages[index].widthPx}
          height={pages[index].heightPx}
          loading={index === 0 ? "eager" : "lazy"}
          decoding="async"
          className="mb-3 block h-auto w-full last:mb-0"
        />
      ))}
    </div>
  );
}

function ExcelReportContent({ getHtml }: { getHtml: () => string }) {
  const html = useMemo(getHtml, [getHtml]);
  return (
    <iframe
      title="Excel 报表内容预览"
      srcDoc={html}
      sandbox=""
      tabIndex={0}
      className="min-h-0 w-full flex-1 border-0 bg-[var(--tm-bg-surface)]"
    />
  );
}

/**
 * 通用报表导出预览内容区（支持 PDF 逐页图预览与 Excel HTML 表格预览），
 * 供班级评价报表、学生评价报表等所有报表导出弹窗复用。
 */
export default function ReportExportPreview({
  preview,
}: {
  preview: ReportExportPreviewData;
}) {
  return preview.format === "pdf" ? (
    <PdfReportPages pages={preview.pages} />
  ) : (
    <div className="tm-bottom-action-safe-area flex min-h-0 flex-1 flex-col px-3">
      <ExcelReportContent getHtml={preview.getHtml} />
    </div>
  );
}
