import type { StudentReportKind } from './studentReportVisibility';

function sanitizeFileSegment(value: string, fallback: string): string {
  return value.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || fallback;
}

/**
 * 将日期字符串规范化为 YYYY-MM-DD（支持 YYYY-MM-DD / YYYY年M月D日）。
 */
export function normalizeReportExportDate(dateStr?: string): string {
  if (!dateStr) return '';
  const isoMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const zhMatch = dateStr.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (zhMatch) {
    return `${zhMatch[1]}-${zhMatch[2].padStart(2, '0')}-${zhMatch[3].padStart(2, '0')}`;
  }
  return '';
}

/**
 * 统一月度报告名称：月度报告（YYYY年M月）
 */
export function formatMonthlyReportTitle(source: { title?: string; date?: string }): string {
  const fromDate = source.date?.match(/^(\d{4})-(\d{1,2})/);
  if (fromDate) {
    return `月度报告（${fromDate[1]}年${Number(fromDate[2])}月）`;
  }
  const fromTitle = source.title?.match(/(\d{4})年(\d{1,2})月/);
  if (fromTitle) {
    return `月度报告（${fromTitle[1]}年${Number(fromTitle[2])}月）`;
  }
  return '月度报告';
}

/**
 * 统一学生报告显示名称：
 * - imaging: 初成像
 * - monthly: 月度报告（YYYY年M月）
 * - term: 期末报告
 */
export function formatStudentReportDisplayTitle(
  kind: StudentReportKind,
  options?: { title?: string; date?: string },
): string {
  if (kind === 'imaging') return '初成像';
  if (kind === 'monthly') return formatMonthlyReportTitle(options ?? {});
  return '期末报告';
}

/**
 * 统一学生报告导出文件名（不含扩展名）：
 * - 月度报告：张三_月度报告（2026年12月）（不带生成日期）
 * - 期末报告：张三_期末报告_2026-12-30（带生成日期）
 * - 初成像或其他报告：张三_初成像_2026-10-30（带生成日期）
 */
export function buildStudentReportExportFileName(params: {
  studentName: string;
  reportTitle: string;
  kind?: StudentReportKind;
  generatedDate?: string;
}): string {
  const safeStudent = sanitizeFileSegment(params.studentName, '学生');
  const safeTitle = sanitizeFileSegment(params.reportTitle, '报告');
  if (params.kind === 'monthly') {
    return `${safeStudent}_${safeTitle}`;
  }
  const normalizedDate = normalizeReportExportDate(params.generatedDate);
  return normalizedDate
    ? `${safeStudent}_${safeTitle}_${normalizedDate}`
    : `${safeStudent}_${safeTitle}`;
}
