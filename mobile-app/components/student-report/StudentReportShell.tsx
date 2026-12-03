import React from 'react';
import MobilePageHeader from '../ui/MobilePageHeader';
import MobileFloatingExportButton from '../ui/MobileFloatingExportButton';
import MobileToast from '../ui/MobileToast';
import { classDetailYellowVariables } from '../../styles/teacherMobileYellowTheme';
import './studentReport.css';

export interface StudentReportShellProps {
  title: string;
  onBack: () => void;
  onExportPdf?: () => void;
  exportingPdf?: boolean;
  toastMessage?: string;
  themeVariables?: React.CSSProperties;
  dataAttribute?: Record<string, string>;
  children: React.ReactNode;
}

/** 通用学生成长报告页面骨架：默认注入「晨光晴金」设计令牌，纯白顶栏 + 单列卡片流 + 全局统一右下角悬浮导出按钮。 */
export const StudentReportShell: React.FC<StudentReportShellProps> = ({
  title,
  onBack,
  onExportPdf,
  exportingPdf = false,
  toastMessage = '',
  themeVariables,
  dataAttribute,
  children,
}) => (
  <div
    className="tm-sr-page"
    data-color-theme="yellow"
    style={{ ...(classDetailYellowVariables as React.CSSProperties), ...themeVariables }}
    {...dataAttribute}
  >
    <MobilePageHeader title={title} onBack={onBack} />
    <main className={`tm-sr-scroll no-scrollbar ${onExportPdf ? 'tm-sr-scroll--with-fab' : ''}`}>
      <div className="tm-sr-stack">{children}</div>
    </main>
    {onExportPdf && (
      <MobileFloatingExportButton
        onClick={onExportPdf}
        busy={exportingPdf}
        ariaLabel={`导出${title}PDF`}
        label="导出"
        busyLabel="导出中"
      />
    )}
    <MobileToast message={toastMessage} />
  </div>
);
