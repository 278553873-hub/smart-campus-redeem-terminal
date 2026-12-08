import React, { useMemo } from "react";
import {
  createDefaultLeaderReportExportSections,
  LEADER_REPORT_EXPORT_GROUPS,
  type LeaderReportExportPayload,
  type LeaderReportExportSectionKey,
  type LeaderReportExportSections,
  type LeaderReportExportTab,
} from "../../domain/leaderReportExport";
import { teacherBrandCssVariables } from "../../styles/teacherMobileTokens";
import { leaderReportSkyVariables } from "../../styles/teacherMobileTokens";
import { generateLeaderReportFile } from "../../utils/leaderReportExport";
import ReportExportSheet from "./ReportExportSheet";

interface LeaderReportExportSheetProps {
  open: boolean;
  activeTab: LeaderReportExportTab;
  periodLabel: string;
  buildPayload: (
    sections: LeaderReportExportSections,
  ) => LeaderReportExportPayload;
  onClose: () => void;
}

const leaderExportSheetThemeVariables = {
  ...teacherBrandCssVariables,
  ...leaderReportSkyVariables,
} as React.CSSProperties;

const LeaderReportExportSheet: React.FC<LeaderReportExportSheetProps> = ({
  open,
  activeTab,
  periodLabel,
  buildPayload,
  onClose,
}) => {
  const defaultSections = useMemo(
    () => createDefaultLeaderReportExportSections(activeTab),
    [activeTab],
  );

  return (
    <ReportExportSheet<LeaderReportExportSectionKey>
      open={open}
      subtitle={`统计时间：${periodLabel}`}
      sheetClassName="tm-gold-sheet leader-report-sheet"
      themeVariables={leaderExportSheetThemeVariables}
      defaultSections={defaultSections}
      resetSelectionOnOpen
      groups={LEADER_REPORT_EXPORT_GROUPS}
      logTag="学生评价报表"
      generateFile={(sections, format, options) =>
        generateLeaderReportFile(buildPayload(sections), format, options)
      }
      onClose={onClose}
    />
  );
};

export default LeaderReportExportSheet;
