import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { ASSETS } from '../../assets/images';
import reportInitialImagingPorcelain from '../../assets/resources/student-detail/report-initial-imaging-porcelain.png';
import reportMonthlyPorcelain from '../../assets/resources/student-detail/report-monthly-porcelain.png';
import reportTermPorcelain from '../../assets/resources/student-detail/report-term-porcelain.png';
import {
    STUDENT_INITIAL_IMAGING_REPORT,
    isInitialImagingReportInPeriod,
} from '../../data/studentInitialImagingReport';
import {
    DEFAULT_TERM_REPORT_GENERATED_AT,
    isTermReportPendingConfirmation,
    TERM_REPORT_ID,
    type ReportVisibilityBadgeTone,
} from '../../domain/studentReportVisibility';
import {
    formatMonthlyReportTitle,
    formatStudentReportDisplayTitle,
} from '../../domain/studentReportNaming';
import type { StudentTermOption } from '../../domain/studentTerms';
import {
    loadStudentReportVisibility,
    subscribeStudentReportVisibility,
} from '../../services/studentReportVisibilityStore';
import type { GrowthReportItem } from '../../types';
import MobileEmptyState from '../ui/MobileEmptyState';
import StudentTermSelector from './StudentTermSelector';
import './StudentGrowthReportSection.css';

interface StudentGrowthReportSectionProps {
    spaceId?: string;
    studentId?: string;
    selectedTerm: string;
    selectedTermOption: StudentTermOption;
    termOptions: StudentTermOption[];
    onSelectedTermChange: (value: string) => void;
    growthReports: readonly GrowthReportItem[];
    termReportGeneratedAt?: string;
    onViewTermReport?: () => void;
    onViewInitialImagingReport?: () => void;
    onViewGrowthReport?: (report: GrowthReportItem) => void;
    /** 是否展示教师端推送确认/家长已读等状态徽标（家长端自身查看列表时传 false） */
    showVisibilityBadge?: boolean;
    /** 透传给学期选择底部抽屉的主题令牌 */
    pickerThemeVariables?: React.CSSProperties;
}

type ReportCardKind = 'term' | 'monthly' | 'imaging';

interface GrowthReportCardEntry {
    id: string;
    title: string;
    generatedDateLabel: string;
    kind: ReportCardKind;
    iconSrc: string;
    visibilityBadgeLabel?: string;
    visibilityBadgeTone?: ReportVisibilityBadgeTone;
    onOpen?: () => void;
}

const formatGeneratedDateZh = (value: string): string => {
    const fullMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (fullMatch) {
        return `${fullMatch[1]}年${Number(fullMatch[2])}月${Number(fullMatch[3])}日 生成`;
    }
    const monthMatch = value.match(/^(\d{4})-(\d{2})$/);
    if (monthMatch) {
        const year = Number(monthMatch[1]);
        const month = Number(monthMatch[2]);
        const nextYear = month === 12 ? year + 1 : year;
        const nextMonth = month === 12 ? 1 : month + 1;
        return `${nextYear}年${nextMonth}月1日 生成`;
    }
    return `${value} 生成`;
};

const StudentGrowthReportSection: React.FC<StudentGrowthReportSectionProps> = ({
    spaceId = 'default',
    studentId = 'default',
    selectedTerm,
    selectedTermOption,
    termOptions,
    onSelectedTermChange,
    growthReports,
    termReportGeneratedAt = DEFAULT_TERM_REPORT_GENERATED_AT,
    onViewTermReport,
    onViewInitialImagingReport,
    onViewGrowthReport,
    showVisibilityBadge = true,
    pickerThemeVariables,
}) => {
    const [visibilityVersion, setVisibilityVersion] = useState(0);

    useEffect(() => subscribeStudentReportVisibility(() => {
        setVisibilityVersion(current => current + 1);
    }), []);

    const entries = useMemo<GrowthReportCardEntry[]>(() => {
        const list: GrowthReportCardEntry[] = [];

        if (selectedTermOption.isCurrent && onViewTermReport) {
            const isPendingConfirm = showVisibilityBadge && isTermReportPendingConfirmation(
                loadStudentReportVisibility({
                    spaceId,
                    studentId,
                    reportId: TERM_REPORT_ID,
                    kind: 'term',
                    generatedAt: termReportGeneratedAt,
                }),
            );

            list.push({
                id: TERM_REPORT_ID,
                title: formatStudentReportDisplayTitle('term'),
                generatedDateLabel: formatGeneratedDateZh(termReportGeneratedAt),
                kind: 'term',
                iconSrc: reportTermPorcelain,
                visibilityBadgeLabel: isPendingConfirm ? '待确认' : undefined,
                visibilityBadgeTone: isPendingConfirm ? 'pending' : undefined,
                onOpen: onViewTermReport,
            });
        }

        const monthlyReports = growthReports
            .filter(report => (
                report.date.slice(0, 7) >= selectedTermOption.startDate.slice(0, 7)
                && report.date.slice(0, 7) <= selectedTermOption.endDate.slice(0, 7)
            ))
            .sort((left, right) => right.date.localeCompare(left.date));

        for (const report of monthlyReports) {
            const reportId = `monthly-${report.id}`;
            const generatedAt = report.generatedAt ?? report.date;
            list.push({
                id: reportId,
                title: formatMonthlyReportTitle({ title: report.title, date: report.date }),
                generatedDateLabel: formatGeneratedDateZh(generatedAt),
                kind: 'monthly',
                iconSrc: reportMonthlyPorcelain,
                onOpen: () => {
                    if (onViewGrowthReport) onViewGrowthReport(report);
                    else onViewTermReport?.();
                },
            });
        }

        if (
            onViewInitialImagingReport
            && isInitialImagingReportInPeriod(selectedTermOption.startDate, selectedTermOption.endDate)
        ) {
            list.push({
                id: STUDENT_INITIAL_IMAGING_REPORT.id,
                title: formatStudentReportDisplayTitle('imaging'),
                generatedDateLabel: formatGeneratedDateZh(STUDENT_INITIAL_IMAGING_REPORT.date),
                kind: 'imaging',
                iconSrc: reportInitialImagingPorcelain,
                onOpen: onViewInitialImagingReport,
            });
        }

        return list;
    }, [
        growthReports,
        onViewGrowthReport,
        onViewInitialImagingReport,
        onViewTermReport,
        selectedTermOption.endDate,
        selectedTermOption.isCurrent,
        selectedTermOption.startDate,
        showVisibilityBadge,
        spaceId,
        studentId,
        termReportGeneratedAt,
        visibilityVersion,
    ]);

    const totalCount = entries.length;

    return (
        <div className="student-growth-report" data-student-growth-report="">
            <div className="student-growth-report-toolbar">
                <StudentTermSelector
                    variant="sunlit-bar"
                    value={selectedTerm}
                    options={termOptions}
                    onChange={onSelectedTermChange}
                    ariaLabel="选择成长报告学期"
                    pickerThemeVariables={pickerThemeVariables}
                    trailingMeta={totalCount > 0 ? (
                        <span>
                            共 <span className="tm-numeral font-semibold text-[var(--tm-text-primary)]">{totalCount}</span> 份
                        </span>
                    ) : undefined}
                />
            </div>

            {totalCount === 0 ? (
                <MobileEmptyState
                    imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
                    title={selectedTermOption.isCurrent ? '本学期暂无成长报告' : '该学期暂无成长报告'}
                    className="student-growth-report-empty"
                />
            ) : (
                <ul role="list" className="student-growth-report-list">
                    {entries.map(entry => (
                        <li key={entry.id}>
                            <button
                                type="button"
                                onClick={entry.onOpen}
                                className="student-growth-report-card"
                                data-report-kind={entry.kind}
                            >
                                <img
                                    src={entry.iconSrc}
                                    alt=""
                                    width={44}
                                    height={44}
                                    aria-hidden="true"
                                    className="student-growth-report-card__art"
                                    data-report-kind={entry.kind}
                                />
                                <span className="student-growth-report-card__body">
                                    <span className="student-growth-report-card__title-row">
                                        <span className="student-growth-report-card__title">{entry.title}</span>
                                        {entry.visibilityBadgeLabel && entry.visibilityBadgeTone === 'pending' && (
                                            <span
                                                className="student-growth-report-card__badge"
                                                data-visibility-tone="pending"
                                            >
                                                <span className="tm-pending-static-dot tm-pending-static-dot--sm" aria-hidden="true" />
                                                <span>{entry.visibilityBadgeLabel}</span>
                                            </span>
                                        )}
                                    </span>
                                    <span className="student-growth-report-card__meta">
                                        <span className="student-growth-report-card__date tm-numeral">
                                            {entry.generatedDateLabel}
                                        </span>
                                        {entry.visibilityBadgeLabel && entry.visibilityBadgeTone !== 'pending' && (
                                            <span
                                                className="student-growth-report-card__badge"
                                                data-visibility-tone={entry.visibilityBadgeTone}
                                            >
                                                <span>{entry.visibilityBadgeLabel}</span>
                                            </span>
                                        )}
                                    </span>
                                </span>
                                <ChevronRight
                                    className="student-growth-report-card__arrow"
                                    size={16}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default StudentGrowthReportSection;
