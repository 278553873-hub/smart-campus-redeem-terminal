import StudentAvatarImage from '../../mobile-app/components/student/StudentAvatarImage';
import React from 'react';
import { Check } from 'lucide-react';
import type { ClassroomDisplayConfig } from '../../shared/classroomDisplay';
import ClassroomRosterBadge from './ClassroomRosterBadge';
import type { ClassroomStudentCardStudent } from './ClassroomStudentCard';

/**
 * 课堂大屏简化版学生卡片：头像、班内号与姓名，用于分组选人等需要压缩排布的场景。
 */
interface ClassroomStudentSelectCardProps {
  student: ClassroomStudentCardStudent;
  selected: boolean;
  onClick: () => void;
  layout: ClassroomDisplayConfig['memberSelect'];
}

const ClassroomStudentSelectCard: React.FC<ClassroomStudentSelectCardProps> = ({ student, selected, onClick, layout }) => {
  const indicatorSize = Math.max(20, Math.round(layout.studentNoFontSize * 1.9));
  const checkIconSize = Math.max(12, Math.round(layout.studentNoFontSize * 0.85));

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${student.name}，学号${student.studentNo}`}
      onClick={onClick}
      className={`relative flex min-h-[96px] min-w-0 flex-col items-center justify-center gap-2 rounded-lg border-2 px-2 py-2 text-center shadow-[0_6px_18px_rgba(50,85,120,0.07)] transition-[transform,border-color,background-color,box-shadow] active:scale-95 ${selected ? 'z-10 border-blue-500 bg-blue-50 shadow-md' : 'border-slate-100 bg-white hover:border-blue-300 hover:shadow-[0_10px_24px_rgba(50,85,120,0.12)]'}`}
      style={{ minHeight: layout.minHeight, gap: layout.gap }}
    >
      <span
        className={`absolute right-0 top-0 z-20 flex items-center justify-center rounded-md border shadow-sm transition-all ${selected ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-200 bg-white/90 text-slate-300'}`}
        style={{ width: indicatorSize, height: indicatorSize }}
        aria-hidden="true"
      >
        <Check size={checkIconSize} strokeWidth={3} />
      </span>
      <StudentAvatarImage src={student.avatar} alt="" className="h-12 w-12 shrink-0 rounded-full bg-slate-100 object-cover" style={{ width: layout.avatarSize, height: layout.avatarSize }} decoding="async" />
      <span className="flex w-full min-w-0 items-center justify-center gap-1" style={{ minHeight: Math.max(22, layout.nameFontSize + 6) }}>
        <ClassroomRosterBadge studentNo={student.studentNo} fontSize={layout.studentNoFontSize} lineHeight={16} variant="select" ariaHidden />
        <span className="min-w-0 truncate text-xs font-semibold leading-snug text-slate-700" style={{ fontSize: layout.nameFontSize }}>{student.name}</span>
      </span>
    </button>
  );
};

export default ClassroomStudentSelectCard;
