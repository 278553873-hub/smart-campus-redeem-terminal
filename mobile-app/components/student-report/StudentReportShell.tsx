import React from 'react';
import MobilePageHeader from '../ui/MobilePageHeader';
import MobileFloatingExportButton from '../ui/MobileFloatingExportButton';
import MobileToast from '../ui/MobileToast';
import './studentReport.css';

export interface StudentReportShellProps {
  title: string;
  onBack: () => void;
  /** 顶栏正下方的次级工具栏（如通用学生切换条） */
  subHeader?: React.ReactNode;
  onExportPdf?: () => void;
  exportingPdf?: boolean;
  /** 底部悬浮操作栏（传入后替代单独悬浮导出按钮，底部自动预留不遮挡滚动区） */
  bottomBar?: React.ReactNode;
  toastMessage?: string;
  themeVariables?: React.CSSProperties;
  dataAttribute?: Record<string, string>;
  children: React.ReactNode;
}

/** 通用学生成长报告页面骨架：默认注入「晨光晴金」设计令牌，纯白顶栏 + 轻切人条 + 单列卡片流 + 底部不贴底悬浮胶囊。 */
export const StudentReportShell: React.FC<StudentReportShellProps> = ({
  title,
  onBack,
  subHeader,
  onExportPdf,
  exportingPdf = false,
  bottomBar,
  toastMessage = '',
  themeVariables,
  dataAttribute,
  children,
}) => (
  <div
    className="tm-sr-page"
    data-color-theme="yellow"
    style={themeVariables}
    {...dataAttribute}
  >
    <MobilePageHeader title={title} onBack={onBack} />
    {subHeader}
    <main className={`tm-sr-scroll no-scrollbar ${bottomBar || onExportPdf ? 'tm-sr-scroll--with-fab' : ''}`}>
      <div className="tm-sr-stack">{children}</div>
    </main>
    {bottomBar ?? (onExportPdf && (
      <MobileFloatingExportButton
        onClick={onExportPdf}
        busy={exportingPdf}
        ariaLabel={`导出${title}PDF`}
        label="导出"
        busyLabel="导出中"
      />
    ))}
    <MobileToast message={toastMessage} />
  </div>
);
