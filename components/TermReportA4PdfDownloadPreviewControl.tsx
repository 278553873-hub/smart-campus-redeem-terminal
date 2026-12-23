import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import {
  getActiveA4PdfPreview,
  subscribeActiveA4PdfPreview,
  type ActiveA4PdfPreviewState,
} from '../shared/termReportA4PdfPreviewStore';

/**
 * 右侧外置预览控件卡片：
 * 仅在手机端打开「A4 预览」弹窗时自动显现，提供一键「下载 PDF」按钮便于产品/团队直接下载核验真实 A4 打印效果。
 */
const TermReportA4PdfDownloadPreviewControl: React.FC = () => {
  const [preview, setPreview] = useState<ActiveA4PdfPreviewState | null>(getActiveA4PdfPreview);

  useEffect(() => {
    return subscribeActiveA4PdfPreview(() => {
      setPreview(getActiveA4PdfPreview());
    });
  }, []);

  if (!preview) return null;

  const handleDownloadPdf = () => {
    const objectUrl = URL.createObjectURL(preview.file);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = preview.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  };

  return (
    <section
      className="w-full shrink-0 self-start rounded-2xl border border-slate-200/85 bg-white/95 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl max-[900px]:hidden"
      aria-label="A4 预览导出下载控件"
    >
      <div className="flex items-center justify-between gap-1.5 pb-2">
        <div className="flex min-w-0 items-center gap-1">
          <FileText className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
          <h2 className="m-0 truncate text-[12px] font-bold text-slate-800">A4 预览文件</h2>
        </div>
        <span className="shrink-0 text-[11px] font-medium text-slate-500">共 {preview.pageCount} 页</span>
      </div>

      <button
        type="button"
        onClick={handleDownloadPdf}
        className="flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-slate-800 active:bg-slate-950"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>下载 PDF</span>
      </button>
    </section>
  );
};

export default TermReportA4PdfDownloadPreviewControl;
