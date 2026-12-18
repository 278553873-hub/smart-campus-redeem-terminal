import React, { useEffect, useState } from 'react';
import { Eye, SlidersHorizontal } from 'lucide-react';
import MobilePageHeader from '../components/ui/MobilePageHeader';
import TermReportConfigEditor from '../components/term-report/TermReportConfigEditor';
import TermReportStandardPreview from '../../components/TermReportStandardPreview';
import { getTeacherSpaceMenuPolicy, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import {
  readTermReportConfig,
  saveTermReportConfig,
  type TermReportConfigEdition,
  type TermReportConfigState,
} from '../../shared/termReportConfig';

export interface ReportManagementViewProps {
  currentSpace: TeacherSpaceOption;
  /** 本学期是否已提交期末报告申请：已提交时锁定数据输入源，板块与顺序仍可随时调整 */
  dataSourcesLocked?: boolean;
  onBack: () => void;
}

export default function ReportManagementView({
  currentSpace,
  dataSourcesLocked = false,
  onBack,
}: ReportManagementViewProps) {
  const edition: TermReportConfigEdition = currentSpace.type === 'personal' ? 'personal' : 'school';
  const schoolName = currentSpace.type === 'personal' ? '个人版空间' : currentSpace.title;
  const allowed = getTeacherSpaceMenuPolicy(currentSpace).moreTools.includes('reportManagement');

  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(currentSpace.id, edition));
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    setConfig(readTermReportConfig(currentSpace.id, edition));
    setShowPreview(false);
  }, [currentSpace.id, edition]);

  const handleConfigChange = (next: TermReportConfigState) => {
    const saved = saveTermReportConfig(currentSpace.id, next, edition);
    setConfig(saved);
  };

  if (!allowed) {
    return (
      <div className="flex min-h-full flex-col bg-[var(--tm-page-plain-content-bg)]">
        <MobilePageHeader title="报告配置" onBack={onBack} />
        <p className="p-5 text-[14px] text-[var(--tm-text-secondary)]">
          当前角色暂无报告配置权限，请切换到有管理权限的空间。
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-[var(--tm-page-plain-content-bg)]">
      <MobilePageHeader
        title={showPreview ? '报告样式预览' : '报告配置'}
        onBack={() => {
          if (showPreview) {
            setShowPreview(false);
            return;
          }
          onBack();
        }}
        action={(
          <button
            type="button"
            onClick={() => setShowPreview(prev => !prev)}
            className="inline-flex h-8 items-center gap-1 rounded-[var(--tm-radius-pill)] bg-[var(--tm-bg-surface-soft)] px-3 text-[12px] font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            {showPreview ? (
              <>
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>返回配置</span>
              </>
            ) : (
              <>
                <Eye size={13} aria-hidden="true" />
                <span>预览效果</span>
              </>
            )}
          </button>
        )}
      />

      <div className="flex-1 overflow-y-auto pb-8">
        {showPreview ? (
          <div className="px-4 pt-3">
            <TermReportStandardPreview
              config={config}
              schoolName={schoolName}
              edition={edition}
              embedded
            />
          </div>
        ) : (
          <div className="tm-sunlit-card-tabs-wrap">
            <TermReportConfigEditor
              config={config}
              edition={edition}
              dataSourcesLocked={dataSourcesLocked}
              onConfigChange={handleConfigChange}
            />
          </div>
        )}
      </div>
    </div>
  );
}
