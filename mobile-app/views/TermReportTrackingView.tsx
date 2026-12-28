import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { ASSETS } from '../assets/images';
import { useScrollEdges } from '../hooks/useScrollEdges';
import ClassInviteFlow from '../components/class/ClassInviteFlow';
import StudentAvatarImage from '../components/student/StudentAvatarImage';
import StudentTermSelector, { type StudentTermOption } from '../components/student-detail/StudentTermSelector';
import CompactSegmentedControl, { type CompactSegmentedControlItem } from '../components/ui/CompactSegmentedControl';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobilePageHeader from '../components/ui/MobilePageHeader';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import {
  formatTermReportReadTimeLabel,
  type ClassTermReportProgressSummary,
  type StudentTermReportReadSummary,
} from '../domain/termReportParentReads';
import { createSunlitDomainAccentVariables } from '../styles/teacherMobileTokens';
import type { ClassInfo, Student } from '../types';

type TrackingTab = 'pending' | 'unread' | 'unbound' | 'read';

interface TermReportTrackingViewProps {
  classInfo: ClassInfo;
  progress: ClassTermReportProgressSummary;
  /** 当前所选学期是否已生成期末报告（false 时展示简洁「暂无期末报告」缺省页） */
  reportGenerated?: boolean;
  selectedTerm?: string;
  termOptions?: StudentTermOption[];
  onSelectedTermChange?: (termValue: string) => void;
  /** 校领导/非本班班主任只读查看模式：隐藏确认推送与邀请家长入口 */
  readOnly?: boolean;
  /** 页面辅色主题：校领导从全校页下钻时沿用 sky，班主任日常查看用默认 gold */
  accentTone?: 'gold' | 'sky';
  getClassLabel?: (classInfo: ClassInfo) => string;
  /** 邀请家长绑定所需的教师姓名与学校/空间名（未绑定学生右侧直达邀请弹窗） */
  inviterName?: string;
  schoolName?: string;
  /** 顶部导航栏右侧自定义动作（如个人版创建人承接申请状态） */
  headerAction?: React.ReactNode;
  onBack: () => void;
  onStartBatchReview?: (firstPendingStudent: Student) => void;
  onOpenStudentReport: (student: Student, reviewPendingOnly: boolean) => void;
}

const skyThemeStyle = createSunlitDomainAccentVariables('sky', { primaryActionTone: 'accent' }) as React.CSSProperties;

function formatCompactStudentIndex(studentNo?: string): string {
  const digits = (studentNo ?? '').replace(/\D+/g, '');
  if (!digits) return '';
  return digits.length >= 2 ? digits.slice(-2) : digits.padStart(2, '0');
}

function getDefaultTrackingTab(
  progress: Pick<
    ClassTermReportProgressSummary,
    'pendingCount' | 'unreadStudentCount' | 'unboundStudentCount' | 'readStudentCount'
  >,
  isHistoricalTerm: boolean,
): TrackingTab {
  if (!isHistoricalTerm && progress.pendingCount > 0) return 'pending';
  if (progress.unreadStudentCount > 0) return 'unread';
  if (progress.readStudentCount > 0) return 'read';
  return 'unread';
}

const TermReportTrackingView: React.FC<TermReportTrackingViewProps> = ({
  classInfo,
  progress,
  reportGenerated,
  selectedTerm,
  termOptions,
  onSelectedTermChange,
  readOnly = false,
  accentTone = 'gold',
  getClassLabel = item => item.name,
  inviterName,
  schoolName,
  headerAction,
  onBack,
  onOpenStudentReport,
}) => {
  const isSkyTheme = accentTone === 'sky';
  const effectiveReportGenerated = reportGenerated ?? progress.generatedReportCount > 0;
  const activeTermOption = useMemo(
    () => termOptions?.find(option => option.value === selectedTerm) ?? termOptions?.[0],
    [selectedTerm, termOptions],
  );
  const isHistoricalTerm = Boolean(activeTermOption && !activeTermOption.isCurrent);
  const showTermSelector = Boolean(termOptions && termOptions.length > 0 && selectedTerm && onSelectedTermChange);
  const canInviteParent = !readOnly && Boolean(inviterName);

  const [activeTab, setActiveTab] = useState<TrackingTab>(() => (
    getDefaultTrackingTab(progress, isHistoricalTerm)
  ));
  const [readDetailSummary, setReadDetailSummary] = useState<StudentTermReportReadSummary | null>(null);
  const [inviteParentOpen, setInviteParentOpen] = useState(false);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const { hasOverflowAbove, syncScrollEdges } = useScrollEdges(listScrollRef, {
    layoutKey: `${selectedTerm}:${activeTab}:${effectiveReportGenerated}:${progress.students.length}`,
  });

  useEffect(() => {
    setReadDetailSummary(null);
    setInviteParentOpen(false);
    setActiveTab(getDefaultTrackingTab(progress, isHistoricalTerm));
  }, [selectedTerm, classInfo.id, isHistoricalTerm]);

  const handleTabChange = (nextTab: TrackingTab) => {
    setActiveTab(nextTab);
    listScrollRef.current?.scrollTo({ top: 0 });
  };

  // 固定四个状态 Tab，即使数量为 0 也保持展示，配合滑动滑块避免跳动
  const tabItems = useMemo<CompactSegmentedControlItem<TrackingTab>[]>(() => [
    { value: 'pending', label: `待确认 ${isHistoricalTerm ? 0 : progress.pendingCount}` },
    { value: 'unread', label: `未看 ${progress.unreadStudentCount}` },
    { value: 'unbound', label: `未绑 ${progress.unboundStudentCount}` },
    { value: 'read', label: `已看 ${progress.readStudentCount}` },
  ], [
    isHistoricalTerm,
    progress.pendingCount,
    progress.readStudentCount,
    progress.unboundStudentCount,
    progress.unreadStudentCount,
  ]);

  const displayedStudents = useMemo(() => {
    return progress.students
      .filter(summary => {
        if (activeTab === 'pending') return !isHistoricalTerm && summary.status === 'pending';
        if (activeTab === 'unread') return summary.status === 'pushed_unread';
        if (activeTab === 'unbound') return summary.status === 'pushed_unbound';
        return summary.status === 'pushed_read';
      })
      .sort((left, right) => (
        (left.student.studentNo ?? left.student.id).localeCompare(right.student.studentNo ?? right.student.id)
      ));
  }, [activeTab, isHistoricalTerm, progress.students]);

  const activeReadDetailGuardians = useMemo(
    () => (readDetailSummary ? readDetailSummary.guardians.filter(item => item.readCount > 0) : []),
    [readDetailSummary],
  );

  const emptyStateTitle = activeTab === 'pending'
    ? '暂无待确认学生'
    : activeTab === 'unread'
      ? '暂无未查看学生'
      : activeTab === 'unbound'
        ? '全班均已绑定家长'
        : '暂未有家长查看';

  return (
    <div
      style={isSkyTheme ? skyThemeStyle : undefined}
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-page-plain-content-bg,#F7F9FB)]"
    >
      <div
        data-header-elevated={hasOverflowAbove ? 'true' : 'false'}
        className="tm-scroll-header-edge relative z-20 shrink-0 bg-[var(--tm-page-plain-content-bg,#F7F9FB)]"
      >
        <MobilePageHeader
          title="期末报告管理"
          onBack={onBack}
          action={headerAction}
        />

        {/* 固定筛选头：学期选择 + 已生成时的固定四态滑动页签 */}
        <div className="px-4 pb-2.5 pt-1">
          {showTermSelector && termOptions && selectedTerm && onSelectedTermChange && (
            <StudentTermSelector
              value={selectedTerm}
              options={termOptions}
              onChange={onSelectedTermChange}
              ariaLabel="选择期末报告学期"
              variant="sunlit-bar"
              pickerThemeVariables={isSkyTheme ? skyThemeStyle : undefined}
            />
          )}

          {effectiveReportGenerated && (
            <div
              className="mt-1"
              style={{
                ['--tm-selection-segment-track-bg' as string]: 'var(--tm-bg-surface-muted, #EAEFF5)',
                ['--tm-selection-segment-compact-track-height' as string]: '38px',
                ['--tm-selection-segment-compact-active-height' as string]: '32px',
                ['--tm-selection-segment-compact-inset' as string]: '3px',
                ['--tm-selection-segment-compact-font-size' as string]: '13px',
              }}
            >
              <CompactSegmentedControl
                value={activeTab}
                items={tabItems}
                onChange={handleTabChange}
                ariaLabel="筛选期末报告状态"
                semantics="tabs"
                density="compact"
                shape="default"
                motion="sliding"
                fullWidth
              />
            </div>
          )}
        </div>
      </div>

      {/* 独立列表滚动区：未生成直接铺浅灰背景空态；已生成展示整张白色列表容器 */}
      <div
        ref={listScrollRef}
        data-view-scroll-root
        onScroll={syncScrollEdges}
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-8"
      >
        {!effectiveReportGenerated ? (
          <div className="py-16" data-term-report-tracking-empty="">
            <MobileEmptyState
              imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
              title="暂无期末报告"
            />
          </div>
        ) : displayedStudents.length === 0 ? (
          <MobileEmptyState
            imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
            title={emptyStateTitle}
            className="py-12"
          />
        ) : (
          <div className="rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface,#FFFFFF)] px-3.5 py-2.5 [box-shadow:var(--tm-shadow-card)]">
            <ul
              aria-label="学生期末报告列表"
              className="space-y-2.5"
            >
              {displayedStudents.map(summary => {
                const { student } = summary;
                const shortNo = formatCompactStudentIndex(student.studentNo ?? student.id);

                const studentIdentity = (
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <StudentAvatarImage
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                      src={student.avatar || (student.gender === 'female' ? ASSETS.AVATAR.STUDENT_GIRL_DEFAULT : ASSETS.AVATAR.GENERIC_BOY)}
                      alt=""
                      width={40}
                    />
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {shortNo && (
                        <span className="tm-numeral inline-flex h-[18px] min-w-[22px] shrink-0 items-center justify-center rounded-[4px] bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-1 text-[length:var(--tm-font-size-badge,11px)] font-semibold text-[var(--tm-text-secondary)]">
                          {shortNo}
                        </span>
                      )}
                      <span className="truncate text-[length:var(--tm-font-size-body,14px)] font-semibold text-[var(--tm-text-primary)]">
                        {student.name}
                      </span>
                    </div>
                  </div>
                );

                // 待确认：点整行进入报告审阅确认（无小红点、不用红色）
                if (activeTab === 'pending') {
                  return (
                    <li key={student.id}>
                      <button
                        type="button"
                        onClick={() => onOpenStudentReport(student, !readOnly)}
                        aria-label={`${shortNo ? `${shortNo}号 ` : ''}${student.name}，${readOnly ? '查看期末报告' : '去确认期末报告'}`}
                        className="-mx-2 flex min-h-[48px] w-[calc(100%+16px)] items-center justify-between gap-2.5 rounded-[var(--tm-radius-control,8px)] px-2 py-1 text-left transition-colors active:bg-[var(--tm-bg-surface-soft,#F3F6FA)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                      >
                        {studentIdentity}
                        {!readOnly ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-text-secondary,#646E7A)]">
                            <span>去确认</span>
                            <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                          </span>
                        ) : (
                          <ChevronRight size={15} strokeWidth={2} className="shrink-0 text-[var(--tm-text-disabled)]" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                }

                // 未看：纯展示，无右侧操作
                if (activeTab === 'unread') {
                  return (
                    <li
                      key={student.id}
                      className="flex min-h-[48px] items-center py-1"
                    >
                      {studentIdentity}
                    </li>
                  );
                }

                // 未绑：左侧纯展示学生，右侧晴空次灰文字链接「去邀请」调起现有邀请家长弹窗
                if (activeTab === 'unbound') {
                  return (
                    <li
                      key={student.id}
                      className="flex min-h-[48px] items-center justify-between gap-2.5 py-1"
                    >
                      {studentIdentity}
                      {canInviteParent && (
                        <button
                          type="button"
                          onClick={() => setInviteParentOpen(true)}
                          aria-label={`邀请${student.name}的家长绑定`}
                          className="-my-1.5 -mr-1 inline-flex min-h-[44px] shrink-0 items-center gap-0.5 rounded-[var(--tm-radius-control-compact,8px)] px-1 text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-text-secondary,#646E7A)] transition-opacity active:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                          <span>去邀请</span>
                          <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                }

                // 已看：列表只显示总次数，不显示最近查看时间，点击查看家长明细抽屉（不跳报告详情）
                return (
                  <li key={student.id}>
                    <button
                      type="button"
                      onClick={() => setReadDetailSummary(summary)}
                      aria-label={`${shortNo ? `${shortNo}号 ` : ''}${student.name}，已查看共${summary.totalReadCount}次，查看家长记录`}
                      className="-mx-2 flex min-h-[48px] w-[calc(100%+16px)] items-center justify-between gap-2.5 rounded-[var(--tm-radius-control,8px)] px-2 py-1 text-left transition-colors active:bg-[var(--tm-bg-surface-soft,#F3F6FA)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                      {studentIdentity}
                      <span className="tm-numeral inline-flex shrink-0 items-center gap-0.5 text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-text-secondary)]">
                        <span>共 {summary.totalReadCount} 次</span>
                        <ChevronRight size={14} strokeWidth={2} className="text-[var(--tm-text-disabled)]" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* 已看学生：点击行查看各位已看家长明细（不跳转报告详情） */}
      <MobileBottomSheet
        open={Boolean(readDetailSummary)}
        title={readDetailSummary ? `${readDetailSummary.student.name} · 查看记录` : '查看记录'}
        showHandle={false}
        sheetClassName="tm-gold-sheet"
        header={readDetailSummary ? (
          <MobileSunlitSheetHeader
            title={`${readDetailSummary.student.name} · 查看记录`}
            onClose={() => setReadDetailSummary(null)}
          />
        ) : undefined}
        onClose={() => setReadDetailSummary(null)}
      >
        {readDetailSummary && (
          <div className="pb-2">
            <ul className="divide-y divide-[var(--tm-border-subtle,#EAEFF5)] rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-3.5">
              {activeReadDetailGuardians.map(guardian => (
                <li
                  key={guardian.guardianKey}
                  className="flex min-h-[52px] items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="truncate text-[length:var(--tm-font-size-body,14px)] font-semibold text-[var(--tm-text-primary)]">
                        {guardian.label}
                      </span>
                      {guardian.maskedPhone && guardian.relation !== '家长' && (
                        <span className="tm-numeral shrink-0 text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-tertiary)]">
                          {guardian.maskedPhone}
                        </span>
                      )}
                    </div>
                    {guardian.lastReadAt && (
                      <div className="tm-numeral mt-0.5 text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-tertiary)]">
                        最近查看 {formatTermReportReadTimeLabel(guardian.lastReadAt)}
                      </div>
                    )}
                  </div>
                  <span className="tm-numeral shrink-0 text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-status-positive-strong,#16984A)]">
                    {guardian.readCount} 次
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </MobileBottomSheet>

      {/* 复用系统既有邀请家长绑定弹窗 */}
      {canInviteParent && inviterName && (
        <ClassInviteFlow
          open={inviteParentOpen}
          audience="parent"
          classInfo={classInfo}
          getClassLabel={getClassLabel}
          inviterName={inviterName}
          schoolName={schoolName ?? ''}
          onClose={() => setInviteParentOpen(false)}
        />
      )}
    </div>
  );
};

export default TermReportTrackingView;
