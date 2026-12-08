import React from "react";
import type { ClassReportExportPreview } from "../../utils/classEvaluationReportExport";
import ReportExportPreview from "./ReportExportPreview";

export default function ClassEvaluationExportPreview({
  preview,
}: {
  preview: ClassReportExportPreview;
}) {
  return <ReportExportPreview preview={preview} />;
}
