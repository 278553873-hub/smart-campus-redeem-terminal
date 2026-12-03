import StudentDetailOverview from '../components/student-detail/StudentDetailOverview';
import StudentDetailGrowthChart from '../components/student-detail/StudentDetailGrowthChart';
import StudentDetailTimeline from '../components/student-detail/StudentDetailTimeline';
import type { MedalSummary, StudentMedalTerm } from '../domain/medal';
import { getStudentDetailScores, getStudentIndicatorScores } from '../domain/studentDetailGrowth';
import { CURRENT_STUDENT_TERM, STUDENT_TERM_OPTIONS } from '../domain/studentTerms';
import { teacherIndicatorCatalogs } from '../data/teacherIndicatorCatalog';
import {
    studentDetailYellowVariables,
    teacherMobileYellowSheetVariables,
} from '../styles/teacherMobileYellowTheme';
import '../styles/teacherMobileGoldHeader.css';
import './DashboardView.css';
import '../components/student-detail/StudentDetailYellowTheme.css';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Student, ScoreItem, GrowthReportItem, CampusCoinDetail, ClassInfo } from '../types';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import {
    ChevronDownIcon, ChevronRightIcon,
    GrowthIcon
} from '../components/Icons';
import { BadgeCheck, Check, ChevronDown, ChevronLeft, ClipboardList, FileText, Pencil, X } from 'lucide-react';
import { MOCK_BEHAVIOR_RECORDS } from '../constants';
import type { StudentCollectionHistoryItem } from '../../shared/questionnaireStore';
import StudentCollectionHistoryTab from './student-collection/StudentCollectionHistoryTab';
import StudentTermSelector from '../components/student-detail/StudentTermSelector';
import { STUDENT_INITIAL_IMAGING_REPORT, isInitialImagingReportInPeriod } from '../data/studentInitialImagingReport';
import { type StudentEvaluationRecord } from './StudentEvaluationRecordsView';
import {
    EvaluationOriginalRecordSection,
    EvaluationRecordDetailContent,
} from './student-evaluation/EvaluationRecordDetailView';
import EvaluationRecordEditForm, {
    useEvaluationRecordEditDraft,
} from './student-evaluation/EvaluationRecordEditForm';
import {
    buildUpdatedStudentEvaluationRecord,
    type StudentEvaluationRecordUpdate,
} from './student-evaluation/types';
import { getTodayChinaDate } from '../components/student-detail/studentDetailTimelineFilter';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileConfirmSheet from '../components/ui/MobileConfirmSheet';

interface DashboardViewProps {
    student: Student;
    classInfo?: ClassInfo;
    currentSpace: TeacherSpaceOption;
    scores: ScoreItem[];
    growthReports: GrowthReportItem[];
    medals?: MedalSummary[];
    medalTerms?: readonly StudentMedalTerm[];
    initialTerm?: string;
    onSelectedTermChange?: (termValue: string) => void;
    archiveCount?: number;
    onViewTermReport?: () => void; // New optional prop
    onViewInitialImagingReport?: () => void;
    onBack: () => void;
    onEditBasicInfo: () => void;
    onUpdateStudentStatus: (student: Student, status: Student['status']) => void;
    onViewCampusCoins: () => void;
    onViewMedals: () => void;
    campusCoinDetail: CampusCoinDetail;
    collectionHistory: StudentCollectionHistoryItem[];
    evaluationRecords: StudentEvaluationRecord[];
    currentTeacherId: string;
    currentTeacherName: string;
    canEditOtherTeachersEvaluationRecords: boolean;
    onDeleteEvaluationRecord?: (recordId: string) => void;
    onUpdateEvaluationRecord: (record: StudentEvaluationRecord) => void;
    onViewCollectionRecord: (item: StudentCollectionHistoryItem) => void;
    onOpenStudentArchive: () => void;
    initialSection?: 'evaluation' | 'report' | 'collection';
}

const SHOW_OVERVIEW_TERM_SELECTOR = false;

interface InlineEvaluationEditorProps {
    record: StudentEvaluationRecord;
    isEditingOthersRecord: boolean;
    termStartDate: string;
    termEndDate: string;
    submitRef: React.MutableRefObject<(() => void) | null>;
    onSave: (update: StudentEvaluationRecordUpdate) => void;
}

const InlineEvaluationEditor: React.FC<InlineEvaluationEditorProps> = ({
    record,
    isEditingOthersRecord,
    termStartDate,
    termEndDate,
    submitRef,
    onSave,
}) => {
    const draft = useEvaluationRecordEditDraft({
        record,
        isEditingOthersRecord,
        termStartDate,
        termEndDate,
        onSave,
    });
    submitRef.current = draft.submit;
    useEffect(() => () => {
        submitRef.current = null;
    }, [submitRef]);
    const timeMatch = record.timestamp?.match(/\b(\d{2}:\d{2})/);

    return (
        <EvaluationRecordEditForm
            draft={draft}
            timeLabel={timeMatch?.[1]}
            isEditingOthersRecord={isEditingOthersRecord}
            termStartDate={termStartDate}
            termEndDate={termEndDate}
            originalReference={<EvaluationOriginalRecordSection record={record} compact />}
        />
    );
};

const TERM_SCORE_OFFSETS: Record<string, Record<string, number>> = {
    '2026-fall': {},
    '2025-spring': { moral: -4, intellectual: 3, physical: 5, aesthetic: -2, labor: 6 },
    '2025-fall': { moral: -8, intellectual: -2, physical: 2, aesthetic: 4, labor: -3 },
};

type StudentDetailSection = 'overview' | 'report' | 'collection';

const StudentDetailHeader = ({ title, onBack, titleRef }: {
    title: string;
    onBack: () => void;
    titleRef: React.Ref<HTMLHeadingElement>;
}) => (
    <header className="student-detail-header shrink-0 bg-[var(--tm-page-plain-header-bg)] pt-[var(--mini-program-status-bar-height,0px)]">
        <div className="relative flex h-[var(--tm-size-touch)] items-center pl-[var(--tm-space-4)] [padding-right:max(var(--tm-space-4),var(--mini-program-capsule-right-inset,0px))]">
            <button
                type="button"
                onClick={onBack}
                aria-label="返回"
                className="-ml-[var(--tm-space-2)] flex h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors active:bg-[var(--tm-bg-surface-soft)]"
            >
                <ChevronLeft className="h-5 w-5" />
            </button>
            <h1 className="pointer-events-none absolute inset-x-[calc(var(--tm-size-touch)+var(--tm-space-4))] truncate text-center text-[length:var(--tm-font-size-section-title)] font-semibold text-[var(--tm-text-primary)]" ref={titleRef} tabIndex={-1}>
                {title}
            </h1>
        </div>
    </header>
);

const DashboardView: React.FC<DashboardViewProps> = ({
    student,
    classInfo,
    currentSpace,
    scores,
    growthReports,
    medals = [],
    medalTerms,
    initialTerm,
    onSelectedTermChange,
    archiveCount = 0,
    onViewTermReport,
    onViewInitialImagingReport,
    onBack,
    onEditBasicInfo,
    onUpdateStudentStatus,
    onViewCampusCoins,
    onViewMedals,
    campusCoinDetail,
    collectionHistory,
    evaluationRecords,
    currentTeacherId,
    currentTeacherName,
    canEditOtherTeachersEvaluationRecords,
    onUpdateEvaluationRecord,
    onDeleteEvaluationRecord,
    onViewCollectionRecord,
    onOpenStudentArchive,
    initialSection = 'evaluation',
}) => {
    const [section, setSection] = useState<StudentDetailSection>(
        initialSection === 'evaluation' ? 'overview' : initialSection,
    );
    const [selectedTerm, setSelectedTerm] = useState(initialTerm ?? CURRENT_STUDENT_TERM.value);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const focusSectionTitle = useRef(false);

    useEffect(() => {
        onSelectedTermChange?.(selectedTerm);
    }, [onSelectedTermChange, selectedTerm]);

    useEffect(() => {
        if (!focusSectionTitle.current) return;
        focusSectionTitle.current = false;
        titleRef.current?.focus({ preventScroll: true });
    }, [section]);

    const openSection = (nextSection: StudentDetailSection) => {
        focusSectionTitle.current = true;
        setSection(nextSection);
    };

    // UI States
    const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
    const [activeEvaluationRecordId, setActiveEvaluationRecordId] = useState<string | null>(null);
    const [showEvaluationRecordEditor, setShowEvaluationRecordEditor] = useState(false);
    const [showMoreActionsSheet, setShowMoreActionsSheet] = useState(false);
    const [showTermSheet, setShowTermSheet] = useState(false);
    const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
    const [isOverviewScrolled, setIsOverviewScrolled] = useState(false);
    const [isTimelineStuck, setIsTimelineStuck] = useState(false);
    const [timelineStickyHost, setTimelineStickyHost] = useState<HTMLDivElement | null>(null);
    const mainScrollRef = useRef<HTMLElement>(null);
    const evaluationEditSubmitRef = useRef<(() => void) | null>(null);

    const toggleSection = (id: string) => {
        const newSet = new Set(expandedSections);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setExpandedSections(newSet);
    };

    useEffect(() => {
        const scrollTop = mainScrollRef.current?.scrollTop ?? 0;
        setIsOverviewScrolled(section === 'overview' && scrollTop > 120);
        setIsTimelineStuck(false);
    }, [section, student.id]);

    const selectedTermOption = STUDENT_TERM_OPTIONS.find(option => option.value === selectedTerm) ?? CURRENT_STUDENT_TERM;
    const activeEvaluationRecord = evaluationRecords.find(record => record.id === activeEvaluationRecordId) ?? null;
    const canEditActiveEvaluationRecord = Boolean(activeEvaluationRecord && activeEvaluationRecord.source !== 'parent' && (
        activeEvaluationRecord.teacherId === currentTeacherId || canEditOtherTeachersEvaluationRecords
    ));
    const currentScores = useMemo(() => getStudentDetailScores({
        scores,
        records: evaluationRecords,
        originalRecords: MOCK_BEHAVIOR_RECORDS as StudentEvaluationRecord[],
        terms: STUDENT_TERM_OPTIONS,
        selectedTerm: selectedTermOption.value,
        offsets: TERM_SCORE_OFFSETS[selectedTermOption.value] ?? {},
    }), [evaluationRecords, scores, selectedTermOption.value]);
    const studentIndicators = teacherIndicatorCatalogs.student.levels;
    const indicatorScores = useMemo(
        () => getStudentIndicatorScores(currentScores, studentIndicators),
        [currentScores, studentIndicators],
    );
    const totalScore = Number(indicatorScores.reduce((total, item) => total + item.score, 0).toFixed(10));
    const selectedReports = growthReports.filter(report => report.date.slice(0, 7) >= selectedTermOption.startDate.slice(0, 7)
        && report.date.slice(0, 7) <= selectedTermOption.endDate.slice(0, 7));
    const openTermReport = selectedTermOption.isCurrent ? onViewTermReport : undefined;
    const reportCount = selectedReports.length + Number(Boolean(openTermReport)) + Number(Boolean(onViewInitialImagingReport)
        && isInitialImagingReportInPeriod(selectedTermOption.startDate, selectedTermOption.endDate));
    const activeTermMedals = medalTerms
        ? (medalTerms.find(entry => entry.term.value === selectedTermOption.value)?.medals ?? [])
        : medals;
    const medalCount = activeTermMedals.reduce((total, medal) => total + medal.quantity, 0);
    const compactTermLabel = selectedTermOption.label.replace(/\s+/g, '').replace('学年', '');
    const overviewTermEyebrowLabel = selectedTermOption.isCurrent
        ? `${compactTermLabel}（本学期）`
        : compactTermLabel;
    const openEvaluationRecord = (record: StudentEvaluationRecord) => {
        setShowEvaluationRecordEditor(false);
        setActiveEvaluationRecordId(record.id);
    };
    const closeEvaluationRecordSheet = () => {
        setShowEvaluationRecordEditor(false);
        setActiveEvaluationRecordId(null);
    };
    const todayDate = getTodayChinaDate();
    const editTermMaxDate = selectedTermOption.isCurrent
        && todayDate >= selectedTermOption.startDate
        && todayDate < selectedTermOption.endDate
        ? todayDate
        : selectedTermOption.endDate;
    const handleSaveEvaluationRecordEdit = (update: StudentEvaluationRecordUpdate) => {
        if (!activeEvaluationRecord || !canEditActiveEvaluationRecord) return;
        const updatedRecord = buildUpdatedStudentEvaluationRecord(
            activeEvaluationRecord,
            update,
            currentTeacherId,
            currentTeacherName,
        );
        onUpdateEvaluationRecord(updatedRecord);
        setShowEvaluationRecordEditor(false);
    };
    const studentStatusLabel = student.status === 'left' ? '离校' : '在校';
    const formatCompactClassName = (className: string) => {
        const match = className.match(/^(\d{4}级)(.+)$/);
        const classNumberMap: Record<string, string> = {
            一: '1',
            二: '2',
            三: '3',
            四: '4',
            五: '5',
            六: '6',
            七: '7',
            八: '8',
            九: '9',
            十: '10',
        };
        if (!match) return className;
        const classText = match[2].replace('班', '');
        return `${match[1]}${classNumberMap[classText] ?? classText}班`;
    };
    const displayStudentClassName = classInfo
        ? getTeacherClassDisplayName(classInfo, currentSpace)
        : formatCompactClassName(student.class);

    const renderReportTab = () => (
        <div className="space-y-[var(--tm-layout-card-gap)] pb-24 animate-in fade-in duration-300">
            <StudentTermSelector value={selectedTerm} options={STUDENT_TERM_OPTIONS} onChange={setSelectedTerm} ariaLabel="选择成长报告学期" />

            <section className="overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
                {onViewInitialImagingReport && isInitialImagingReportInPeriod(selectedTermOption.startDate, selectedTermOption.endDate) && <button
                    type="button"
                    onClick={onViewInitialImagingReport}
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 border-b border-[var(--tm-border-subtle)] px-4 py-3 text-left text-sm font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-bg-surface-soft)]"
                >
                    <span className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary-soft)] text-[var(--tm-brand-primary-strong)]"><ClipboardList size={18} aria-hidden="true" /></span>
                        <span>{STUDENT_INITIAL_IMAGING_REPORT.title}</span>
                    </span>
                    <ChevronRightIcon className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" />
                </button>}
                {openTermReport && <button
                    type="button"
                    aria-expanded={expandedSections.has('term_report')}
                    onClick={() => toggleSection('term_report')}
                    className="flex min-h-[60px] w-full items-center justify-between px-4 text-sm font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-bg-surface-soft)]"
                >
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-reward-soft)] text-[var(--tm-brand-reward-strong)]">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <span>期末综合素质报告</span>
                    </div>
                    {expandedSections.has('term_report') ? <ChevronDownIcon className="h-4 w-4 text-[var(--tm-text-tertiary)]" /> : <ChevronRightIcon className="h-4 w-4 text-[var(--tm-text-tertiary)]" />}
                </button>}
                {openTermReport && expandedSections.has('term_report') && (
                    <div className="flex items-center justify-between border-t border-[var(--tm-border-subtle)] px-4 py-3 pl-[4.25rem]">
                        <span className="text-xs text-[var(--tm-text-secondary)]">{selectedTermOption.label}</span>
                        <button onClick={openTermReport} className="min-h-11 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary-soft)] px-3 text-xs font-semibold text-[var(--tm-brand-primary-strong)] active:scale-95">查看</button>
                    </div>
                )}
                {selectedReports.length > 0 ? selectedReports.map((report) => (
                    <div key={report.id} className="border-t border-[var(--tm-border-subtle)]">
                    <button
                        type="button"
                        aria-expanded={expandedSections.has(`growth_${report.id}`)}
                        onClick={() => toggleSection(`growth_${report.id}`)}
                        className="flex min-h-[60px] w-full items-center justify-between px-4 text-sm font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-bg-surface-soft)]"
                    >
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-status-positive-soft)] text-[var(--tm-status-positive)]">
                                <GrowthIcon />
                            </div>
                            <span>{report.title}</span>
                        </div>
                        {expandedSections.has(`growth_${report.id}`) ? <ChevronDownIcon className="h-4 w-4 text-[var(--tm-text-tertiary)]" /> : <ChevronRightIcon className="h-4 w-4 text-[var(--tm-text-tertiary)]" />}
                    </button>
                    {expandedSections.has(`growth_${report.id}`) && (
                        <div className="border-t border-[var(--tm-border-subtle)] px-4 pb-4 pt-3 pl-[4.25rem] text-xs leading-relaxed text-[var(--tm-text-secondary)]">
                            <p className="line-clamp-2">本月在德育方面表现优异，积极参与班级事务，乐于助人...</p>
                        </div>
                    )}
                </div>
                )) : (
                    <div className="border-t border-[var(--tm-border-subtle)] px-4 py-8 text-center text-[13px] font-medium text-[var(--tm-text-tertiary)]">该学期暂无月度成长报告</div>
                )}
            </section>
        </div>
    );

    const sectionTitles = { report: '成长报告', collection: '问卷采集记录' };
    const isOverview = section === 'overview';

    return (
        <div
            className={`student-detail-page relative flex h-full min-h-0 flex-col overflow-hidden bg-transparent font-sans ${isOverview ? 'tm-gold-header-screen tm-gold-header--silk' : ''}`}
            data-overview={isOverview || undefined}
            data-color-theme={isOverview ? 'yellow' : undefined}
            style={isOverview ? studentDetailYellowVariables as React.CSSProperties : undefined}
        >
            {isOverview && (
                <div
                    className="tm-gold-header-status-shield"
                    data-visible={(isOverviewScrolled && !isTimelineStuck) || undefined}
                    aria-hidden="true"
                />
            )}

            {isOverview && (
                <div
                    ref={setTimelineStickyHost}
                    className="student-detail-timeline-pinned-host"
                    data-stuck={isTimelineStuck || undefined}
                >
                    <div className="student-detail-timeline-safe-measure" aria-hidden="true" />
                </div>
            )}

            {!isOverview && (
                <StudentDetailHeader title={sectionTitles[section]} titleRef={titleRef} onBack={() => openSection('overview')} />
            )}

            <main
                ref={mainScrollRef}
                key={section}
                data-view-scroll-root
                className="min-h-0 flex-1 overflow-y-auto pb-safe no-scrollbar"
                onScroll={isOverview ? (event) => {
                    const next = event.currentTarget.scrollTop > 120;
                    setIsOverviewScrolled(current => (current === next ? current : next));
                } : undefined}
            >
                {isOverview ? (
                    <div className="student-detail-content">
                        <StudentDetailOverview
                            student={student}
                            titleRef={titleRef}
                            termSelector={SHOW_OVERVIEW_TERM_SELECTOR && (
                                <StudentTermSelector
                                    value={selectedTerm}
                                    options={STUDENT_TERM_OPTIONS}
                                    onChange={setSelectedTerm}
                                    variant="glass"
                                    ariaLabel="选择学生详情学期"
                                />
                            )}
                            termEyebrow={(
                                <div className="student-detail-term-eyebrow">
                                    <button
                                        type="button"
                                        className="student-detail-term-eyebrow-trigger"
                                        aria-label={`当前查看${overviewTermEyebrowLabel}，点击切换学期`}
                                        aria-haspopup="dialog"
                                        onClick={() => setShowTermSheet(true)}
                                    >
                                        <span>{overviewTermEyebrowLabel}</span>
                                        <ChevronDown size={13} strokeWidth={2.2} aria-hidden="true" />
                                    </button>
                                </div>
                            )}
                            className={displayStudentClassName}
                            medalCount={medalCount}
                            archiveCount={archiveCount}
                            questionnaireCount={collectionHistory.length}
                            reportCount={reportCount}
                            campusCoinDetail={campusCoinDetail}
                            onBack={onBack}
                            onEdit={onEditBasicInfo}
                            onOpenMedals={onViewMedals}
                            onOpenArchive={onOpenStudentArchive}
                            onOpenQuestionnaires={() => openSection('collection')}
                            onOpenCoins={onViewCampusCoins}
                            onOpenReports={() => openSection('report')}
                            onOpenStudentActions={() => setShowMoreActionsSheet(true)}
                        />
                        <StudentDetailGrowthChart
                            indicators={teacherIndicatorCatalogs.student.levels}
                            scores={currentScores}
                            records={evaluationRecords}
                            term={selectedTermOption}
                            totalScore={totalScore}
                        />
                        <StudentDetailTimeline
                            indicators={teacherIndicatorCatalogs.student.levels}
                            records={evaluationRecords}
                            term={selectedTermOption}
                            studentName={student.name}
                            onBack={onBack}
                            onOpenRecord={openEvaluationRecord}
                            stickyHost={timelineStickyHost}
                            onStickyChange={setIsTimelineStuck}
                        />
                    </div>
                ) : (
                    <div className="px-4 pb-5 pt-4">
                        {section === 'report' && renderReportTab()}
                        {section === 'collection' && (
                            <StudentCollectionHistoryTab
                                items={collectionHistory}
                                termOptions={STUDENT_TERM_OPTIONS}
                                selectedTerm={selectedTerm}
                                onSelectedTermChange={setSelectedTerm}
                                onOpen={onViewCollectionRecord}
                            />
                        )}
                    </div>
                )}
            </main>

            <MobileBottomSheet
                open={Boolean(activeEvaluationRecord)}
                title="评价详情"
                sheetClassName={isOverview ? 'tm-gold-sheet' : undefined}
                themeVariables={isOverview ? teacherMobileYellowSheetVariables as React.CSSProperties : undefined}
                showHandle={!isOverview}
                contentInset={isOverview ? 'none' : 'standard'}
                onClose={closeEvaluationRecordSheet}
                header={isOverview ? (
                    <MobileSunlitSheetHeader
                        title={showEvaluationRecordEditor ? '修改评价' : '评价详情'}
                        closeAriaLabel={showEvaluationRecordEditor ? '关闭修改评价' : '关闭评价详情'}
                        onClose={closeEvaluationRecordSheet}
                        rightAction={!showEvaluationRecordEditor && canEditActiveEvaluationRecord ? (
                            <button
                                type="button"
                                onClick={() => setShowEvaluationRecordEditor(true)}
                                className="tm-gold-sheet-close mr-1 inline-flex h-[var(--tm-size-touch)] shrink-0 items-center gap-1 rounded-full px-2.5 text-[13px] font-semibold text-[var(--tm-brand-primary-strong)] active:bg-[var(--tm-brand-primary-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                aria-label="修改评价"
                            >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>编辑</span>
                            </button>
                        ) : undefined}
                    />
                ) : (
                    <header className="flex h-14 shrink-0 items-center gap-1 px-4">
                        <h2 className="min-w-0 flex-1 truncate text-[17px] font-semibold text-[var(--tm-text-primary)]">
                            {showEvaluationRecordEditor ? '修改评价' : '评价详情'}
                        </h2>
                        {!showEvaluationRecordEditor && canEditActiveEvaluationRecord && (
                            <button
                                type="button"
                                onClick={() => setShowEvaluationRecordEditor(true)}
                                className="inline-flex h-[var(--tm-size-touch)] shrink-0 items-center gap-1 rounded-full px-2.5 text-[13px] font-semibold text-[var(--tm-brand-primary-strong)] active:bg-[var(--tm-brand-primary-soft)]"
                                aria-label="修改评价"
                            >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>编辑</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={closeEvaluationRecordSheet}
                            className="-mr-2 flex h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]"
                            aria-label="关闭评价详情"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </header>
                )}
                footer={activeEvaluationRecord && showEvaluationRecordEditor ? (
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => setShowEvaluationRecordEditor(false)}
                            className="flex h-[var(--tm-sheet-action-height,48px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] text-[length:var(--tm-sheet-action-font-size,15px)] font-semibold text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            取消
                        </button>
                        <button
                            type="button"
                            onClick={() => evaluationEditSubmitRef.current?.()}
                            className="flex h-[var(--tm-sheet-action-height,48px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-brand-primary)] text-[length:var(--tm-sheet-action-font-size,15px)] font-bold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed,var(--tm-brand-primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            保存修改
                        </button>
                    </div>
                ) : undefined}
            >
                {activeEvaluationRecord && (
                    <div className={isOverview ? 'tm-gold-sheet-body pb-5' : undefined}>
                        {showEvaluationRecordEditor && canEditActiveEvaluationRecord ? (
                            <InlineEvaluationEditor
                                record={activeEvaluationRecord}
                                isEditingOthersRecord={activeEvaluationRecord.teacherId !== currentTeacherId}
                                termStartDate={selectedTermOption.startDate}
                                termEndDate={editTermMaxDate}
                                submitRef={evaluationEditSubmitRef}
                                onSave={handleSaveEvaluationRecordEdit}
                            />
                        ) : (
                            <EvaluationRecordDetailContent record={activeEvaluationRecord} />
                        )}
                    </div>
                )}
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showMoreActionsSheet}
                title="学籍状态"
                sheetClassName={isOverview ? 'tm-gold-sheet' : undefined}
                themeVariables={isOverview ? teacherMobileYellowSheetVariables as React.CSSProperties : undefined}
                showHandle={!isOverview}
                contentInset={isOverview ? 'none' : 'standard'}
                header={isOverview ? (
                    <MobileSunlitSheetHeader
                        title="学籍状态"
                        onClose={() => setShowMoreActionsSheet(false)}
                    />
                ) : undefined}
                onClose={() => setShowMoreActionsSheet(false)}
            >
                <div className={isOverview ? 'tm-gold-sheet-body pb-5' : undefined}>
                    <div className="flex min-h-[60px] items-center gap-3">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] ${student.status === 'left' ? 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-secondary)]' : 'bg-[var(--tm-chart-positive-soft)] text-[var(--tm-chart-positive-text)]'}`}>
                            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-semibold text-[var(--tm-text-primary)]">{studentStatusLabel}</span>
                        {student.status !== 'left' && (
                            <button
                                type="button"
                                onClick={() => {
                                    setShowMoreActionsSheet(false);
                                    setShowLeaveConfirm(true);
                                }}
                                className="flex min-h-[var(--tm-size-touch)] shrink-0 items-center px-1 text-sm font-semibold text-[var(--tm-status-negative-strong)] active:opacity-60"
                            >
                                办理离校
                            </button>
                        )}
                    </div>
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showTermSheet}
                title="选择学期"
                sheetClassName={isOverview ? 'tm-gold-sheet' : undefined}
                themeVariables={isOverview ? teacherMobileYellowSheetVariables as React.CSSProperties : undefined}
                showHandle={!isOverview}
                contentInset={isOverview ? 'none' : 'standard'}
                header={isOverview ? (
                    <MobileSunlitSheetHeader
                        title="选择学期"
                        onClose={() => setShowTermSheet(false)}
                    />
                ) : undefined}
                onClose={() => setShowTermSheet(false)}
            >
                <div className={isOverview ? 'tm-gold-sheet-body pb-5' : undefined}>
                    <div className="space-y-2" role="radiogroup" aria-label="选择学生成长学期">
                        {STUDENT_TERM_OPTIONS.map(option => {
                            const active = option.value === selectedTermOption.value;
                            const label = `${option.label.replace(/\s+/g, '')}${option.isCurrent ? '（本学期）' : ''}`;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => {
                                        setSelectedTerm(option.value);
                                        setShowTermSheet(false);
                                    }}
                                    className="flex min-h-[var(--tm-gold-sheet-item-height,46px)] w-full items-center justify-between gap-3 rounded-[var(--tm-gold-sheet-control-radius,8px)] border px-[var(--tm-gold-sheet-item-inline,12px)] text-left text-[14px] font-semibold transition-colors active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    style={{
                                        backgroundColor: active
                                            ? 'var(--tm-gold-sheet-option-active-bg, #FFFDF2)'
                                            : 'var(--tm-gold-sheet-option-bg, #F7F9FB)',
                                        borderColor: active
                                            ? 'var(--tm-gold-sheet-option-active-border, #F2B807)'
                                            : 'transparent',
                                        color: active
                                            ? 'var(--tm-brand-primary-foreground, #4A2B04)'
                                            : 'var(--tm-text-primary, #262D34)',
                                    }}
                                >
                                    <span className="min-w-0 flex-1 truncate">{label}</span>
                                    {active && (
                                        <span
                                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                                            style={{
                                                backgroundColor: 'var(--tm-gold-sheet-checkbox-bg, #FFCE26)',
                                                color: 'var(--tm-gold-sheet-checkbox-check, #4A2B04)',
                                            }}
                                            aria-hidden="true"
                                        >
                                            <Check className="h-3 w-3" strokeWidth={2.8} />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </MobileBottomSheet>

            <MobileConfirmSheet
                open={showLeaveConfirm}
                shape="subtle"
                title="确认设为离校？"
                description="设置离校后，该学生将不在学生列表展示。可在班级卡片更多操作中恢复。"
                confirmLabel="确认离校"
                tone="danger"
                sheetClassName={isOverview ? 'tm-gold-sheet' : undefined}
                themeVariables={isOverview ? teacherMobileYellowSheetVariables as React.CSSProperties : undefined}
                showHandle={!isOverview}
                header={isOverview ? (
                    <MobileSunlitSheetHeader
                        title="确认设为离校？"
                        onClose={() => setShowLeaveConfirm(false)}
                    />
                ) : undefined}
                onClose={() => setShowLeaveConfirm(false)}
                onConfirm={() => {
                    onUpdateStudentStatus(student, 'left');
                    setShowLeaveConfirm(false);
                    onBack?.();
                }}
            />
        </div>
    );
};

export default DashboardView;
