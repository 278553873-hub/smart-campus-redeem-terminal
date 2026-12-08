import React from "react";
import {
  DEFAULT_CLASS_REPORT_EXPORT_SECTIONS,
  type ClassReportExportPayload,
  type ClassReportExportSectionKey,
  type ClassReportExportSections,
} from "../../domain/classEvaluationReportExport";
import { generateClassReportFile } from "../../utils/classEvaluationReportExport";
import ReportExportSheet, {
  type ReportExportOptionItem,
} from "./ReportExportSheet";

interface ClassEvaluationExportSheetProps {
  open: boolean;
  periodLabel: string;
  scopeLabel: string;
  buildPayload: (sections: ClassReportExportSections) => ClassReportExportPayload;
  onClose: () => void;
}

const SECTION_ITEMS: ReadonlyArray<
  ReportExportOptionItem<ClassReportExportSectionKey>
> = [
  { key: "overview", title: "评价概况" },
  { key: "ranking", title: "班级排行榜" },
  { key: "positiveDetails", title: "表扬明细" },
  { key: "negativeDetails", title: "待改进明细" },
];

const ClassEvaluationExportSheet: React.FC<ClassEvaluationExportSheetProps> = ({
  open,
  periodLabel,
  scopeLabel,
  buildPayload,
  onClose,
}) => (
  <ReportExportSheet<ClassReportExportSectionKey>
    open={open}
    subtitle={`${periodLabel} · ${scopeLabel}`}
    sheetClassName="class-report-v2-sheet tm-gold-sheet"
    defaultSections={DEFAULT_CLASS_REPORT_EXPORT_SECTIONS}
    options={SECTION_ITEMS}
    logTag="班级评价报表"
    generateFile={(sections, format, options) =>
      generateClassReportFile(buildPayload(sections), format, options)
    }
    onClose={onClose}
  />
);

export default ClassEvaluationExportSheet;
