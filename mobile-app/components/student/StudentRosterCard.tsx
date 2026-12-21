import React from 'react';
import StudentPetRosterCard, { type StudentRosterPet } from './StudentPetRosterCard';
import { skeletonBlock } from '../ui/MobileSkeletonList';
import { DEMO_STUDENT_BASE_SCORE, getStudentCardTotalScore } from '../../domain/studentCardDisplay';
import { ASSETS } from '../../assets/images';
import type { Student, StudentCardDisplaySettings } from '../../types';
import { CheckIcon, CircleIcon, PlusIcon } from '../Icons';
import StudentPerformanceAvatar from '../student-performance/StudentPerformanceAvatar';
import StudentGenderBadge, { getStudentGenderLabel } from './StudentGenderBadge';
import StudentRosterNumber from './StudentRosterNumber';
import {
  StudentPerformanceValues,
  StudentPerformanceLevelIcons,
  StudentPerformanceLevelScore,
} from '../student-performance/StudentPerformanceMeta';
import {
  getStudentPerformanceLevel,
  type StudentPerformanceSummary,
} from '../../domain/studentPerformance';

interface StudentRosterCardProps {
  pet?: StudentRosterPet;
  student: Student;
  index: number;
  performance: StudentPerformanceSummary;
  levelNetScore?: number;
  displaySettings: StudentCardDisplaySettings;
  showSelection: boolean;
  selected: boolean;
  selectionStatus?: string;
  contextLabel?: string;
  hasPendingTermReport?: boolean;
  shape?: 'default' | 'subtle';
  onClick: () => void;
}

const getAvatarStyle = (index: number) => {
  const avatarTones = [
    ['bg-[var(--tm-tag-jade-soft)]', 'text-[var(--tm-tag-jade-strong)]', 'border-[var(--tm-tag-jade-border)]'],
    ['bg-[var(--tm-tag-orange-soft)]', 'text-[var(--tm-tag-orange-strong)]', 'border-[var(--tm-tag-orange-border)]'],
    ['bg-[var(--tm-tag-red-soft)]', 'text-[var(--tm-tag-red-strong)]', 'border-[var(--tm-tag-red-border)]'],
    ['bg-[var(--tm-tag-gold-soft)]', 'text-[var(--tm-tag-gold-strong)]', 'border-[var(--tm-tag-gold-border)]'],
  ];
  return avatarTones[index % avatarTones.length];
};

export const getStudentRosterCardHeightClass = (displaySettings: StudentCardDisplaySettings, hasContext = false) => {
  const showPerformanceValues = displaySettings.showEvaluation
    && (displaySettings.showPraise || displaySettings.showCriticism);
  const visiblePerformanceRowCount = Number(displaySettings.showLevel) + Number(showPerformanceValues);
  const baseHeightClass = visiblePerformanceRowCount === 2
    ? '[--tm-student-card-base-height:var(--tm-student-card-height-full)]'
    : visiblePerformanceRowCount === 1
      ? '[--tm-student-card-base-height:var(--tm-student-card-height-compact)]'
      : '[--tm-student-card-base-height:var(--tm-student-card-height-minimal)]';

  if (displaySettings.showFullStudentNo) {
    return `${baseHeightClass} min-h-[calc(var(--tm-student-card-base-height)+var(--tm-student-card-identity-height))] self-stretch`;
  }

  const heightClass = hasContext
    ? 'min-h-[calc(var(--tm-student-card-base-height)+18px)]'
    : 'min-h-[var(--tm-student-card-base-height)]';
  return `${baseHeightClass} ${heightClass}`;
};

const StudentRosterCard: React.FC<StudentRosterCardProps> = ({
  student,
  pet,
  index,
  performance,
  levelNetScore,
  displaySettings,
  showSelection,
  selected,
  selectionStatus,
  contextLabel,
  hasPendingTermReport = false,
  onClick,
}) => {
  const [bgClass, textClass, borderClass] = getAvatarStyle(index);
  const fullStudentNo = student.studentNo?.trim();
  const studentNo = fullStudentNo || student.id;
  const shownLevelNetScore = levelNetScore ?? performance.netScore;
  const level = getStudentPerformanceLevel(shownLevelNetScore);
  const shownTotalScore = getStudentCardTotalScore(shownLevelNetScore, displaySettings.levelForm, student.baseScore ?? DEMO_STUDENT_BASE_SCORE);
  const showLevelIcons = displaySettings.showLevel && displaySettings.levelForm === 'icon';
  const showLevelScore = displaySettings.showLevel && (displaySettings.levelForm === 'score' || displaySettings.levelForm === 'scoreWithBase');
  const showPraise = displaySettings.showEvaluation && displaySettings.showPraise;
  const showCriticism = displaySettings.showEvaluation && displaySettings.showCriticism;
  const showPerformanceValues = showPraise || showCriticism;
  const visibleRowCount = 2
    + Number(showLevelIcons || showLevelScore)
    + Number(displaySettings.showFullStudentNo)
    + Number(showPerformanceValues);
  const contentGapClass = showLevelIcons
    ? 'gap-[3px]'
    : visibleRowCount <= 3
      ? 'gap-[5px]'
      : 'gap-[4px]';
  const avatarSlotSizeClass = showLevelIcons ? 'h-[58px] w-[58px]' : 'h-[50px] w-[50px]';
  const heightClass = getStudentRosterCardHeightClass(displaySettings, Boolean(contextLabel));
  const visibleGender = displaySettings.showGender ? student.gender : undefined;
  const accessibilityDetails = [
    `${student.name}，学号${studentNo}`,
    getStudentGenderLabel(visibleGender),
    contextLabel ?? '',
    displaySettings.showLevel ? `总分（${displaySettings.levelForm === 'scoreWithBase' ? '含基础分' : '不含基础分'}）${shownTotalScore}分` : '',
    showPraise
      ? `累计表扬${performance.praiseScore}分`
      : '',
    showCriticism
      ? `累计待改进${performance.criticismScore}分`
      : '',
    hasPendingTermReport ? '期末报告待确认' : '',
    selectionStatus ?? '',
  ].filter(Boolean).join('，');

  if (pet) return <StudentPetRosterCard student={student} pet={pet} showSelection={showSelection} selected={selected} hasPendingTermReport={hasPendingTermReport} onClick={onClick} />;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={showSelection ? selected : undefined}
      aria-label={accessibilityDetails}
      className={`relative flex w-full min-w-0 select-none flex-col items-center overflow-visible rounded-[var(--tm-student-card-radius)] bg-[var(--tm-bg-surface)] py-[var(--tm-space-2)] text-center [box-shadow:var(--tm-shadow-card)] ${heightClass}`}
    >
      {showSelection && (
        <span className={`absolute -right-1 -top-1 z-20 flex h-[18px] w-[18px] items-center justify-center rounded-full animate-in fade-in zoom-in duration-200 ${selected ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground,var(--tm-text-inverse))]' : 'bg-white'}`}>
          {selected
            ? <CheckIcon className="h-3 w-3 [stroke-width:3]" />
            : <CircleIcon className="h-[18px] w-[18px] fill-white text-[var(--tm-border-subtle)]" />}
        </span>
      )}
      {contextLabel && (
        <span {...skeletonBlock(0, 'tag', 0.62, 10)} className="flex h-[18px] w-full shrink-0 items-center justify-center truncate px-1 text-[10px] font-medium leading-[18px] text-[var(--tm-text-tertiary)]">
          {contextLabel}
        </span>
      )}
      <span className={`flex w-full flex-col items-center ${contentGapClass}`}>
        {displaySettings.showFullStudentNo && (
          <span
            {...skeletonBlock(0, 'tag', 0.68, 10)}
            aria-hidden="true"
            className="min-h-[var(--tm-student-card-name-font-size)] w-full shrink-0 px-[var(--tm-space-1)] font-[NumberFont] text-[length:var(--tm-student-card-name-font-size)] leading-none tabular-nums text-[var(--tm-text-secondary)] [overflow-wrap:anywhere]"
          >
            {fullStudentNo}
          </span>
        )}
        {(showLevelIcons || showLevelScore) && (
          <span {...skeletonBlock(0, 'tag', 0.56, 12)} className="flex w-full items-center justify-center">
            {showLevelIcons && <StudentPerformanceLevelIcons level={level} iconSize="student-card" />}
            {showLevelScore && <StudentPerformanceLevelScore netScore={shownTotalScore} />}
          </span>
        )}
        <span
          {...skeletonBlock(0, 'circle', 1, 50)}
          data-skeleton-width-px={50}
          className={`relative flex shrink-0 items-center justify-center ${avatarSlotSizeClass}`}
        >
          <StudentPerformanceAvatar
            compact
            student={{ ...student, avatar: student.avatar || (student.gender === 'female' ? ASSETS.AVATAR.STUDENT_GIRL_DEFAULT : undefined) }}
            fallbackText={student.name.slice(-1)}
            fallbackClassName={`${bgClass} ${textClass} border ${borderClass}`}
            level={level}
            showLevelProgress={showLevelIcons}
          />
          <StudentGenderBadge
            gender={visibleGender}
            decorative
            positionClassName={showLevelIcons ? 'bottom-1.5 right-1.5' : undefined}
          />
          {hasPendingTermReport && !showSelection && (
            <span
              aria-hidden="true"
              data-term-report-pending-dot=""
              className={`tm-pending-breathing-dot tm-pending-breathing-dot--avatar pointer-events-none absolute z-10 ${showLevelIcons ? 'right-1 top-1' : 'right-0 top-0'}`}
            />
          )}
        </span>
        {showPerformanceValues && (
          <span {...skeletonBlock(1, 'tag', 0.72, 12)} className="flex w-full items-center justify-center">
            <StudentPerformanceValues
              summary={performance}
              variant="student-card"
              showPraise={showPraise}
              showCriticism={showCriticism}
            />
          </span>
        )}
        <span {...skeletonBlock(2, 'tag', 0.74, 12)} className="w-full shrink-0 whitespace-normal px-1 text-center text-[length:var(--tm-student-card-name-font-size)] [font-weight:var(--tm-student-card-name-font-weight)] leading-[var(--tm-student-card-identity-height)] text-[var(--tm-text-primary)] [overflow-wrap:anywhere]">
          <span className="mr-1 inline-flex h-[var(--tm-student-card-identity-height)] items-center align-top">
            <StudentRosterNumber studentNo={studentNo} ariaLabel={`学号${studentNo}`} variant="student-card" />
          </span>
          {student.name}
        </span>
      </span>
    </button>
  );
};

interface StudentRosterAddCardProps {
  petView?: boolean;
  displaySettings: StudentCardDisplaySettings;
  onClick: () => void;
  shape?: 'default' | 'subtle';
}

export const StudentRosterAddCard: React.FC<StudentRosterAddCardProps> = ({ displaySettings, onClick, petView = false }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="添加学生"
    className={`flex w-full min-w-0 select-none items-center justify-center rounded-[var(--tm-student-card-radius)] bg-[var(--tm-bg-surface)] text-center [box-shadow:var(--tm-shadow-card)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-brand-primary-soft)] ${petView ? 'min-h-[var(--tm-size-touch)] self-stretch' : getStudentRosterCardHeightClass(displaySettings)}`}
  >
    <span className="flex flex-col items-center justify-center gap-[var(--tm-space-2)]">
      <span {...skeletonBlock(0, 'circle')} aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground,var(--tm-text-inverse))]">
        <PlusIcon className="h-4 w-4 [stroke-width:2.5]" />
      </span>
      <span {...skeletonBlock(2, 'tag', 0.72, 12)} className="text-[length:var(--tm-font-size-compact)] font-medium leading-4 text-[var(--tm-text-primary)]">
        添加学生
      </span>
    </span>
  </button>
);

export default StudentRosterCard;
