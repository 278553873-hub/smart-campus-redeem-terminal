import React, { useMemo } from 'react';
import { teacherBrandCssVariables } from '../../styles/teacherMobileTokens';
import MobileWheelPicker, { type MobileWheelColumn } from './MobileWheelPicker';
import {
  buildTermWheelGroups,
  resolveSelectedTermWheelOption,
  resolveTermForSchoolYearChange,
  type MobileTermWheelOption,
} from './mobileTermWheelModel';

export type { MobileTermWheelOption } from './mobileTermWheelModel';

interface MobileTermWheelProps {
  value: string;
  terms: ReadonlyArray<MobileTermWheelOption>;
  onSelect: (value: string) => void;
  onSettlingChange?: (settling: boolean) => void;
  yearAriaLabel?: string;
  semesterAriaLabel?: string;
  emptyText?: string;
}

/**
 * 通用双列学期滚轮选择器（左列学年 · 右列上/下学期）：
 * - 按时间升序排列（旧学年在上、新学年在下），复用底层 MobileWheelPicker 吸附、渐隐与键盘无障碍能力；
 * - 左列占 60%、右列占 40%，左列切换学年时自动防选空联动右列可用学期。
 */
export default function MobileTermWheel({
  value,
  terms,
  onSelect,
  onSettlingChange,
  yearAriaLabel = '学年',
  semesterAriaLabel = '学期',
  emptyText = '暂无可选学期',
}: MobileTermWheelProps) {
  const groups = useMemo(() => buildTermWheelGroups(terms), [terms]);
  const selected = useMemo(
    () => resolveSelectedTermWheelOption(groups, value),
    [groups, value],
  );

  if (!groups.length || !selected) {
    return (
      <p role="status" className="px-[var(--tm-sheet-inline)] py-6 text-center text-[var(--tm-text-secondary)]">
        {emptyText}
      </p>
    );
  }

  const activeGroup = groups.find(group => group.key === selected.schoolYearKey) ?? groups[groups.length - 1];

  const columns: MobileWheelColumn[] = [
    {
      key: 'term-school-year',
      ariaLabel: yearAriaLabel,
      value: activeGroup.key,
      widthWeight: 1.5,
      options: groups.map(group => ({ value: group.key, label: group.label })),
      onChange: nextSchoolYearKey => {
        const nextTerm = resolveTermForSchoolYearChange(groups, selected, nextSchoolYearKey);
        if (nextTerm) onSelect(nextTerm.value);
      },
    },
    {
      key: 'term-semester',
      ariaLabel: semesterAriaLabel,
      value: selected.value,
      widthWeight: 1,
      options: activeGroup.terms.map(term => ({ value: term.value, label: term.semesterLabel })),
      onChange: onSelect,
    },
  ];

  return (
    <div className="px-[var(--tm-space-1)] [--tm-wheel-radius:var(--tm-date-control-radius)]">
      <MobileWheelPicker
        columns={columns}
        emphasis="subtle"
        itemHeight={Number.parseFloat(teacherBrandCssVariables['--tm-date-row-height'])}
        fadeEdges="gradual"
        onSettlingChange={onSettlingChange}
      />
    </div>
  );
}
