export interface MobileTermWheelOption {
  /** 唯一学期标识，如 '2026-fall' */
  value: string;
  /** 学年分组键（用于升序排列与跨学年联动比较），如 '2026-2027' */
  schoolYearKey: string;
  /** 左列学年展示文案，如 '2026-2027学年' */
  schoolYearLabel: string;
  /** 半期标识（跨学年滑动时优先保留相同半期），如 'fall' | 'spring' */
  semesterKey: string;
  /** 右列学期展示文案，如 '上学期' | '下学期' */
  semesterLabel: string;
  /** 排序键（建议传入起止日期如 '2026-09-01'），按时间先后升序排列 */
  sortKey?: string;
}

export interface MobileTermSchoolYearGroup {
  key: string;
  label: string;
  terms: MobileTermWheelOption[];
}

const getOptionSortKey = (option: MobileTermWheelOption) => (
  option.sortKey ?? `${option.schoolYearKey}-${option.semesterKey}`
);

/**
 * 将平铺学期列表去重、按时间先后升序排列，并按学年分组（旧学年在上、新学年在下；同校年内上学期在上、下学期在下）。
 */
export function buildTermWheelGroups(
  options: ReadonlyArray<MobileTermWheelOption>,
): MobileTermSchoolYearGroup[] {
  const uniqueByValue = new Map<string, MobileTermWheelOption>();
  for (const option of options) {
    if (!uniqueByValue.has(option.value)) {
      uniqueByValue.set(option.value, option);
    }
  }
  const ordered = [...uniqueByValue.values()].sort((left, right) => (
    getOptionSortKey(left).localeCompare(getOptionSortKey(right))
  ));

  const groups: MobileTermSchoolYearGroup[] = [];
  const groupByYear = new Map<string, MobileTermSchoolYearGroup>();
  for (const option of ordered) {
    let group = groupByYear.get(option.schoolYearKey);
    if (!group) {
      group = { key: option.schoolYearKey, label: option.schoolYearLabel, terms: [] };
      groupByYear.set(option.schoolYearKey, group);
      groups.push(group);
    }
    group.terms.push(option);
  }
  return groups;
}

/** 解析当前高亮学期；若传入值不在可选范围内，回落到最新可用学期。 */
export function resolveSelectedTermWheelOption(
  groups: ReadonlyArray<MobileTermSchoolYearGroup>,
  value: string,
): MobileTermWheelOption | undefined {
  for (const group of groups) {
    const matched = group.terms.find(term => term.value === value);
    if (matched) return matched;
  }
  const latestGroup = groups[groups.length - 1];
  return latestGroup?.terms[latestGroup.terms.length - 1];
}

/**
 * 左列切换学年时的右列自动联动：
 * 1. 目标学年存在相同半期（如原本选“下学期”，目标学年也有“下学期”）时保持半期不变；
 * 2. 若目标学年仅有单学期（如本学年只有“上学期”或最早学年只有“下学期”），按滑动方向回落到最相邻的可用学期。
 */
export function resolveTermForSchoolYearChange(
  groups: ReadonlyArray<MobileTermSchoolYearGroup>,
  currentTerm: MobileTermWheelOption,
  nextSchoolYearKey: string,
): MobileTermWheelOption | undefined {
  const targetGroup = groups.find(group => group.key === nextSchoolYearKey);
  if (!targetGroup || targetGroup.terms.length === 0) return undefined;

  const sameSemester = targetGroup.terms.find(term => term.semesterKey === currentTerm.semesterKey);
  if (sameSemester) return sameSemester;

  return nextSchoolYearKey > currentTerm.schoolYearKey
    ? targetGroup.terms[0]
    : targetGroup.terms[targetGroup.terms.length - 1];
}
