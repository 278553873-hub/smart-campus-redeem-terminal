import React from 'react';
import type { StudentCardDisplaySettings } from '../../types';
import { skeletonBlock } from '../ui/MobileSkeletonList';
import { getStudentRosterCardHeightClass } from './StudentRosterCard';
import './studentPetRosterCard.css';

interface StudentRosterLoadingCardsProps {
  displaySettings: StudentCardDisplaySettings;
  petView?: boolean;
  /** 默认 16 张占位卡，常规手机 4 列 × 4 行铺满首屏。 */
  count?: number;
}

/** 首次进入学生列表且后端尚未返回数据时的首屏骨架占位卡；高度与真实花名册卡片共用同一套规则。 */
const StudentRosterLoadingCards: React.FC<StudentRosterLoadingCardsProps> = ({
  displaySettings,
  petView = false,
  count = 16,
}) => {
  const showLevelIcons = displaySettings.showLevel && displaySettings.levelForm === 'icon';
  const showLevelScore = displaySettings.showLevel && (displaySettings.levelForm === 'score' || displaySettings.levelForm === 'scoreWithBase');
  const showPerformanceValues = displaySettings.showEvaluation
    && (displaySettings.showPraise || displaySettings.showCriticism);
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
  const heightClass = getStudentRosterCardHeightClass(displaySettings);

  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        petView ? (
          <div key={index} className="tm-student-pet-card" aria-hidden="true">
            <span {...skeletonBlock(0, 'tag', 0.82, 12)} className="tm-student-pet-card__identity" />
            <span {...skeletonBlock(1, 'rect', 0.84)} className="tm-student-pet-card__artwork" />
            <span className="tm-student-pet-card__progress">
              <span {...skeletonBlock(2, 'tag', 0.88, 10)} className="block h-4 w-full" />
              <span {...skeletonBlock(2, 'tag', 1, 6)} className="block h-[var(--tm-student-pet-progress-height)] w-full" />
            </span>
          </div>
        ) : (
          <div
            key={index}
            aria-hidden="true"
            className={`relative flex w-full min-w-0 flex-col items-center rounded-[var(--tm-student-card-radius)] bg-[var(--tm-bg-surface)] py-[var(--tm-space-2)] text-center [box-shadow:var(--tm-shadow-card)] ${heightClass}`}
          >
            <span className={`flex w-full flex-col items-center ${contentGapClass}`}>
              {displaySettings.showFullStudentNo && (
                <span
                  {...skeletonBlock(0, 'tag', 0.68, 10)}
                  className="block h-[var(--tm-student-card-name-font-size)] w-full"
                />
              )}
              {(showLevelIcons || showLevelScore) && (
                <span
                  {...skeletonBlock(0, 'tag', 0.56, 12)}
                  className="block h-[var(--tm-student-card-level-row-height)] w-full"
                />
              )}
              <span
                {...skeletonBlock(0, 'circle', 1, 50)}
                data-skeleton-width-px={50}
                className={`block shrink-0 ${avatarSlotSizeClass}`}
              />
              {showPerformanceValues && (
                <span
                  {...skeletonBlock(1, 'tag', 0.72, 12)}
                  className="block h-[var(--tm-student-card-count-height)] w-full"
                />
              )}
              <span
                {...skeletonBlock(2, 'tag', 0.74, 12)}
                className="block h-[var(--tm-student-card-identity-height)] w-full px-1"
              />
            </span>
          </div>
        )
      ))}
    </>
  );
};

export default StudentRosterLoadingCards;
