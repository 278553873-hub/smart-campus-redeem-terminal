import React, { useEffect, useState, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Student } from '../types';
import type { ClassInfo } from '../types';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import {
    MOCK_SUBJECTS,
    MOCK_PE_REPORT_DETAILS,
    MOCK_ACTIVITIES,
    SUBJECT_REPORT_OVERRIDES,
    MOCK_GRADE_SUBJECT_REPORT_TEMPLATES,
    MOCK_SUBJECT_REPORT_TEMPLATES,
    MOCK_TERM_REPORT_AI_DATA,
    MOCK_TERM_REPORT_AI_DATA_FEMALE
} from '../constants';
import { ASSETS } from '../assets/images';
import { getReportBackgroundStyleAssets } from '../assets/termReportBackgroundAssets';
import PageCover from '../components/term-report/TermReportCover';
import CustomFootprintReport, {
    type CustomFootprintLiveSnapshot,
} from '../components/term-report/custom-footprint/CustomFootprintReport';
import {
    buildCustomFootprintReportData,
    getDimensionDisplayStars,
    getSubjectTotalStars,
    isParentBonusEffective,
    resolveCustomFootprintGradeLevel,
} from '../components/term-report/custom-footprint/customFootprintData';
import { computeBmi } from '../components/term-report/custom-footprint/physicalHealthStandards';
import { readCaotangSectionWatermarks } from '../../shared/termReportCardPatterns';
import {
    buildChuandaFiveForces,
    buildChuandaNebulaDimensions,
    type ChuandaFiveForceItem,
} from '../components/term-report/chuandaTermReportData';
import TermReportMessagesSection from '../components/term-report/TermReportMessagesSection';
import TermReportVoiceMessageContent from '../components/term-report/TermReportVoiceMessageContent';
import { useReportAppearance } from '../hooks/useReportAppearance';
import TermReportTagEditor from '../components/term-report/TermReportTagEditor';
import ReportParentVisibilityBar from '../components/student-report/ReportParentVisibilityBar';
import { resolveTermReportHasSubjectSection } from '../domain/studentReportVisibility';
import StudentReportExportSheet from '../components/student-report/StudentReportExportSheet';
import type {
    StudentReportExportCandidate,
    StudentReportLongImagePayload,
} from '../utils/studentReportLongImageExport';
import type { StudentReportA4PdfPayload } from '../utils/studentReportA4PdfExport';
import ReportStudentSwitcherBar, { type ReportStudentSwitcherProps } from '../components/student-report/ReportStudentSwitcherBar';
import {
    ReportCategory,
    ReportSectionCard,
} from '../components/student-report';
import { parseStructuredReportHtml } from '../domain/termReportStructuredContent';
import { TERM_REPORT_CATEGORY_MAP } from '../../shared/termReportStructure';
import { DEFAULT_REPORT_BACKGROUND_STYLE } from '../../shared/termReportBackgroundStyles';
import { groupTermReportModulesByCategory } from '../../shared/termReportStructure';
import {
    DEFAULT_TERM_REPORT_CATEGORY_TITLES,
    FIVE_EDUCATION_SECTION_ID,
    hasStoredTermReportConfig,
    readTermReportConfig,
    SUBJECT_SCORES_SECTION_ID,
    subscribeTermReportConfig,
    type TermReportConfigState,
} from '../../shared/termReportConfig';
import {
    hasTermReportMessageContent,
    readTermReportMessagesWithFallback,
    resolveTermReportMessageStudentKey,
    subscribeTermReportMessages,
    type TermReportMessageAuthor,
} from '../../shared/termReportMessagesStore';
import {
    readTermReportPortraitChartStyle,
    subscribeTermReportPortraitChartStyle,
    type TermReportPortraitChartStyle,
} from '../../shared/termReportChartStyleStore';
import MobileToast from '../components/ui/MobileToast';
import TextSelectionControl from '../components/ui/TextSelectionControl';
import type { StudentReportKind } from '../domain/studentReportVisibility';
import { TERM_REPORT_PERIOD } from '../domain/termReportTags';
import { termReportTagKey } from '../services/termReportTagStore';
import { useTermReportTags } from '../hooks/useTermReportTags';
import { teacherBrandCssVariables } from '../styles/teacherMobileTokens';
import { FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS } from '../data/firstGradeChineseTermReport';
import type { SchoolReportRadarDimension, StudentTermReportContent } from '../data/schoolTermReportProfiles';
import SubjectRadarChart from '../components/SubjectRadarChart';
import SubjectGradesChart from '../components/SubjectGradesChart';
import FiveEducationRadarSimple from '../components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../components/GrowthRadianceChart';
import {
    getTermReportNebulaPreviewSnapshot,
    registerTermReportNebulaHost,
    subscribeTermReportNebulaPreview,
    updateTermReportNebulaDefaultRows,
    type NebulaPreviewDimensionRow,
} from '../../shared/termReportNebulaPreviewStore';
import {
    getTermReportVersionPreviewSnapshot,
    registerTermReportVersionHost,
    subscribeTermReportVersionPreview,
    type TermReportVersionMode,
    type TermReportViewerRole,
} from '../../shared/termReportVersionPreviewStore';
import {
    CornerDownLeft,
    BookOpen, Calendar, TrendingUp, Home, Palmtree,
    PenTool, Star, MapPin, BrainCircuit, HeartHandshake, Map, Clock, Target,
    Calculator, Languages, FlaskConical, Palette, Smile, Dumbbell,
    Award, Quote, Sparkles, Compass, Megaphone, Layout, Users,
    Sun, MessageSquare, PenLine, Edit3, ArrowUpRight, Anchor, Lightbulb, X, Layers,
    FileText, Printer, ChevronLeft, ChevronRight, Download
} from 'lucide-react';
import { BackIcon } from '../components/Icons';

// --- 0. AI CONTENT RENDERING ---
const RichTextDisplay = ({ html, className = "", neutralStrong = false }: { html: string, className?: string, neutralStrong?: boolean }) => (
    <div
        className={`rich-text-content ${neutralStrong ? 'rich-text-neutral-strong' : ''} ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
    />
);

export interface TermReportAnchorItem {
    id: string;
    label: string;
}

export type TermReportSectionId =
    | 'cover'
    | 'teacher-attention'
    | 'growth-radar'
    | 'five-education-detail'
    | 'subject-results'
    | 'school-achievement'
    | 'highlights'
    | 'medals'
    | 'overall'
    | 'future-potential'
    | 'growth-suggestions'
    | 'parent-activities'
    | 'parent-feedback'
    | 'student-feedback'
    | 'five-education-highlights';

const DEFAULT_TERM_REPORT_DIMENSION_LABELS = ['崇德', '求知', '向阳', '尚美', '躬行'] as const;
const EMPTY_TERM_REPORT_SECTIONS: readonly TermReportSectionId[] = [];
/** 暂时隐藏男生旧版全功能扩展板块，使男、女生期末报告板块保持一致；后续如需开放可直接改回 true */
const SHOW_MALE_EXTENDED_TERM_REPORT_SECTIONS = false;

interface TermReportViewProps {
    student: Student;
    classInfo?: ClassInfo;
    currentSpace: TeacherSpaceOption;
    onBack: () => void;
    additionalMobilePages?: React.ReactNode[];
    additionalA4Pages?: React.ReactNode[];
    additionalMobileAnchorItems?: TermReportAnchorItem[];
    additionalMedalMobilePages?: React.ReactNode[];
    additionalMedalA4Pages?: React.ReactNode[];
    additionalMedalMobileAnchorItems?: TermReportAnchorItem[];
    additionalMedalMobileContent?: React.ReactNode;
    additionalMedalA4Content?: React.ReactNode;
    initialViewMode?: 'mobile' | 'a4';
    showViewModeToggle?: boolean;
    enabledSections?: Partial<Record<TermReportSectionId, boolean>>;
    fiveEducationDetailContent?: React.ReactNode;
    showLegacyOptionalSections?: boolean;
    sectionOrder?: TermReportSectionId[];
    /** 学校报告不展示的板块 */
    hiddenSections?: readonly TermReportSectionId[];
    /** 该生的报告内容（学校配置），不传则使用平台通用内容 */
    studentReportContent?: StudentTermReportContent;
    /** 学校自定义的五育雷达维度，不传则使用平台默认五维 */
    radarDimensions?: readonly SchoolReportRadarDimension[];
    /** 当前报告的可见性控制元信息（用于区分期末报告与具体月度报告的单份推送开关） */
    reportVisibilityMeta?: {
        reportId: string;
        reportTitle: string;
        kind: StudentReportKind;
        generatedAt?: string;
    };
    /** 班级学生列表（用于「导出全班学生长图」范围统计与批量生成） */
    classStudents?: ReadonlyArray<StudentReportExportCandidate>;
    /** 通用班级学生切换控制（期末 / 月度报告通用） */
    studentSwitcher?: Omit<ReportStudentSwitcherProps, 'studentName'>;
    /** 期末报告确认并推送后的回调（可返回自定义 toast 文案，用于连续审阅自动切到下一位待确认学生） */
    onTermReportConfirmed?: (studentId: string) => string | void;
    /** 是否允许确认并推送期末报告给家长（默认 true；校领导只读查看非本班学生时为 false） */
    canConfirmPush?: boolean;
    /** 五育发展画像图表样式：默认 'radiance'（成长光芒图），可在 PC 后台切换为 'radar'（雷达图） */
    portraitChartStyle?: TermReportPortraitChartStyle;
}

// --- 1. DESIGN SYSTEM (TYPOGRAPHY & LAYOUT) ---

// Spacing Constants
const SPACING = {
    pagePad: "px-5 py-6", // Standard Mobile Page Padding
    cardPad: "p-5",       // Standard Card Padding
    sectionGap: "mb-8",   // Gap between main sections
    itemGap: "gap-4",     // Gap between list items
};

// A. Page Container (Base Wrapper)
export const ReportPageContainer = ({ children, className = "", mode = 'mobile', id, fullHeightMobile = false, hideFooterLabel = false }: { children: React.ReactNode, className?: string, mode?: 'a4' | 'mobile', id?: string, fullHeightMobile?: boolean, hideFooterLabel?: boolean, key?: any }) => (
    <div
        id={id}
        className={`
            report-page-container relative w-full bg-[var(--tm-bg-surface,#FFFFFF)] scroll-mt-[100px]
            ${mode === 'a4'
                ? 'w-[210mm] min-h-[297mm] mx-auto p-[15mm] mb-8 shadow-xl print:shadow-none print:mb-0 print:p-[15mm] page-break'
                : `w-full ${fullHeightMobile ? 'min-h-screen' : 'min-h-0'} ${SPACING.pagePad} border-b border-[var(--tm-border-subtle,#EAEFF5)] last:border-0`
            }
            ${className}
        `}
    >
        {children}
        {mode === 'a4' && (
            <div className="hidden print:flex absolute bottom-[10mm] left-[15mm] right-[15mm] justify-between border-t border-[var(--tm-border-subtle,#EAEFF5)] pt-2">
                {!hideFooterLabel && <span className="text-[9px] text-[var(--tm-text-disabled,#A6B0BC)] font-bold tracking-widest uppercase">Student Growth Pulse</span>}
                <span className="text-[9px] text-[var(--tm-text-disabled,#A6B0BC)] page-number"></span>
            </div>
        )}
    </div>
);

// B. Section Header (Standardized Title Block)
export const ReportSectionHeader = ({ title, subTitle, icon: Icon, className = "", badge, rightElement }: { title: string, subTitle: string, icon: any, className?: string, badge?: string, rightElement?: React.ReactNode }) => (
    <div className={`report-section-header flex items-center justify-between mb-5 ${className}`}>
        <div className="flex items-center gap-2 min-w-0">
            <span className="tm-sr-term-accent-bar" aria-hidden="true" />
            <Icon className="w-[18px] h-[18px] shrink-0 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
            <h2 className="text-base font-bold text-[var(--tm-text-primary,#262D34)] leading-none">{title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
            {badge && (
                <span className="px-2 py-1 rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-brand-primary-soft,#FFFDF2)] text-[var(--tm-brand-primary-strong,#9E5D00)] text-[10px] font-bold tracking-wider uppercase border border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]">
                    {badge}
                </span>
            )}
            {rightElement}
        </div>
    </div>
);

// C. Standard Card (White Box)
export const ReportCard = ({ children, className = "", noPadding = false, highlight = false }: { children: React.ReactNode, className?: string, noPadding?: boolean, highlight?: boolean, key?: any }) => (
    <div className={`
        report-card rounded-[var(--tm-radius-card-compact,12px)] border transition-all duration-300
        ${highlight
            ? 'bg-gradient-to-br from-[var(--tm-brand-primary-soft,#FFFDF2)] to-[var(--tm-bg-surface,#FFFFFF)] border-[var(--tm-brand-primary-soft-strong,#FFF5C8)] [box-shadow:var(--tm-shadow-card)]'
            : 'bg-[var(--tm-bg-surface,#FFFFFF)] border-[var(--tm-border-subtle,#EAEFF5)] [box-shadow:var(--tm-shadow-card)]'
        }
        ${noPadding ? '' : SPACING.cardPad}
        ${className}
    `}>
        {children}
    </div>
);

// D. Typography Components
const ReportCardTitle = ({ children, className = "" }: { children: React.ReactNode, className?: string }) => (
    <h3 className={`text-[15px] font-bold text-[var(--tm-text-primary,#262D34)] mb-2 leading-tight ${className}`}>
        {children}
    </h3>
);

export const ReportBodyText = ({ children, className = "" }: { children: React.ReactNode, className?: string }) => (
    <div className={`text-[13px] text-[var(--tm-text-secondary,#646E7A)] leading-7 text-justify ${className}`}>
        {children}
    </div>
);

export const ReportCaption = ({ children, className = "" }: { children: React.ReactNode, className?: string }) => (
    <p className={`text-[11px] text-[var(--tm-text-tertiary,#697380)] leading-normal ${className}`}>
        {children}
    </p>
);

export const ReportTag = ({ children, color = "gold" }: { children: React.ReactNode, color?: 'gold' | 'blue' | 'green' | 'orange' | 'purple' }) => {
    const styles = {
        gold: "bg-[var(--tm-brand-primary-soft,#FFFDF2)] text-[var(--tm-brand-primary-strong,#9E5D00)] border border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]",
        blue: "bg-[var(--tm-accent-sky-soft,#F2F8FF)] text-[var(--tm-accent-sky-strong,#145AB0)] border border-[var(--tm-accent-sky-soft-strong,#E1F0FF)]",
        green: "bg-[var(--tm-chart-positive-soft,#F3FFF6)] text-[var(--tm-chart-positive-text,#16984A)] border border-[#D8F5DF]",
        orange: "bg-[var(--tm-accent-apricot-soft,#FFF7F0)] text-[var(--tm-accent-apricot-strong,#A64600)] border border-[var(--tm-accent-apricot-soft-strong,#FFEBD9)]",
        purple: "bg-[var(--tm-accent-teal-soft,#EFFBF8)] text-[var(--tm-accent-teal-strong,#0F6858)] border border-[var(--tm-accent-teal-soft-strong,#D7F4EC)]",
    };
    return (
        <span className={`inline-block px-2 py-0.5 rounded-[var(--tm-radius-control-compact,8px)] text-[10px] font-bold ${styles[color] || styles.gold}`}>
            {children}
        </span>
    );
};

const REPORT_EDIT_BTN_NEUTRAL_CLASS = 'flex items-center gap-1.5 rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] px-3 py-1.5 text-[var(--tm-text-primary,#262D34)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,#EAEFF5)]';
const REPORT_EDIT_BTN_ACTIVE_CLASS = 'flex items-center gap-1.5 rounded-[var(--tm-radius-control-compact,8px)] bg-[var(--tm-brand-primary,#FFCE26)] px-3 py-1.5 text-[var(--tm-brand-primary-foreground,#4A2B04)] transition-colors active:bg-[var(--tm-brand-primary-pressed,#F2B807)]';

export const ConfiguredSectionCard = ({ title, icon: Icon, children, rightElement, className = "" }: { title: string, icon: any, children: React.ReactNode, rightElement?: React.ReactNode, className?: string }) => (
    <ReportCard className={`configured-section-card ${className}`}>
        <ReportSectionHeader title={title} subTitle="" icon={Icon} rightElement={rightElement} />
        {children}
    </ReportCard>
);

const A4CategoryHeader = ({
    orderLabel,
    title,
}: {
    orderLabel: string;
    title: string;
}) => (
    <header className="tm-sr-a4-category-header" data-a4-category-header={title}>
        <div className="tm-sr-a4-category-header__main">
            <span className="tm-sr-a4-category-header__num tm-numeral">{orderLabel}</span>
            <span className="tm-sr-term-accent-bar" aria-hidden="true" />
            <h2 className="tm-sr-a4-category-header__title">{title}</h2>
        </div>
    </header>
);

// --- 2. HELPER COMPONENTS ---

// Text Display (Read-only - no editing, just display text)
const TextDisplay = ({
    value,
    className = "",
    align = "left"
}: {
    value: string,
    className?: string,
    align?: "left" | "center" | "right"
}) => {
    // 保留换行符的显示
    const formatText = (text: string) => {
        return text.split('\n').map((line, index) => (
            <React.Fragment key={index}>
                {line}
                {index < text.split('\n').length - 1 && <br />}
            </React.Fragment>
        ));
    };

    return (
        <div className={`w-full ${className} text-${align}`}>
            {formatText(value)}
        </div>
    );
};

// EditableArea - 兼容包装器（只读模式）
const EditableArea = ({
    value,
    onChange,
    className = "",
    multiline = false,
    placeholder = "",
    align = "left"
}: {
    value: string,
    onChange?: (val: string) => void,
    className?: string,
    multiline?: boolean,
    placeholder?: string,
    align?: "left" | "center" | "right"
}) => {
    // 只读模式，直接显示文本
    return <TextDisplay value={value} className={className} align={align} />;
};

// --- 3. PAGE SECTIONS ---

// 2. School Profile
const PageSchoolProfile = ({ mode = 'mobile', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => (
    <ReportPageContainer mode={mode} id={id}>
        <ReportSectionHeader title="学校风采" subTitle="School Profile" icon={Home} />

        <ReportCard noPadding className="overflow-hidden">
            <div className="h-48 overflow-hidden relative">
                <img src={ASSETS.ACTIVITY.SCHOOL} className="w-full h-full object-cover" alt="School" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
                <div className="absolute bottom-4 left-4 text-white">
                    <div className="text-[10px] font-bold opacity-80 uppercase tracking-widest mb-1">Motto</div>
                    <div className="text-lg font-serif italic">博学笃行，格物致知</div>
                </div>
            </div>
            <div className="p-5">
                <ReportBodyText>
                    <span className="font-bold text-[var(--tm-text-primary,#262D34)]">未来实验小学</span> 创办于1998年，始终秉持“让每一个生命都精彩绽放”的办学理念。学校致力于构建“无边界学习空间”，将科技与人文深度融合。本学期，学校新建成的<span className="font-bold text-[var(--tm-brand-primary-strong,#9E5D00)]">“全息阅读中心”</span>正式投入使用，藏书量突破10万册。
                </ReportBodyText>
            </div>
        </ReportCard>
    </ReportPageContainer>
);

// 3. Teacher Attention List (EDITABLE)
const PageTeacherAttention = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const teachers = [
        {
            id: 1,
            name: "王晓梅",
            role: "班主任",
            tag: "最懂你沉稳气质的老师",
            quote: "她常说:'心恰站在那里，队伍就会安静下来。'王老师欣赏你在晨会、排队等环节中毫不张扬地维持秩序，她认为这种不刻意的影响力，正是班级管理中最珍贵的品质。在本学期的家长会上，王老师特别提到你是班上的'定海神针'，只要你在，大家就会自然而然地安静下来。",
            icon: ASSETS.AVATAR.TEACHER_WANG
        },
        {
            id: 2,
            name: "林嘉莉",
            role: "语文",
            tag: "最珍惜你细腻文字的老师",
            quote: "每次批改随笔，她都会在页脚写:'谢谢你把善意留在纸上。'林老师鼓励你把喜欢的段落读给同学听，她说你的文字有一种独特的温度，能够让读者感受到真诚和温暖。本学期你的课外阅读笔记让林老师印象深刻，她建议你可以尝试向校刊投稿，让更多人看到你的文字。",
            icon: ASSETS.AVATAR.TEACHER_LIN
        },
        {
            id: 3,
            name: "刘建辉",
            role: "体育",
            tag: "最放心你自我管理的老师",
            quote: "他注意到你课间操动作标准、节奏稳定，结束后还会主动提醒同学拉伸，于是点评:'既自律又贴心。'刘老师说，体育课上你虽然不是跑得最快的，但一定是最坚持的那一个。冬季长跑训练时，你从不缺席，还会主动帮助其他同学调整呼吸节奏，这种自律和互助的精神让老师非常欣慰。",
            icon: ASSETS.AVATAR.TEACHER_DEFAULT
        }
    ];

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="老师关注榜" subTitle="Teacher Attention" icon={Sparkles} />

            <div className="space-y-4">
                {teachers.map((t) => (
                    <ReportCard key={t.id}>
                        <div className="flex gap-4">
                            {/* Avatar Column */}
                            <div className="flex flex-col items-center gap-2 shrink-0 pt-1">
                                <div className="w-10 h-10 rounded-full overflow-hidden border border-[var(--tm-border-subtle,#EAEFF5)] shadow-sm">
                                    <img src={t.icon} className="w-full h-full object-cover" alt={t.name} />
                                </div>
                                <div className="text-center">
                                    <div className="text-xs font-bold text-[var(--tm-text-primary,#262D34)]">{t.name}</div>
                                    <div className="text-[9px] text-[var(--tm-text-secondary,#646E7A)] font-medium bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-1.5 py-0.5 rounded mt-0.5">{t.role}</div>
                                </div>
                            </div>

                            {/* Content Column */}
                            <div className="flex-1 min-w-0">
                                {/* Tag */}
                                <div className="mb-2 text-[13px] font-bold text-[var(--tm-brand-primary-strong,#9E5D00)]">
                                    {t.tag}
                                </div>

                                {/* Quote */}
                                <div className="bg-[var(--tm-brand-primary-soft,#FFFDF2)] rounded-[var(--tm-radius-control-compact,8px)] p-3 relative border border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]">
                                    <Quote className="absolute top-2 left-2 w-3 h-3 text-[var(--tm-brand-primary-strong,#9E5D00)] -scale-x-100 opacity-35" />
                                    <div className="pl-3 relative z-10 text-xs text-[var(--tm-text-secondary,#646E7A)] leading-relaxed text-justify">
                                        {t.quote}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </ReportCard>
                ))}
            </div>

            <div className="mt-6 text-center">
                <ReportCaption>陪伴你的老师们都在教室、走廊、操场守望你的努力</ReportCaption>
            </div>
        </ReportPageContainer>
    );
};

function buildStandardRadarSeries(
    student: Pick<Student, 'gender'>,
    radarDimensions?: readonly SchoolReportRadarDimension[],
    dimensionLabels: readonly string[] = DEFAULT_TERM_REPORT_DIMENSION_LABELS,
) {
    const withLabels = (dimensions: Array<{ label: string; score: number }>) => dimensions.map((dimension, index) => ({
        ...dimension,
        label: dimensionLabels[index] ?? dimension.label,
    }));
    if (radarDimensions && radarDimensions.length > 0) {
        return {
            dimensions: radarDimensions.map(item => ({ label: item.label, score: item.score, description: item.description })),
            startDimensions: radarDimensions.map(item => ({ label: item.label, score: item.startScore })),
            classAverageDimensions: radarDimensions.map(item => ({ label: item.label, score: item.classAverageScore })),
        };
    }
    return {
        dimensions: withLabels(student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.dimensionScores : MOCK_TERM_REPORT_AI_DATA.dimensionScores),
        startDimensions: withLabels(student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.startDimensionScores : MOCK_TERM_REPORT_AI_DATA.startDimensionScores),
        classAverageDimensions: withLabels([
            { label: '崇德', score: 82 },
            { label: '求知', score: 78 },
            { label: '向阳', score: 85 },
            { label: '尚美', score: 75 },
            { label: '躬行', score: 80 },
        ]),
    };
}

// 4. Growth Overview (EDITABLE)
const PageGrowthOverview = ({ mode = 'a4', student, id, onSubjectClick, showFullContent = true, sectionFilteringEnabled = false, showRadar = true, showSubjectResults = true, showHighlights = true, showFiveEducationHighlights = true, showOverall = true, sectionOrder, neutralEditAction = false, dimensionLabels = DEFAULT_TERM_REPORT_DIMENSION_LABELS, configuredOverviewHeader = false, showConfiguredOverviewIntro = true, showSubjectClickHint = true, medalsContent, fiveEducationDetailContent = null, radarDimensions, portraitChartStyle = 'radar', enableNebulaPreview = false, showDualPortrait = false, showRadarDescription = true }: { mode?: 'a4' | 'mobile', student: Student, id?: string, onSubjectClick?: (subject: string) => void, showFullContent?: boolean, sectionFilteringEnabled?: boolean, showRadar?: boolean, showSubjectResults?: boolean, showHighlights?: boolean, showFiveEducationHighlights?: boolean, showOverall?: boolean, sectionOrder?: TermReportSectionId[], neutralEditAction?: boolean, dimensionLabels?: readonly string[], configuredOverviewHeader?: boolean, showConfiguredOverviewIntro?: boolean, showSubjectClickHint?: boolean, medalsContent?: React.ReactNode, fiveEducationDetailContent?: React.ReactNode, radarDimensions?: readonly SchoolReportRadarDimension[], portraitChartStyle?: TermReportPortraitChartStyle, enableNebulaPreview?: boolean, showDualPortrait?: boolean, showRadarDescription?: boolean, key?: any }) => {
    // 五维度数据（崇德、求知、向阳、尚美、躬行）
    // 基础分60分，其余维度根据学期表现调整
    const fiveDimensions = [
        { label: dimensionLabels[0] ?? '崇德', score: 78 },  // 基础60 + 18
        { label: dimensionLabels[1] ?? '求知', score: 85 },  // 基础60 + 25
        { label: dimensionLabels[4] ?? '向阳', score: 72 },  // 基础60 + 12
        { label: dimensionLabels[3] ?? '尚美', score: 80 },  // 基础60 + 20
        { label: dimensionLabels[2] ?? '躬行', score: 75 },  // 基础60 + 15
    ];

    const highlights = [
        { label: dimensionLabels[1] ?? "求知", color: "bg-[var(--tm-accent-sky-soft,#F2F8FF)] text-[var(--tm-accent-sky-strong,#145AB0)]", text: "语文口头表达自如，朗读清晰，但写作需建立信心。数学思维灵活，能提出多种解题策略。科学实验严谨，英语口语有勇气突破。" },
        { label: dimensionLabels[0] ?? "崇德", color: "bg-[var(--tm-brand-primary-soft,#FFFDF2)] text-[var(--tm-brand-primary-strong,#9E5D00)]", text: "诚信意识成长明显，从外在约束向内在认同转变。文明礼貌成习惯，但物品管理需加强。实践活动积极，理论课程参与度待提升。" },
        { label: dimensionLabels[3] ?? "尚美", color: "bg-[var(--tm-accent-teal-soft,#EFFBF8)] text-[var(--tm-accent-teal-strong,#0F6858)]", text: "音乐天赋突出，合唱掌握多声部，社团担任领唱。文化传承兴趣有选择性，节气课程表现优秀，但有时完成度不够。" },
        { label: dimensionLabels[4] ?? "向阳", color: "bg-[var(--tm-accent-apricot-soft,#FFF7F0)] text-[var(--tm-accent-apricot-strong,#A64600)]", text: "坚持晨跑锻炼，冬季测试进步明显。篮球课展现团队协作和领导力。对抗项目中情绪管理需提升，从场景依赖向主动调节发展。" },
        { label: dimensionLabels[2] ?? "躬行", color: "bg-[var(--tm-chart-positive-soft,#F3FFF6)] text-[var(--tm-chart-positive-text,#16984A)]", text: "每天主动整理花圃和教室，劳动意识强。但劳动实践记录不够系统，擅长做而非记，需培养边做边想的习惯。" },
    ];

    // 生成总分总结构的总体评价（包含五育数据分析和学科成绩分析）
    const summary = (() => {
        // 总起（约50字）
        const opening = `${student.name}同学本学期整体表现良好，在德智体美劳各方面均有不同程度的成长。通过对五育发展数据和各学科成绩的综合分析，可以看到该生在多个领域展现出积极向上的发展态势。`;

        // 五育详细分析（约200字）
        const dimensionAnalysis = `从五育发展雷达图来看：求知维度得分85分，表现最为突出。该生在课堂上思维活跃，勤于思考，数学逻辑推理能力强，科学探究精神突出，能够主动提出问题并寻求解答。尚美维度得分80分，音乐艺术天赋显现，在合唱、器乐演奏方面表现优异，具有较好的审美感知力和艺术表现力。崇德维度得分78分，诚信意识成长明显，从外在约束逐步向内在认同转变，文明礼貌已成为日常习惯。躬行维度得分75分，劳动习惯良好，能够主动参与班级卫生维护和值日工作。向阳维度得分72分，坚持体育锻炼，体质有所提升，但在情绪管理和抗挫折能力方面还需进一步加强。`;

        // 学科成绩详细分析（约150字）
        const subjectAnalysis = `从学科成绩分布来看：语文学科成绩稳定，口头表达流畅自然，朗读富有感情，课外阅读量较大，但在写作深度和细节描写方面还有提升空间，需要建立更强的写作自信。数学学科表现突出，思维能力强，解题策略多样，能够举一反三。英语学科基础扎实，单词记忆和书写规范，口语表达有勇气突破。体育、音乐、美术等综合学科表现优异，尤其是音乐方面天赋明显。科学学科实验操作严谨，探究精神值得肯定。道德与法治、信息技术等学科也保持良好水平。`;

        // 总结与建议（约100字）
        const conclusion = `整体而言，${student.name}同学呈现出全面发展的良好势头，各学科均衡发展，综合素质较高。建议寒假期间重点关注以下几个方面：一是通过阅读优秀范文和坚持日记写作来提升写作能力，建立写作自信；二是通过参与体育竞技活动来锻炼情绪调节能力和抗挫折能力；三是强化责任意识的延续性，培养自我管理和时间规划能力。期待下学期看到更加优秀的表现。`;

        return `${opening}\n\n${dimensionAnalysis}\n\n${subjectAnalysis}\n\n${conclusion}`;
    })();

    const oneSentence = "你用行动诠释着做好当下的力量，用真诚编织着与同伴的温暖连接，未来值得期待。";

    const {
        dimensions: baseResolvedDimensions,
        startDimensions: baseResolvedStartDimensions,
        classAverageDimensions: resolvedClassAverageDimensions,
    } = buildStandardRadarSeries(student, radarDimensions, dimensionLabels);
    const canPreviewPortrait = mode === 'mobile' && !configuredOverviewHeader && enableNebulaPreview;

    const [nebulaPreviewSnapshot, setNebulaPreviewSnapshot] = useState(
        () => getTermReportNebulaPreviewSnapshot(),
    );
    const nebulaPreviewOverride = nebulaPreviewSnapshot.overrideRows;
    const nebulaBackdrop = nebulaPreviewSnapshot.backdrop;
    const defaultHostArmShape: NebulaArmShapeMode = portraitChartStyle === 'radar' ? 'radar' : 'spiral';
    const effectiveArmShape = !enableNebulaPreview
        ? defaultHostArmShape
        : (nebulaPreviewSnapshot.armShapeOverridden
            ? nebulaPreviewSnapshot.armShape
            : defaultHostArmShape);
    const useRadianceChart = !configuredOverviewHeader && effectiveArmShape !== 'radar';

    const defaultNebulaRowsKey = baseResolvedDimensions
        .map((dim, idx) => `${dim.label}:${dim.description ?? ''}:${baseResolvedStartDimensions[idx]?.score ?? 60}:${dim.score}`)
        .join('|');

    useEffect(() => {
        if (!canPreviewPortrait || typeof window === 'undefined') return;
        const initialRows: NebulaPreviewDimensionRow[] = baseResolvedDimensions.map((dim, idx) => ({
            label: dim.label,
            description: dim.description,
            baseScore: baseResolvedStartDimensions[idx]?.score ?? 60,
            score: dim.score,
        }));
        const unregister = registerTermReportNebulaHost(initialRows, defaultHostArmShape);
        const unsubscribe = subscribeTermReportNebulaPreview(() => {
            setNebulaPreviewSnapshot(getTermReportNebulaPreviewSnapshot());
        });
        setNebulaPreviewSnapshot(getTermReportNebulaPreviewSnapshot());
        return () => {
            unsubscribe();
            unregister();
        };
    }, [canPreviewPortrait]);

    useEffect(() => {
        if (!canPreviewPortrait || typeof window === 'undefined') return;
        const nextDefaultRows: NebulaPreviewDimensionRow[] = baseResolvedDimensions.map((dim, idx) => ({
            label: dim.label,
            description: dim.description,
            baseScore: baseResolvedStartDimensions[idx]?.score ?? 60,
            score: dim.score,
        }));
        updateTermReportNebulaDefaultRows(nextDefaultRows, defaultHostArmShape);
    }, [defaultNebulaRowsKey, defaultHostArmShape, canPreviewPortrait]);

    const resolvedDimensions = (canPreviewPortrait && nebulaPreviewOverride && nebulaPreviewOverride.length > 0)
        ? nebulaPreviewOverride.map(row => ({
            label: row.label,
            description: row.description,
            score: row.score,
            baseScore: row.baseScore,
            referenceMedian: row.referenceMedian,
            referenceMax: row.referenceMax,
        }))
        : baseResolvedDimensions;
    const resolvedStartDimensions = (canPreviewPortrait && nebulaPreviewOverride && nebulaPreviewOverride.length > 0)
        ? nebulaPreviewOverride.map(row => ({
            label: row.label,
            score: row.baseScore,
        }))
        : baseResolvedStartDimensions;
    const portraitCardTitle = useRadianceChart
        ? (effectiveArmShape === 'radial' ? '太阳光谱图' : '成长星云')
        : '发展雷达图';

    const radarBody = (
        <div className="flex flex-col items-center w-full">
            <FiveEducationRadarSimple
                dimensions={resolvedDimensions}
                startDimensions={resolvedStartDimensions}
                showDescription={showRadarDescription}
            />
        </div>
    );
    const radarCard = configuredOverviewHeader ? (
        <ConfiguredSectionCard title="发展雷达图" icon={TrendingUp}>{radarBody}</ConfiguredSectionCard>
    ) : useRadianceChart ? (
        <div className={`report-page-container tm-sr-nebula-host ${nebulaBackdrop === 'light' ? 'tm-sr-nebula-host--light' : ''}`.trim()}>
            <GrowthRadianceChart
                dimensions={resolvedDimensions}
                startDimensions={resolvedStartDimensions}
                studentName={student.name}
                title={portraitCardTitle}
                interactive={mode === 'mobile'}
                backdrop={nebulaBackdrop}
                armShape={effectiveArmShape === 'radial' ? 'radial' : 'spiral'}
            />
        </div>
    ) : (
        <ReportCard className="bg-gradient-to-b from-[var(--tm-brand-primary-soft,#FFFDF2)] to-[var(--tm-bg-surface,#FFFFFF)] pb-4">
            <div className="text-[14px] font-bold text-[var(--tm-text-primary,#262D34)] mb-2 text-center tracking-tight">{portraitCardTitle}</div>
            {radarBody}
        </ReportCard>
    );
    const subjectBody = (
        <SubjectGradesChart subjects={MOCK_SUBJECTS} onSubjectClick={onSubjectClick} showClickHint={showSubjectClickHint} />
    );
    const subjectResultsCard = configuredOverviewHeader ? (
        <ConfiguredSectionCard title="学科学习" icon={BookOpen}>{subjectBody}</ConfiguredSectionCard>
    ) : (
        <ReportCard>{subjectBody}</ReportCard>
    );
    function renderOrderedGrowthContent() {
        return sectionOrder ? (
            <div className="space-y-4">
                {sectionOrder
                    .filter(sectionId => ['medals', 'growth-radar', 'five-education-detail', 'subject-results', 'highlights', 'overall'].includes(sectionId))
                    .filter(sectionId => sectionId === 'medals' ? Boolean(medalsContent) : sectionId === 'growth-radar' ? showRadar : sectionId === 'five-education-detail' ? Boolean(fiveEducationDetailContent) : sectionId === 'subject-results' ? showSubjectResults : sectionId === 'highlights' ? showHighlights : showOverall)
                    .map(sectionId => {
                        if (sectionId === 'medals') return medalsContent ? <div key={sectionId} id="section-medals" className="scroll-mt-[100px]">{medalsContent}</div> : null;
                        if (sectionId === 'growth-radar') return <div key={sectionId} id="section-growth-radar" className="scroll-mt-[100px]">{radarCard}</div>;
                        if (sectionId === 'five-education-detail') return <div key={sectionId} id="section-five-education-detail" className="scroll-mt-[100px]">{fiveEducationDetailContent}</div>;
                        if (sectionId === 'subject-results') return <div key={sectionId} id="section-subject-results" className="scroll-mt-[100px]">{subjectResultsCard}</div>;
                        if (sectionId === 'highlights') return <HighbrightMomentsContent key={sectionId} student={student} id="section-highlights" neutralEditAction={neutralEditAction} />;
                        return <React.Fragment key={sectionId}>{configuredOverviewHeader ? configuredOverallContent : overallContent}</React.Fragment>;
                    })}
            </div>
        ) : null;
    }
    const overallContent = sectionFilteringEnabled ? (
        showOverall && <div id="section-overall" className="scroll-mt-[100px]">
            <ReportSectionHeader
                title="老师眼中的你"
                subTitle="Overall"
                icon={Star}
                className="mt-4"
                rightElement={
                    <button className={REPORT_EDIT_BTN_NEUTRAL_CLASS}>
                        <PenLine className="w-3.5 h-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
                        <span className="text-[12px] font-semibold">编辑</span>
                    </button>
                }
            />
            <ReportCard className="mb-4">
                <RichTextDisplay
                    html={(student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.overallAssessment : MOCK_TERM_REPORT_AI_DATA.overallAssessment)
                        .replace(/{name}/g, student.name.length > 2 ? student.name.substring(student.name.length - 2) : student.name)}
                />
            </ReportCard>
        </div>
    ) : (
        <div>
            <ReportSectionHeader
                title="老师眼中的你"
                subTitle="Overall"
                icon={Star}
                className="mt-4"
                rightElement={
                    <button className={REPORT_EDIT_BTN_NEUTRAL_CLASS}>
                        <PenLine className="w-3.5 h-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
                        <span className="text-[12px] font-semibold">编辑</span>
                    </button>
                }
            />
            <ReportCard className="mb-4">
                <RichTextDisplay
                    html={(student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.overallAssessment : MOCK_TERM_REPORT_AI_DATA.overallAssessment)
                        .replace(/{name}/g, student.name.length > 2 ? student.name.substring(student.name.length - 2) : student.name)}
                />
            </ReportCard>
        </div>
    );
    const configuredOverallContent = showOverall ? (
        <div id="section-overall" className="scroll-mt-[100px]">
            <ConfiguredSectionCard
                title="老师眼中的你"
                icon={Star}
                rightElement={(
                    <button className={REPORT_EDIT_BTN_NEUTRAL_CLASS}>
                        <PenLine className="h-3.5 w-3.5" />
                        <span className="text-[12px] font-semibold">编辑</span>
                    </button>
                )}
            >
                <RichTextDisplay
                    html={(student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.overallAssessment : MOCK_TERM_REPORT_AI_DATA.overallAssessment)
                        .replace(/{name}/g, student.name.length > 2 ? student.name.substring(student.name.length - 2) : student.name)}
                />
            </ConfiguredSectionCard>
        </div>
    ) : null;
    const isFlatMobileReport = mode === 'mobile' && !configuredOverviewHeader && !sectionFilteringEnabled;
    if (isFlatMobileReport) {
        return (
            <ReportCategory
                id={id}
                title={TERM_REPORT_CATEGORY_MAP.overview.title}
            >
                {showRadar && (
                    useRadianceChart ? (
                        <>
                            <GrowthRadianceChart
                                dimensions={resolvedDimensions}
                                startDimensions={resolvedStartDimensions}
                                studentName={student.name}
                                title={portraitCardTitle}
                                interactive
                                backdrop={nebulaBackdrop}
                                armShape={effectiveArmShape === 'radial' ? 'radial' : 'spiral'}
                            />
                            {showDualPortrait && (
                                <ReportSectionCard title="发展雷达图">
                                    {radarBody}
                                </ReportSectionCard>
                            )}
                        </>
                    ) : (
                        <ReportSectionCard title={portraitCardTitle}>
                            {radarBody}
                        </ReportSectionCard>
                    )
                )}
                {showSubjectResults && (
                    <ReportSectionCard title="学科学习">
                        <SubjectGradesChart
                            subjects={MOCK_SUBJECTS}
                            onSubjectClick={onSubjectClick}
                            showClickHint={showSubjectClickHint}
                            hideTitle
                        />
                    </ReportSectionCard>
                )}
            </ReportCategory>
        );
    }

    const isFixedA4Overview = mode === 'a4' && !configuredOverviewHeader && !sectionFilteringEnabled && !showFullContent;
    if (isFixedA4Overview) {
        return (
            <ReportPageContainer mode="a4" id={id}>
                <A4CategoryHeader
                    orderLabel={TERM_REPORT_CATEGORY_MAP.overview.orderLabel}
                    title={TERM_REPORT_CATEGORY_MAP.overview.title}
                />
                <div className="tm-sr-a4-card-stack">
                    {showRadar && (
                        useRadianceChart ? (
                            <>
                                <GrowthRadianceChart
                                    dimensions={resolvedDimensions}
                                    startDimensions={resolvedStartDimensions}
                                    studentName={student.name}
                                    title={portraitCardTitle}
                                    interactive={false}
                                    backdrop={nebulaBackdrop}
                                    armShape={effectiveArmShape === 'radial' ? 'radial' : 'spiral'}
                                />
                                {showDualPortrait && (
                                    <ReportSectionCard title="发展雷达图">
                                        {radarBody}
                                    </ReportSectionCard>
                                )}
                            </>
                        ) : (
                            <ReportSectionCard title={portraitCardTitle}>
                                {radarBody}
                            </ReportSectionCard>
                        )
                    )}
                    {showSubjectResults && (
                        <ReportSectionCard title="学科学习">
                            <SubjectGradesChart
                                subjects={MOCK_SUBJECTS}
                                onSubjectClick={onSubjectClick}
                                showClickHint={false}
                                hideTitle
                            />
                        </ReportSectionCard>
                    )}
                </div>
            </ReportPageContainer>
        );
    }

    return (
        <ReportPageContainer mode={mode} id={id} className={configuredOverviewHeader ? 'configured-section-host configured-overview-host' : ''}>
            {configuredOverviewHeader ? (
                showConfiguredOverviewIntro && <div className="configured-overview-header mb-5 flex justify-center py-1">
                    <h2 className="text-2xl font-black leading-tight text-slate-900">成长概览</h2>
                </div>
            ) : (
                <ReportSectionHeader title="成长概览" subTitle="Overview" icon={TrendingUp} />
            )}

            {(!configuredOverviewHeader || showConfiguredOverviewIntro) && (
                <ReportCaption className="mb-4 text-center">
                    综合展示五育发展与学科表现，全方位了解本学期成长情况
                </ReportCaption>
            )}

            {sectionFilteringEnabled && sectionOrder ? renderOrderedGrowthContent() : sectionFilteringEnabled ? (
                (showRadar || showSubjectResults) && (
                    <div className="grid grid-cols-1 gap-4 mb-4">
                        {showRadar && <div id="section-growth-radar" className="scroll-mt-[100px]">{radarCard}</div>}
                        {showSubjectResults && <div id="section-subject-results" className="scroll-mt-[100px]">{subjectResultsCard}</div>}
                    </div>
                )
            ) : (showRadar || showSubjectResults) && (
                <div className="grid grid-cols-1 gap-4 mb-4">
                    {showRadar && radarCard}
                    {showSubjectResults && subjectResultsCard}
                </div>
            )}

            {!sectionOrder && showHighlights && (
                <HighbrightMomentsContent student={student} id="section-highlights" className="mb-4" neutralEditAction={neutralEditAction} />
            )}

            {/* 五育亮点（仅男生版显示，学校可隐藏） */}
            {showFullContent && showFiveEducationHighlights && (
                <ReportCard className="mb-4">
                    <div className="text-sm font-bold text-[var(--tm-text-primary,#262D34)] mb-3 flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
                        五育发展亮点
                    </div>
                    <div className="space-y-2.5">
                        {highlights.map((h, i) => (
                            <div key={i} className="flex gap-2.5 items-start">
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${h.color} mt-0.5`}>
                                    {h.label}
                                </span>
                                <div className="flex-1 text-xs text-[var(--tm-text-secondary,#646E7A)] leading-relaxed">
                                    {h.text}
                                </div>
                            </div>
                        ))}
                    </div>
                </ReportCard>
            )}

            {!sectionOrder && overallContent}

            {/* 教师寄语（仅男生版显示） */}
            {showFullContent && (
                <div className="relative pt-4 border-t border-[var(--tm-border-subtle,#EAEFF5)]">
                    <div className="text-sm font-bold text-[var(--tm-brand-primary-strong,#9E5D00)] mb-2 flex items-center gap-2">
                        <Star className="w-4 h-4" /> 教师寄语
                    </div>
                    <div className="px-4 text-base font-serif font-medium text-[var(--tm-text-primary,#262D34)] text-center leading-relaxed italic">
                        {oneSentence}
                    </div>
                </div>
            )}
        </ReportPageContainer>
    );
};

// 综合评价单卡（供手机端与 A4 固定页数版式的「综合评价与建议」分类复用）
const TermOverallEvaluationCard = ({
    student,
    id = 'section-overall',
    showEdit = true,
    title = '老师眼中的你',
}: {
    student: Student;
    id?: string;
    showEdit?: boolean;
    title?: string;
}) => {
    const overallHtml = (student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.overallAssessment : MOCK_TERM_REPORT_AI_DATA.overallAssessment)
        .replace(/{name}/g, student.name.length > 2 ? student.name.substring(student.name.length - 2) : student.name);
    return (
        <ReportSectionCard
            id={id}
            title={title}
            surface="highlight"
            dataTermCard="overall"
            onEdit={showEdit ? () => {} : undefined}
            editAriaLabel={`编辑${title}`}
            className="scroll-mt-[100px]"
        >
            <RichTextDisplay html={overallHtml} className="tm-sr-rich-prose" />
        </ReportSectionCard>
    );
};

// A4 固定页数版式第 3 页：02 成长印记（高光时刻单卡一页自适应排布）
const PageA4Imprints = ({
    student,
    orderLabel = TERM_REPORT_CATEGORY_MAP.imprints.orderLabel,
}: {
    student: Student;
    orderLabel?: string;
    key?: any;
}) => (
    <ReportPageContainer mode="a4">
        <A4CategoryHeader
            orderLabel={orderLabel}
            title={TERM_REPORT_CATEGORY_MAP.imprints.title}
        />
        <HighbrightMomentsContent student={student} flatMobile a4Compact />
    </ReportPageContainer>
);

// 川大附小定制版专属：综合评价与建议 → 五力分析（生活力、共情力、内驱力、思辨力、创造力）
const ChuandaFiveForcesCard = ({
    student,
    id,
    hideEdit = false,
}: {
    student: Student;
    id?: string;
    hideEdit?: boolean;
}) => {
    const [items, setItems] = useState<ChuandaFiveForceItem[]>(() => buildChuandaFiveForces(student));
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        setItems(buildChuandaFiveForces(student));
        setIsEditing(false);
    }, [student.id, student.gender]);

    const handleChange = (index: number, nextText: string) => {
        setItems(prev => prev.map((item, idx) => (idx === index ? { ...item, analysis: nextText } : item)));
    };

    return (
        <ReportSectionCard
            id={id}
            title="五力分析"
            onEdit={hideEdit ? undefined : () => setIsEditing(prev => !prev)}
            editLabel={isEditing ? '完成' : '编辑'}
            editActive={isEditing}
            editAriaLabel={isEditing ? '完成五力分析编辑' : '编辑五力分析'}
            className="scroll-mt-[100px]"
        >
            <div className="tm-sr-inline-list tm-sr-inline-list--no-intro">
                {items.map((item, idx) => (
                    <div key={item.id} className="tm-sr-inline-item">
                        <span className={`tm-sr-inline-item__dot tm-sr-inline-item__dot--${item.tone}`} aria-hidden="true" />
                        <div className="tm-sr-inline-item__content">
                            <h4 className="tm-sr-inline-item__title">{item.label}</h4>
                            {!hideEdit && isEditing ? (
                                <textarea
                                    value={item.analysis}
                                    onChange={event => handleChange(idx, event.target.value)}
                                    rows={3}
                                    className="mt-1.5 w-full resize-none rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-input-border,#C3CCD6)] bg-[var(--tm-input-bg,#FFFFFF)] p-2.5 text-[13px] leading-[1.65] text-[var(--tm-input-text,#262D34)] outline-none focus-visible:border-[var(--tm-input-focus-border,#F2B807)]"
                                />
                            ) : (
                                <p className="tm-sr-inline-item__text">{item.analysis}</p>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </ReportSectionCard>
    );
};

// A4 固定页数版式：综合评价与建议（总体评价 + [川大附小五力分析] + 成长建议 + 亲子活动指南合排 1 页）
const PageA4GuidanceSummary = ({
    student,
    orderLabel = TERM_REPORT_CATEGORY_MAP.guidance.orderLabel,
    growthAdvice,
    parentActivityGuide,
    showFiveForces = false,
}: {
    student: Student;
    orderLabel?: string;
    growthAdvice?: string;
    parentActivityGuide?: string;
    showFiveForces?: boolean;
    key?: any;
}) => (
    <ReportPageContainer mode="a4">
        <A4CategoryHeader
            orderLabel={orderLabel}
            title={TERM_REPORT_CATEGORY_MAP.guidance.title}
        />
        <div className="tm-sr-a4-card-stack">
            {!showFiveForces && <TermOverallEvaluationCard student={student} showEdit={false} />}
            {showFiveForces && <ChuandaFiveForcesCard student={student} hideEdit />}
            <div className="tm-sr-a4-guidance-grid">
                <PageComprehensiveGrowthAdvice student={student} mode="mobile" growthAdvice={growthAdvice} hideEdit />
                <PageSimpleParentChildActivities student={student} mode="mobile" parentActivityGuide={parentActivityGuide} hideEdit />
            </div>
            {showFiveForces && <TermOverallEvaluationCard student={student} showEdit={false} title="老师对我说" />}
        </div>
    </ReportPageContainer>
);

// A4 固定页数版式末页：成长留言（家长对我说 + 我对自己说，已录入显示内容，未录入保留书写线）
const PageA4Messages = ({
    student,
    studentKey,
    orderLabel = '04',
}: {
    student: Student;
    studentKey?: string;
    orderLabel?: string;
    key?: any;
}) => (
    <ReportPageContainer mode="a4">
        <A4CategoryHeader
            orderLabel={orderLabel}
            title="成长留言"
        />
        <TermReportMessagesSection
            studentKey={studentKey ?? student.id}
            period={TERM_REPORT_PERIOD.id}
            editable={false}
            a4Mode
        />
    </ReportPageContainer>
);

// 新增：合并的成长建议板块（包含优势拔高、差项补足）
const PageComprehensiveGrowthAdvice = ({ mode = 'a4', id, student, neutralStrong = false, neutralEditAction = false, growthAdvice, hideEdit = false, title = '成长建议' }: { mode?: 'a4' | 'mobile', id?: string, student: Student, neutralStrong?: boolean, neutralEditAction?: boolean, growthAdvice?: string, hideEdit?: boolean, title?: string, key?: any }) => {
    // 成长建议内容（约800字，包含优势拔高和差项补足）
    const advice = `亲爱的家长，根据${student.name}同学本学期的综合表现，我们为您提供以下成长建议：

一、优势拔高方向

1. 学科优势的深化提升
${student.name}在数学逻辑思维方面表现突出，建议寒假期间可以尝试接触一些趣味数学题目或数学思维训练，如数独、华罗庚金杯等趣味竞赛题型，不以竞赛为目的，而是通过挑战性问题来进一步激发数学兴趣，培养更加灵活的解题思路。同时，音乐艺术方面的天赋值得继续培养，可以考虑在原有基础上学习一些音乐理论知识，或者尝试参加校外合唱团的活动，让艺术才能得到更专业的指导。

2. 自律品质的延展应用
在体育锻炼和日常行为中展现出的自律性非常难得，建议将这种品质延展到时间管理和学习规划中。可以尝试让孩子自主制定每日或每周计划，家长从旁辅助但不过度干预，逐步培养独立管理时间的能力。这种自我管理能力会成为未来学习和生活中的重要竞争力。

二、需要关注的提升空间

1. 写作能力的建立与突破
虽然口头表达流畅，但在写作方面还需要建立更强的信心。建议从每天10分钟的自由写作开始，内容不限，可以是日记、观察记录或读后感，重点在于养成动笔的习惯。同时，多阅读优秀范文，学习如何组织文章结构、如何进行细节描写。家长可以每周与孩子一起选择一篇他/她的作品进行讨论，多给予肯定和鼓励，而非纠错批评，让孩子逐步建立写作的信心。

2. 情绪管理能力的培养
在体育竞技等对抗性项目中，情绪管理还需要提升。建议家长在日常生活中有意识地和孩子讨论情绪话题，教会孩子识别、表达和调节自己的情绪。可以通过绘本、电影等媒介进行情绪教育，也可以在孩子遇到挫折时，引导他/她用"暂停-深呼吸-思考-行动"的方式来应对，逐步从情景依赖向主动调节转变。

3. 责任意识的延续性培养
劳动意识很好，但在记录和反思方面有待加强。建议建立一个"成长记录本"，引导孩子在完成任务后简单记录过程和感受，培养"做中思、思中悟"的习惯。这不仅能提升责任感，还能培养元认知能力，让孩子学会从经验中总结方法。

三、寒假重点行动建议

1. 每天坚持20分钟自由写作，不限题材，重在养成习惯
2. 每周进行1-2次家庭运动竞赛，在竞争中练习情绪调节
3. 制定并执行个人寒假计划表，培养时间管理能力
4. 阅读3-5本适龄书籍，并尝试写简短的读后感或思维导图
5. 参与家庭劳动的同时，记录劳动日记，分享劳动感受

以上建议希望能为孩子的成长提供参考。每个孩子都是独特的个体，成长需要时间和耐心。让我们携手努力，陪伴孩子健康快乐地成长。`;

    const resolvedHtml = growthAdvice ?? (student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.growthAdvice : MOCK_TERM_REPORT_AI_DATA.growthAdvice);
    const parsed = useMemo(() => parseStructuredReportHtml(resolvedHtml), [resolvedHtml]);

    if (mode === 'mobile' && !neutralEditAction) {
        return (
            <ReportSectionCard
                id={id}
                title={title}
                onEdit={hideEdit ? undefined : () => {}}
                className="scroll-mt-[100px]"
            >
                {parsed.items.length > 0 ? (
                    <>
                        {parsed.intro && <p className="tm-sr-card-intro">{parsed.intro}</p>}
                        <div className={`tm-sr-inline-list ${parsed.intro ? '' : 'tm-sr-inline-list--no-intro'}`.trim()}>
                            {parsed.items.map((item, idx) => (
                                <div key={`${idx}-${item.title}`} className="tm-sr-inline-item">
                                    <span className="tm-sr-inline-item__index">{String(idx + 1).padStart(2, '0')}</span>
                                    <div className="tm-sr-inline-item__content">
                                        <h4 className="tm-sr-inline-item__title">{item.title}</h4>
                                        <p className="tm-sr-inline-item__text">{item.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <RichTextDisplay html={resolvedHtml} className="tm-sr-rich-prose" neutralStrong={neutralStrong} />
                )}
            </ReportSectionCard>
        );
    }

    const editAction = (
        <button className={REPORT_EDIT_BTN_NEUTRAL_CLASS}>
            <PenLine className="h-3.5 w-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
            <span className="text-[12px] font-semibold">编辑</span>
        </button>
    );
    const body = (
        <RichTextDisplay
            html={resolvedHtml}
            className="space-y-4"
            neutralStrong={neutralStrong}
        />
    );
    return (
        <ReportPageContainer mode={mode} id={id} className={neutralEditAction ? 'configured-section-host' : ''}>
            {neutralEditAction ? (
                <ConfiguredSectionCard title="成长建议" icon={Layers} rightElement={editAction}>{body}</ConfiguredSectionCard>
            ) : <>
            <ReportSectionHeader
                title="成长建议"
                subTitle="Advice"
                icon={Layers}
                rightElement={editAction}
            />
            <ReportCard className="mb-4">{body}</ReportCard>
            </>}
        </ReportPageContainer>
    );
};

// 新增：简化的亲子活动板块（纯文本）
const PageSimpleParentChildActivities = ({ mode = 'a4', id, student, neutralStrong = false, neutralEditAction = false, parentActivityGuide, hideEdit = false, title = '家校共育' }: { mode?: 'a4' | 'mobile', id?: string, student: Student, neutralStrong?: boolean, neutralEditAction?: boolean, parentActivityGuide?: string, hideEdit?: boolean, title?: string, key?: any }) => {
    const activities = `为促进孩子全面发展，建议家长在寒假期间安排以下高质量的亲子活动：

一、学习成长类活动

1. 周末阅读分享会
每周日晚饭后，家长和孩子各分享本周最喜欢的一本书或一篇文章，交流阅读心得。这不仅能培养阅读习惯，提升表达能力，还能增进亲子沟通。建议准备书籍和笔记本，每次活动时间约30分钟。

2. 家庭学习计划制定
与孩子一起制定学习计划，让孩子学会时间管理和目标设定。家长可以提供建议但不强制，培养孩子的自主学习能力。每周回顾一次计划执行情况，及时调整。

二、运动健康类活动

1. 家庭运动挑战
制定家庭运动计划，如晨跑、跳绳、羽毛球等，全家人共同参与并记录打卡。可以设置小目标和奖励机制，增强体质的同时培养运动习惯，提升家庭凝聚力。建议每天30分钟，准备运动装备和打卡表。

2. 户外自然探索
利用周末或假期进行户外活动，如爬山、公园徒步、植物观察等。鼓励孩子记录自然观察日志，拍照记录有趣的发现。这能开阔视野，培养观察力，增强环保意识。建议每次活动半天至一天，准备观察笔记、相机和野外指南。

三、艺术创造类活动

1. 创意手工时光
每月一次手工制作活动，可以是绘画、折纸、陶艺、编织等。完成作品后合影留念，建立家庭作品展示角。这能培养动手能力和创造力，记录成长足迹。建议每次1-2小时，准备相应的手工材料。

2. 家庭音乐时光
鉴于孩子在音乐方面的天赋，可以安排家庭音乐活动，如一起欣赏音乐会、学唱歌曲、乐器演奏等。创造音乐氛围，让艺术成为家庭生活的一部分。

四、生活实践类活动

1. 家务劳动实践
安排孩子参与适当的家务劳动，如整理房间、协助做饭、照顾植物等。重要的是引导孩子在劳动后记录感受和收获，培养责任意识和生活技能。

2. 社区志愿服务
寒假期间可以带孩子参加一些社区志愿活动，如图书馆整理、社区清洁、帮助邻居等。培养社会责任感和奉献精神。

温馨提示：
- 活动安排要考虑孩子的兴趣和实际情况，不要过度安排
- 重在过程中的陪伴和互动，而非结果的完美
- 鼓励孩子表达想法，尊重孩子的选择
- 适当记录活动过程，留下美好回忆`;
    const resolvedHtml = parentActivityGuide ?? (student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE.parentActivityGuide : MOCK_TERM_REPORT_AI_DATA.parentActivityGuide);
    const parsed = useMemo(() => parseStructuredReportHtml(resolvedHtml), [resolvedHtml]);
    const activityTones: Array<'sky' | 'gold' | 'teal' | 'apricot'> = ['sky', 'gold', 'teal', 'apricot'];

    if (mode === 'mobile' && !neutralEditAction) {
        return (
            <ReportSectionCard
                id={id}
                title={title}
                onEdit={hideEdit ? undefined : () => {}}
                className="scroll-mt-[100px]"
            >
                {parsed.items.length > 0 ? (
                    <>
                        {parsed.intro && <p className="tm-sr-card-intro">{parsed.intro}</p>}
                        <div className={`tm-sr-inline-list ${parsed.intro ? '' : 'tm-sr-inline-list--no-intro'}`.trim()}>
                            {parsed.items.map((item, idx) => (
                                <div key={`${idx}-${item.title}`} className="tm-sr-inline-item">
                                    <span
                                        className="tm-sr-inline-item__dot"
                                        data-tone={activityTones[idx % activityTones.length]}
                                        aria-hidden="true"
                                    />
                                    <div className="tm-sr-inline-item__content">
                                        <h4 className="tm-sr-inline-item__title">{item.title}</h4>
                                        <p className="tm-sr-inline-item__text">{item.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <RichTextDisplay html={resolvedHtml} className="tm-sr-rich-prose" neutralStrong={neutralStrong} />
                )}
            </ReportSectionCard>
        );
    }

    const editAction = (
        <button className={REPORT_EDIT_BTN_NEUTRAL_CLASS}>
            <PenLine className="h-3.5 w-3.5 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
            <span className="text-[12px] font-semibold">编辑</span>
        </button>
    );
    const body = (
        <RichTextDisplay
            html={resolvedHtml}
            className="space-y-4"
            neutralStrong={neutralStrong}
        />
    );
    return (
        <ReportPageContainer mode={mode} id={id} className={neutralEditAction ? 'configured-section-host' : ''}>
            {neutralEditAction ? (
                <ConfiguredSectionCard title="家校共育" icon={Users} rightElement={editAction}>{body}</ConfiguredSectionCard>
            ) : <>
            <ReportSectionHeader
                title="家校共育"
                subTitle="Activities"
                icon={Users}
                rightElement={editAction}
            />
            <ReportCard>{body}</ReportCard>
            </>}
        </ReportPageContainer>
    );
};

// 新增：高光时刻板块
type HighlightImageKey =
    | 'award-certificate-default'
    | 'daily-default-growth'
    | 'daily-kindness-collaboration'
    | 'daily-classroom-thinking'
    | 'daily-labor-service'
    | 'daily-sports-vitality'
    | 'daily-art-creativity';

type HighlightMoment = {
    type: 'award' | 'dailyRecord';
    description: string;
    imageUrl: string;
    defaultImageKey: HighlightImageKey | '';
};

const getHighlightImage = (item: HighlightMoment) => item.imageUrl || '';

const normalizeHighlightMoments = (data: any): HighlightMoment[] => {
    if (Array.isArray(data.highlightMoments)) {
        return data.highlightMoments.map((item: any) => ({
            type: item.type === 'award' ? 'award' : 'dailyRecord',
            description: item.description || '',
            imageUrl: item.imageUrl || '',
            defaultImageKey: '',
        }));
    }
    return (data.highlights || []).map((item: any) => ({
        type: item.isAward ? 'award' : 'dailyRecord',
        description: item.description || item.achievement || '',
        imageUrl: item.imageUrl || '',
        defaultImageKey: '',
    }));
};

const HighlightImagePreview = ({ image, onClose }: { image: string; onClose: () => void }) => {
    const [previewBounds, setPreviewBounds] = useState({ left: 0, top: 0, width: 393, height: window.innerHeight });

    useEffect(() => {
        const updateBounds = () => {
            const target = document.getElementById('main-scroll-container') || document.getElementById('report-scroll-container');
            const rect = target?.getBoundingClientRect();
            setPreviewBounds({
                left: rect?.left ?? 0,
                top: rect?.top ?? 0,
                width: rect?.width ?? window.innerWidth,
                height: rect?.height ?? window.innerHeight,
            });
        };

        updateBounds();
        window.addEventListener('resize', updateBounds);
        window.addEventListener('scroll', updateBounds, true);
        return () => {
            window.removeEventListener('resize', updateBounds);
            window.removeEventListener('scroll', updateBounds, true);
        };
    }, []);

    if (typeof document === 'undefined') return null;

    return createPortal(
        <div
            className="fixed z-[9999] flex items-center justify-center bg-[var(--tm-mask-media)] p-3 backdrop-blur-md highlight-preview-backdrop"
            style={{
                left: previewBounds.left,
                top: previewBounds.top,
                width: previewBounds.width,
                height: previewBounds.height,
            }}
            onClick={onClose}
        >
            <div className="absolute left-0 right-0 top-3 z-[10000] flex items-start justify-end px-4">
                <button
                    className="text-white/90 hover:text-white bg-white/10 rounded-full p-2 transition-colors border border-white/20 backdrop-blur-md"
                    onClick={(e) => { e.stopPropagation(); onClose(); }}
                    aria-label="关闭大图预览"
                >
                    <X className="w-8 h-8" />
                </button>
            </div>
            <div className="relative max-w-full max-h-full overflow-hidden flex flex-col items-center pt-14">
                <img
                    src={image}
                    className="highlight-preview-image object-contain rounded-lg shadow-2xl"
                    style={{
                        width: `calc(${previewBounds.width}px - 24px)`,
                        maxHeight: `calc(${previewBounds.height}px - 152px)`,
                    }}
                    alt="预览"
                    onClick={onClose}
                />
            </div>
        </div>,
        document.body
    );
};

/** 同步记录教师端当前会话对学生高光时刻的编辑与上传照片，确保点击「导出 → A4 打印版」时立即呈现最新大图 */
const liveHighlightEditsByStudentId = new globalThis.Map<string, HighlightMoment[]>();
const liveCaotangHighlightsByStudentId = new globalThis.Map<string, ReadonlyArray<{ description: string; imageUrl?: string }>>();
const liveCaotangSnapshotByStudentId = new globalThis.Map<string, CustomFootprintLiveSnapshot>();

const HighbrightMomentsContent = ({ id, student, className = "", neutralEditAction = false, flatMobile = false, a4Compact = false, hideEdit = false, title = '高光时刻' }: { id?: string, student: Student, className?: string, neutralEditAction?: boolean, flatMobile?: boolean, a4Compact?: boolean, hideEdit?: boolean, title?: string, key?: any }) => {
    const data = student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE : MOCK_TERM_REPORT_AI_DATA;
    const [highlights, setHighlights] = useState<HighlightMoment[]>(
        () => liveHighlightEditsByStudentId.get(student.id) ?? normalizeHighlightMoments(data),
    );
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [uploadSheetIndex, setUploadSheetIndex] = useState<number | null>(null);
    const [sheetBounds, setSheetBounds] = useState({
        left: 0,
        top: 0,
        width: 393,
        height: typeof window !== 'undefined' ? window.innerHeight : 852,
    });

    useEffect(() => {
        setHighlights(liveHighlightEditsByStudentId.get(student.id) ?? normalizeHighlightMoments(data));
        setIsEditing(false);
        setUploadSheetIndex(null);
    }, [student.id, student.gender]);

    useEffect(() => {
        liveHighlightEditsByStudentId.set(student.id, highlights);
    }, [student.id, highlights]);

    useEffect(() => {
        if (uploadSheetIndex === null) return;

        const updateBounds = () => {
            const target = document.getElementById('main-scroll-container') || document.getElementById('report-scroll-container');
            const rect = target?.getBoundingClientRect();
            setSheetBounds({
                left: rect?.left ?? 0,
                top: rect?.top ?? 0,
                width: rect?.width ?? window.innerWidth,
                height: rect?.height ?? window.innerHeight,
            });
        };

        updateBounds();
        window.addEventListener('resize', updateBounds);
        window.addEventListener('scroll', updateBounds, true);
        return () => {
            window.removeEventListener('resize', updateBounds);
            window.removeEventListener('scroll', updateBounds, true);
        };
    }, [uploadSheetIndex]);

    const handleAdd = () => {
        setIsEditing(true);
        setHighlights([
            ...highlights,
            {
                type: 'dailyRecord',
                description: '请填写这个学期里真实、具体、值得被看见的高光时刻。',
                imageUrl: '',
                defaultImageKey: ''
            }
        ]);
    };

    const handleDelete = (index: number) => {
        const newList = [...highlights];
        newList.splice(index, 1);
        setHighlights(newList);
    };

    const handleChange = (index: number, field: keyof HighlightMoment, value: any) => {
        const newList = [...highlights];
        newList[index] = { ...newList[index], [field]: value };
        setHighlights(newList);
    };

    const handleFileChange = (index: number, file?: File) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                handleChange(index, 'imageUrl', reader.result);
                setUploadSheetIndex(null);
            }
        };
        reader.readAsDataURL(file);
    };

    const renderPhoneSheet = (content: React.ReactNode, zIndex: number, onClose: () => void) => {
        if (typeof document === 'undefined') return null;

        return createPortal(
            <div
                className="fixed flex items-end justify-center bg-[var(--tm-mask)] p-4 backdrop-blur-sm"
                style={{
                    ...(teacherBrandCssVariables as React.CSSProperties),
                    left: sheetBounds.left,
                    top: sheetBounds.top,
                    width: sheetBounds.width,
                    height: sheetBounds.height,
                    zIndex,
                }}
                onClick={onClose}
            >
                {content}
            </div>,
            document.body
        );
    };

    const highlightCards = (
        <>
            <div className={flatMobile ? (a4Compact && highlights.length > 1 ? 'tm-sr-a4-highlight-grid' : 'tm-sr-highlight-list') : 'grid grid-cols-1 gap-4'}>
                {highlights.map((item, idx) => {
                    const resolvedImage = getHighlightImage(item);
                    const hasImage = Boolean(resolvedImage);
                    const indexLabel = String(idx + 1).padStart(2, '0');
                    const editableMode = !hideEdit && !a4Compact && isEditing;

                    const mediaNode = hasImage ? (
                        <div
                            className={`${flatMobile ? 'tm-sr-highlight-item__media' : 'w-full h-48 bg-[var(--tm-bg-surface-soft,#F3F6FA)] relative overflow-hidden rounded-[var(--tm-radius-control-compact,8px)]'} transition-transform ${!editableMode ? 'cursor-pointer active:scale-[0.99]' : ''}`}
                            onClick={() => !editableMode && setPreviewImage(resolvedImage)}
                        >
                            <img
                                src={resolvedImage}
                                alt={`高光时刻 ${indexLabel}`}
                                className={`w-full h-full object-cover transition-transform duration-300 ${!editableMode ? 'active:scale-105' : ''}`}
                            />

                            {editableMode ? (
                                <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-[var(--tm-mask)] backdrop-blur-[2px]">
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            setUploadSheetIndex(idx);
                                        }}
                                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[var(--tm-brand-primary,#FFCE26)] px-3.5 text-xs font-semibold text-[var(--tm-brand-primary-foreground,#4A2B04)] shadow-sm active:bg-[var(--tm-brand-primary-pressed,#F2B807)]"
                                    >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                        更换图片
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            handleChange(idx, 'imageUrl', '');
                                        }}
                                        className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white/90 px-3 text-xs font-semibold text-[var(--tm-text-primary,#262D34)] shadow-sm"
                                    >
                                        移除图片
                                    </button>
                                </div>
                            ) : (
                                <div className="absolute bottom-2.5 right-2.5 bg-black/50 backdrop-blur-sm text-white text-[11px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
                                    查看大图
                                </div>
                            )}
                        </div>
                    ) : editableMode ? (
                        <button
                            type="button"
                            onClick={() => setUploadSheetIndex(idx)}
                            className="tm-sr-highlight-item__add-photo"
                        >
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                            <span>添加照片（可选）</span>
                        </button>
                    ) : null;

                    if (flatMobile) {
                        return (
                            <div key={idx} className="tm-sr-highlight-item">
                                <div className="tm-sr-highlight-item__rail" aria-hidden="true">
                                    <span className="tm-sr-highlight-item__num">{indexLabel}</span>
                                </div>
                                <div className="tm-sr-highlight-item__main">
                                    {editableMode ? (
                                        <>
                                            <div className="tm-sr-highlight-item__edit-bar">
                                                <span className="tm-sr-highlight-item__edit-label">第 {indexLabel} 条</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(idx)}
                                                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tm-status-negative-soft,#FFF4F2)] text-[var(--tm-status-negative-text,#D13232)]"
                                                    aria-label={`删除第${idx + 1}条高光时刻`}
                                                >
                                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                </button>
                                            </div>
                                            <textarea
                                                className="w-full min-h-[88px] resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] p-2.5 text-[13px] leading-[1.65] text-[var(--tm-input-text)] outline-none focus-visible:border-[var(--tm-input-focus-border)] focus-visible:ring-2 focus-visible:ring-[var(--tm-input-focus-ring)]"
                                                value={item.description}
                                                onChange={(e) => handleChange(idx, 'description', e.target.value)}
                                                placeholder="请输入真实、具体、适合展示给学生和家长的高光时刻..."
                                            />
                                        </>
                                    ) : (
                                        <p className="tm-sr-highlight-item__body">{item.description}</p>
                                    )}
                                    {mediaNode}
                                </div>
                            </div>
                        );
                    }

                    return (
                        <ReportCard key={idx} className="overflow-visible p-4 border border-[var(--tm-border-subtle,#EAEFF5)] [box-shadow:var(--tm-shadow-card)] relative group/card rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface,#FFFFFF)]">
                            <div className="flex items-start gap-3">
                                <div className="tm-sr-highlight-item__rail" aria-hidden="true">
                                    <span className="tm-sr-highlight-item__num">{indexLabel}</span>
                                </div>
                                <div className="tm-sr-highlight-item__main">
                                    {editableMode ? (
                                        <>
                                            <div className="tm-sr-highlight-item__edit-bar">
                                                <span className="tm-sr-highlight-item__edit-label">第 {indexLabel} 条</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(idx)}
                                                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tm-status-negative-soft,#FFF4F2)] text-[var(--tm-status-negative-text,#D13232)]"
                                                    aria-label={`删除第${idx + 1}条高光时刻`}
                                                >
                                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                </button>
                                            </div>
                                            <textarea
                                                className="w-full min-h-[100px] resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] p-2.5 text-[14px] leading-[1.7] text-[var(--tm-input-text)] outline-none focus-visible:border-[var(--tm-input-focus-border)] focus-visible:ring-2 focus-visible:ring-[var(--tm-input-focus-ring)]"
                                                value={item.description}
                                                onChange={(e) => handleChange(idx, 'description', e.target.value)}
                                                placeholder="请输入真实、具体、适合展示给学生和家长的高光时刻..."
                                            />
                                        </>
                                    ) : (
                                        <p className="tm-sr-highlight-item__body">{item.description}</p>
                                    )}
                                    {mediaNode}
                                </div>
                            </div>
                        </ReportCard>
                    );
                })}
            </div>

            {!hideEdit && !a4Compact && (isEditing || highlights.length === 0) && (
                <button
                    type="button"
                    onClick={handleAdd}
                    className={flatMobile
                        ? 'tm-sr-add-card-btn tm-sr-highlight-card__add-btn'
                        : 'w-full mt-[var(--tm-layout-card-gap)] py-4 border-2 border-dashed border-[var(--tm-border-control,#C3CCD6)] rounded-[var(--tm-radius-control-compact)] flex items-center justify-center gap-2 text-[var(--tm-text-secondary,#646E7A)] hover:text-[var(--tm-brand-primary-strong,#9E5D00)] hover:border-[var(--tm-brand-primary-pressed,#F2B807)] hover:bg-[var(--tm-brand-primary-soft,#FFFDF2)] transition-colors active:bg-[var(--tm-brand-primary-soft,#FFFDF2)]'
                    }
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    <span className={flatMobile ? 'font-semibold text-[13px]' : 'font-bold text-sm'}>新增一条高光时刻</span>
                </button>
            )}
        </>
    );

    const highlightModals = (
        <>

            {uploadSheetIndex !== null && renderPhoneSheet(
                    <div
                        className="w-full max-w-[360px] rounded-[22px] bg-[var(--tm-bg-surface,#FFFFFF)] p-4 [box-shadow:var(--tm-shadow-sheet)]"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="mb-3 text-center text-[16px] font-semibold text-[var(--tm-text-primary,#262D34)]">上传图片</div>
                        <div className="grid grid-cols-2 gap-[var(--tm-layout-card-gap)]">
                            <div>
                                <input
                                    id={`highlight-camera-${uploadSheetIndex}`}
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    className="hidden"
                                    onChange={(event) => handleFileChange(uploadSheetIndex, event.target.files?.[0])}
                                />
                                <label
                                    htmlFor={`highlight-camera-${uploadSheetIndex}`}
                                    className="flex flex-col items-center justify-center gap-2 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] px-4 py-5 text-sm font-semibold text-[var(--tm-text-primary,#262D34)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,#EAEFF5)]"
                                >
                                    <svg className="h-6 w-6 text-[var(--tm-brand-primary-strong,#9E5D00)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    拍照
                                </label>
                            </div>
                            <div>
                                <input
                                    id={`highlight-upload-${uploadSheetIndex}`}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(event) => handleFileChange(uploadSheetIndex, event.target.files?.[0])}
                                />
                                <label
                                    htmlFor={`highlight-upload-${uploadSheetIndex}`}
                                    className="flex flex-col items-center justify-center gap-2 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] px-4 py-5 text-sm font-semibold text-[var(--tm-text-primary,#262D34)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,#EAEFF5)]"
                                >
                                    <svg className="h-6 w-6 text-[var(--tm-brand-primary-strong,#9E5D00)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                    相册选择
                                </label>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setUploadSheetIndex(null)}
                            className="mt-[var(--tm-layout-card-gap)] h-11 w-full rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-gold-sheet-secondary-btn-bg,#F3F6FA)] px-4 text-sm font-medium text-[var(--tm-text-primary,#262D34)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,#EAEFF5)]"
                        >
                            取消
                        </button>
                    </div>,
                9999,
                () => setUploadSheetIndex(null)
            )}

            {previewImage && (
                <HighlightImagePreview image={previewImage} onClose={() => setPreviewImage(null)} />
            )}
        </>
    );

    if (flatMobile) {
        return (
            <ReportSectionCard
                id={id}
                title={title}
                onEdit={a4Compact || hideEdit ? undefined : () => setIsEditing(!isEditing)}
                editLabel={isEditing ? '完成' : '编辑'}
                editActive={isEditing}
                className="scroll-mt-[100px]"
            >
                {highlightCards}
                {highlightModals}
            </ReportSectionCard>
        );
    }

    return (
        <div id={id} className={`scroll-mt-[100px] ${className}`}>
            <ReportSectionHeader
                title="高光时刻"
                subTitle="Highlights"
                icon={Star}
                rightElement={
                    <button
                        onClick={() => setIsEditing(!isEditing)}
                        className={isEditing ? REPORT_EDIT_BTN_ACTIVE_CLASS : REPORT_EDIT_BTN_NEUTRAL_CLASS}
                    >
                        <PenLine className={`w-3.5 h-3.5 ${isEditing ? 'text-[var(--tm-brand-primary-foreground,#4A2B04)]' : 'text-[var(--tm-brand-primary-strong,#9E5D00)]'}`} />
                        <span className="text-[12px] font-semibold">{isEditing ? '完成' : '编辑'}</span>
                    </button>
                }
            />
            {highlightCards}
            {highlightModals}
        </div>
    );
};

// 5. Subject Detail (Enhanced with Radar Chart)
const PageSubjectDetail = ({ subject, grade, details, student, mode = 'a4', id }: { subject: string, grade: string, details: typeof MOCK_PE_REPORT_DETAILS, student: Student, mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const usesFirstGradeChineseRubric = subject === '语文' && student.grade === '一年级';
    const getIcon = (name: string) => {
        const map: any = { '语文': BookOpen, '数学': Calculator, '英语': Languages, '科学': FlaskConical, '体育': Dumbbell, '美术': Palette };
        return map[name] || Award;
    };

    // Get report content based on grade and subject
    const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[student.grade];
    const gradeSpecificContent = gradeTemplates?.[subject];
    const genericContent = MOCK_SUBJECT_REPORT_TEMPLATES[subject];
    const reportContent = gradeSpecificContent || genericContent || details;

    // Replace student name in content
    const displayDetails = reportContent.map(section => ({
        ...section,
        content: section.content.replace(/宋卓/g, student.name)
    }));

    const getContent = (title: string) => displayDetails.find(d => d.title === title)?.content || '';

    // 解析学科维度数据 - 与ReportDetailView保持一致
    const parsedDimensions = useMemo(() => {
        if (usesFirstGradeChineseRubric) {
            return FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS;
        } else if (subject === '语文') {
            return [
                { label: '认字写字', score: 4, fullScore: 4 },
                { label: '背诵默写', score: 6, fullScore: 6 },
                { label: '课外阅读', score: 4, fullScore: 6 },
                { label: '口语交际', score: 4, fullScore: 4 },
                { label: '习作表达', score: 6.5, fullScore: 10 },
                { label: '期末检测', score: 52.5, fullScore: 70 },
            ];
        } else if (subject === '数学') {
            return [
                { label: '课堂观察', score: 6, fullScore: 10 },
                { label: '作业情况', score: 18, fullScore: 20 },
                { label: '数学阅读', score: 5, fullScore: 5 },
                { label: '数学设计', score: 5, fullScore: 5 },
                { label: '数学思维', score: 4, fullScore: 5 },
                { label: '数学应用', score: 4, fullScore: 5 },
            ];
        } else if (subject === '英语') {
            return [
                { label: '课堂表现', score: 10, fullScore: 10 },
                { label: '家庭作业', score: 8, fullScore: 10 },
                { label: '单词识记', score: 9, fullScore: 10 },
                { label: '书写作业', score: 9, fullScore: 10 },
                { label: '期末检测', score: 51, fullScore: 60 },
            ];
        } else if (subject === '道法') {
            return [
                { label: '课堂表现', score: 18, fullScore: 20 },
                { label: '作业完成', score: 9, fullScore: 10 },
                { label: '实践活动', score: 9, fullScore: 10 },
                { label: '期末检测', score: 53, fullScore: 60 },
            ];
        } else if (subject === '科学') {
            return [
                { label: '平时成绩', score: 30, fullScore: 30 },
                { label: '活动手册', score: 18, fullScore: 20 },
                { label: '期末考试', score: 40.25, fullScore: 50 },
            ];
        } else if (subject === '体育') {
            return [
                { label: '课堂表现', score: 9, fullScore: 10 },
                { label: '运动技能', score: 18, fullScore: 20 },
                { label: '体能测试', score: 26, fullScore: 30 },
                { label: '团队协作', score: 9, fullScore: 10 },
            ];
        } else if (subject === '音乐') {
            return [
                { label: '演唱表现', score: 18, fullScore: 20 },
                { label: '演奏技能', score: 17, fullScore: 20 },
                { label: '音乐鉴赏', score: 14, fullScore: 15 },
                { label: '课堂参与', score: 14, fullScore: 15 },
                { label: '期末考核', score: 27, fullScore: 30 },
            ];
        } else if (subject === '美术') {
            return [
                { label: '创作能力', score: 18, fullScore: 20 },
                { label: '审美鉴赏', score: 14, fullScore: 15 },
                { label: '课堂表现', score: 14, fullScore: 15 },
            ];
        } else if (subject === '信息技术') {
            return [
                { label: '操作技能', score: 19, fullScore: 20 },
                { label: '编程思维', score: 17, fullScore: 20 },
                { label: '作品质量', score: 28, fullScore: 30 },
            ];
        } else if (subject === '生安心理') {
            return [
                { label: '安全意识', score: 19, fullScore: 20 },
                { label: '心理健康', score: 18, fullScore: 20 },
                { label: '实践能力', score: 13, fullScore: 15 },
            ];
        }
        // 默认维度
        return [
            { label: '平时表现', score: 18, fullScore: 20 },
            { label: '作业完成', score: 27, fullScore: 30 },
            { label: '期末检测', score: 43, fullScore: 50 },
        ];
    }, [subject, usesFirstGradeChineseRubric]);

    // 计算综合等级
    const calculatedGrade = useMemo(() => {
        if (parsedDimensions.length === 0) return '优';

        if (usesFirstGradeChineseRubric) {
            const averageStars = parsedDimensions.reduce((sum, dim) => sum + dim.score, 0) / parsedDimensions.length;
            return `${Math.round(averageStars)}星`;
        }

        const totalScore = parsedDimensions.reduce((sum, dim) => sum + dim.score, 0);
        const totalFullScore = parsedDimensions.reduce((sum, dim) => sum + dim.fullScore, 0);
        const scoreRate = totalFullScore > 0 ? (totalScore / totalFullScore) * 100 : 0;

        if (scoreRate >= 85) return '优';
        else if (scoreRate >= 70) return '良';
        else if (scoreRate >= 60) return '合格';
        else return '待提升';
    }, [parsedDimensions, usesFirstGradeChineseRubric]);

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title={`${subject}学科`} subTitle="" icon={getIcon(subject)} />

            <div className="flex justify-between items-end mb-6 px-2">
                <div>
                    <div className="text-[10px] text-[var(--tm-text-tertiary,#697380)] font-bold mb-1">{usesFirstGradeChineseRubric ? '期末总评' : '学期等级'}</div>
                    <div className="text-4xl font-black text-[var(--tm-text-primary,#262D34)] tracking-tight tm-numeral">{calculatedGrade}</div>
                </div>
                <div className="flex gap-2">
                    <ReportTag color="gold">2025-2026下</ReportTag>
                    <ReportTag color="blue">期末综合</ReportTag>
                </div>
            </div>

            {/* 雷达图区域 */}
            {parsedDimensions.length > 0 && (
                <ReportCard className="mb-4 bg-gradient-to-b from-[var(--tm-brand-primary-soft,#FFFDF2)] to-[var(--tm-bg-surface,#FFFFFF)]">
                    <SubjectRadarChart dimensions={parsedDimensions} scale={usesFirstGradeChineseRubric ? 'stars' : 'score'} />

                    {/* 图例 */}
                    <div className="mt-4 px-2">
                        <div className="flex justify-center items-center gap-4 text-xs flex-wrap">
                            <div className="flex items-center gap-1.5">
                                <span className="text-[var(--tm-chart-positive-text,#16984A)] font-bold">●</span>
                                <span className="text-[var(--tm-text-secondary,#646E7A)]">优秀</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[var(--tm-accent-sky-strong,#145AB0)] font-bold">●</span>
                                <span className="text-[var(--tm-text-secondary,#646E7A)]">良好</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[var(--tm-brand-primary-strong,#9E5D00)] font-bold">▲</span>
                                <span className="text-[var(--tm-text-secondary,#646E7A)]">待提升</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[var(--tm-chart-negative-text,#EE4743)] font-bold">▼</span>
                                <span className="text-[var(--tm-text-secondary,#646E7A)]">需加强</span>
                            </div>
                        </div>
                    </div>
                </ReportCard>
            )}

            <div className="space-y-4">
                {/* AI Dynamic Subject Report Sections */}
                {(() => {
                    const aiReport = (MOCK_TERM_REPORT_AI_DATA.subjectReports as any)[subject];
                    if (aiReport) {
                        return (
                            <>
                                <ReportCard highlight>
                                    <ReportCardTitle>学科评价</ReportCardTitle>
                                    <ReportBodyText>{aiReport.subjectAssessment}</ReportBodyText>
                                </ReportCard>

                                <ReportCard>
                                    <ReportCardTitle>表现亮点</ReportCardTitle>
                                    <ReportBodyText>{aiReport.performanceHighlights}</ReportBodyText>
                                </ReportCard>

                                <ReportCard>
                                    <ReportCardTitle>提升建议</ReportCardTitle>
                                    <ReportBodyText>{aiReport.improvementAdvice}</ReportBodyText>
                                </ReportCard>
                            </>
                        );
                    }

                    // Fallback to legacy content
                    return (
                        <>
                            <ReportCard highlight>
                                <ReportCardTitle>学科评价</ReportCardTitle>
                                <ReportBodyText>{getContent('学科评价') || getContent('总体评价')}</ReportBodyText>
                            </ReportCard>

                            <ReportCard>
                                <ReportCardTitle>表现亮点</ReportCardTitle>
                                <ReportBodyText>{getContent('表现亮点')}</ReportBodyText>
                            </ReportCard>

                            <ReportCard>
                                <ReportCardTitle>提升建议</ReportCardTitle>
                                <ReportBodyText>{getContent('提升建议') || getContent('发展与提升')}</ReportBodyText>
                            </ReportCard>
                        </>
                    );
                })()}
            </div>
        </ReportPageContainer>
    );
};

const subjectReportTabs = MOCK_SUBJECTS.map(({ subject }) => ({ value: subject, label: subject }));

// 6. Subject Report Detail
const PageSubjectReportDetail = ({ student, activeSubject }: { student: Student, activeSubject: string }) => {
    const usesFirstGradeChineseRubric = activeSubject === '语文' && student.grade === '一年级';

    // Get report content
    const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[student.grade];
    const gradeSpecificContent = gradeTemplates?.[activeSubject];
    const genericContent = MOCK_SUBJECT_REPORT_TEMPLATES[activeSubject];
    const reportContent = gradeSpecificContent || genericContent || MOCK_PE_REPORT_DETAILS;

    const displayDetails = reportContent.map(section => ({
        ...section,
        content: section.content.replace(/宋卓/g, student.name)
    }));

    const getContent = (title: string) => displayDetails.find(d => d.title === title)?.content || '';

    // 解析维度数据
    const parsedDimensions = useMemo(() => {
        if (usesFirstGradeChineseRubric) {
            return FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS;
        } else if (activeSubject === '语文') {
            return [
                { label: '认字写字', score: 4, fullScore: 4 },
                { label: '背诵默写', score: 6, fullScore: 6 },
                { label: '课外阅读', score: 4, fullScore: 6 },
                { label: '口语交际', score: 4, fullScore: 4 },
                { label: '习作表达', score: 6.5, fullScore: 10 },
                { label: '期末检测', score: 52.5, fullScore: 70 },
            ];
        } else if (activeSubject === '数学') {
            return [
                { label: '课堂观察', score: 6, fullScore: 10 },
                { label: '作业情况', score: 18, fullScore: 20 },
                { label: '数学阅读', score: 5, fullScore: 5 },
                { label: '数学设计', score: 5, fullScore: 5 },
                { label: '数学思维', score: 4, fullScore: 5 },
                { label: '数学应用', score: 4, fullScore: 5 },
            ];
        } else if (activeSubject === '英语') {
            return [
                { label: '课堂表现', score: 10, fullScore: 10 },
                { label: '家庭作业', score: 8, fullScore: 10 },
                { label: '单词识记', score: 9, fullScore: 10 },
                { label: '书写作业', score: 9, fullScore: 10 },
                { label: '期末检测', score: 51, fullScore: 60 },
            ];
        } else if (activeSubject === '道法') {
            return [
                { label: '课堂表现', score: 18, fullScore: 20 },
                { label: '作业完成', score: 9, fullScore: 10 },
                { label: '实践活动', score: 9, fullScore: 10 },
                { label: '期末检测', score: 53, fullScore: 60 },
            ];
        } else if (activeSubject === '科学') {
            return [
                { label: '平时成绩', score: 30, fullScore: 30 },
                { label: '活动手册', score: 18, fullScore: 20 },
                { label: '期末考试', score: 40.25, fullScore: 50 },
            ];
        } else if (activeSubject === '体育') {
            return [
                { label: '课堂表现', score: 9, fullScore: 10 },
                { label: '运动技能', score: 18, fullScore: 20 },
                { label: '体能测试', score: 26, fullScore: 30 },
                { label: '团队协作', score: 9, fullScore: 10 },
            ];
        } else if (activeSubject === '音乐') {
            return [
                { label: '演唱表现', score: 18, fullScore: 20 },
                { label: '演奏技能', score: 17, fullScore: 20 },
                { label: '音乐鉴赏', score: 14, fullScore: 15 },
                { label: '课堂参与', score: 14, fullScore: 15 },
                { label: '期末考核', score: 27, fullScore: 30 },
            ];
        } else if (activeSubject === '美术') {
            return [
                { label: '创作能力', score: 18, fullScore: 20 },
                { label: '审美鉴赏', score: 14, fullScore: 15 },
                { label: '课堂表现', score: 14, fullScore: 15 },
            ];
        } else if (activeSubject === '信息技术') {
            return [
                { label: '操作技能', score: 19, fullScore: 20 },
                { label: '编程思维', score: 17, fullScore: 20 },
                { label: '作品质量', score: 28, fullScore: 30 },
            ];
        } else if (activeSubject === '生安心理') {
            return [
                { label: '安全意识', score: 19, fullScore: 20 },
                { label: '心理健康', score: 18, fullScore: 20 },
                { label: '实践能力', score: 13, fullScore: 15 },
            ];
        }
        return [
            { label: '平时表现', score: 18, fullScore: 20 },
            { label: '作业完成', score: 27, fullScore: 30 },
            { label: '期末检测', score: 43, fullScore: 50 },
        ];
    }, [activeSubject, usesFirstGradeChineseRubric]);

    // 计算等级
    const calculatedGrade = useMemo(() => {
        if (parsedDimensions.length === 0) return '优';
        if (usesFirstGradeChineseRubric) {
            const averageStars = parsedDimensions.reduce((sum, dim) => sum + dim.score, 0) / parsedDimensions.length;
            return `${Math.round(averageStars)}星`;
        }
        const totalScore = parsedDimensions.reduce((sum, dim) => sum + dim.score, 0);
        const totalFullScore = parsedDimensions.reduce((sum, dim) => sum + dim.fullScore, 0);
        const scoreRate = totalFullScore > 0 ? (totalScore / totalFullScore) * 100 : 0;
        if (scoreRate >= 85) return '优';
        else if (scoreRate >= 70) return '良';
        else if (scoreRate >= 60) return '合格';
        else return '待提升';
    }, [parsedDimensions, usesFirstGradeChineseRubric]);

    return (
        <div className="tm-sr-subject-canvas">
            {/* 学科等级与雷达图独立白卡 */}
            <ReportSectionCard>
                <div className="flex justify-between items-end pb-4 border-b border-[var(--tm-border-subtle,#EAEFF5)]">
                    <div>
                        <div className="text-[11px] text-[var(--tm-text-tertiary,#697380)] font-semibold mb-1">{usesFirstGradeChineseRubric ? '期末总评' : '学期等级'}</div>
                        <div className="text-[32px] font-bold leading-none text-[var(--tm-text-primary,#262D34)] tracking-tight tm-numeral">{calculatedGrade}</div>
                    </div>
                    <div className="flex gap-2">
                        <ReportTag color="gold">2025-2026下</ReportTag>
                        <ReportTag color="blue">期末综合</ReportTag>
                    </div>
                </div>

                {parsedDimensions.length > 0 && (
                    <div className="pt-4">
                        <SubjectRadarChart dimensions={parsedDimensions} scale={usesFirstGradeChineseRubric ? 'stars' : 'score'} />
                        <div className="mt-4 px-2">
                            <div className="flex justify-center items-center gap-4 text-xs flex-wrap">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-[var(--tm-chart-positive-text,#16984A)] font-bold">●</span>
                                    <span className="text-[var(--tm-text-secondary,#646E7A)]">优秀</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="text-[var(--tm-accent-sky-strong,#145AB0)] font-bold">●</span>
                                    <span className="text-[var(--tm-text-secondary,#646E7A)]">良好</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="text-[var(--tm-brand-primary-strong,#9E5D00)] font-bold">▲</span>
                                    <span className="text-[var(--tm-text-secondary,#646E7A)]">待提升</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <span className="text-[var(--tm-chart-negative-text,#EE4743)] font-bold">▼</span>
                                    <span className="text-[var(--tm-text-secondary,#646E7A)]">需加强</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </ReportSectionCard>

            {/* 学科分析分类（单层卡片，零白卡套娃） */}
            <ReportCategory title="学科分析">
                <ReportSectionCard title="学科评价" surface="highlight">
                    <p className="m-0 text-[14px] leading-[1.7] text-[var(--tm-text-primary,#262D34)]">
                        {getContent('学科评价') || getContent('总体评价')}
                    </p>
                </ReportSectionCard>

                <ReportSectionCard title="表现亮点">
                    <p className="m-0 text-[14px] leading-[1.7] text-[var(--tm-text-primary,#262D34)]">
                        {getContent('表现亮点')}
                    </p>
                </ReportSectionCard>

                <ReportSectionCard title="提升建议" surface="accent" accentTone="teal">
                    <p className="tm-sr-callout-card__body">
                        {getContent('提升建议') || getContent('发展与提升')}
                    </p>
                </ReportSectionCard>
            </ReportCategory>
        </div>
    );
};

// 7. Future Potential (EDITABLE)
const PageFuturePotential = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const [potentials, setPotentials] = useState([
        {
            id: 1,
            title: "秩序统筹力",
            content: "你对“哪里该整理”有天然敏感度。建议在班级提出“整洁守望表”，安排值日与公共角维护。",
            direction: "未来方向：做项目管理、活动策划的底层素养。",
            style: { bg: "bg-[var(--tm-brand-primary-soft,#FFFDF2)]", border: "border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]", icon: Layout, color: "text-[var(--tm-brand-primary-strong,#9E5D00)]" }
        },
        {
            id: 2,
            title: "温柔表达力",
            content: "手账和随笔里已经有很多真诚的观察。每月挑一段在班会上朗读，让文字通过声音传出去。",
            direction: "未来方向：教育、传媒、公共服务等行业。",
            style: { bg: "bg-[var(--tm-accent-sky-soft,#F2F8FF)]", border: "border-[var(--tm-accent-sky-soft-strong,#E1F0FF)]", icon: Megaphone, color: "text-[var(--tm-accent-sky-strong,#145AB0)]" }
        },
        {
            id: 3,
            title: "同理支持力",
            content: "同伴遇到烦恼喜欢找你，说明你有天然的情绪共情力。可以参与班级心理小站维护。",
            direction: "未来方向：从事教育、心理、护理等助人职业。",
            style: { bg: "bg-[var(--tm-accent-teal-soft,#EFFBF8)]", border: "border-[var(--tm-accent-teal-soft-strong,#D7F4EC)]", icon: HeartHandshake, color: "text-[var(--tm-accent-teal-strong,#0F6858)]" }
        }
    ]);

    const updatePotential = (id: number, field: string, val: string) => {
        setPotentials(prev => prev.map(p => p.id === id ? { ...p, [field]: val } : p));
    };

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="潜能与未来" subTitle="Future Potential" icon={Compass} />

            <ReportCaption className="mb-4">
                基于本学期全维度数据分析，老师为你梳理了三项核心潜能：
            </ReportCaption>

            <div className="space-y-4">
                {potentials.map((p) => (
                    <ReportCard key={p.id} className={`${p.style.bg} ${p.style.border} relative overflow-hidden`}>
                        <div className="flex items-start gap-3 mb-2">
                            <div className={`w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm ${p.style.color}`}>
                                <p.style.icon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 pt-1">
                                <EditableArea
                                    value={p.title}
                                    onChange={(v) => updatePotential(p.id, 'title', v)}
                                    className={`text-[15px] font-bold text-slate-800`}
                                />
                            </div>
                        </div>

                        <div className="pl-11">
                            <div className="mb-3">
                                <EditableArea
                                    value={p.content}
                                    onChange={(v) => updatePotential(p.id, 'content', v)}
                                    multiline
                                    className="text-xs text-slate-600 leading-relaxed"
                                />
                            </div>
                            <div className="bg-white/60 rounded p-2 flex gap-2 items-start border border-white/40">
                                <ArrowUpRight className={`w-3 h-3 ${p.style.color} mt-0.5 shrink-0`} />
                                <EditableArea
                                    value={p.direction}
                                    onChange={(v) => updatePotential(p.id, 'direction', v)}
                                    multiline
                                    className={`text-[11px] font-bold text-slate-700`}
                                />
                            </div>
                        </div>
                    </ReportCard>
                ))}
            </div>
        </ReportPageContainer>
    );
};

// 7. Future Growth Suggestions (未来成长建议)
const PageFutureGrowthSuggestions = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const [suggestions, setSuggestions] = useState([
        {
            id: 1,
            title: "培养学习规划能力",
            content: "建议每周日晚与孩子一起规划下周任务，优先排序重要事项，并预留弹性时间应对突发情况。",
            tips: "可使用周计划表格,让孩子自主填写,家长辅助点评。",
            icon: Target,
            color: "blue"
        },
        {
            id: 2,
            title: "深化阅读思考深度",
            content: "在课外阅读基础上,引导孩子尝试写读后感或思维导图,从被动接受转向主动思考与输出。",
            tips: "每读完一本书,家长可与孩子进行10分钟主题讨论。",
            icon: BookOpen,
            color: "green"
        },
        {
            id: 3,
            title: "提升表达组织能力",
            content: "鼓励孩子参与课堂展示、家庭分享等活动,锻炼逻辑性表达和临场应变能力。",
            tips: "可从家庭餐桌话题开始,每周一次'今日主讲人'活动。",
            icon: Megaphone,
            color: "purple"
        }
    ]);

    const updateSuggestion = (id: number, field: string, val: string) => {
        setSuggestions(prev => prev.map(s => s.id === id ? { ...s, [field]: val } : s));
    };

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="未来成长建议" subTitle="Growth Suggestions" icon={TrendingUp} />

            <ReportCaption className="mb-4">
                基于本学期整体表现，老师为你提供以下成长方向建议：
            </ReportCaption>

            <div className="space-y-4">
                {suggestions.map((s) => {
                    const colorStyles = {
                        blue: { bg: 'bg-[var(--tm-accent-sky-soft,#F2F8FF)]', border: 'border-[var(--tm-accent-sky-soft-strong,#E1F0FF)]', text: 'text-[var(--tm-accent-sky-strong,#145AB0)]' },
                        green: { bg: 'bg-[var(--tm-accent-teal-soft,#EFFBF8)]', border: 'border-[var(--tm-accent-teal-soft-strong,#D7F4EC)]', text: 'text-[var(--tm-accent-teal-strong,#0F6858)]' },
                        purple: { bg: 'bg-[var(--tm-brand-primary-soft,#FFFDF2)]', border: 'border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]', text: 'text-[var(--tm-brand-primary-strong,#9E5D00)]' },
                        orange: { bg: 'bg-[var(--tm-accent-apricot-soft,#FFF7F0)]', border: 'border-[var(--tm-accent-apricot-soft-strong,#FFEBD9)]', text: 'text-[var(--tm-accent-apricot-strong,#A64600)]' }
                    };
                    const style = colorStyles[s.color as keyof typeof colorStyles] || colorStyles.blue;

                    return (
                        <ReportCard key={s.id} className={`${style.bg} ${style.border}`}>
                            <div className="flex items-start gap-3 mb-3">
                                <div className={`w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm ${style.text}`}>
                                    <s.icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1">
                                    <EditableArea
                                        value={s.title}
                                        onChange={(v) => updateSuggestion(s.id, 'title', v)}
                                        className="text-[15px] font-bold text-slate-800 mb-1"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <EditableArea
                                    value={s.content}
                                    onChange={(v) => updateSuggestion(s.id, 'content', v)}
                                    multiline
                                    className="text-xs text-slate-600 leading-relaxed"
                                />
                                <div className="bg-white/60 rounded-lg p-2 flex gap-2 items-start border border-white/40">
                                    <Sparkles className="w-3 h-3 text-amber-500 mt-0.5 shrink-0" />
                                    <EditableArea
                                        value={s.tips}
                                        onChange={(v) => updateSuggestion(s.id, 'tips', v)}
                                        multiline
                                        className="text-[11px] font-medium text-slate-700"
                                    />
                                </div>
                            </div>
                        </ReportCard>
                    );
                })}
            </div>
        </ReportPageContainer>
    );
};

// 8. Strengths Enhancement (优势拔高)
const PageStrengthsEnhancement = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const [strengths, setStrengths] = useState([
        {
            id: 1,
            subject: "语文表达",
            current: "在课外阅读和随笔写作方面展现出扎实基础，文字细腻真诚。",
            enhancement: "可尝试参加校级作文比赛或文学社活动，接触更多题材与写作风格。每周精读一篇优秀范文，学习写作技巧。",
            icon: PenTool,
            color: "indigo"
        },
        {
            id: 2,
            subject: "音乐艺术",
            current: "在演唱和演奏方面表现优异，具有良好的音乐感知力。",
            enhancement: "建议参加学校合唱团或器乐队，通过集体排练提升协作能力。可尝试学习音乐理论知识，深化对音乐的理解。",
            icon: Award,
            color: "pink"
        },
        {
            id: 3,
            subject: "班级管理",
            current: "在维持秩序、协助老师方面展现出天然的责任感和执行力。",
            enhancement: "可担任班级小组长或纪律委员，在实践中提升领导力。参与学生会或班干部竞选，扩大服务范围。",
            icon: Users,
            color: "emerald"
        }
    ]);

    const updateStrength = (id: number, field: string, val: string) => {
        setStrengths(prev => prev.map(s => s.id === id ? { ...s, [field]: val } : s));
    };

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="优势拔高" subTitle="Strengths Enhancement" icon={Star} />

            <ReportCaption className="mb-4">
                你已经在以下方面展现出明显优势，老师建议进一步拔高：
            </ReportCaption>

            <div className="space-y-4">
                {strengths.map((s, index) => {
                    const colorStyles = {
                        indigo: { bg: 'bg-[var(--tm-brand-primary-soft,#FFFDF2)]', border: 'border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]', badge: 'bg-[var(--tm-brand-primary,#FFCE26)] text-[var(--tm-brand-primary-foreground,#4A2B04)]' },
                        pink: { bg: 'bg-[var(--tm-accent-sky-soft,#F2F8FF)]', border: 'border-[var(--tm-accent-sky-soft-strong,#E1F0FF)]', badge: 'bg-[var(--tm-accent-sky,#176ED1)] text-white' },
                        emerald: { bg: 'bg-[var(--tm-accent-teal-soft,#EFFBF8)]', border: 'border-[var(--tm-accent-teal-soft-strong,#D7F4EC)]', badge: 'bg-[var(--tm-accent-teal,#12806C)] text-white' },
                        amber: { bg: 'bg-[var(--tm-accent-apricot-soft,#FFF7F0)]', border: 'border-[var(--tm-accent-apricot-soft-strong,#FFEBD9)]', badge: 'bg-[var(--tm-accent-apricot,#BF5306)] text-white' }
                    };
                    const style = colorStyles[s.color as keyof typeof colorStyles] || colorStyles.indigo;

                    return (
                        <ReportCard key={s.id} className={`${style.bg} ${style.border}`}>
                            <div className="flex items-center gap-3 mb-3 border-b border-white/50 pb-2">
                                <div className={`w-6 h-6 rounded ${style.badge} flex items-center justify-center font-bold text-xs shadow-sm`}>
                                    {index + 1}
                                </div>
                                <s.icon className="w-4 h-4 text-slate-600" />
                                <EditableArea
                                    value={s.subject}
                                    onChange={(v) => updateStrength(s.id, 'subject', v)}
                                    className="text-sm font-bold text-slate-800 flex-1"
                                />
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        现有表现
                                    </div>
                                    <EditableArea
                                        value={s.current}
                                        onChange={(v) => updateStrength(s.id, 'current', v)}
                                        multiline
                                        className="text-xs text-slate-600 leading-relaxed"
                                    />
                                </div>
                                <div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                                        <TrendingUp className="w-3 h-3" />
                                        拔高建议
                                    </div>
                                    <EditableArea
                                        value={s.enhancement}
                                        onChange={(v) => updateStrength(s.id, 'enhancement', v)}
                                        multiline
                                        className="text-xs text-slate-700 leading-relaxed font-medium"
                                    />
                                </div>
                            </div>
                        </ReportCard>
                    );
                })}
            </div>
        </ReportPageContainer>
    );
};

// 9. Weakness Improvement (差项补足)
const PageWeaknessImprovement = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const [weaknesses, setWeaknesses] = useState([
        {
            id: 1,
            area: "习作表达深度",
            issue: "在期末检测的作文部分，内容相对简短，细节描写和情感表达还有提升空间。",
            plan: "每周完成一篇随笔，家长协助选择感兴趣的主题。阅读优秀范文时，重点关注描写技巧和修辞手法。",
            timeline: "建议周期：本学期积累10篇优质习作",
            icon: PenLine,
            priority: "高"
        },
        {
            id: 2,
            area: "课堂主动表达",
            issue: "虽然思考深入，但举手发言频率较低，缺少主动展示想法的勇气。",
            plan: "设定小目标：每天至少主动回答一个问题。家长可在家进行角色扮演，模拟课堂场景练习表达。",
            timeline: "近期目标：一个月内发言次数翻倍",
            icon: Megaphone,
            priority: "中"
        },
        {
            id: 3,
            area: "体能持久力",
            issue: "在体能测试的耐力项目中表现略显薄弱，需要加强日常锻炼。",
            plan: "每天坚持10分钟晨跑或跳绳，周末可进行户外运动。制定运动打卡表，家长监督执行。",
            timeline: "建议周期：下学期体能测试达到良好",
            icon: Dumbbell,
            priority: "中"
        }
    ]);

    const updateWeakness = (id: number, field: string, val: string) => {
        setWeaknesses(prev => prev.map(w => w.id === id ? { ...w, [field]: val } : w));
    };

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="差项补足" subTitle="Areas for Improvement" icon={Target} />

            <ReportCaption className="mb-4">
                基于数据分析，以下方面是本学期需要重点关注和提升的领域：
            </ReportCaption>

            <div className="space-y-4">
                {weaknesses.map((w) => {
                    const priorityStyles = {
                        '高': { bg: 'bg-[var(--tm-chart-negative-soft,#FFF4F2)]', border: 'border-[var(--tm-status-negative-border,#FFC5BF)]', badge: 'bg-[var(--tm-status-negative,#E03A3A)] text-white', text: 'text-[var(--tm-chart-negative-text,#EE4743)]' },
                        '中': { bg: 'bg-[var(--tm-accent-apricot-soft,#FFF7F0)]', border: 'border-[var(--tm-accent-apricot-soft-strong,#FFEBD9)]', badge: 'bg-[var(--tm-accent-apricot,#BF5306)] text-white', text: 'text-[var(--tm-accent-apricot-strong,#A64600)]' },
                        '低': { bg: 'bg-[var(--tm-brand-primary-soft,#FFFDF2)]', border: 'border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]', badge: 'bg-[var(--tm-brand-primary,#FFCE26)] text-[var(--tm-brand-primary-foreground,#4A2B04)]', text: 'text-[var(--tm-brand-primary-strong,#9E5D00)]' }
                    };
                    const style = priorityStyles[w.priority as keyof typeof priorityStyles] || priorityStyles['中'];

                    return (
                        <ReportCard key={w.id} className={`${style.bg} ${style.border}`}>
                            <div className="flex items-start gap-3 mb-3">
                                <div className={`w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm ${style.text}`}>
                                    <w.icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <EditableArea
                                            value={w.area}
                                            onChange={(v) => updateWeakness(w.id, 'area', v)}
                                            className="text-[15px] font-bold text-[var(--tm-text-primary,#262D34)]"
                                        />
                                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${style.badge}`}>
                                            {w.priority}优先级
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="bg-white/60 rounded-lg p-3 border border-white/40">
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        问题分析
                                    </div>
                                    <EditableArea
                                        value={w.issue}
                                        onChange={(v) => updateWeakness(w.id, 'issue', v)}
                                        multiline
                                        className="text-xs text-slate-600 leading-relaxed"
                                    />
                                </div>
                                <div className="bg-white/80 rounded-lg p-3 border border-white/40">
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        改进方案
                                    </div>
                                    <EditableArea
                                        value={w.plan}
                                        onChange={(v) => updateWeakness(w.id, 'plan', v)}
                                        multiline
                                        className="text-xs text-slate-700 leading-relaxed font-medium"
                                    />
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                    <Clock className="w-3 h-3" />
                                    <EditableArea
                                        value={w.timeline}
                                        onChange={(v) => updateWeakness(w.id, 'timeline', v)}
                                        className="italic"
                                    />
                                </div>
                            </div>
                        </ReportCard>
                    );
                })}
            </div>
        </ReportPageContainer>
    );
};

// 10. Parent-Child Activities Guide (亲子活动指南)
const PageParentChildActivities = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => {
    const [activities, setActivities] = useState([
        {
            id: 1,
            name: "周末阅读分享会",
            description: "每周日晚饭后,家长和孩子各分享本周最喜欢的一本书或一篇文章,交流阅读心得。",
            benefits: "培养阅读习惯,提升表达能力,增进亲子沟通。",
            materials: "书籍、笔记本",
            duration: "30分钟/次",
            icon: BookOpen,
            type: "学习类"
        },
        {
            id: 2,
            name: "家庭运动挑战",
            description: "制定家庭运动计划,如晨跑、跳绳、羽毛球等,全家人共同参与并记录打卡。",
            benefits: "增强体质,培养运动习惯,提升家庭凝聚力。",
            materials: "运动装备、打卡表",
            duration: "30分钟/天",
            icon: Dumbbell,
            type: "运动类"
        },
        {
            id: 3,
            name: "创意手工时光",
            description: "每月一次手工制作活动,可以是绘画、折纸、陶艺等,完成作品后合影留念。",
            benefits: "培养动手能力和创造力,记录成长足迹。",
            materials: "手工材料、相机",
            duration: "1-2小时/次",
            icon: Palette,
            type: "艺术类"
        },
        {
            id: 4,
            name: "户外自然探索",
            description: "利用周末或假期进行户外活动,如爬山、公园徒步、植物观察等,记录自然观察日志。",
            benefits: "开阔视野,培养观察力,增强环保意识。",
            materials: "观察笔记、相机、野外指南",
            duration: "半天至一天",
            icon: Map,
            type: "实践类"
        }
    ]);

    const updateActivity = (id: number, field: string, val: string) => {
        setActivities(prev => prev.map(a => a.id === id ? { ...a, [field]: val } : a));
    };

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="家校共育" subTitle="Parent-Child Activities" icon={HeartHandshake} />

            <ReportCaption className="mb-4">
                以下是老师为您家庭精心设计的亲子活动建议,通过高质量的陪伴促进孩子全面发展：
            </ReportCaption>

            <div className="space-y-4">
                {activities.map((a, index) => {
                    const typeStyles = {
                        '学习类': { bg: 'bg-[var(--tm-accent-sky-soft,#F2F8FF)]', border: 'border-[var(--tm-accent-sky-soft-strong,#E1F0FF)]', badge: 'bg-[var(--tm-accent-sky,#176ED1)] text-white' },
                        '运动类': { bg: 'bg-[var(--tm-accent-teal-soft,#EFFBF8)]', border: 'border-[var(--tm-accent-teal-soft-strong,#D7F4EC)]', badge: 'bg-[var(--tm-accent-teal,#12806C)] text-white' },
                        '艺术类': { bg: 'bg-[var(--tm-brand-primary-soft,#FFFDF2)]', border: 'border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]', badge: 'bg-[var(--tm-brand-primary,#FFCE26)] text-[var(--tm-brand-primary-foreground,#4A2B04)]' },
                        '实践类': { bg: 'bg-[var(--tm-accent-apricot-soft,#FFF7F0)]', border: 'border-[var(--tm-accent-apricot-soft-strong,#FFEBD9)]', badge: 'bg-[var(--tm-accent-apricot,#BF5306)] text-white' }
                    };
                    const style = typeStyles[a.type as keyof typeof typeStyles] || typeStyles['学习类'];

                    return (
                        <ReportCard key={a.id} className={`${style.bg} ${style.border}`}>
                            <div className="flex items-start gap-3 mb-3">
                                <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm text-[var(--tm-text-secondary,#646E7A)]">
                                    <a.icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                        <EditableArea
                                            value={a.name}
                                            onChange={(v) => updateActivity(a.id, 'name', v)}
                                            className="text-[15px] font-bold text-[var(--tm-text-primary,#262D34)]"
                                        />
                                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${style.badge}`}>
                                            {a.type}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        活动内容
                                    </div>
                                    <EditableArea
                                        value={a.description}
                                        onChange={(v) => updateActivity(a.id, 'description', v)}
                                        multiline
                                        className="text-xs text-slate-600 leading-relaxed"
                                    />
                                </div>
                                <div className="bg-white/60 rounded-lg p-2 border border-white/40">
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                        活动价值
                                    </div>
                                    <EditableArea
                                        value={a.benefits}
                                        onChange={(v) => updateActivity(a.id, 'benefits', v)}
                                        multiline
                                        className="text-[11px] text-slate-700 leading-relaxed"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                    <div className="flex items-center gap-1.5 text-slate-500">
                                        <MapPin className="w-3 h-3" />
                                        <span>材料:</span>
                                        <EditableArea
                                            value={a.materials}
                                            onChange={(v) => updateActivity(a.id, 'materials', v)}
                                            className="flex-1"
                                        />
                                    </div>
                                    <div className="flex items-center gap-1.5 text-slate-500">
                                        <Clock className="w-3 h-3" />
                                        <span>时长:</span>
                                        <EditableArea
                                            value={a.duration}
                                            onChange={(v) => updateActivity(a.id, 'duration', v)}
                                            className="flex-1"
                                        />
                                    </div>
                                </div>
                            </div>
                        </ReportCard>
                    );
                })}
            </div>

            <ReportCard className="mt-6 bg-gradient-to-br from-[var(--tm-brand-primary-soft,#FFFDF2)] to-[var(--tm-bg-surface,#FFFFFF)] border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]">
                <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-[var(--tm-brand-primary-strong,#9E5D00)]" />
                    <h4 className="text-sm font-bold text-[var(--tm-text-primary,#262D34)]">温馨提示</h4>
                </div>
                <div className="text-xs text-[var(--tm-text-secondary,#646E7A)] leading-relaxed space-y-1">
                    <p>• 活动重在过程而非结果,关注孩子的参与感和体验感</p>
                    <p>• 根据孩子兴趣和家庭实际情况灵活调整活动内容</p>
                    <p>• 建议为每次活动拍照或记录,制作成长相册</p>
                    <p>• 保持耐心和鼓励,营造轻松愉快的活动氛围</p>
                </div>
            </ReportCard>
        </ReportPageContainer>
    );
};

// 11. Parent Guide (EDITABLE) - 将被移除
const PageParentGuide = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string }) => {
    const [items, setItems] = useState([
        { activity: "课堂提醒卡", how: "和孩子一起设计“上课专注卡”，课前放在桌角。", why: "把“老师提醒”升级为“自我提醒”，建立自律闭环。" },
        { activity: "任务清单挑战", how: "每天写 3 件任务，做完勾选；忘了就记录原因。", why: "让孩子形成“计划→执行→复盘”的习惯。" },
        { activity: "音乐展示约定", how: "每两周一次家庭音乐分享，家长给出反馈。", why: "让音乐优势持续放光，训练“接受建议”的能力。" },
        { activity: "身体活力打卡", how: "制定“5分钟拉伸 + 10次跳绳”打卡表。", why: "规律运动帮助孩子更容易“坐得住、听得进”。" }
    ]);

    const updateItem = (idx: number, field: string, val: string) => {
        const newItems = [...items];
        // @ts-ignore
        newItems[idx][field] = val;
        setItems(newItems);
    };

    return (
        <ReportPageContainer mode={mode} id={id}>
            <ReportSectionHeader title="家长安排" subTitle="Parent Plan" icon={Users} />

            <div className="space-y-4">
                {items.map((item, i) => (
                    <ReportCard key={i}>
                        <div className="flex items-center gap-3 mb-3 border-b border-[var(--tm-border-subtle,#EAEFF5)] pb-2">
                            <div className="w-5 h-5 rounded bg-[var(--tm-brand-primary,#FFCE26)] text-[var(--tm-brand-primary-foreground,#4A2B04)] flex items-center justify-center font-bold text-[10px]">
                                {i + 1}
                            </div>
                            <h4 className="text-sm font-bold text-[var(--tm-text-primary,#262D34)]">{item.activity}</h4>
                        </div>

                        <div className="space-y-2">
                            <div className="flex gap-2 items-start">
                                <span className="text-[10px] font-bold text-slate-400 uppercase w-12 shrink-0 pt-0.5">Action</span>
                                <div className="flex-1">
                                    <EditableArea
                                        value={item.how}
                                        onChange={(v) => updateItem(i, 'how', v)}
                                        multiline
                                        className="text-xs text-slate-600 leading-relaxed"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-2 items-start">
                                <span className="text-[10px] font-bold text-orange-400 uppercase w-12 shrink-0 pt-0.5">Value</span>
                                <div className="flex-1">
                                    <EditableArea
                                        value={item.why}
                                        onChange={(v) => updateItem(i, 'why', v)}
                                        multiline
                                        className="text-xs text-slate-600 leading-relaxed"
                                    />
                                </div>
                            </div>
                        </div>
                    </ReportCard>
                ))}
            </div>
        </ReportPageContainer>
    );
};

// 8. Holiday Notice
const PageHolidayNotice = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => (
    <ReportPageContainer mode={mode} id={id}>
        <ReportSectionHeader title="假期安排" subTitle="Holiday Notice" icon={Calendar} />

        <ReportCard className="bg-gradient-to-br from-[var(--tm-brand-primary-soft,#FFFDF2)] to-[var(--tm-bg-surface,#FFFFFF)] border-[var(--tm-brand-primary-soft-strong,#FFF5C8)] relative overflow-hidden">
            <Sun className="absolute -top-4 -right-4 w-24 h-24 text-[var(--tm-brand-primary-soft-strong,#FFF5C8)]" />

            <div className="relative z-10 space-y-6 py-2">
                {[
                    { m: "Jan", d: "18", t: "正式放假", c: "整理物品，确认安全。" },
                    { m: "Feb", d: "16", t: "新学期报到", c: "上午 8:30 - 10:30 错峰报到。" }
                ].map((d, i) => (
                    <div key={i} className="flex gap-4 items-start">
                        <div className="w-12 h-12 rounded-[var(--tm-radius-card-compact,12px)] bg-[var(--tm-bg-surface,#FFFFFF)] border border-[var(--tm-brand-primary-soft-strong,#FFF5C8)] flex flex-col items-center justify-center shadow-sm shrink-0 text-[var(--tm-brand-primary-strong,#9E5D00)]">
                            <span className="text-[9px] font-bold uppercase tracking-wider opacity-70">{d.m}</span>
                            <span className="text-lg font-black leading-none tm-numeral">{d.d}</span>
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-[var(--tm-text-primary,#262D34)]">{d.t}</h4>
                            <p className="text-xs text-[var(--tm-text-secondary,#646E7A)] mt-1">{d.c}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--tm-brand-primary-soft-strong,#FFF5C8)]">
                <div className="text-[11px] text-[var(--tm-text-secondary,#646E7A)] leading-relaxed italic text-justify">
                    “亲爱的同学们，假期是休整的港湾，也是弯道超车的机会。希望你们在享受春节团圆喜悦的同时，不忘阅读与运动。祝大家新年快乐！”
                </div>
            </div>
        </ReportCard>
    </ReportPageContainer>
);

// 9. Parent Feedback (Split from Combined Form)
const PageParentFeedback = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => (
    <ReportPageContainer mode={mode} id={id}>
        <ReportSectionHeader title="家长自评" subTitle="Parent Feedback" icon={MessageSquare} />

        <ReportCard>
            <div className="flex items-center gap-2 mb-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <PenTool className="w-3 h-3" /> 家长寄语
            </div>
            <div className="space-y-6">
                <div className="h-px bg-slate-100 w-full"></div>
                <div className="h-px bg-slate-100 w-full"></div>
                <div className="h-px bg-slate-100 w-full"></div>
                <div className="h-px bg-slate-100 w-full"></div>
            </div>
            <div className="mt-8 flex justify-end">
                <div className="text-right">
                    <div className="h-px bg-slate-300 w-32 mb-1"></div>
                    <div className="text-[10px] text-slate-300">家长签名</div>
                </div>
            </div>
        </ReportCard>
    </ReportPageContainer>
);

// 10. Student Feedback (Split from Combined Form)
const PageStudentFeedback = ({ mode = 'a4', id }: { mode?: 'a4' | 'mobile', id?: string, key?: any }) => (
    <ReportPageContainer mode={mode} id={id}>
        <ReportSectionHeader title="学生自评" subTitle="Student Reflection" icon={Smile} />

        <ReportCard>
            <div className="flex items-center gap-2 mb-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <Star className="w-3 h-3" /> 我的收获与目标
            </div>
            <div className="space-y-6">
                <div className="h-px bg-slate-100 w-full"></div>
                <div className="h-px bg-slate-100 w-full"></div>
                <div className="h-px bg-slate-100 w-full"></div>
                <div className="h-px bg-slate-100 w-full"></div>
            </div>
            <div className="mt-8 flex justify-end">
                <div className="text-right">
                    <div className="h-px bg-slate-300 w-32 mb-1"></div>
                    <div className="text-[10px] text-slate-300">学生签名</div>
                </div>
            </div>
        </ReportCard>
    </ReportPageContainer>
);

// 11. Activity
const PageActivity = ({ activity, mode = 'a4', id }: { activity: any, mode?: 'a4' | 'mobile', id?: string, key?: any }) => (
    <ReportPageContainer mode={mode} id={id}>
        <ReportSectionHeader title="特色活动" subTitle="Activity" icon={Star} />

        <div className="w-full aspect-video bg-slate-100 rounded-xl overflow-hidden mb-5 shadow-sm">
            {activity.image && <img src={activity.image} className="w-full h-full object-cover" />}
        </div>

        <div className="flex items-baseline justify-between mb-4 px-1">
            <h3 className="text-lg font-bold text-slate-800">{activity.name}</h3>
            <span className="text-[10px] text-slate-400 font-mono">{activity.time}</span>
        </div>

        <ReportCard className="bg-[var(--tm-brand-primary-soft,#FFFDF2)] border-[var(--tm-brand-primary-soft-strong,#FFF5C8)] mb-4">
            <div className="text-[10px] font-bold text-[var(--tm-brand-primary-strong,#9E5D00)] uppercase mb-1">Value</div>
            <ReportBodyText className="text-[var(--tm-text-primary,#262D34)]">{activity.purpose}</ReportBodyText>
        </ReportCard>

        <ReportCard>
            <ReportCardTitle>活动剪影</ReportCardTitle>
            <ReportBodyText>{activity.content}</ReportBodyText>
        </ReportCard>
    </ReportPageContainer>
);

// --- 4. NAVIGATION COMPONENT ---

const MobileAnchorBar = ({ activeSection, onNavigate, items }: { activeSection: string, onNavigate: (id: string) => void, items: { id: string, label: string }[] }) => {
    return (
        <div className="sticky top-[44px] z-30 bg-[var(--tm-bg-surface,#FFFFFF)]/95 backdrop-blur print:hidden overflow-x-auto no-scrollbar py-2 pl-4 pr-4">
            <div className="flex gap-2">
                {items.map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                        <button
                            key={item.id}
                            onClick={() => onNavigate(item.id)}
                            className={`flex-shrink-0 px-3 h-[var(--tm-gold-pill-height,28px)] rounded-[var(--tm-gold-pill-radius,999px)] text-[12px] font-semibold transition-colors whitespace-nowrap ${isActive
                                ? 'bg-[var(--tm-gold-pill-active-bg,#FFCE26)] text-[var(--tm-gold-pill-active-text,#4A2B04)]'
                                : 'bg-[var(--tm-gold-pill-card-inactive-bg,#F3F6FA)] text-[var(--tm-gold-pill-card-inactive-text,#4D5661)] active:bg-[var(--tm-gold-pill-card-inactive-pressed-bg,#EAEFF5)]'
                                }`}
                        >
                            {item.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};


const STANDARD_MESSAGE_CARD_META: Readonly<Record<TermReportMessageAuthor, {
    defaultTitle: string;
    readonlyEmptyText: string;
    editableEmptyText: string;
    placeholder: string;
    accentTone: 'gold' | 'sky';
}>> = {
    parent: {
        defaultTitle: '家长对我说',
        readonlyEmptyText: '家长暂未留言，待家长端填写后同步展示。',
        editableEmptyText: '暂未留言，支持打字、语音或上传图片写下对孩子本学期的反馈与寄语。',
        placeholder: '写下对孩子本学期的肯定、想法与期待...',
        accentTone: 'gold',
    },
    student: {
        defaultTitle: '我对自己说',
        readonlyEmptyText: '学生暂未留言，待学生通过家长端填写后同步展示。',
        editableEmptyText: '暂未留言，支持打字、语音或上传图片写下这学期的收获与想法。',
        placeholder: '写下这学期的收获、难忘的事或想对未来说的话...',
        accentTone: 'sky',
    },
};

const StandardTermMessageCard: React.FC<{
    id?: string;
    studentKey: string;
    fallbackKeys?: readonly string[];
    period: string;
    author: TermReportMessageAuthor;
    title?: string;
    editable?: boolean;
}> = ({ id, studentKey, fallbackKeys = [], period, author, title, editable = false }) => {
    const meta = STANDARD_MESSAGE_CARD_META[author];
    const resolvedTitle = title?.trim() || meta.defaultTitle;
    const lookupKeys = useMemo(
        () => Array.from(new Set([studentKey, ...fallbackKeys].filter(Boolean))),
        [studentKey, fallbackKeys],
    );
    const entry = useSyncExternalStore(
        subscribeTermReportMessages,
        () => readTermReportMessagesWithFallback(lookupKeys, period),
        () => readTermReportMessagesWithFallback(lookupKeys, period),
    );
    const content = author === 'parent' ? entry.parentMessage : entry.studentMessage;
    const voice = author === 'parent' ? entry.parentVoice : entry.studentVoice;
    const images = author === 'parent' ? entry.parentImages : entry.studentImages;
    const hasContent = content.trim().length > 0 || Boolean(voice) || Boolean(images?.length);

    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        setIsEditing(false);
    }, [studentKey, period, author]);

    return (
        <ReportSectionCard
            id={id}
            title={resolvedTitle}
            surface="accent"
            accentTone={meta.accentTone}
            onEdit={editable && hasContent && !isEditing ? () => setIsEditing(true) : undefined}
            editLabel="编辑"
            editAriaLabel={`编辑${resolvedTitle}`}
            className="scroll-mt-[100px]"
        >
            <TermReportVoiceMessageContent
                studentKey={studentKey}
                period={period}
                author={author}
                title={resolvedTitle}
                content={content}
                voice={voice}
                images={images}
                editable={editable}
                emptyPrompt={editable ? meta.editableEmptyText : meta.readonlyEmptyText}
                placeholder={meta.placeholder}
                isEditing={isEditing}
                onStartEdit={() => setIsEditing(true)}
                onFinishEdit={() => setIsEditing(false)}
            />
        </ReportSectionCard>
    );
};

// --- MAIN WRAPPER ---

const TermReportView: React.FC<TermReportViewProps> = ({
    student,
    classInfo,
    currentSpace,
    onBack,
    additionalMobilePages = [],
    additionalA4Pages = [],
    additionalMobileAnchorItems = [],
    additionalMedalMobilePages = [],
    additionalMedalA4Pages = [],
    additionalMedalMobileAnchorItems = [],
    additionalMedalMobileContent = null,
    additionalMedalA4Content = null,
    initialViewMode = 'mobile',
    showViewModeToggle = true,
    enabledSections,
    fiveEducationDetailContent = null,
    showLegacyOptionalSections = enabledSections === undefined,
    sectionOrder,
    hiddenSections = EMPTY_TERM_REPORT_SECTIONS,
    radarDimensions,
    studentReportContent,
    reportVisibilityMeta,
    classStudents,
    studentSwitcher,
    onTermReportConfirmed,
    canConfirmPush = true,
    portraitChartStyle,
}) => {
    const [storedPortraitChartStyle, setStoredPortraitChartStyle] = useState<TermReportPortraitChartStyle>(
        () => readTermReportPortraitChartStyle(currentSpace.id),
    );
    useEffect(() => {
        setStoredPortraitChartStyle(readTermReportPortraitChartStyle(currentSpace.id));
        return subscribeTermReportPortraitChartStyle(currentSpace.id, setStoredPortraitChartStyle);
    }, [currentSpace.id]);
    const resolvedPortraitChartStyle = portraitChartStyle ?? storedPortraitChartStyle;
    const [viewMode, setViewMode] = useState<'mobile' | 'a4'>(initialViewMode);
    const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null);
    useEffect(() => { setPrintRoot(document.body); }, []);
    const [currentPage, setCurrentPage] = useState(0);
    const [activeSection, setActiveSection] = useState('cover');
    const [showSubjectSubPage, setShowSubjectSubPage] = useState(false);
    const [currentSubjectName, setCurrentSubjectName] = useState(subjectReportTabs[0].value);
    const isMale = student.gender === 'male';
    const useMaleExtendedLayout = isMale && SHOW_MALE_EXTENDED_TERM_REPORT_SECTIONS;
    const displayStudentClassName = classInfo
        ? getTeacherClassDisplayName(classInfo, currentSpace)
        : student.class;
    const isConfiguredPreview = enabledSections !== undefined;
    const [reportVersion, setReportVersion] = useState<TermReportVersionMode>(
        () => getTermReportVersionPreviewSnapshot().version,
    );
    const [viewerRole, setViewerRole] = useState<TermReportViewerRole>(
        () => getTermReportVersionPreviewSnapshot().role,
    );
    useEffect(() => {
        if (isConfiguredPreview || typeof window === 'undefined') return;
        const unregister = registerTermReportVersionHost();
        const unsubscribe = subscribeTermReportVersionPreview(() => {
            const nextSnapshot = getTermReportVersionPreviewSnapshot();
            setReportVersion(nextSnapshot.version);
            setViewerRole(nextSnapshot.role);
        });
        const initialSnapshot = getTermReportVersionPreviewSnapshot();
        setReportVersion(initialSnapshot.version);
        setViewerRole(initialSnapshot.role);
        return () => {
            unsubscribe();
            unregister();
        };
    }, [isConfiguredPreview]);
    const isCaotangVersion = !isConfiguredPreview && reportVersion === 'caotang';
    const isChuandaVersion = !isConfiguredPreview && reportVersion === 'chuanda';
    const showMessagesSection = isChuandaVersion;
    const isParentViewer = !isConfiguredPreview && viewerRole === 'parent';

    const reportConfigEdition = currentSpace.type === 'personal' ? 'personal' : 'school';
    const [hasCustomTermConfig, setHasCustomTermConfig] = useState(
        () => hasStoredTermReportConfig(currentSpace.id),
    );
    const [storedTermReportConfig, setStoredTermReportConfig] = useState<TermReportConfigState>(
        () => readTermReportConfig(currentSpace.id, reportConfigEdition),
    );
    useEffect(() => {
        const refresh = () => {
            setHasCustomTermConfig(hasStoredTermReportConfig(currentSpace.id));
            setStoredTermReportConfig(readTermReportConfig(currentSpace.id, reportConfigEdition));
        };
        refresh();
        return subscribeTermReportConfig(currentSpace.id, refresh);
    }, [currentSpace.id, reportConfigEdition]);

    const messageStudentKey = resolveTermReportMessageStudentKey({
        schoolId: currentSpace.id,
        studentNo: student.studentNo,
        studentId: student.id,
    });
    const messageLookupKeys = useMemo(
        () => Array.from(new Set([messageStudentKey, student.id].filter(Boolean))),
        [messageStudentKey, student.id],
    );
    const standardMessageEntry = useSyncExternalStore(
        subscribeTermReportMessages,
        () => readTermReportMessagesWithFallback(messageLookupKeys, TERM_REPORT_PERIOD.id),
        () => readTermReportMessagesWithFallback(messageLookupKeys, TERM_REPORT_PERIOD.id),
    );
    useEffect(() => {
        if (!isCaotangVersion) return;
        setShowSubjectSubPage(false);
        setViewMode('mobile');
        document.getElementById('report-scroll-container')?.scrollTo({ top: 0, behavior: 'auto' });
    }, [isCaotangVersion]);
    const coverAppearance = useReportAppearance(currentSpace.id, currentSpace.type === 'school' ? currentSpace.title : '');
    const tagKey = termReportTagKey(currentSpace.id, student.id, TERM_REPORT_PERIOD.id);
    const defaultTags = studentReportContent?.tags ?? (isMale ? MOCK_TERM_REPORT_AI_DATA.studentTags : MOCK_TERM_REPORT_AI_DATA_FEMALE.studentTags);
    const { tags: coverTags, save: saveCoverTags } = useTermReportTags(tagKey, defaultTags);
    const [editingTagKey, setEditingTagKey] = useState<string | null>(null);
    const [tagToast, setTagToast] = useState('');
    const [exportSheetOpen, setExportSheetOpen] = useState(false);
    const editCoverTags = (isConfiguredPreview || isParentViewer) ? undefined : () => setEditingTagKey(tagKey);
    useEffect(() => {
        if (isParentViewer) setEditingTagKey(null);
    }, [isParentViewer]);
    useEffect(() => {
        if (!tagToast) return;
        const timer = window.setTimeout(() => setTagToast(''), 2400);
        return () => window.clearTimeout(timer);
    }, [tagToast]);
    const sectionEnabled = (id: TermReportSectionId) => enabledSections?.[id] !== false;
    const hiddenSectionSet = useMemo(() => new Set<TermReportSectionId>(hiddenSections), [hiddenSections]);
    const chuandaDimensions = useMemo(
        () => buildChuandaNebulaDimensions(student),
        [student.id, student.gender],
    );
    const schoolGrowthProps = {
        showSubjectResults: !isChuandaVersion && !hiddenSectionSet.has('subject-results'),
        showHighlights: !hiddenSectionSet.has('highlights'),
        showFiveEducationHighlights: !hiddenSectionSet.has('five-education-highlights'),
        radarDimensions: isChuandaVersion ? chuandaDimensions : radarDimensions,
        portraitChartStyle: isChuandaVersion ? 'radiance' as const : 'radar' as const,
        enableNebulaPreview: !isCaotangVersion,
        showDualPortrait: isChuandaVersion,
        showRadarDescription: !isChuandaVersion,
    };
    const configuredSectionOrder = useMemo<TermReportSectionId[]>(() => {
        const defaultOrder: TermReportSectionId[] = [
            'cover', 'teacher-attention', 'growth-radar', 'five-education-detail', 'subject-results', 'school-achievement',
            'highlights', 'medals', 'overall', 'future-potential', 'growth-suggestions', 'parent-activities',
            'parent-feedback', 'student-feedback',
        ];
        return Array.from(new Set([...(sectionOrder ?? []), ...defaultOrder]));
    }, [sectionOrder]);

    const configuredAnchorMap: Partial<Record<TermReportSectionId, TermReportAnchorItem[]>> = {
        'teacher-attention': [{ id: 'section-teacher', label: '教师关注' }],
        'growth-radar': [{ id: 'section-growth-radar', label: '发展雷达图' }],
        'five-education-detail': [{ id: 'section-five-education-detail', label: '五育成长表现' }],
        'subject-results': [{ id: 'section-subject-results', label: '学科学习' }],
        'school-achievement': additionalMobileAnchorItems,
        highlights: [{ id: 'section-highlights', label: '高光时刻' }],
        medals: additionalMedalMobileAnchorItems,
        overall: [{ id: 'section-overall', label: '老师眼中的你' }],
        'future-potential': [{ id: 'section-future', label: '未来潜力' }],
        'growth-suggestions': [{ id: 'section-future-suggestions', label: '成长建议' }],
        'parent-activities': [{ id: 'section-activities', label: '家校共育' }],
        'parent-feedback': [{ id: 'section-parent', label: '家长自评' }],
        'student-feedback': [{ id: 'section-student', label: '学生自评' }],
    };
    const mobileAnchorItems = isConfiguredPreview ? configuredSectionOrder
        .filter(sectionId => sectionId !== 'cover' && sectionEnabled(sectionId))
        .flatMap(sectionId => configuredAnchorMap[sectionId] ?? []) : useMaleExtendedLayout ? [
        { id: 'section-teacher', label: '教师关注' },
        { id: 'section-growth', label: '成长概览' },
        ...additionalMobileAnchorItems,
        ...(schoolGrowthProps.showHighlights ? [{ id: 'section-highlights', label: '高光时刻' }] : []),
        { id: 'section-future', label: '未来潜力' },
        { id: 'section-future-suggestions', label: '成长建议' },
        { id: 'section-strengths', label: '优势强化' },
        { id: 'section-weakness', label: '薄弱改进' },
        { id: 'section-activities', label: '亲子活动' },
        { id: 'section-holiday', label: '寒假须知' },
        { id: 'section-parent', label: '家长反馈' },
        { id: 'section-student', label: '学生自评' }
    ] : additionalMobileAnchorItems;

    const firstAnchorId = mobileAnchorItems[0]?.id;

    const handleStartReading = () => {
        if (viewMode === 'a4') {
            setCurrentPage(page => Math.min(page + 1, resolvedA4Pages.length - 1));
        } else if (firstAnchorId) {
            scrollToSection(firstAnchorId);
        }
    };

    const scrollToSection = (id: string) => {
        const scrollContainer = document.getElementById('report-scroll-container');
        const el = scrollContainer?.querySelector<HTMLElement>(`[id="${id}"]`);
        if (!scrollContainer || !el) return;

        // 只滚动报告内部容器，避免快捷导航把手机壳外层一起移出视口。
        const targetTop = el.getBoundingClientRect().top
            - scrollContainer.getBoundingClientRect().top
            + scrollContainer.scrollTop;
        scrollContainer.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
        setActiveSection(id);
    };

    // 处理学科选择 - 跳转到学科报告页
    const handleSubjectClick = (subject: string) => {
        console.log('打开学科报告页:', subject);
        setCurrentSubjectName(subject || subjectReportTabs[0].value);
        setShowSubjectSubPage(true);
    };

    const useConfiguredStandardReport =
        !isConfiguredPreview && !useMaleExtendedLayout && !isChuandaVersion && !isCaotangVersion && hasCustomTermConfig;
    const configuredParentMsgEnabled = Boolean(
        storedTermReportConfig.sections.find(item => item.id === 'parentMessage')?.enabled,
    );
    const configuredStudentMsgEnabled = Boolean(
        storedTermReportConfig.sections.find(item => item.id === 'studentMessage')?.enabled,
    );
    const hasSavedParentMessage = hasTermReportMessageContent(standardMessageEntry, 'parent');
    const hasSavedStudentMessage = hasTermReportMessageContent(standardMessageEntry, 'student');
    const showStandardA4Messages = !isChuandaVersion && (
        useConfiguredStandardReport
            ? (configuredParentMsgEnabled || configuredStudentMsgEnabled)
            : (hasSavedParentMessage || hasSavedStudentMessage)
    );

    const a4PagesLegacy = useMaleExtendedLayout ? [
        <PageCover key="cover" student={student} classLabel={displayStudentClassName} mode="a4" tags={coverTags} onEditTags={editCoverTags} appearance={coverAppearance} />,
        <PageTeacherAttention key="teacher" mode="a4" />,
        <PageGrowthOverview key="growth" student={student} mode="a4" onSubjectClick={handleSubjectClick} showFullContent={true} {...schoolGrowthProps} />,
        ...additionalA4Pages,
        <PageFuturePotential key="future" mode="a4" />,
        <PageFutureGrowthSuggestions key="future-suggestions" mode="a4" />,
        <PageStrengthsEnhancement key="strengths" mode="a4" />,
        <PageWeaknessImprovement key="weakness" mode="a4" />,
        <PageParentChildActivities key="activities" mode="a4" />,
        <PageHolidayNotice key="holiday" mode="a4" />,
        <PageParentFeedback key="parent" mode="a4" />,
        <PageStudentFeedback key="student" mode="a4" />
    ] : [
        <PageCover key="cover" student={student} classLabel={displayStudentClassName} mode="a4" tags={coverTags} onEditTags={editCoverTags} appearance={coverAppearance} />,
        <PageGrowthOverview key="growth" student={student} mode="a4" onSubjectClick={handleSubjectClick} showFullContent={false} {...schoolGrowthProps} />,
        ...(schoolGrowthProps.showHighlights ? [<PageA4Imprints key="imprints" student={student} orderLabel="02" />] : []),
        ...additionalA4Pages,
        <PageA4GuidanceSummary
            key="guidance"
            student={student}
            orderLabel={schoolGrowthProps.showHighlights ? '03' : '02'}
            growthAdvice={studentReportContent?.growthAdvice}
            parentActivityGuide={studentReportContent?.parentActivityGuide}
            showFiveForces={isChuandaVersion}
        />,
        ...(showMessagesSection ? [
            <PageA4Messages
                key="messages"
                student={student}
                orderLabel={schoolGrowthProps.showHighlights ? '04' : '03'}
            />,
        ] : showStandardA4Messages ? [
            <PageA4Messages
                key="standard-messages"
                student={student}
                studentKey={messageStudentKey}
                orderLabel={schoolGrowthProps.showHighlights ? '04' : '03'}
            />,
        ] : []),
    ];

    const renderConfiguredPages = (mode: 'a4' | 'mobile'): React.ReactNode[] => {
        const pages: React.ReactNode[] = [
            <PageCover key={`${mode}-cover`} student={student} classLabel={displayStudentClassName} mode={mode} tags={coverTags} onEditTags={editCoverTags} appearance={coverAppearance} />,
        ];
        const growthSectionIds: TermReportSectionId[] = ['medals', 'growth-radar', 'five-education-detail', 'subject-results', 'highlights', 'overall'];
        const isVisibleGrowthSection = (sectionId: TermReportSectionId) => {
            if (!sectionEnabled(sectionId) || !growthSectionIds.includes(sectionId)) return false;
            if (sectionId === 'medals') return Boolean(mode === 'mobile' ? additionalMedalMobileContent : additionalMedalA4Content);
            if (sectionId === 'growth-radar') return true;
            if (sectionId === 'five-education-detail') return Boolean(fiveEducationDetailContent);
            if (sectionId === 'subject-results') return true;
            if (sectionId === 'highlights') return true;
            return true;
        };
        let growthSectionGroup: TermReportSectionId[] = [];
        let growthPageIndex = 0;
        const flushGrowthSectionGroup = () => {
            if (growthSectionGroup.length === 0) return;
            const group = growthSectionGroup;
            growthSectionGroup = [];
            pages.push(
                <PageGrowthOverview
                    key={`${mode}-growth-${growthPageIndex}`}
                    student={student}
                    mode={mode}
                    id={mode === 'mobile' && growthPageIndex === 0 ? 'section-growth' : undefined}
                    onSubjectClick={handleSubjectClick}
                    showFullContent={false}
                    sectionFilteringEnabled
                    showRadar={sectionEnabled('growth-radar')}
                    showSubjectResults={sectionEnabled('subject-results')}
                    fiveEducationDetailContent={fiveEducationDetailContent}
                    showHighlights={sectionEnabled('highlights')}
                    showOverall={sectionEnabled('overall')}
                    sectionOrder={group}
                    showConfiguredOverviewIntro={growthPageIndex === 0}
                    neutralEditAction
                    dimensionLabels={['成正', '成健', '成智', '成雅', '成技']}
                    configuredOverviewHeader
                    showSubjectClickHint={false}
                    medalsContent={mode === 'mobile' ? additionalMedalMobileContent : additionalMedalA4Content}
                />,
            );
            growthPageIndex += 1;
        };

        configuredSectionOrder.forEach(sectionId => {
            if (sectionId === 'cover' || !sectionEnabled(sectionId)) return;
            const sectionModeId = mode === 'mobile' ? `section-${sectionId}` : undefined;
            if (growthSectionIds.includes(sectionId)) {
                if (isVisibleGrowthSection(sectionId)) growthSectionGroup.push(sectionId);
                return;
            }

            flushGrowthSectionGroup();

            if (sectionId === 'teacher-attention') {
                pages.push(<PageTeacherAttention key={`${mode}-teacher`} mode={mode} id={sectionModeId} />);
            } else if (sectionId === 'school-achievement') {
                pages.push(...(mode === 'mobile' ? additionalMobilePages : additionalA4Pages));
            } else if (sectionId === 'future-potential') {
                pages.push(<PageFuturePotential key={`${mode}-future`} mode={mode} id={sectionModeId} />);
            } else if (sectionId === 'growth-suggestions') {
                if (useMaleExtendedLayout) pages.push(<PageFutureGrowthSuggestions key={`${mode}-future-suggestions`} mode={mode} id={sectionModeId} />);
                else pages.push(<PageComprehensiveGrowthAdvice key={`${mode}-advice`} student={student} mode={mode} id={sectionModeId} neutralStrong neutralEditAction />);
            } else if (sectionId === 'parent-activities') {
                if (useMaleExtendedLayout) pages.push(<PageParentChildActivities key={`${mode}-activities`} mode={mode} id={sectionModeId} />);
                else pages.push(<PageSimpleParentChildActivities key={`${mode}-activities`} student={student} mode={mode} id={sectionModeId} neutralStrong neutralEditAction />);
            } else if (sectionId === 'parent-feedback') {
                pages.push(<PageParentFeedback key={`${mode}-parent`} mode={mode} id={sectionModeId} />);
            } else if (sectionId === 'student-feedback') {
                pages.push(<PageStudentFeedback key={`${mode}-student`} mode={mode} id={sectionModeId} />);
            }
        });

        flushGrowthSectionGroup();

        return pages;
    };

    // 保留统一的 A4 页面入口，正式报告仍使用 legacy 页面数组，配置预览使用可排序数组。
    // 旧版按性别分支的入口形态：const a4Pages = isMale ? [
    const a4Pages = isConfiguredPreview ? renderConfiguredPages('a4') : a4PagesLegacy;
    const resolvedA4Pages = a4Pages;

    const totalPages = resolvedA4Pages.length;
    useEffect(() => {
        if (!isConfiguredPreview) return;
        setCurrentPage(0);
        setActiveSection('cover');
        document.getElementById('report-scroll-container')?.scrollTo({ top: 0, behavior: 'auto' });
    }, [isConfiguredPreview, sectionOrder]);
    useEffect(() => {
        setCurrentPage(0);
        setActiveSection('cover');
        setShowSubjectSubPage(false);
        document.getElementById('report-scroll-container')?.scrollTo({ top: 0, behavior: 'auto' });
    }, [student.id]);
    useEffect(() => {
        setCurrentPage(page => Math.min(page, Math.max(0, totalPages - 1)));
    }, [totalPages]);
    const handlePrevPage = () => setCurrentPage(page => Math.max(0, page - 1));
    const handleNextPage = () => setCurrentPage(page => Math.min(totalPages - 1, page + 1));
    const handlePrint = () => window.print();

    const [configuredNebulaSnapshot, setConfiguredNebulaSnapshot] = useState(
        () => getTermReportNebulaPreviewSnapshot(),
    );
    const configuredStandardRadarSeries = useMemo(
        () => buildStandardRadarSeries(student, radarDimensions),
        [student, radarDimensions],
    );
    const configuredDefaultHostArm: NebulaArmShapeMode = portraitChartStyle
        ? (portraitChartStyle === 'radar' ? 'radar' : 'spiral')
        : (storedTermReportConfig.fiveEducationChartStyle === 'radar'
            ? 'radar'
            : storedTermReportConfig.fiveEducationChartStyle === 'rays'
                ? 'radial'
                : 'spiral');
    const canPreviewConfiguredStandard =
        useConfiguredStandardReport && viewMode === 'mobile' && !showSubjectSubPage;
    const configuredNebulaRowsKey = configuredStandardRadarSeries.dimensions
        .map((dim, idx) => `${dim.label}:${dim.description ?? ''}:${configuredStandardRadarSeries.startDimensions[idx]?.score ?? 60}:${dim.score}`)
        .join('|');

    useEffect(() => {
        if (!canPreviewConfiguredStandard || typeof window === 'undefined') return;
        const initialRows: NebulaPreviewDimensionRow[] = configuredStandardRadarSeries.dimensions.map((dim, idx) => ({
            label: dim.label,
            description: dim.description,
            baseScore: configuredStandardRadarSeries.startDimensions[idx]?.score ?? 60,
            score: dim.score,
        }));
        const unregister = registerTermReportNebulaHost(initialRows, configuredDefaultHostArm);
        const unsubscribe = subscribeTermReportNebulaPreview(() => {
            setConfiguredNebulaSnapshot(getTermReportNebulaPreviewSnapshot());
        });
        setConfiguredNebulaSnapshot(getTermReportNebulaPreviewSnapshot());
        return () => {
            unsubscribe();
            unregister();
        };
    }, [canPreviewConfiguredStandard]);

    useEffect(() => {
        if (!canPreviewConfiguredStandard || typeof window === 'undefined') return;
        const nextRows: NebulaPreviewDimensionRow[] = configuredStandardRadarSeries.dimensions.map((dim, idx) => ({
            label: dim.label,
            description: dim.description,
            baseScore: configuredStandardRadarSeries.startDimensions[idx]?.score ?? 60,
            score: dim.score,
        }));
        updateTermReportNebulaDefaultRows(nextRows, configuredDefaultHostArm);
    }, [configuredNebulaRowsKey, configuredDefaultHostArm, canPreviewConfiguredStandard]);

    const renderConfiguredStandardMobilePages = (): React.ReactNode[] => {
        const overrideRows = canPreviewConfiguredStandard ? configuredNebulaSnapshot.overrideRows : null;
        const activeDimensions = (overrideRows && overrideRows.length > 0)
            ? overrideRows.map(row => ({
                label: row.label,
                description: row.description,
                score: row.score,
                baseScore: row.baseScore,
                referenceMedian: row.referenceMedian,
                referenceMax: row.referenceMax,
            }))
            : configuredStandardRadarSeries.dimensions;
        const activeStartDimensions = (overrideRows && overrideRows.length > 0)
            ? overrideRows.map(row => ({
                label: row.label,
                score: row.baseScore,
            }))
            : configuredStandardRadarSeries.startDimensions;
        const showDetailedSubjectReport = storedTermReportConfig.subjectDisplayMode === 'detailed_report';
        const effectiveArm = (canPreviewConfiguredStandard && configuredNebulaSnapshot.armShapeOverridden)
            ? configuredNebulaSnapshot.armShape
            : configuredDefaultHostArm;
        const effectiveChartStyle = effectiveArm === 'radar' ? 'radar' : 'radiance';
        const armShape = effectiveArm === 'radial' ? 'radial' : 'spiral';

        const isModuleEnabled = (id: string, enabled: boolean) => {
            if (!enabled) return false;
            if (id === SUBJECT_SCORES_SECTION_ID && hiddenSectionSet.has('subject-results')) return false;
            if (id === 'highlightMoments' && hiddenSectionSet.has('highlights')) return false;
            return true;
        };

        const grouped = groupTermReportModulesByCategory(
            storedTermReportConfig.sections,
            storedTermReportConfig.categoryOrder,
        )
            .map(group => ({
                ...group,
                displayTitle:
                    storedTermReportConfig.categoryTitles[group.category.id]?.trim() ||
                    DEFAULT_TERM_REPORT_CATEGORY_TITLES[group.category.id],
                enabledModules: group.modules.filter(item => isModuleEnabled(item.id, item.enabled)),
            }))
            .filter(group => group.enabledModules.length > 0);

        const renderConfiguredModule = (moduleId: string, rawTitle: string) => {
            const title = rawTitle.trim() || '未命名卡片';
            switch (moduleId) {
                case FIVE_EDUCATION_SECTION_ID:
                    if (effectiveChartStyle === 'radiance') {
                        return (
                            <React.Fragment key={moduleId}>
                                <GrowthRadianceChart
                                    dimensions={activeDimensions}
                                    startDimensions={activeStartDimensions}
                                    studentName={student.name}
                                    title={title}
                                    interactive
                                    backdrop={canPreviewConfiguredStandard ? configuredNebulaSnapshot.backdrop : 'dark'}
                                    armShape={armShape}
                                />
                                <ReportSectionCard title="发展雷达图">
                                    <FiveEducationRadarSimple
                                        dimensions={activeDimensions}
                                        startDimensions={activeStartDimensions}
                                        showDescription
                                    />
                                </ReportSectionCard>
                            </React.Fragment>
                        );
                    }
                    return (
                        <ReportSectionCard key={moduleId} title={title}>
                            <FiveEducationRadarSimple
                                dimensions={activeDimensions}
                                startDimensions={activeStartDimensions}
                                showDescription
                            />
                        </ReportSectionCard>
                    );
                case SUBJECT_SCORES_SECTION_ID:
                    return (
                        <ReportSectionCard key={moduleId} title={title}>
                            <SubjectGradesChart
                                subjects={MOCK_SUBJECTS}
                                onSubjectClick={showDetailedSubjectReport ? handleSubjectClick : undefined}
                                showClickHint={showDetailedSubjectReport}
                                hideTitle
                            />
                        </ReportSectionCard>
                    );
                case 'highlightMoments':
                    return (
                        <HighbrightMomentsContent
                            key={moduleId}
                            student={student}
                            id="section-highlights"
                            flatMobile
                            hideEdit={isParentViewer}
                            title={title}
                        />
                    );
                case 'overallEvaluation':
                    return (
                        <TermOverallEvaluationCard
                            key={moduleId}
                            student={student}
                            id="section-overall"
                            showEdit={!isParentViewer}
                            title={title}
                        />
                    );
                case 'growthSuggestions':
                    return (
                        <PageComprehensiveGrowthAdvice
                            key={moduleId}
                            student={student}
                            mode="mobile"
                            id="section-advice"
                            growthAdvice={studentReportContent?.growthAdvice}
                            hideEdit={isParentViewer}
                            title={title}
                        />
                    );
                case 'parentChildActivityGuide':
                    return (
                        <PageSimpleParentChildActivities
                            key={moduleId}
                            student={student}
                            mode="mobile"
                            id="section-activities"
                            parentActivityGuide={studentReportContent?.parentActivityGuide}
                            hideEdit={isParentViewer}
                            title={title}
                        />
                    );
                case 'parentMessage':
                    return (
                        <StandardTermMessageCard
                            key={moduleId}
                            id="section-parent-message"
                            studentKey={messageStudentKey}
                            fallbackKeys={[student.id]}
                            period={TERM_REPORT_PERIOD.id}
                            author="parent"
                            title={title}
                            editable={isParentViewer}
                        />
                    );
                case 'studentMessage':
                    return (
                        <StandardTermMessageCard
                            key={moduleId}
                            id="section-student-message"
                            studentKey={messageStudentKey}
                            fallbackKeys={[student.id]}
                            period={TERM_REPORT_PERIOD.id}
                            author="student"
                            title={title}
                            editable={isParentViewer}
                        />
                    );
                default:
                    return null;
            }
        };

        return [
            <PageCover key="cover" student={student} classLabel={displayStudentClassName} mode="mobile" tags={coverTags} onEditTags={editCoverTags} appearance={coverAppearance} />,
            ...grouped.map(group => (
                <ReportCategory key={group.category.id} id={`section-${group.category.id}`} title={group.displayTitle}>
                    {group.enabledModules.map(section => renderConfiguredModule(section.id, section.name))}
                </ReportCategory>
            )),
            ...additionalMobilePages,
        ];
    };

    const mobilePagesLegacy = useMaleExtendedLayout ? [
        <PageCover key="cover" student={student} classLabel={displayStudentClassName} mode="mobile" tags={coverTags} onEditTags={editCoverTags} appearance={coverAppearance} />,
        <PageTeacherAttention key="teacher" mode="mobile" id="section-teacher" />,
        <PageGrowthOverview key="growth" student={student} mode="mobile" id="section-growth" onSubjectClick={handleSubjectClick} showFullContent={true} {...schoolGrowthProps} />,
        ...additionalMobilePages,
        <PageFuturePotential key="future" mode="mobile" id="section-future" />,
        <PageFutureGrowthSuggestions key="future-suggestions" mode="mobile" id="section-future-suggestions" />,
        <PageStrengthsEnhancement key="strengths" mode="mobile" id="section-strengths" />,
        <PageWeaknessImprovement key="weakness" mode="mobile" id="section-weakness" />,
        <PageParentChildActivities key="activities" mode="mobile" id="section-activities" />,
        <PageHolidayNotice key="holiday" mode="mobile" id="section-holiday" />,
        <PageParentFeedback key="parent" mode="mobile" id="section-parent" />,
        <PageStudentFeedback key="student" mode="mobile" id="section-student" />
    ] : useConfiguredStandardReport ? renderConfiguredStandardMobilePages() : [
        <PageCover key="cover" student={student} classLabel={displayStudentClassName} mode="mobile" tags={coverTags} onEditTags={editCoverTags} appearance={coverAppearance} />,
        <PageGrowthOverview key="growth" student={student} mode="mobile" id="section-growth" onSubjectClick={handleSubjectClick} showFullContent={false} {...schoolGrowthProps} />,
        ...(schoolGrowthProps.showHighlights ? [
            <ReportCategory
                key="imprints"
                id="section-imprints"
                title={TERM_REPORT_CATEGORY_MAP.imprints.title}
            >
                <HighbrightMomentsContent student={student} id="section-highlights" flatMobile hideEdit={isParentViewer} />
            </ReportCategory>,
        ] : []),
        ...additionalMobilePages,
        <ReportCategory
            key="guidance"
            id="section-guidance"
            title={TERM_REPORT_CATEGORY_MAP.guidance.title}
        >
            {!isChuandaVersion && (
                <TermOverallEvaluationCard key="overall" student={student} id="section-overall" showEdit={!isParentViewer} />
            )}
            {isChuandaVersion && (
                <ChuandaFiveForcesCard key="five-forces" student={student} id="section-five-forces" hideEdit={isParentViewer} />
            )}
            <PageComprehensiveGrowthAdvice key="advice" student={student} mode="mobile" id="section-advice" growthAdvice={studentReportContent?.growthAdvice} hideEdit={isParentViewer} />
            <PageSimpleParentChildActivities key="activities" student={student} mode="mobile" id="section-activities" parentActivityGuide={studentReportContent?.parentActivityGuide} hideEdit={isParentViewer} />
            {isChuandaVersion && (
                <TermOverallEvaluationCard key="overall" student={student} id="section-overall" showEdit={!isParentViewer} title="老师对我说" />
            )}
            {!isChuandaVersion && hasSavedParentMessage && (
                <StandardTermMessageCard
                    key="standard-parent-message"
                    id="section-parent-message"
                    studentKey={messageStudentKey}
                    fallbackKeys={[student.id]}
                    period={TERM_REPORT_PERIOD.id}
                    author="parent"
                    editable={isParentViewer}
                />
            )}
            {!isChuandaVersion && hasSavedStudentMessage && (
                <StandardTermMessageCard
                    key="standard-student-message"
                    id="section-student-message"
                    studentKey={messageStudentKey}
                    fallbackKeys={[student.id]}
                    period={TERM_REPORT_PERIOD.id}
                    author="student"
                    editable={isParentViewer}
                />
            )}
            {showMessagesSection && (
                <TermReportMessagesSection
                    key="messages"
                    studentKey={student.id}
                    period={TERM_REPORT_PERIOD.id}
                    id="section-messages"
                    editable={!isParentViewer}
                    bareCards
                />
            )}
        </ReportCategory>,
    ];

    const resolvedMobilePages = isConfiguredPreview ? renderConfiguredPages('mobile') : mobilePagesLegacy;


    const sunlitThemeStyle = !isConfiguredPreview
        ? (teacherBrandCssVariables as React.CSSProperties)
        : undefined;

    return (
        <div
            className={`h-full w-full flex flex-col relative overflow-hidden print:bg-white print:h-auto print:overflow-visible font-sans ${isConfiguredPreview ? 'bg-[#2A2A2A] sm:bg-[#E5E5E5]' : 'bg-[var(--tm-page-plain-content-bg,#F7F9FB)] text-[var(--tm-text-primary,#262D34)]'}`}
            data-color-theme={isConfiguredPreview ? undefined : 'yellow'}
            style={sunlitThemeStyle}
        >

            {editingTagKey === tagKey && <TermReportTagEditor key={tagKey} tags={coverTags}
                onClose={() => setEditingTagKey(null)}
                onSave={tags => { saveCoverTags(tags); setTagToast('素养标签已保存'); }} />}
            <MobileToast message={tagToast} />

            {/* Header */}
            <div className="bg-[var(--tm-page-plain-header-bg,#FFFFFF)] px-4 py-2 flex items-center justify-between z-50 print:hidden h-[44px] shrink-0">
                <div className="flex-1 flex justify-start">
                    <button onClick={showSubjectSubPage ? () => setShowSubjectSubPage(false) : onBack} className="p-2 -ml-2 rounded-full active:bg-[var(--tm-bg-surface-soft,#F3F6FA)] text-[var(--tm-text-primary,#262D34)] transition-colors">
                        <BackIcon className="w-5 h-5" />
                    </button>
                </div>
                <div className="font-bold text-[var(--tm-text-primary,#262D34)] text-base">{showSubjectSubPage ? '学科报告' : '学期报告'}</div>
                <div className="flex-1 flex justify-end gap-1">
                    {!isCaotangVersion && viewMode === 'a4' && (
                        <button
                            onClick={handlePrint}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--tm-brand-primary-strong,#9E5D00)] active:bg-[var(--tm-brand-primary-soft,#FFFDF2)]"
                            aria-label="打印A4报告"
                            title="打印A4报告"
                        >
                            <Printer className="h-4 w-4" />
                        </button>
                    )}
                    {!isCaotangVersion && showViewModeToggle && (
                        <button
                            onClick={() => {
                                setViewMode(mode => mode === 'mobile' ? 'a4' : 'mobile');
                                setShowSubjectSubPage(false);
                            }}
                            className={`flex h-8 w-8 items-center justify-center rounded-full active:bg-[var(--tm-bg-surface-soft,#F3F6FA)] ${viewMode === 'a4' ? 'bg-[var(--tm-brand-primary-soft-strong,#FFF5C8)] text-[var(--tm-brand-primary-strong,#9E5D00)]' : 'text-[var(--tm-text-primary,#262D34)]'}`}
                            aria-label={viewMode === 'a4' ? '返回手机报告' : '预览A4报告'}
                            title={viewMode === 'a4' ? '返回手机报告' : '预览A4报告'}
                        >
                            <FileText className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {viewMode === 'a4' && !showSubjectSubPage && (
                <div className="flex h-[42px] shrink-0 items-center justify-between bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-4 print:hidden">
                    <button
                        onClick={handlePrevPage}
                        disabled={currentPage === 0}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--tm-text-secondary,#646E7A)] disabled:opacity-30"
                        aria-label="上一页"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="text-[11px] font-bold text-[var(--tm-text-secondary,#646E7A)] tm-numeral">{currentPage + 1} / {totalPages}</div>
                    <button
                        onClick={handleNextPage}
                        disabled={currentPage === totalPages - 1}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--tm-text-secondary,#646E7A)] disabled:opacity-30"
                        aria-label="下一页"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            )}

            {showSubjectSubPage && (
                <TextSelectionControl value={currentSubjectName} items={subjectReportTabs} onChange={setCurrentSubjectName} ariaLabel="切换学科报告" variant="page" className="print:hidden" />
            )}

            {/* Mobile Anchor Navigation (Only in Mobile Mode) */}
            {!showSubjectSubPage && !isConfiguredPreview && !isParentViewer && studentSwitcher && (
                <ReportStudentSwitcherBar
                    studentName={student.name}
                    currentIndex={studentSwitcher.currentIndex}
                    totalCount={studentSwitcher.totalCount}
                    progressLabel={studentSwitcher.progressLabel}
                    alwaysShow={studentSwitcher.alwaysShow}
                    onPrev={studentSwitcher.onPrev}
                    onNext={studentSwitcher.onNext}
                />
            )}

            {!showSubjectSubPage && viewMode === 'mobile' && useMaleExtendedLayout && mobileAnchorItems.length > 0 && (
                <MobileAnchorBar activeSection={activeSection} onNavigate={scrollToSection} items={mobileAnchorItems} />
            )}

            {/* Main Viewport */}
            {(() => {
                const activeBgStyle = storedTermReportConfig.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
                const bgAssets = getReportBackgroundStyleAssets(activeBgStyle);
                const showWatercolorMobileBg =
                    viewMode === 'mobile'
                    && !isCaotangVersion
                    && !showSubjectSubPage
                    && !isConfiguredPreview
                    && Boolean(bgAssets.pageBgSrc);

                return (
                    <div className="relative flex flex-1 min-h-0 overflow-hidden print:overflow-visible">
                        {showWatercolorMobileBg && bgAssets.pageBgSrc && (
                            <div
                                aria-hidden="true"
                                className="tm-sr-watercolor-backdrop print:hidden"
                                style={{ backgroundImage: `url(${bgAssets.pageBgSrc})` }}
                            />
                        )}
                        <div
                            className={`relative z-10 flex-1 min-h-0 overflow-y-auto print:overflow-visible px-0 pt-0 print:p-0 flex justify-center items-start scroll-smooth ${
                                showWatercolorMobileBg
                                    ? 'bg-transparent'
                                    : viewMode === 'mobile' && !showSubjectSubPage && !isConfiguredPreview
                                        ? 'bg-[var(--tm-page-plain-content-bg,#F7F9FB)]'
                                        : 'bg-[var(--tm-bg-surface,#FFFFFF)] pb-10'
                            }`}
                            id="report-scroll-container"
                        >

                            {/* 草堂小学定制版《成长足迹》或普通版/川大附小定制版报告 */}
                            {isCaotangVersion ? (
                                <div className="w-full print:hidden">
                                    <CustomFootprintReport
                                        student={student}
                                        classLabel={displayStudentClassName}
                                        viewerRole={viewerRole}
                                        onHighlightsChange={items => {
                                            liveCaotangHighlightsByStudentId.set(student.id, items);
                                        }}
                                        onLiveSnapshotChange={snapshot => {
                                            liveCaotangSnapshotByStudentId.set(student.id, snapshot);
                                        }}
                                    />
                                </div>
                            ) : showSubjectSubPage ? (
                                <div className="flex min-h-full w-full flex-col bg-white animate-in slide-in-from-right duration-300">
                                    <PageSubjectReportDetail student={student} activeSubject={currentSubjectName} />
                                </div>
                            ) : (
                                <>
                                    {viewMode === 'mobile' && (
                                        <div
                                            data-bg-style={showWatercolorMobileBg ? activeBgStyle : undefined}
                                            className={isConfiguredPreview ? 'w-full bg-white overflow-hidden pb-10 print:hidden configured-report-preview configured-report-preview-mobile' : 'tm-sr-term-canvas print:hidden'}
                                        >
                                            {resolvedMobilePages.map((page, i) => <React.Fragment key={i}>{page}</React.Fragment>)}
                                            {showWatercolorMobileBg && bgAssets.ornamentSrc && (
                                                <div className="tm-sr-end-ornament">
                                                    <img src={bgAssets.ornamentSrc} alt="" aria-hidden="true" draggable={false} />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {viewMode === 'a4' && (
                                        <div className={`w-full bg-[var(--tm-page-plain-content-bg,#F7F9FB)] py-4 print:hidden ${isConfiguredPreview ? 'configured-report-preview configured-report-preview-a4' : ''}`}>
                                            {resolvedA4Pages[currentPage]}
                                        </div>
                                    )}
                                    {printRoot && createPortal(<div className={`term-report-print-root hidden print:block w-full ${isConfiguredPreview ? 'configured-report-preview configured-report-preview-a4' : ''}`} style={{ ...(teacherBrandCssVariables as React.CSSProperties), ...sunlitThemeStyle }}>
                                        {resolvedA4Pages.map((page, i) => <React.Fragment key={i}>{page}</React.Fragment>)}
                                    </div>, printRoot)}
                                </>
                            )}
                        </div>
                    </div>
                );
            })()}

            {!showSubjectSubPage && !isConfiguredPreview && (
                <>
                    {isParentViewer ? (
                        <div
                            className="tm-sr-bottom-bar print:hidden"
                            data-report-bottom-bar=""
                            role="region"
                            aria-label="报告悬浮操作栏"
                        >
                            <button
                                type="button"
                                onClick={() => setExportSheetOpen(true)}
                                aria-label={`导出${reportVisibilityMeta?.reportTitle ?? '期末报告'}`}
                                className="tm-sr-float-pill tm-sr-float-pill--export"
                            >
                                <Download size={15} strokeWidth={2.2} aria-hidden="true" />
                                <span>导出</span>
                            </button>
                        </div>
                    ) : (
                        <ReportParentVisibilityBar
                            spaceId={currentSpace.id}
                            studentId={student.id}
                            studentName={student.name}
                            hasSubjectSection={resolveTermReportHasSubjectSection({
                                isCaotangVersion,
                                isChuandaVersion,
                                isConfiguredPreview,
                                useConfiguredStandardReport,
                                isPreviewSubjectSectionEnabled: sectionEnabled('subject-results'),
                                isConfiguredSubjectModuleEnabled: Boolean(
                                    storedTermReportConfig.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
                                ),
                                isSubjectResultsHidden: hiddenSectionSet.has('subject-results'),
                            })}
                            reportId={reportVisibilityMeta?.reportId ?? 'term-report'}
                            reportTitle={reportVisibilityMeta?.reportTitle ?? '期末报告'}
                            kind={reportVisibilityMeta?.kind ?? 'term'}
                            generatedAt={reportVisibilityMeta?.generatedAt ?? '2026-11-30'}
                            canConfirmPush={canConfirmPush}
                            onExport={() => setExportSheetOpen(true)}
                            onToast={setTagToast}
                            onStateChange={nextState => {
                                if ((reportVisibilityMeta?.kind ?? 'term') === 'term' && nextState.visibleToParent) {
                                    return onTermReportConfirmed?.(student.id);
                                }
                                return undefined;
                            }}
                        />
                    )}
                    <StudentReportExportSheet
                        open={exportSheetOpen}
                        reportTitle={reportVisibilityMeta?.reportTitle ?? '期末报告'}
                        currentStudent={{ id: student.id, name: student.name }}
                        classStudents={isParentViewer ? undefined : classStudents}
                        a4PdfConfig={
                            (reportVisibilityMeta?.kind ?? 'term') === 'term'
                                ? {
                                    supportsSubjectDetail:
                                        isCaotangVersion
                                        || isChuandaVersion
                                        || (
                                            storedTermReportConfig.subjectDisplayMode === 'detailed_report'
                                            && Boolean(storedTermReportConfig.sections.find(s => s.id === SUBJECT_SCORES_SECTION_ID)?.enabled)
                                        ),
                                    subjectDetailCount: isCaotangVersion
                                        ? buildCustomFootprintReportData(student, displayStudentClassName).subjects.length
                                        : MOCK_SUBJECTS.length,
                                    buildA4Payload: (targetStudent, { includeSubjectDetail }): StudentReportA4PdfPayload => {
                                        const className = classInfo?.name || student.class || '当前班级';
                                        const schoolName =
                                            currentSpace?.type === 'school'
                                                ? currentSpace.title
                                                : '四川大学附属实验小学分校';

                                        // 草堂小学定制版《成长足迹》1:1 对齐手机端水彩封面、翠绿主题、板块绘本底纹、红星明细与 BMI 体测数据出 A4 PDF
                                        if (isCaotangVersion) {
                                            const caotangData = buildCustomFootprintReportData(
                                                { ...student, name: targetStudent.name },
                                                displayStudentClassName || className,
                                            );
                                            const liveSnapshot = liveCaotangSnapshotByStudentId.get(targetStudent.id);
                                            const resolvedBodyStats = liveSnapshot?.bodyStats ?? caotangData.bodyStats;
                                            const computedBmi = computeBmi(resolvedBodyStats.heightCm, resolvedBodyStats.weightKg);
                                            const resolvedWatermarks = liveSnapshot?.sectionWatermarks ?? readCaotangSectionWatermarks();

                                            const caotangSubjectDetails = caotangData.subjects.map(sub => {
                                                const defaultBonusApplied = Boolean(
                                                    sub.dimensions.find(d => d.supportsParentBonus)?.defaultParentBonusApplied,
                                                );
                                                const bonusApplied = liveSnapshot && sub.id in liveSnapshot.parentBonusMap
                                                    ? Boolean(liveSnapshot.parentBonusMap[sub.id])
                                                    : defaultBonusApplied;

                                                const dimensions = sub.dimensions.map(dim => {
                                                    const starKey = `${sub.id}:${dim.id}`;
                                                    const hasOverride = Boolean(liveSnapshot && starKey in liveSnapshot.dimensionStarOverrides);
                                                    const score = hasOverride
                                                        ? liveSnapshot!.dimensionStarOverrides[starKey]
                                                        : getDimensionDisplayStars(dim, bonusApplied);
                                                    const showBonus = Boolean(isParentBonusEffective(dim, bonusApplied) && !hasOverride);
                                                    return {
                                                        label: dim.label,
                                                        score,
                                                        fullScore: 5,
                                                        parentBonusApplied: showBonus,
                                                    };
                                                });
                                                const totalStars = dimensions.reduce((sum, item) => sum + item.score, 0);
                                                const grade = liveSnapshot?.gradeOverrides[sub.id]
                                                    ?? resolveCustomFootprintGradeLevel(totalStars, sub.gradeThresholds);

                                                const basePhysicalMetrics = sub.physicalMetrics?.map(metric => ({
                                                    label: metric.label,
                                                    value: liveSnapshot?.physicalMetricOverrides[metric.id] ?? metric.value,
                                                    unit: metric.unit,
                                                }));
                                                const physicalMetrics = basePhysicalMetrics && basePhysicalMetrics.length > 0
                                                    ? [
                                                        {
                                                            label: 'BMI指数',
                                                            value: computedBmi !== null ? computedBmi.toFixed(1) : '—',
                                                            unit: 'kg/m²',
                                                        },
                                                        ...basePhysicalMetrics,
                                                    ]
                                                    : undefined;

                                                const targetBonusDim = sub.parentBonus
                                                    ? sub.dimensions.find(d => d.id === sub.parentBonus?.targetDimensionId)
                                                    : undefined;
                                                const hasBonusDimOverride = Boolean(
                                                    targetBonusDim
                                                    && liveSnapshot
                                                    && `${sub.id}:${targetBonusDim.id}` in liveSnapshot.dimensionStarOverrides,
                                                );
                                                const isBonusCappedAtMax = Boolean(
                                                    targetBonusDim
                                                    && bonusApplied
                                                    && !hasBonusDimOverride
                                                    && !isParentBonusEffective(targetBonusDim, bonusApplied),
                                                );
                                                const parentUpload =
                                                    sub.parentBonus && bonusApplied && sub.parentBonus.samplePhotoUrl
                                                        ? {
                                                            badgeText: isBonusCappedAtMax
                                                                ? '已满 5★'
                                                                : targetBonusDim
                                                                    ? `${targetBonusDim.label} +1★`
                                                                    : '已加 1★',
                                                            isCappedAtMax: isBonusCappedAtMax,
                                                            imageUrl: sub.parentBonus.samplePhotoUrl,
                                                        }
                                                        : undefined;

                                                return {
                                                    subject: sub.name,
                                                    grade,
                                                    isStarRating: true,
                                                    hideEvaluation: true,
                                                    dimensions,
                                                    parentUpload,
                                                    physicalMetrics,
                                                    evaluation: '',
                                                };
                                            });
                                            const activeCaotangHighlights =
                                                liveSnapshot?.highlights
                                                ?? liveCaotangHighlightsByStudentId.get(targetStudent.id)
                                                ?? caotangData.highlights;
                                            const activeSuggestions = liveSnapshot?.growthSuggestions ?? caotangData.growthSuggestions;
                                            const activeGuides = liveSnapshot?.homeSchoolGuides ?? caotangData.homeSchoolGuides;
                                            return {
                                                reportTitle: caotangData.title,
                                                subtitle: caotangData.termLabel,
                                                schoolName: caotangData.schoolName,
                                                className: caotangData.classLabel,
                                                studentName: targetStudent.name,
                                                studentGender: student.gender,
                                                studentGrade: student.grade,
                                                tags: coverTags,
                                                appearance: coverAppearance,
                                                backgroundStyleId: storedTermReportConfig.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE,
                                                coverStyleId: 'caotang',
                                                themeVariant: 'caotang',
                                                customCoverPhotoUrl: liveSnapshot?.uploadedPhotoUrl ?? undefined,
                                                bodyStats: resolvedBodyStats,
                                                sectionWatermarks: resolvedWatermarks,
                                                sections: [
                                                    { id: 'openingPreface', name: '开篇导语', category: 'cover', enabled: true, a4SlotSize: 'full', contentMode: 'fixedText' },
                                                    { id: 'fiveEducationRadar', name: '发展雷达图', category: 'overview', enabled: true, a4SlotSize: 'half', contentMode: 'systemData' },
                                                    { id: 'subjectGradeDistribution', name: '学科学习', category: 'overview', enabled: true, a4SlotSize: 'half', contentMode: 'systemData' },
                                                    { id: 'highlightMoments', name: '高光时刻', category: 'imprints', enabled: true, a4SlotSize: 'full', contentMode: 'systemData' },
                                                    { id: 'overallEvaluation', name: '老师眼中的你', category: 'guidance', enabled: true, a4SlotSize: 'half', contentMode: 'ai' },
                                                    { id: 'growthSuggestions', name: '成长建议', category: 'guidance', enabled: true, a4SlotSize: 'half', contentMode: 'ai' },
                                                    { id: 'parentChildActivityGuide', name: '家校共育', category: 'guidance', enabled: true, a4SlotSize: 'half', contentMode: 'ai' },
                                                ],
                                                includeSubjectDetail,
                                                subjectDetails: caotangSubjectDetails,
                                                sectionContents: {
                                                    openingPreface: {
                                                        paragraphs: [...(liveSnapshot?.prefaceParagraphs ?? caotangData.prefaceParagraphs)],
                                                    },
                                                    fiveEducationRadar: {
                                                        dimensions: caotangData.radarDimensions.map(d => ({
                                                            label: d.label,
                                                            score: d.score,
                                                            startScore: d.startScore,
                                                            description: d.domainNote,
                                                        })),
                                                    },
                                                    subjectGradeDistribution: {
                                                        subjectScores: caotangSubjectDetails.map(sub => ({
                                                            subject: sub.subject,
                                                            grade: sub.grade,
                                                        })),
                                                    },
                                                    highlightMoments: {
                                                        highlights: activeCaotangHighlights.map(hm => ({
                                                            description: hm.description,
                                                            imageUrl: hm.imageUrl,
                                                        })),
                                                        totalHighlightCount: activeCaotangHighlights.length,
                                                    },
                                                    overallEvaluation: {
                                                        paragraphs: [liveSnapshot?.overallEvaluation ?? caotangData.overallEvaluation],
                                                    },
                                                    growthSuggestions: {
                                                        structuredItems: activeSuggestions.map(item => ({
                                                            title: item.title,
                                                            text: item.detail,
                                                        })),
                                                    },
                                                    parentChildActivityGuide: {
                                                        structuredItems: activeGuides.map(item => ({
                                                            title: item.title,
                                                            text: item.detail,
                                                        })),
                                                    },
                                                },
                                            };
                                        }
                                        const msgKey = resolveTermReportMessageStudentKey({
                                            schoolId: currentSpace.id,
                                            studentNo: student.studentNo,
                                            studentId: targetStudent.id,
                                        });
                                        const msgEntry = readTermReportMessagesWithFallback(
                                            [msgKey, targetStudent.id],
                                            TERM_REPORT_PERIOD.id,
                                        );
                                        const stripHtml = (html: string) =>
                                            html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                                        const aiSeed = student.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE : MOCK_TERM_REPORT_AI_DATA;
                                        const shortTargetName = targetStudent.name.length > 2
                                            ? targetStudent.name.slice(-2)
                                            : targetStudent.name;
                                        const parsedAdviceForPdf = parseStructuredReportHtml(aiSeed.growthAdvice);
                                        const parsedGuideForPdf = parseStructuredReportHtml(aiSeed.parentActivityGuide);
                                        const fiveForcesForPdf = buildChuandaFiveForces({ ...student, name: targetStudent.name });
                                        const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[student.grade];
                                        const pdfRadarSeries = buildStandardRadarSeries(student, radarDimensions);
                                        return {
                                            reportTitle: '期末报告',
                                            subtitle: '2026-2027 学年第一学期',
                                            schoolName,
                                            className,
                                            studentName: targetStudent.name,
                                            studentGender: student.gender,
                                            studentGrade: student.grade,
                                            tags: coverTags,
                                            appearance: coverAppearance,
                                            backgroundStyleId: storedTermReportConfig.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE,
                                            sections: storedTermReportConfig.sections,
                                            categoryOrder: storedTermReportConfig.categoryOrder,
                                            categoryTitles: storedTermReportConfig.categoryTitles,
                                            includeSubjectDetail,
                                            subjectDetails: MOCK_SUBJECTS.map(sub => {
                                                const tpl = gradeTemplates?.[sub.subject] || MOCK_SUBJECT_REPORT_TEMPLATES[sub.subject] || MOCK_PE_REPORT_DETAILS;
                                                const evalText = tpl
                                                    .map(sec => sec.content.replace(/宋卓/g, targetStudent.name).trim())
                                                    .filter(Boolean)
                                                    .slice(0, 2)
                                                    .join('\n');
                                                return {
                                                    subject: sub.subject,
                                                    grade: sub.grade,
                                                    evaluation: evalText || `${targetStudent.name}本学期在${sub.subject}学习中态度端正、基础扎实，课堂专注度与思考表达持续进步。`,
                                                };
                                            }),
                                            sectionContents: {
                                                fiveEducationRadar: {
                                                    dimensions: pdfRadarSeries.dimensions.map((d, idx) => ({
                                                        label: d.label,
                                                        score: d.score,
                                                        startScore: pdfRadarSeries.startDimensions[idx]?.score,
                                                        description: d.description,
                                                    })),
                                                },
                                                subjectGradeDistribution: {
                                                    subjectScores: MOCK_SUBJECTS.map(sub => ({
                                                        subject: sub.subject,
                                                        grade: sub.grade,
                                                    })),
                                                },
                                                highlightMoments: (() => {
                                                    const activeHighlights =
                                                        liveHighlightEditsByStudentId.get(targetStudent.id)
                                                        ?? normalizeHighlightMoments(aiSeed);
                                                    return {
                                                        highlights: activeHighlights.map(hm => ({
                                                            description: hm.description || '',
                                                            imageUrl: hm.imageUrl || undefined,
                                                        })),
                                                        totalHighlightCount: activeHighlights.length,
                                                    };
                                                })(),
                                                fiveAbilitiesAnalysis: {
                                                    structuredItems: fiveForcesForPdf.map(item => ({
                                                        title: item.label,
                                                        text: item.analysis,
                                                    })),
                                                },
                                                overallEvaluation: {
                                                    paragraphs: [stripHtml(aiSeed.overallAssessment.replace(/{name}/g, shortTargetName))],
                                                },
                                                growthSuggestions: {
                                                    intro: parsedAdviceForPdf.intro,
                                                    structuredItems: parsedAdviceForPdf.items,
                                                    paragraphs: [stripHtml(aiSeed.growthAdvice)],
                                                },
                                                parentChildActivityGuide: {
                                                    intro: parsedGuideForPdf.intro,
                                                    structuredItems: parsedGuideForPdf.items,
                                                    paragraphs: [stripHtml(aiSeed.parentActivityGuide)],
                                                },
                                                parentMessage: {
                                                    paragraphs: msgEntry.parentMessage.trim() ? [msgEntry.parentMessage.trim()] : [],
                                                    isEmptyUserInput: !msgEntry.parentMessage.trim(),
                                                },
                                                studentMessage: {
                                                    paragraphs: msgEntry.studentMessage.trim() ? [msgEntry.studentMessage.trim()] : [],
                                                    isEmptyUserInput: !msgEntry.studentMessage.trim(),
                                                },
                                            },
                                        };
                                    },
                                }
                                : undefined
                        }
                        buildStudentPayload={(targetStudent): StudentReportLongImagePayload => {
                            const kind = reportVisibilityMeta?.kind ?? 'term';
                            const reportTitle = reportVisibilityMeta?.reportTitle ?? '期末报告';
                            const isMonthly = kind === 'monthly';
                            const className = classInfo?.name || student.class || '当前班级';
                            const schoolName =
                                currentSpace?.type === 'school'
                                    ? currentSpace.title
                                    : '四川大学附属实验小学分校';
                            const dimensionLines = (radarDimensions ?? []).length > 0
                                ? (radarDimensions ?? []).map(dim => `${dim.label}：表现均衡稳步成长`)
                                : [
                                    '品德修养：积极参与班级共建，乐于帮助同伴',
                                    '学业发展：课堂专注度稳步提升，善于思考提问',
                                    '身心健康：坚持体育锻炼，作息与情绪状态良好',
                                    '审美实践：乐于参与艺术与劳动实践活动',
                                ];
                            return {
                                kind,
                                reportTitle,
                                subtitle: isMonthly ? '月度成长观察与反馈' : '2026-2027学年上学期 · 综合素质成长档案',
                                schoolName,
                                className,
                                studentName: targetStudent.name,
                                generatedDate: isMonthly ? undefined : (reportVisibilityMeta?.generatedAt || '2026-11-30'),
                                sections: [
                                    {
                                        title: isMonthly ? '本月成长亮点' : '本学期综合画像',
                                        lines: [
                                            `${targetStudent.name}在本阶段的日常评价中表现积极，在学习习惯与同伴协作方面展现出稳定进步。`,
                                            '课堂互动与校园实践参与度高，能够主动完成阶段性成长任务。',
                                        ],
                                    },
                                    {
                                        title: '五育发展概况',
                                        lines: dimensionLines,
                                    },
                                    {
                                        title: '后续家校共育建议',
                                        lines: [
                                            '继续鼓励孩子保持阅读与运动习惯，多围绕日常具体进步给予正向肯定。',
                                            '结合阶段性成长目标，引导孩子做好自我回顾与计划安排。',
                                        ],
                                    },
                                ],
                            };
                        }}
                        onClose={() => setExportSheetOpen(false)}
                        onToast={setTagToast}
                    />
                </>
            )}
        </div>
    );
};

export default TermReportView;
