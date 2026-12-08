import StudentAvatarImage from '../student/StudentAvatarImage';
import React, { useEffect, useState } from 'react';
import type { Student } from '../../types';
import type { StudentPerformanceLevel } from '../../domain/studentPerformance';

interface StudentPerformanceAvatarProps {
  student: Student;
  fallbackText: string;
  fallbackClassName: string;
  level: StudentPerformanceLevel;
  compact?: boolean;
  showLevelProgress?: boolean;
}

const RADIUS = 27;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const StudentPerformanceAvatar: React.FC<StudentPerformanceAvatarProps> = ({
  student,
  fallbackText,
  fallbackClassName,
  level,
  compact = false,
  showLevelProgress = true,
}) => {
  const progressPercent = Math.round(level.progress * 100);
  const dashOffset = CIRCUMFERENCE * (1 - level.progress);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [student.avatar]);

  const showAvatarImage = Boolean(student.avatar) && !imageError;

  const containerSizeClass = compact
    ? (showLevelProgress ? 'h-[58px] w-[58px]' : 'h-[50px] w-[50px]')
    : (showLevelProgress ? 'h-[60px] w-[60px]' : 'h-[52px] w-[52px]');

  return (
    <div
      role="img"
      aria-label={showLevelProgress ? `${student.name}头像，下一等级图标进度${progressPercent}%` : `${student.name}头像`}
      className={`relative shrink-0 ${containerSizeClass}`}
    >
      {showLevelProgress && (
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 58 58">
          <circle
            cx="29"
            cy="29"
            r={RADIUS}
            fill="none"
            stroke="var(--tm-student-level-track)"
            strokeWidth="2"
          />
          <circle
            cx="29"
            cy="29"
            r={RADIUS}
            fill="none"
            stroke="var(--tm-student-level-progress)"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            strokeWidth="2"
            className="transition-[stroke-dashoffset] [transition-duration:var(--tm-duration-panel)] ease-out motion-reduce:transition-none"
          />
        </svg>
      )}

      <div className={`absolute ${showLevelProgress ? 'inset-1' : 'inset-0'} overflow-hidden rounded-full ${student.avatar ? '' : fallbackClassName} ${imageError ? fallbackClassName : ''}`}>
        {showAvatarImage ? (
          <StudentAvatarImage
            src={student.avatar}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-base font-semibold">{fallbackText}</span>
        )}
      </div>
    </div>
  );
};

export default StudentPerformanceAvatar;
