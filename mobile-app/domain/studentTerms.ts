import type { MobileTermWheelOption } from '../components/ui/mobileTermWheelModel';

export interface StudentTermOption {
  value: string;
  label: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
  /** 学年起止起始年份（如 2026 表示 2026-2027学年）。 */
  schoolYear?: number;
  /** 学期半期（上学期 fall / 下学期 spring）。 */
  semester?: 'fall' | 'spring';
}

const schoolDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});

export const getSchoolDate = (date: Date) => schoolDate.format(date);

export function getStudentTermForDate(date: string): StudentTermOption {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const schoolYear = month >= 9 ? year : year - 1;
  const isFall = month >= 9 || month <= 2;
  const nextYear = schoolYear + 1;
  return {
    value: `${schoolYear}-${isFall ? 'fall' : 'spring'}`,
    label: `${schoolYear}-${nextYear}学年 ${isFall ? '上学期' : '下学期'}`,
    startDate: isFall ? `${schoolYear}-09-01` : `${nextYear}-03-01`,
    endDate: isFall ? new Date(Date.UTC(nextYear, 2, 0)).toISOString().slice(0, 10) : `${nextYear}-08-31`,
    schoolYear,
    semester: isFall ? 'fall' : 'spring',
  };
}

export function getStudentTermOptions(today: string, count = 3): StudentTermOption[] {
  const safeCount = Math.max(1, Math.floor(count));
  const current = getStudentTermForDate(today);
  const previous = (term: StudentTermOption) => (
    getStudentTermForDate(new Date(Date.parse(term.startDate) - 86_400_000).toISOString().slice(0, 10))
  );
  const terms: StudentTermOption[] = [{ ...current, isCurrent: true }];
  while (terms.length < safeCount) {
    terms.push(previous(terms[terms.length - 1]));
  }
  return terms;
}

/** 将学生学期定义转换为双列滚轮所需的学年 / 上下学期结构，兼容未显式传入 schoolYear 的自定义学期项。 */
export function toStudentTermWheelOption(option: StudentTermOption): MobileTermWheelOption {
  const yearRangeMatch = option.label.match(/(\d{4}-\d{4})/);
  const fallbackSchoolYear = option.schoolYear
    ?? (yearRangeMatch ? Number(yearRangeMatch[1].slice(0, 4)) : getStudentTermForDate(option.startDate).schoolYear!);
  const schoolYearKey = yearRangeMatch?.[1] ?? `${fallbackSchoolYear}-${fallbackSchoolYear + 1}`;
  const schoolYearLabel = `${schoolYearKey}学年`;

  const semester: 'fall' | 'spring' = option.semester
    ?? (option.value.endsWith('-spring') || option.label.includes('下学期') || option.label.includes('第二学期')
      ? 'spring'
      : 'fall');
  const semesterLabelMatch = option.label.match(/(上学期|下学期|第一学期|第二学期)/);
  const semesterLabel = semesterLabelMatch?.[1] ?? (semester === 'fall' ? '上学期' : '下学期');

  return {
    value: option.value,
    schoolYearKey,
    schoolYearLabel,
    semesterKey: semester,
    semesterLabel,
    sortKey: option.startDate,
  };
}

/** 学生详情与成长报告演示可选学期：覆盖近 4 个学年共 7 个学期（2023-2024上学期 至 2026-2027上学期）。 */
export const STUDENT_TERM_OPTIONS = getStudentTermOptions('2026-09-01', 7);
export const CURRENT_STUDENT_TERM = STUDENT_TERM_OPTIONS[0];

/**
 * 期末报告「数据统计」与「期末报告管理」可选学期：
 * 仅从本功能上线所在学期开始展示，不展示上线前的历史学期（后续随新学期推进自然累积往期可查；
 * 学生个人详情页仍沿用 STUDENT_TERM_OPTIONS，不影响老师与家长回看历史报告内容）。
 */
export const TERM_REPORT_STATS_TERM_OPTIONS: StudentTermOption[] = [CURRENT_STUDENT_TERM];
