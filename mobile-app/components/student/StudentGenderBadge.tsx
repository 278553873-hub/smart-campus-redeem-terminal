import React from 'react';
import type { Student } from '../../types';

interface StudentGenderBadgeProps {
  gender?: Student['gender'];
  decorative?: boolean;
  positionClassName?: string;
}

export function getStudentGenderLabel(gender?: Student['gender']) {
  if (gender === 'male') return '男生';
  if (gender === 'female') return '女生';
  return undefined;
}

export default function StudentGenderBadge({
  gender,
  decorative = false,
  positionClassName = 'bottom-0.5 right-0.5',
}: StudentGenderBadgeProps) {
  const label = getStudentGenderLabel(gender);
  if (!label) return null;

  const isMale = gender === 'male';
  const backgroundClass = isMale
    ? '[background-image:var(--tm-student-card-gender-male-bg)]'
    : '[background-image:var(--tm-student-card-gender-female-bg)]';

  return (
    <span
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      className={`pointer-events-none absolute ${positionClassName} grid h-3.5 w-3.5 place-items-center rounded-full ${backgroundClass}`}
    >
      <svg
        data-gender-icon={gender}
        className="h-2.5 w-2.5 text-white"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {isMale ? (
          <>
            <circle cx="6.1" cy="9.9" r="3.15" />
            <path d="M8.33 7.67 12.7 3.3M9.6 3.3h3.1v3.1" />
          </>
        ) : (
          <>
            <circle cx="8" cy="5.5" r="3.15" />
            <path d="M8 8.65v5M5.95 11.45h4.1" />
          </>
        )}
      </svg>
    </span>
  );
}
