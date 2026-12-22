import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, RotateCcw } from 'lucide-react';
import { ASSETS } from '../assets/images';
import StudentAvatarImage from '../components/student/StudentAvatarImage';
import StudentRosterNumber from '../components/student/StudentRosterNumber';
import CompactSegmentedControl, { type CompactSegmentedControlItem } from '../components/ui/CompactSegmentedControl';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobilePageHeader from '../components/ui/MobilePageHeader';
import MobileSearchInput from '../components/ui/MobileSearchInput';
import {
  formatTermReportReadTimeLabel,
  type ClassTermReportProgressSummary,
  type StudentTermReportReadSummary,
  type StudentTermReportStatusCategory,
} from '../domain/termReportParentReads';
import type { ClassInfo, Student } from '../types';

type TrackingFilter = 'all' | 'pending' | 'unread' | 'read';

interface TermReportTrackingViewProps {
  classInfo: ClassInfo;
  progress: ClassTermReportProgressSummary;
  stickyDismissed?: boolean;
  onRestoreStickyBar?: () => void;
  onBack: () => void;
  onStartBatchReview?: (firstPendingStudent: Student) => void;
  onOpenStudentReport: (student: Student, reviewPendingOnly: boolean) => void;
}

const STATUS_SORT_ORDER: Record<StudentTermReportStatusCategory, number> = {
  pending: 0,
  pushed_unread: 1,
  pushed_unbound: 2,
  pushed_read: 3,
};

const TermReportTrackingView: React.FC<TermReportTrackingViewProps> = ({
  classInfo,
  progress,
  stickyDismissed = false,
  onRestoreStickyBar,
  onBack,
  onStartBatchReview,
  onOpenStudentReport,
}) => {
  const [filter, setFilter] = useState<TrackingFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  const effectiveFilter: TrackingFilter = filter === 'pending' && progress.pendingCount === 0
    ? 'all'
    : filter;

  const filterItems = useMemo<CompactSegmentedControlItem<TrackingFilter>[]>(() => {
    const items: CompactSegmentedControlItem<TrackingFilter>[] = [
      { value: 'all', label: `全部 ${progress.totalActiveCount}` },
    ];
    if (progress.pendingCount > 0) {
      items.push({ value: 'pending', label: `待审 ${progress.pendingCount}` });
    }
    items.push(
      { value: 'unread', label: `未看 ${progress.unreadStudentCount + progress.unboundStudentCount}` },
      { value: 'read', label: `已看 ${progress.readStudentCount}` },
    );
    return items;
  }, [progress.pendingCount, progress.readStudentCount, progress.totalActiveCount, progress.unboundStudentCount, progress.unreadStudentCount]);

  const firstPendingStudent = useMemo(
    () => progress.students.find(item => item.status === 'pending')?.student,
    [progress.students],
  );

  const displayedStudents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().replace(/\s+/g, '').toLowerCase();

    return progress.students
      .filter(summary => {
        if (effectiveFilter === 'pending' && summary.status !== 'pending') return false;
        if (effectiveFilter === 'unread' && summary.status !== 'pushed_unread' && summary.status !== 'pushed_unbound') return false;
        if (effectiveFilter === 'read' && summary.status !== 'pushed_read') return false;

        if (!normalizedQuery) return true;
        const { student } = summary;
        return student.name.toLowerCase().includes(normalizedQuery)
          || student.id.toLowerCase().includes(normalizedQuery)
          || (student.studentNo ?? '').toLowerCase().includes(normalizedQuery);
      })
      .sort((left, right) => {
        if (effectiveFilter === 'all') {
          const orderDiff = STATUS_SORT_ORDER[left.status] - STATUS_SORT_ORDER[right.status];
          if (orderDiff !== 0) return orderDiff;
        }
        return (left.student.studentNo ?? left.student.id).localeCompare(right.student.studentNo ?? right.student.id);
      });
  }, [effectiveFilter, progress.students, searchQuery]);

  const unreadAndUnboundCount = progress.unreadStudentCount + progress.unboundStudentCount;

  const renderStatusPill = (summary: StudentTermReportReadSummary, isExpanded: boolean) => {
    if (summary.status === 'pending') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--tm-notification-badge-soft-strong,rgba(224,58,58,0.20))] bg-[var(--tm-notification-badge-soft,#FFF4F2)] px-2.5 py-1 text-[length:var(--tm-font-size-badge,11px)] font-semibold text-[var(--tm-notification-badge-text,#D13232)]">
          <span className="tm-pending-breathing-dot tm-pending-breathing-dot--sm" aria-hidden="true" />
          <span>待确认</span>
          <ChevronRight size={12} strokeWidth={2.2} aria-hidden="true" />
        </span>
      );
    }

    if (summary.status === 'pushed_unbound') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-2.5 py-1 text-[length:var(--tm-font-size-badge,11px)] font-semibold text-[var(--tm-text-tertiary,#697380)]">
          <span>未绑定家长</span>
          <ChevronDown
            size={12}
            strokeWidth={2.2}
            className={`transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      );
    }

    if (summary.status === 'pushed_unread') {
      return (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-2.5 py-1 text-[length:var(--tm-font-size-badge,11px)] font-semibold text-[var(--tm-text-secondary,#646E7A)]">
          <span>家长未看</span>
          <ChevronDown
            size={12}
            strokeWidth={2.2}
            className={`transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      );
    }

    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--tm-status-positive-soft,#F3FFF6)] px-2.5 py-1 text-[length:var(--tm-font-size-badge,11px)] font-semibold text-[var(--tm-status-positive-strong,#16984A)]">
        <Eye size={12} strokeWidth={2.2} aria-hidden="true" />
        <span className="tm-numeral">共 {summary.totalReadCount} 次</span>
        <ChevronDown
          size={12}
          strokeWidth={2.2}
          className={`transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </span>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--tm-page-plain-content-bg,#F7F9FB)]">
      <MobilePageHeader title="期末报告查看情况" onBack={onBack} />

      <div data-view-scroll-root className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        {/* 顶部进度概况卡 */}
        <section
          aria-label="期末报告阅读概况"
          className="rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface,#FFFFFF)] p-4 [box-shadow:var(--tm-shadow-card)]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-3.5 w-[3.5px] shrink-0 rounded-full bg-[var(--tm-brand-primary,#FFCE26)]" aria-hidden="true" />
              <h2 className="truncate text-[length:var(--tm-font-size-card-title,15px)] font-semibold text-[var(--tm-text-primary)]">
                {classInfo.name} · 期末报告
              </h2>
            </div>
            {progress.allConfirmed && stickyDismissed && onRestoreStickyBar && (
              <button
                type="button"
                onClick={onRestoreStickyBar}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-2.5 py-1 text-[length:var(--tm-font-size-badge,11px)] font-semibold text-[var(--tm-brand-primary-strong,#9E5D00)] active:opacity-75"
              >
                <RotateCcw size={11} strokeWidth={2.2} aria-hidden="true" />
                <span>恢复班级顶部提醒</span>
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 divide-x divide-[var(--tm-border-subtle,#EAEFF5)] rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-bg-surface-soft,#F3F6FA)] py-2.5 text-center">
            <div className="px-1">
              <div className="tm-numeral text-[20px] font-bold leading-tight text-[var(--tm-status-positive-strong,#16984A)]">
                {progress.readStudentCount}
                <span className="text-[13px] font-semibold text-[var(--tm-text-tertiary)]">/{progress.totalActiveCount}</span>
              </div>
              <div className="mt-0.5 text-[length:var(--tm-font-size-badge,11px)] font-medium text-[var(--tm-text-secondary)]">
                家长已看
              </div>
            </div>
            <div className="px-1">
              <div className="tm-numeral text-[20px] font-bold leading-tight text-[var(--tm-text-primary)]">
                {unreadAndUnboundCount}
              </div>
              <div className="mt-0.5 text-[length:var(--tm-font-size-badge,11px)] font-medium text-[var(--tm-text-secondary)]">
                未看{progress.unboundStudentCount > 0 ? `（含未绑${progress.unboundStudentCount}）` : ''}
              </div>
            </div>
            <div className="px-1">
              <div
                className={`tm-numeral text-[20px] font-bold leading-tight ${
                  progress.pendingCount > 0
                    ? 'text-[var(--tm-notification-badge-text,#D13232)]'
                    : 'text-[var(--tm-text-tertiary)]'
                }`}
              >
                {progress.pendingCount}
              </div>
              <div className="mt-0.5 text-[length:var(--tm-font-size-badge,11px)] font-medium text-[var(--tm-text-secondary)]">
                待确认
              </div>
            </div>
          </div>

          {progress.pendingCount > 0 && firstPendingStudent && onStartBatchReview && (
            <button
              type="button"
              onClick={() => onStartBatchReview(firstPendingStudent)}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-brand-primary,#FFCE26)] px-4 text-[length:var(--tm-font-size-card-title,15px)] font-semibold text-[var(--tm-brand-primary-foreground,#4A2B04)] transition-colors active:bg-[var(--tm-brand-primary-pressed,#F2B807)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
              <span>连续审阅待确认（{progress.pendingCount} 人）</span>
              <ChevronRight size={16} strokeWidth={2.3} aria-hidden="true" />
            </button>
          )}
        </section>

        {/* 搜索与分段筛选 */}
        <div className="mt-3 space-y-2.5">
          <MobileSearchInput
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder="搜索姓名、学号"
            aria-label="搜索学生"
            density="compact"
            appearance="filled"
            containerClassName="flex min-h-11 items-center rounded-full bg-[var(--tm-bg-surface,#FFFFFF)] [box-shadow:var(--tm-shadow-card)]"
          />

          <CompactSegmentedControl
            value={effectiveFilter}
            items={filterItems}
            onChange={setFilter}
            ariaLabel="筛选期末报告状态"
            semantics="group"
            density="small"
            shape="pill"
            fullWidth
          />
        </div>

        {/* 单列学生与家长明细列表 */}
        {displayedStudents.length === 0 ? (
          <MobileEmptyState
            imageSrc={searchQuery.trim() ? ASSETS.DEFAULT_STATE.MAGNIFIER : ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
            title={searchQuery.trim() ? '没有匹配的学生' : '当前筛选下暂无学生'}
            className="py-12"
          />
        ) : (
          <ul className="mt-3 space-y-2.5" aria-label="学生期末报告查看明细">
            {displayedStudents.map(summary => {
              const { student } = summary;
              const studentNo = student.studentNo?.trim() || student.id;
              const isExpanded = expandedStudentId === student.id && summary.status !== 'pending';
              const isPending = summary.status === 'pending';

              return (
                <li
                  key={student.id}
                  className="overflow-hidden rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface,#FFFFFF)] [box-shadow:var(--tm-shadow-card)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isPending) {
                        onOpenStudentReport(student, true);
                        return;
                      }
                      setExpandedStudentId(current => (current === student.id ? null : student.id));
                    }}
                    aria-expanded={!isPending ? isExpanded : undefined}
                    className="flex w-full flex-col gap-2 px-3.5 py-3 text-left transition-colors active:bg-[var(--tm-bg-surface-soft,#F3F6FA)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                  >
                    <div className="flex w-full items-center justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <StudentAvatarImage
                          className="h-9 w-9 shrink-0 rounded-full object-cover"
                          src={student.avatar || (student.gender === 'female' ? ASSETS.AVATAR.STUDENT_GIRL_DEFAULT : ASSETS.AVATAR.GENERIC_BOY)}
                          alt=""
                          width={36}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <StudentRosterNumber studentNo={studentNo} />
                            <span className="truncate text-[length:var(--tm-font-size-body,14px)] font-semibold text-[var(--tm-text-primary)]">
                              {student.name}
                            </span>
                          </div>
                          {student.studentNo && (
                            <div className="tm-numeral mt-0.5 truncate text-[length:var(--tm-font-size-badge,11px)] text-[var(--tm-text-tertiary)]">
                              学号 {student.studentNo}
                            </div>
                          )}
                        </div>
                      </div>
                      {renderStatusPill(summary, isExpanded)}
                    </div>

                    {/* 第二行：各绑定家长的查看标签 */}
                    {summary.isBound ? (
                      <div className="flex flex-wrap items-center gap-1.5 pl-[46px]">
                        {summary.guardians.map(guardian => (
                          <span
                            key={guardian.guardianKey}
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[length:var(--tm-font-size-badge,11px)] font-medium ${
                              guardian.readCount > 0
                                ? 'bg-[var(--tm-status-positive-soft,#F3FFF6)] text-[var(--tm-status-positive-strong,#16984A)]'
                                : 'bg-[var(--tm-bg-surface-soft,#F3F6FA)] text-[var(--tm-text-secondary,#646E7A)]'
                            }`}
                          >
                            <span>{guardian.label}</span>
                            <span className="tm-numeral font-semibold">
                              {guardian.readCount > 0 ? `${guardian.readCount}次` : '未看'}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="pl-[46px] text-[length:var(--tm-font-size-badge,11px)] text-[var(--tm-text-tertiary)]">
                        暂未绑定家长账号，请先邀请家长绑定
                      </div>
                    )}
                  </button>

                  {/* 展开每位家长详细查看时间 + 直达报告按钮 */}
                  {isExpanded && (
                    <div className="border-t border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface-soft,#F3F6FA)]/65 px-3.5 py-2.5">
                      {summary.guardians.length > 0 && (
                        <ul className="space-y-1.5">
                          {summary.guardians.map(guardian => (
                            <li
                              key={guardian.guardianKey}
                              className="flex items-center justify-between gap-2 text-[length:var(--tm-font-size-meta,12px)]"
                            >
                              <div className="min-w-0 truncate text-[var(--tm-text-primary)]">
                                <span className="font-semibold">{guardian.label}</span>
                                {guardian.maskedPhone && guardian.relation !== '家长' && (
                                  <span className="tm-numeral ml-1.5 text-[var(--tm-text-tertiary)]">
                                    {guardian.maskedPhone}
                                  </span>
                                )}
                              </div>
                              <div className="tm-numeral shrink-0 text-right">
                                {guardian.readCount > 0 ? (
                                  <span className="font-semibold text-[var(--tm-status-positive-strong,#16984A)]">
                                    已看 {guardian.readCount} 次
                                    {guardian.lastReadAt && (
                                      <span className="ml-1.5 font-medium text-[var(--tm-text-tertiary)]">
                                        {formatTermReportReadTimeLabel(guardian.lastReadAt)}
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-[var(--tm-text-tertiary)]">未查看</span>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-2.5 flex justify-end border-t border-[var(--tm-border-subtle,#EAEFF5)] pt-2">
                        <button
                          type="button"
                          onClick={() => onOpenStudentReport(student, false)}
                          className="inline-flex min-h-8 items-center gap-0.5 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-brand-primary-strong,#9E5D00)] active:opacity-75"
                        >
                          <span>查看该生期末报告</span>
                          <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default TermReportTrackingView;
