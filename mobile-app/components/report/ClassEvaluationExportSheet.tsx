import React from "react";
import { Check, FileSpreadsheet, FileText } from "lucide-react";
import {
  hasSelectedClassReportExportSection,
  type ClassReportExportSectionKey,
  type ClassReportExportSections,
} from "../../domain/classEvaluationReportExport";
import { teacherMobileYellowSheetVariables } from "../../styles/teacherMobileYellowTheme";
import MobileBottomSheet from "../ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../ui/MobileSunlitSheetHeader";

interface ClassEvaluationExportSheetProps {
  open: boolean;
  periodLabel: string;
  scopeLabel: string;
  sections: ClassReportExportSections;
  exportingFormat?: "excel" | "pdf" | null;
  exportProgressText?: string;
  onToggleSection: (key: ClassReportExportSectionKey) => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onClose: () => void;
}

const SECTION_ITEMS: ReadonlyArray<{
  key: ClassReportExportSectionKey;
  title: string;
}> = [
  { key: "overview", title: "评价概况" },
  { key: "ranking", title: "班级排行榜" },
  { key: "positiveDetails", title: "表扬明细" },
  { key: "negativeDetails", title: "待改进明细" },
];

const ClassEvaluationExportSheet: React.FC<ClassEvaluationExportSheetProps> = ({
  open,
  periodLabel,
  scopeLabel,
  sections,
  exportingFormat = null,
  exportProgressText = "",
  onToggleSection,
  onExportExcel,
  onExportPdf,
  onClose,
}) => {
  const hasAnySelected = hasSelectedClassReportExportSection(sections);
  const isExporting = exportingFormat !== null;
  const activeBusyLabel = exportProgressText || "导出中...";

  return (
    <MobileBottomSheet
      sheetClassName="class-report-v2-sheet tm-gold-sheet"
      themeVariables={teacherMobileYellowSheetVariables as React.CSSProperties}
      showHandle={false}
      contentInset="none"
      flushContentBottom
      open={open}
      title="导出报表"
      header={
        <MobileSunlitSheetHeader
          title="导出报表"
          subtitle={`${periodLabel} · ${scopeLabel}`}
          onClose={onClose}
        />
      }
      onClose={onClose}
      size="medium"
    >
      <div className="tm-gold-sheet-body class-report-v2-export-body">
        <div
          role="group"
          aria-label="选择导出板块"
          className="class-report-v2-export-options"
        >
          {SECTION_ITEMS.map((item) => {
            const checked = sections[item.key];
            return (
              <button
                key={item.key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={isExporting}
                onClick={() => onToggleSection(item.key)}
                className={`class-report-v2-export-option ${checked ? "is-checked" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`class-report-v2-export-checkbox ${checked ? "is-checked" : ""}`}
                >
                  {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
                </span>
                <span className="truncate text-[14px] font-semibold leading-5 text-[var(--tm-text-primary)]">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="class-report-v2-export-actions tm-bottom-action-safe-area">
          <button
            type="button"
            disabled={!hasAnySelected || isExporting}
            onClick={onExportExcel}
            className="class-report-v2-export-btn class-report-v2-export-btn--excel"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" strokeWidth={2.1} />
            <span>
              {exportingFormat === "excel" ? activeBusyLabel : "导出 Excel"}
            </span>
          </button>
          <button
            type="button"
            disabled={!hasAnySelected || isExporting}
            onClick={onExportPdf}
            className="class-report-v2-export-btn class-report-v2-export-btn--pdf"
          >
            <FileText className="h-4 w-4 shrink-0" strokeWidth={2.1} />
            <span>
              {exportingFormat === "pdf" ? activeBusyLabel : "导出 PDF"}
            </span>
          </button>
        </div>
      </div>
    </MobileBottomSheet>
  );
};

export default ClassEvaluationExportSheet;
