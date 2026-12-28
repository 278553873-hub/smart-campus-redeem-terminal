import React from 'react';
import { ASSETS } from '../../assets/images';
import type { TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import type { SharedEvaluationRecordItem } from '../../domain/sharedEvaluationRecordsFilter';
import type { Student } from '../../types';
import {
  isImproveRecord,
  matchesTimelineIndicatorPath,
  normalizeRecordIndicatorPath,
} from '../student-detail/studentDetailTimelineFilter';
import StudentAvatarImage from '../student/StudentAvatarImage';
import StudentRosterNumber from '../student/StudentRosterNumber';
import { getStudentEvaluationIndicatorScores } from '../../views/student-evaluation/types';

export interface SharedEvaluationRecordCardProps<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem> {
  record: TRecord;
  student?: Student;
  variant?: 'grouped' | 'embedded';
  showDateInMeta?: boolean;
  showClassBadge?: boolean;
  catalogLevels?: readonly TeacherIndicatorLevelOne[];
  activeIndicatorFilterPath?: readonly string[];
  onSelect: (record: TRecord) => void;
  onPreviewImages?: (images: string[], index: number) => void;
}

const formatScoreDelta = (delta: number): string => {
  const clean = Number(delta.toFixed(2));
  if (clean < 0) return `−${Math.abs(clean)}`;
  return clean > 0 ? `+${clean}` : '0';
};

const formatEventTimeLabel = (
  record: Pick<SharedEvaluationRecordItem, 'evaluation_date' | 'timestamp'>,
  showDate: boolean,
): string => {
  const raw = record.evaluation_date || record.timestamp || '';
  const timeMatch = (record.timestamp || record.evaluation_date || '').match(/\b(\d{2}:\d{2})/);
  const timePart = timeMatch ? timeMatch[1] : '';
  const monthDay = raw.length >= 10 ? raw.slice(5, 10) : raw;
  if (showDate) {
    return [monthDay, timePart].filter(Boolean).join(' ');
  }
  return timePart || monthDay;
};

/**
 * 公共评价记录列表条目（方案 A · 全端统一「头像 + 两位学号 + 姓名」+ 轻托盘分值胶囊）：
 * - 左侧：真实学生圆形头像（StudentAvatarImage），打破纯文字左贴边堆叠；
 * - 顶行：左「两位学号（StudentRosterNumber）+ 学生姓名」 · 右「事件时间」；
 * - 中行：评语正文（及可选配图缩略图）；外层严格不展示记录标签、评价人与语音播放条；
 * - 底行：极淡冷灰轻托盘承载「一级 / 二级 / 三级指标」+ 右侧春芽绿/珊瑚红柔和分值胶囊。
 */
export function SharedEvaluationRecordCard<TRecord extends SharedEvaluationRecordItem = SharedEvaluationRecordItem>({
  record,
  student,
  variant = 'grouped',
  showDateInMeta = false,
  showClassBadge = false,
  catalogLevels = [],
  activeIndicatorFilterPath = [],
  onSelect,
  onPreviewImages,
}: SharedEvaluationRecordCardProps<TRecord>) {
  const isFamily = record.source === 'parent';
  const timeLabel = formatEventTimeLabel(record, showDateInMeta);
  const contentText = record.aiComment?.trim() || record.description?.trim() || '';
  const images = record.images ?? [];

  const studentLabel = student?.name || record.studentName?.trim() || '学生';
  const resolvedGender = student?.gender ?? record.studentGender;
  const resolvedAvatar = student?.avatar
    || record.studentAvatar
    || (resolvedGender === 'female' ? ASSETS.AVATAR.GENERIC_GIRL : ASSETS.AVATAR.GENERIC_BOY);
  const rawRosterNo = student?.studentNo
    || record.studentNo
    || (/\d/.test(record.studentId ?? '') ? record.studentId : '');

  const indicatorScores = !isFamily
    ? getStudentEvaluationIndicatorScores(record)
      .map(entry => ({
        indicatorPath: normalizeRecordIndicatorPath(entry.indicatorPath, catalogLevels),
        scoreChange: entry.scoreChange,
      }))
      .filter(entry => entry.indicatorPath.length > 0)
    : [];

  const fallbackScore = !isFamily && indicatorScores.length === 0 && Number.isFinite(record.scoreChange) && record.scoreChange !== 0
    ? record.scoreChange
    : null;
  const isNegativeFallback = !isFamily && isImproveRecord(record);

  const focusRingClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

  const renderGallery = () => {
    if (images.length === 0) return null;
    const visibleImages = images.slice(0, 3);
    const extraCount = images.length > 3 ? images.length - 3 : 0;
    const gridClass = images.length === 1
      ? 'grid-cols-[minmax(0,164px)]'
      : images.length === 2
        ? 'max-w-[212px] grid-cols-2'
        : 'grid-cols-3';

    return (
      <div
        className={`mt-2 grid gap-1.5 ${gridClass}`}
        role="group"
        aria-label={`${isFamily ? '家庭记录图片' : '评价图片'}，共 ${images.length} 张`}
      >
        {visibleImages.map((src, index) => {
          const showMore = index === 2 && extraCount > 0;
          return (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => onPreviewImages?.([...images], index)}
              aria-label={`查看图片第 ${index + 1} 张，共 ${images.length} 张`}
              aria-haspopup="dialog"
              className={`relative block min-h-[var(--tm-size-touch)] min-w-[var(--tm-size-touch)] w-full overflow-hidden rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] transition-opacity active:opacity-80 ${
                images.length === 1 ? 'aspect-[16/10]' : 'aspect-square'
              } ${focusRingClass}`}
            >
              <img src={src} alt="" loading="lazy" className="block h-full w-full object-cover" />
              {showMore && (
                <span
                  aria-hidden="true"
                  className="tm-numeral absolute inset-0 flex items-center justify-center bg-[var(--tm-mask-media)] text-[15px] font-bold tabular-nums text-[var(--tm-text-inverse)] backdrop-blur-[2px]"
                >
                  +{extraCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <li className="border-b border-[var(--tm-border-subtle)] py-3.5 first:pt-1.5 last:border-0 last:pb-1.5">
      <div className="flex items-start gap-2.5">
        {/* 左侧视觉锚点：36px 学生圆形头像 */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => onSelect(record)}
          className="mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)] transition-opacity active:opacity-80"
        >
          <StudentAvatarImage
            src={resolvedAvatar}
            alt=""
            className="h-full w-full rounded-full object-cover"
            decoding="async"
          />
        </button>

        {/* 右侧结构化内容列 */}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onSelect(record)}
            aria-label={`查看${studentLabel}${rawRosterNo ? `（学号${rawRosterNo}）` : ''}的评价详情`}
            className={`block w-full rounded-[var(--tm-radius-control-compact)] text-left transition-opacity active:opacity-75 ${focusRingClass}`}
          >
            {/* 顶行：左「两位学号 + 学生姓名（+跨班轻标签）」 · 右「事件时间」 */}
            <span className="flex min-w-0 items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                {rawRosterNo && (
                  <StudentRosterNumber studentNo={rawRosterNo} ariaHidden variant="student-card" />
                )}
                <span className="truncate text-[length:var(--tm-font-size-card-title)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                  {studentLabel}
                </span>
                {showClassBadge && record.className && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--tm-bg-surface-soft)] px-2 py-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-secondary)]">
                    {record.className}
                  </span>
                )}
              </span>

              <span className="flex shrink-0 items-center gap-1.5 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
                {timeLabel && <time className="tm-numeral tabular-nums">{timeLabel}</time>}
                {isFamily && (
                  <span className="inline-flex items-center rounded-full bg-[var(--tm-accent-sky-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--tm-accent-sky-strong)]">
                    家庭
                  </span>
                )}
                {fallbackScore !== null && (
                  <span
                    className={`tm-numeral inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[13px] font-bold leading-none tabular-nums ${
                      isNegativeFallback
                        ? 'bg-[var(--tm-status-negative-soft)] text-[var(--tm-record-negative-text)]'
                        : 'bg-[var(--tm-status-positive-soft)] text-[var(--tm-record-positive-text)]'
                    }`}
                  >
                    {formatScoreDelta(fallbackScore)}
                  </span>
                )}
              </span>
            </span>

            {/* 中行：评语正文 */}
            {contentText && (
              <span
                className={`mt-1 block break-words text-[length:var(--tm-font-size-body)] tm-font-regular leading-[21px] text-[var(--tm-text-primary)] ${
                  variant === 'embedded' ? 'line-clamp-2' : 'line-clamp-3'
                }`}
              >
                {contentText}
              </span>
            )}
          </button>

          {/* 可选现场照片网格（无图零占位） */}
          {renderGallery()}

          {/* 底行：轻托盘指标路径 + 绿/红柔和分值胶囊 */}
          {indicatorScores.length > 0 && (
            <div className="mt-2 grid gap-1.5">
              {indicatorScores.map(({ indicatorPath, scoreChange }, index) => {
                const matched = activeIndicatorFilterPath.length > 0
                  && matchesTimelineIndicatorPath(indicatorPath, activeIndicatorFilterPath, catalogLevels);
                const hasScore = Number.isFinite(scoreChange) && scoreChange !== 0;

                return (
                  <button
                    key={`${indicatorPath.join('/')}-${index}`}
                    type="button"
                    onClick={() => onSelect(record)}
                    className={`flex w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] py-1 pl-2.5 pr-1.5 text-left transition-opacity active:opacity-75 ${
                      matched
                        ? 'bg-[var(--tm-brand-primary-soft)]'
                        : 'bg-[var(--tm-bg-page)]'
                    } ${focusRingClass}`}
                  >
                    <span className="min-w-0 flex-1 break-words text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] text-[var(--tm-text-tertiary)]">
                      {indicatorPath.map((segment, segIdx) => {
                        const isLeaf = segIdx === indicatorPath.length - 1;
                        return (
                          <React.Fragment key={`${segment}-${segIdx}`}>
                            {segIdx > 0 && <span className="mx-1 opacity-45" aria-hidden="true">/</span>}
                            <span className={isLeaf ? 'font-semibold text-[var(--tm-text-primary)]' : undefined}>
                              {segment}
                            </span>
                          </React.Fragment>
                        );
                      })}
                    </span>
                    {hasScore && (
                      <span
                        className={`tm-numeral inline-flex shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-[13px] font-bold leading-none tabular-nums ${
                          scoreChange > 0
                            ? 'bg-[var(--tm-status-positive-soft)] text-[var(--tm-record-positive-text)]'
                            : 'bg-[var(--tm-status-negative-soft)] text-[var(--tm-record-negative-text)]'
                        }`}
                      >
                        {formatScoreDelta(scoreChange)}
                        <span className="sr-only">分</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export default SharedEvaluationRecordCard;
