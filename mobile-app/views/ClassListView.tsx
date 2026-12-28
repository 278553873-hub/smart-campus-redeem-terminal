import StudentAvatarImage from '../components/student/StudentAvatarImage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Check,
    ChevronDown,
    ChevronRight,
    ClipboardCheck,
    Copy,
    LogIn,
    MonitorSmartphone,
    Plus,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import { ClassInfo, Student, TeacherProfile, type ParentEvaluationVisibilitySettings as ParentVisibilitySettings, type SchoolStudentTeam, type StudentTeamLabel } from '../types';
import { getStudentTeamAvatarImage } from '../assets/teamAvatarCatalog';
import {
    getEffectiveParentEvaluationVisibility,
    SCHOOL_PARENT_EVALUATION_VISIBILITY_UPDATED_EVENT,
    PARENT_EVALUATION_VISIBILITY_UPDATED_EVENT,
} from '../domain/parentEvaluationVisibility';
import {
    UsersIcon,
    ChartIcon,
    WechatMoreIcon,
    GiftIcon,
    AwardIcon,
    ScanFaceIcon,
    KeyRoundIcon,
    FileTextIcon,
    UserPlusIcon,
    HousePlusIcon,
    UserPenIcon,
    DoorOpenIcon,
} from '../components/Icons';
import ClassInviteFlow, { type ClassInviteAudience } from '../components/class/ClassInviteFlow';
import ParentEvaluationVisibilitySettings from '../components/class/ParentEvaluationVisibilitySettings';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileTag from '../components/ui/MobileTag';
import MobileGradePickerSheet from '../components/ui/MobileGradePickerSheet';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobileSettingsSwitchRow from '../components/ui/MobileSettingsSwitchRow';
import MobileFramelessTabBar from '../components/ui/MobileFramelessTabBar';
import MobileToast from '../components/ui/MobileToast';
import StudentTeamEditorView, { type StudentTeamEditorMode, type StudentTeamEditorValue, type StudentTeamSearchResult } from './student-team/StudentTeamEditorView';
import StudentTeamCreateView from './student-team/StudentTeamCreateView';
import StudentTeamManagementActions from './student-team/StudentTeamManagementActions';
import { ASSETS } from '../assets/images';
import {
    canManagePersonalClasses,
    canViewClassLeaderboard,
    getTeacherClassActionPolicy,
    getTeacherClassDisplayName,
    getTeacherGradeStage,
    getTeacherClassGradeOptions,
    shouldGroupTeacherGrades,
    type TeacherClassMembership,
    type TeacherSpaceOption,
} from '../domain/teacherSpaceAccess';
import { formatClassCode } from '../domain/classInfo';
import { copyText } from '../utils/copyText';
import MobileSkeletonList, { skeletonBlock } from '../components/ui/MobileSkeletonList';
import ClassListLoadingCards from '../components/class/ClassListLoadingCards';
import { classListLoadingPreviewSession } from '../../shared/classListLoadingPreview';

interface ClassListViewProps {
    classes: ClassInfo[];
    teacherProfile: TeacherProfile;
    currentSpace: TeacherSpaceOption;
    classMembershipById: Record<string, TeacherClassMembership>;
    addDemoTopBreathingSpace?: boolean;
    /** 正式请求状态；后台刷新不应遮挡已有内容。 */
    loading?: boolean;
    /** 当前账号、空间、页签已有成功结果，空数组也算；由数据层随缓存一起提供。 */
    hasLoaded?: boolean;
    /** 仅演示容器传入模拟等待时间，线上请求无需此项。 */
    demoLoadDuration?: number;
    showUnreleasedClassTools?: boolean;
    onClassActionsPreviewVisibilityChange?: (visible: boolean) => void;
    demoLoadKey?: number;
    demoHoldLoading?: boolean;
    /** 默认首轮演示使用无数据标准占位，手动重播仍可测量真实内容。 */
    demoInitialLoad?: boolean;
    onCreateClass: () => void;
    onJoinClass: () => void;
    onSelectClass: (classId: string) => void;
    getStudentsForClass: (classId: string) => Student[];
    onRestoreStudentStatus: (student: Student) => void;
    onViewClassReport: (classId: string) => void;
    onViewLeaderboard: () => void;
    onViewRewardVerification: (classId: string) => void;
    onViewMedalIssuance: (classId: string) => void;
    canIssueMedalsInClass?: (classId: string) => boolean;
    onViewTermReportTracking?: (classId: string) => void;
    canViewTermReportTracking?: (classId: string) => boolean;
    onBatchEditStudents: (classId: string) => void;
    onViewFaceUpdate: (classId: string) => void;
    onViewBankPassword: (classId: string) => void;
    onViewHomeworkEntry: (classId: string) => void;
    onEditClassInfo: (classId: string) => void;
    onUpdateParentEvaluationVisibility: (classId: string, settings: ParentVisibilitySettings) => void;
    activeListTab: 'class' | 'team';
    onListTabChange: (tab: 'class' | 'team') => void;
    studentTeams: SchoolStudentTeam[];
    studentTeamEditableClasses: ClassInfo[];
    searchStudentsByExactName: (name: string) => StudentTeamSearchResult[];
    getStudentLabelById: (studentId: string) => StudentTeamLabel | undefined;
    currentTeacherId: string;
    isSchoolManager: boolean;
    canCreateStudentTeam: boolean;
    onCreateStudentTeam: (value: StudentTeamEditorValue) => void;
    onStudentTeamFullPageChange?: (open: boolean) => void;
    onUpdateStudentTeam: (teamId: string, value: StudentTeamEditorValue) => void;
    onSelectStudentTeam: (teamId: string) => void;
    onSelectStudentTeamInfo: (teamId: string) => void;
    onSelectStudentTeamReport: (teamId: string) => void;
}

type ClassActionGroupTone = 'daily' | 'student' | 'collaboration';

// 未返回数据时不依据数字位数猜测长度，两页数量占位共用相同尺寸。
const listCountSkeleton = { ...skeletonBlock(0, 'line', 1, 10), 'data-skeleton-width-px': 48 };

interface ClassActionItem {
    label: string;
    ariaLabel?: string;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
    badge?: string;
}

interface ClassActionGroup {
    title: string;
    tone: ClassActionGroupTone;
    items: ClassActionItem[];
}

const actionGroupIconClass: Record<ClassActionGroupTone, string> = {
    daily: 'text-[var(--tm-class-action-daily-icon)]',
    student: 'text-[var(--tm-class-action-student-icon)]',
    collaboration: 'text-[var(--tm-class-action-collaboration-icon)]',
};

const actionGroupIconBackgroundClass: Record<ClassActionGroupTone, string> = {
    daily: '[background:var(--tm-class-action-daily-bg)] [box-shadow:var(--tm-class-action-daily-shadow)]',
    student: '[background:var(--tm-class-action-student-bg)] [box-shadow:var(--tm-class-action-student-shadow)]',
    collaboration: '[background:var(--tm-class-action-collaboration-bg)] [box-shadow:var(--tm-class-action-collaboration-shadow)]',
};

export const TeacherClassListCard: React.FC<{
    classInfo: ClassInfo;
    teacherProfile: TeacherProfile;
    currentSpace: TeacherSpaceOption;
    onSelectClass?: (classId: string) => void;
    onViewClassReport?: (classId: string) => void;
    onMore?: (classId: string) => void;
}> = ({ classInfo, teacherProfile, currentSpace, onSelectClass, onViewClassReport, onMore }) => {
        const displayClassName = getTeacherClassDisplayName(classInfo, currentSpace);
        const isHeadTeacher = teacherProfile.homeroomClassIds.includes(classInfo.id);
        const isDeputyHeadTeacher = (teacherProfile.deputyHomeroomClassIds ?? []).includes(classInfo.id);
        const classRole = isHeadTeacher ? '班主任' : isDeputyHeadTeacher ? '副班主任' : null;
        const subjectTags = Array.from(new Set(
            teacherProfile.teachingAssignments
                .filter(assignment => assignment.classId === classInfo.id)
                .map(assignment => assignment.subject)
        ));
        const hasRelationshipTags = Boolean(classRole) || subjectTags.length > 0;

        return (
            <article key={classInfo.id} className="relative flex min-h-[var(--tm-class-list-card-compact-min-height)] flex-col rounded-[var(--tm-class-list-card-radius)] bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-0 pt-3.5 [box-shadow:var(--tm-shadow-card)]"
                style={!onSelectClass && !onViewClassReport ? { minHeight: 'auto', paddingBottom: 'var(--tm-space-3)' } : undefined}>
                {onSelectClass && <button
                    type="button"
                    onClick={() => onSelectClass(classInfo.id)}
                    className="absolute inset-0 z-0 rounded-[var(--tm-class-list-card-radius)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-2"
                    aria-label={`查看${displayClassName}学生列表`}
                />}
                <div className="pointer-events-none relative z-[1] min-w-0 flex-1 pr-10">
                    <h3 {...skeletonBlock(0, 'line', 1, 16)} data-skeleton-right-to={`class-action-end-${classInfo.id}`} className="min-w-0 truncate text-[length:var(--tm-class-list-card-title-font-size)] font-semibold leading-[22px] text-[var(--tm-text-primary)]">{displayClassName}</h3>
                    {hasRelationshipTags && (
                        <div {...skeletonBlock(1, 'line', 0.72, 12)} className="mt-1.5 flex flex-wrap gap-1.5">
                            {classRole && (
                                <MobileTag tone="brand">
                                    {classRole}
                                </MobileTag>
                            )}
                            {subjectTags.map(tag => (
                                <MobileTag key={tag} tone="secondary">
                                    {tag}
                                </MobileTag>
                            ))}
                        </div>
                    )}
                    <div {...skeletonBlock(2, 'line', 0.72, 12)} className={`${hasRelationshipTags ? 'mt-2' : 'mt-1.5'} flex min-h-[18px] items-center text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] tabular-nums text-[var(--tm-text-secondary)]`}>
                        <span>{classInfo.gradeLevel}</span>
                        <span className="mx-1.5 text-[var(--tm-text-disabled)]" aria-hidden="true">·</span>
                        <span>{classInfo.studentCount}人</span>
                    </div>
                </div>
                {onMore && <button
                    type="button"
                    aria-label={`${displayClassName}更多操作`}
                    onClick={() => onMore(classInfo.id)}
                    className="pointer-events-auto absolute right-1 top-1 z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-disabled)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                >
                    <span {...skeletonBlock(0, 'circle')} className="block h-5 w-5"><WechatMoreIcon className="h-5 w-5" /></span>
                </button>}

                {(onSelectClass || onViewClassReport) && <div className="pointer-events-none relative z-[1] mt-3">
                    <div className="h-[var(--tm-class-list-divider-thickness)] bg-[var(--tm-class-list-divider)]" aria-hidden="true" />
                    <div className="relative grid h-[var(--tm-class-list-card-action-content-height)] grid-cols-2 items-center">
                        {onSelectClass && <button
                            {...skeletonBlock(3, 'line', 0.78, 13)}
                            type="button"
                            onClick={() => onSelectClass(classInfo.id)}
                            className="pointer-events-auto flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-action)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <UsersIcon className="h-[var(--tm-class-list-action-icon-size)] w-[var(--tm-class-list-action-icon-size)] text-[var(--tm-action-icon-neutral)] [stroke-width:2.2]" aria-hidden="true" />
                            学生列表
                        </button>}
                        {onViewClassReport && <button
                            {...skeletonBlock(3, 'line', 0.78, 13)}
                            type="button"
                            onClick={() => onViewClassReport(classInfo.id)}
                            data-skeleton-anchor={`class-action-end-${classInfo.id}`}
                            className="pointer-events-auto flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-action)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <ChartIcon className="h-[var(--tm-class-list-action-icon-size)] w-[var(--tm-class-list-action-icon-size)] text-[var(--tm-action-icon-neutral)] [stroke-width:2.2]" aria-hidden="true" />
                            班级报告
                        </button>}
                        {onSelectClass && onViewClassReport && <span data-skeleton-decoration className="pointer-events-none absolute left-1/2 top-1/2 h-[var(--tm-class-list-divider-vertical-height)] w-[var(--tm-class-list-divider-thickness)] -translate-x-1/2 -translate-y-1/2 bg-[var(--tm-class-list-divider)]" aria-hidden="true" />}
                    </div>
                </div>}
            </article>
        );
    };


export const TeacherClassListToolbar: React.FC<{
    gradeFilter: string; showGradeFilter: boolean; showTeachingOnly: boolean;
    showTeachingFilter?: boolean;
    onOpenGradeFilter: () => void; onTeachingOnlyChange: (value: boolean) => void;
    showLeaderboard: boolean; onViewLeaderboard: () => void;
}> = ({ gradeFilter, showGradeFilter, showTeachingOnly, showTeachingFilter = true, onOpenGradeFilter, onTeachingOnlyChange, showLeaderboard, onViewLeaderboard }) => (
                            <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
                                <div className="flex shrink-0 items-center gap-[var(--tm-space-3)]">
                                    <button
                                        type="button"
                                        aria-label="按年级筛选班级"
                                        aria-haspopup="dialog"
                                        aria-expanded={showGradeFilter}
                                        onClick={() => onOpenGradeFilter()}
                                        className="inline-flex h-[var(--tm-size-touch)] min-w-[72px] shrink-0 items-center gap-[var(--tm-space-1)] rounded-[var(--tm-radius-control-compact)] px-[var(--tm-space-1)] text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <span>{gradeFilter === '全部' ? '全部年级' : gradeFilter}</span>
                                        <ChevronDown className="h-4 w-4 text-[var(--tm-text-tertiary)]" />
                                    </button>
                                    {showTeachingFilter && <button
                                        type="button"
                                        aria-pressed={showTeachingOnly}
                                        onClick={() => onTeachingOnlyChange(!showTeachingOnly)}
                                        className="flex h-[var(--tm-size-touch)] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[var(--tm-radius-control-compact)] px-[var(--tm-space-1)] text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <span className={`flex h-4 w-4 items-center justify-center rounded-[4px] ${showTeachingOnly ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]' : 'border border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)]'}`} aria-hidden="true">
                                            {showTeachingOnly && <Check className="h-3 w-3" strokeWidth={3} />}
                                        </span>
                                        任教班级
                                    </button>}
                                </div>
                                {showLeaderboard && (
                                    <button
                                        type="button"
                                        aria-label="查看班级排行榜"
                                        onClick={onViewLeaderboard}
                                        className="ml-auto inline-flex h-[var(--tm-class-list-leaderboard-touch-height)] w-[var(--tm-class-list-leaderboard-touch-width)] shrink-0 items-center justify-center rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-2"
                                    >
                                        <img
                                            src={ASSETS.CLASS.LEADERBOARD_ENTRY}
                                            alt=""
                                            draggable={false}
                                            aria-hidden="true"
                                            className="h-[var(--tm-class-list-leaderboard-image-height)] w-[var(--tm-class-list-leaderboard-image-width)] select-none object-contain"
                                        />
                                    </button>
                                )}
                            </div>
);

const ClassListView: React.FC<ClassListViewProps> = ({
    classes,
    teacherProfile,
    currentSpace,
    classMembershipById,
    addDemoTopBreathingSpace = false,
    loading = false,
    hasLoaded,
    demoLoadDuration = 0,
    showUnreleasedClassTools = false,
    onClassActionsPreviewVisibilityChange,
    demoLoadKey = 0,
    demoHoldLoading = false,
    demoInitialLoad = false,
    onCreateClass,
    onJoinClass,
    onSelectClass,
    getStudentsForClass,
    onRestoreStudentStatus,
    onViewClassReport,
    onViewLeaderboard,
    onViewRewardVerification,
    onViewMedalIssuance,
    canIssueMedalsInClass,
    onViewTermReportTracking,
    canViewTermReportTracking,
    onBatchEditStudents,
    onViewFaceUpdate,
    onViewBankPassword,
    onViewHomeworkEntry,
    onEditClassInfo,
    onUpdateParentEvaluationVisibility,
    activeListTab,
    onListTabChange,
    studentTeams,
    studentTeamEditableClasses,
    searchStudentsByExactName,
    getStudentLabelById,
    currentTeacherId,
    isSchoolManager,
    canCreateStudentTeam,
    onCreateStudentTeam,
    onStudentTeamFullPageChange,
    onUpdateStudentTeam,
    onSelectStudentTeam,
    onSelectStudentTeamInfo,
    onSelectStudentTeamReport,
}) => {
    const listScrollRef = useRef<HTMLDivElement>(null);
    const loadKey = `${currentTeacherId}:${currentSpace.id}:${activeListTab}:${demoLoadKey}`;
    const [completedDemoLoadKey, setCompletedDemoLoadKey] = useState<string | null>(null);
    // 兼容已有非空列表；已加载的空结果必须由数据层明确标记，不能与首次未加载混淆。
    const hasUsableData = hasLoaded ?? (activeListTab === 'class' ? classes.length > 0 : studentTeams.length > 0);
    const demoTimedLoading = demoLoadDuration > 0 && completedDemoLoadKey !== loadKey && !classListLoadingPreviewSession.hasLoaded(loadKey);
    const listLoading = (loading && !hasUsableData) || demoHoldLoading || demoTimedLoading;

    useEffect(() => {
        if (demoLoadDuration <= 0 || demoHoldLoading || classListLoadingPreviewSession.hasLoaded(loadKey)) return;
        const timer = window.setTimeout(() => {
            classListLoadingPreviewSession.complete(loadKey);
            setCompletedDemoLoadKey(loadKey);
        }, demoLoadDuration);
        return () => window.clearTimeout(timer);
    }, [loadKey, demoLoadDuration, demoHoldLoading]);
    const [activeActionClassId, setActiveActionClassId] = useState<string | null>(null);
    const [showTeachingOnly, setShowTeachingOnly] = useState(true);
    const [showGradeFilter, setShowGradeFilter] = useState(false);
    const [showParticipatingTeamsOnly, setShowParticipatingTeamsOnly] = useState(false);
    const [gradeFilter, setGradeFilter] = useState('全部');
    const [leftStudentClassId, setLeftStudentClassId] = useState<string | null>(null);
    const [showClassManagement, setShowClassManagement] = useState(false);
    const [showDisplaySettings, setShowDisplaySettings] = useState(false);
    const [hiddenClassIdsBySpace, setHiddenClassIdsBySpace] = useState<Record<string, string[]>>({});
    const [copyFeedback, setCopyFeedback] = useState<{ classId: string; message: string; success: boolean } | null>(null);
    const [inviteContext, setInviteContext] = useState<{ audience: ClassInviteAudience; classInfo: ClassInfo } | null>(null);
    const [activeActionTeamId, setActiveActionTeamId] = useState<string | null>(null);
    const [teamEditor, setTeamEditor] = useState<{ mode: StudentTeamEditorMode; teamId?: string } | null>(null);
    const [teamCreateOpen, setTeamCreateOpen] = useState(false);
    const [studentTeamInviteId, setStudentTeamInviteId] = useState<string | null>(null);
    const [parentVisibilityClassId, setParentVisibilityClassId] = useState<string | null>(null);
    const [parentVisibilityRevision, setParentVisibilityRevision] = useState(0);

    useEffect(() => {
        const handleVisibilityUpdate = () => {
            setParentVisibilityRevision(prev => prev + 1);
        };
        window.addEventListener(SCHOOL_PARENT_EVALUATION_VISIBILITY_UPDATED_EVENT, handleVisibilityUpdate);
        window.addEventListener(PARENT_EVALUATION_VISIBILITY_UPDATED_EVENT, handleVisibilityUpdate);
        return () => {
            window.removeEventListener(SCHOOL_PARENT_EVALUATION_VISIBILITY_UPDATED_EVENT, handleVisibilityUpdate);
            window.removeEventListener(PARENT_EVALUATION_VISIBILITY_UPDATED_EVENT, handleVisibilityUpdate);
        };
    }, []);

    const teachingClassIds = useMemo(() => (
        new Set(teacherProfile.teachingAssignments.map(assignment => assignment.classId))
    ), [teacherProfile.teachingAssignments]);
    const homeroomClassIds = useMemo(() => new Set(teacherProfile.homeroomClassIds), [teacherProfile.homeroomClassIds]);
    const deputyHomeroomClassIds = useMemo(() => (
        new Set(teacherProfile.deputyHomeroomClassIds ?? [])
    ), [teacherProfile.deputyHomeroomClassIds]);
    const assignedClassIds = useMemo(() => (
        new Set([...teachingClassIds, ...homeroomClassIds, ...deputyHomeroomClassIds])
    ), [deputyHomeroomClassIds, homeroomClassIds, teachingClassIds]);
    const hiddenClassIds = useMemo(() => new Set(hiddenClassIdsBySpace[currentSpace.id] ?? []), [currentSpace.id, hiddenClassIdsBySpace]);
    const isSchoolSpace = currentSpace.type === 'school';
    const canManagePersonal = canManagePersonalClasses(currentSpace);
    const showLeaderboard = canViewClassLeaderboard(currentSpace);

    const gradeOptions = useMemo(() => (
        getTeacherClassGradeOptions(currentSpace, classes.map(classInfo => classInfo.gradeLevel))
    ), [classes, currentSpace]);
    const canFilterByGrade = isSchoolSpace || gradeOptions.some(grade => getTeacherGradeStage(grade) === '幼儿园');
    const hasActiveGradeFilter = canFilterByGrade && gradeFilter !== '全部';

    const visibleClasses = useMemo(() => classes.filter(classInfo => {
        if (!isSchoolSpace && hiddenClassIds.has(classInfo.id)) return false;
        if (hasActiveGradeFilter && classInfo.gradeLevel !== gradeFilter) return false;
        if (isSchoolSpace && showTeachingOnly && !assignedClassIds.has(classInfo.id)) return false;
        return true;
    }), [assignedClassIds, classes, gradeFilter, hasActiveGradeFilter, hiddenClassIds, isSchoolSpace, showTeachingOnly]);
    const visibleStudentTeams = useMemo(() => studentTeams.filter(team => (
        !showParticipatingTeamsOnly
        || team.ownerId === currentTeacherId
        || team.collaboratorIds.includes(currentTeacherId)
    )), [currentTeacherId, showParticipatingTeamsOnly, studentTeams]);
    const classCards = demoInitialLoad && demoTimedLoading ? [] : visibleClasses;
    const teamCards = demoInitialLoad && demoTimedLoading ? [] : visibleStudentTeams;

    const leftStudentClass = useMemo(() => classes.find(classInfo => classInfo.id === leftStudentClassId) || null, [classes, leftStudentClassId]);
    const leftStudents = useMemo(() => (
        leftStudentClassId ? getStudentsForClass(leftStudentClassId).filter(student => student.status === 'left') : []
    ), [getStudentsForClass, leftStudentClassId]);
    const showLeftStudentSheet = leftStudentClassId !== null;
    const activeActionClass = useMemo(() => classes.find(classInfo => classInfo.id === activeActionClassId) || null, [classes, activeActionClassId]);
    const activeActionTeam = useMemo(() => studentTeams.find(team => team.id === activeActionTeamId) || null, [activeActionTeamId, studentTeams]);
    const editingStudentTeam = useMemo(() => studentTeams.find(team => team.id === teamEditor?.teamId), [studentTeams, teamEditor?.teamId]);
    const invitedStudentTeam = useMemo(() => studentTeams.find(team => team.id === studentTeamInviteId), [studentTeamInviteId, studentTeams]);
    const parentVisibilityClass = useMemo(() => classes.find(classInfo => classInfo.id === parentVisibilityClassId) ?? null, [classes, parentVisibilityClassId]);

    useEffect(() => {
        setActiveActionClassId(null);
        setLeftStudentClassId(null);
        setShowClassManagement(false);
        setShowDisplaySettings(false);
        setShowGradeFilter(false);
        setGradeFilter('全部');
        setShowTeachingOnly(true);
        setShowParticipatingTeamsOnly(false);
        setActiveActionTeamId(null);
        setTeamCreateOpen(false);
        setTeamEditor(null);
        setStudentTeamInviteId(null);
        setParentVisibilityClassId(null);
    }, [currentSpace.id]);

    useEffect(() => {
        onStudentTeamFullPageChange?.(teamCreateOpen || teamEditor?.mode === 'members');
        return () => onStudentTeamFullPageChange?.(false);
    }, [onStudentTeamFullPageChange, teamCreateOpen, teamEditor?.mode]);

    useEffect(() => {
        if (!copyFeedback) return;
        const timer = window.setTimeout(() => setCopyFeedback(null), 1600);
        return () => window.clearTimeout(timer);
    }, [copyFeedback]);

    useEffect(() => {
        // 切换列表范围后从首项开始，顶部导航保持原位。
        if (listScrollRef.current) listScrollRef.current.scrollTop = 0;
    }, [currentSpace.id, activeListTab, gradeFilter, showTeachingOnly, showParticipatingTeamsOnly]);

    const getMembership = (classId: string): TeacherClassMembership => (
        isSchoolSpace ? 'school' : classMembershipById[classId] ?? 'joined'
    );

    const getActionPolicy = (classId: string) => getTeacherClassActionPolicy({
        space: currentSpace,
        classId,
        membership: getMembership(classId),
        teachingClassIds,
        homeroomClassIds,
        deputyHomeroomClassIds,
    });

    useEffect(() => {
        onClassActionsPreviewVisibilityChange?.(Boolean(activeActionClass));
        return () => onClassActionsPreviewVisibilityChange?.(false);
    }, [activeActionClass, onClassActionsPreviewVisibilityChange]);

    const closeActionSheet = () => setActiveActionClassId(null);
    const closeTeamActionSheet = () => setActiveActionTeamId(null);

    const openTeamEditor = (mode: StudentTeamEditorMode, teamId?: string) => {
        closeTeamActionSheet();
        if (mode === 'create') {
            setTeamCreateOpen(true);
            return;
        }
        setTeamEditor({ mode, teamId });
    };

    const openStudentTeamInvite = () => {
        if (!activeActionTeam) return;
        setStudentTeamInviteId(activeActionTeam.id);
        closeTeamActionSheet();
    };

    const runClassAction = (action: (classId: string) => void) => {
        if (!activeActionClass) return;
        const classId = activeActionClass.id;
        closeActionSheet();
        action(classId);
    };

    const openInviteFlow = (audience: ClassInviteAudience) => {
        if (!activeActionClass) return;
        setInviteContext({ audience, classInfo: activeActionClass });
        closeActionSheet();
    };

    const openParentEvaluationVisibility = () => {
        if (!activeActionClass) return;
        setParentVisibilityClassId(activeActionClass.id);
        closeActionSheet();
    };

    const activeActionPolicy = activeActionClass ? getActionPolicy(activeActionClass.id) : null;
    const actionGroups: ClassActionGroup[] = activeActionClass && activeActionPolicy ? ([
        activeActionPolicy.canUseDailyActions ? {
            title: '日常操作',
            tone: 'daily',
            items: [
                ...(activeActionPolicy.canManuallyEnterHomework ? [{
                    label: '作业录入',
                    icon: FileTextIcon,
                    onClick: () => runClassAction(onViewHomeworkEntry),
                }] : []),
                {
                    label: '兑换奖励',
                    icon: GiftIcon,
                    onClick: () => runClassAction(onViewRewardVerification),
                },
                ...((canIssueMedalsInClass?.(activeActionClass.id) ?? !isSchoolSpace) ? [{
                    label: '发放奖章',
                    icon: AwardIcon,
                    onClick: () => runClassAction(onViewMedalIssuance),
                }] : []),
                ...(onViewTermReportTracking && (canViewTermReportTracking?.(activeActionClass.id) ?? true) ? [{
                    label: '报告管理',
                    ariaLabel: '报告管理',
                    icon: ClipboardCheck,
                    onClick: () => runClassAction(onViewTermReportTracking),
                }] : []),
            ],
        } : null,
        activeActionPolicy.canUpdateStudents || activeActionPolicy.canMaintainClass ? {
            title: '学生管理',
            tone: 'student',
            items: [
                ...(activeActionPolicy.canUpdateStudents ? [{
                    label: '批量修改',
                    icon: UserPenIcon,
                    onClick: () => runClassAction(onBatchEditStudents),
                },
                {
                    label: '更新人脸',
                    icon: ScanFaceIcon,
                    onClick: () => runClassAction(onViewFaceUpdate),
                },
                {
                    label: '兑换密码',
                    icon: KeyRoundIcon,
                    onClick: () => runClassAction(onViewBankPassword),
                },
                ] : []),
                ...(activeActionPolicy.canMaintainClass ? [
                    {
                        label: '离校管理',
                        icon: DoorOpenIcon,
                        onClick: () => runClassAction(setLeftStudentClassId),
                    },
                ] : []),
            ],
        } : null,
        activeActionPolicy.canInviteTeacher
        || activeActionPolicy.canInviteParent
        || activeActionPolicy.canConfigureParentEvaluationVisibility ? {
            title: '协同管理',
            tone: 'collaboration',
            items: [
                ...(activeActionPolicy.canInviteTeacher ? [{
                    label: '邀请老师',
                    icon: UserPlusIcon,
                    onClick: () => openInviteFlow('teacher'),
                }] : []),
                ...(activeActionPolicy.canInviteParent ? [{
                    label: '邀请家长',
                    icon: HousePlusIcon,
                    onClick: () => openInviteFlow('parent'),
                }] : []),
                ...(activeActionPolicy.canConfigureParentEvaluationVisibility ? [{
                    label: '家长端展示',
                    badge: activeActionClass && !getEffectiveParentEvaluationVisibility(activeActionClass.id, currentSpace.id).allowCustomization
                        ? '统管'
                        : undefined,
                    icon: MonitorSmartphone,
                    onClick: openParentEvaluationVisibility,
                }] : []),
            ],
        } : null,
    ] as Array<ClassActionGroup | null>).filter((group): group is ClassActionGroup => group !== null)
        .map(group => ({ ...group, items: group.items.filter(item => showUnreleasedClassTools || !['作业录入', '家长端展示'].includes(item.label)) }))
        .filter(group => group.items.length > 0) : [];

    const copyClassCode = async (classInfo: ClassInfo) => {
        const success = await copyText(classInfo.classCode);
        if (success) {
            setCopyFeedback({ classId: classInfo.id, message: '班级号已复制', success: true });
            return;
        }
        setCopyFeedback({ classId: classInfo.id, message: '复制失败，请重试', success: false });
    };

    const toggleClassVisibility = (classId: string) => {
        setHiddenClassIdsBySpace(current => {
            const hiddenIds = new Set(current[currentSpace.id] ?? []);
            if (hiddenIds.has(classId)) hiddenIds.delete(classId);
            else hiddenIds.add(classId);
            return { ...current, [currentSpace.id]: Array.from(hiddenIds) };
        });
    };

    const renderClassCard = (classInfo: ClassInfo) => (
        <TeacherClassListCard key={classInfo.id} classInfo={classInfo} teacherProfile={teacherProfile}
            currentSpace={currentSpace} onSelectClass={onSelectClass} onViewClassReport={onViewClassReport}
            onMore={setActiveActionClassId} />
    );

    const renderStudentTeamCard = (team: SchoolStudentTeam) => {
        const isPublicTeam = team.visibility === 'management';
        const isTeamOwner = team.ownerId === currentTeacherId;
        const avatarSrc = getStudentTeamAvatarImage(team.avatarKey, team.avatarColorKey, team.id.length);
        return (
        <article key={team.id} className="relative flex min-h-[var(--tm-class-list-card-compact-min-height)] flex-col rounded-[var(--tm-class-list-card-radius)] bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-0 pt-3.5 [box-shadow:var(--tm-shadow-card)]">
            <button
                type="button"
                onClick={() => onSelectStudentTeam(team.id)}
                data-skeleton-anchor={`team-content-${team.id}`}
                className={`flex min-h-[68px] min-w-0 flex-1 items-center gap-3 rounded-[var(--tm-class-list-card-radius)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${isTeamOwner ? 'pr-10' : ''}`}
                aria-label={`${team.name}，${team.ownerName}负责，${team.memberIds.length}人`}
            >
                <span {...skeletonBlock(0, 'circle')} className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-avatar)] ring-1 ring-white/90">
                    <img src={avatarSrc} alt="" className="h-full w-full object-cover" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                    <span {...skeletonBlock(1, 'line', 1, 16)} data-skeleton-right-to={`team-action-end-${team.id}`} className="block truncate text-[length:var(--tm-class-list-card-title-font-size)] font-semibold leading-[22px] text-[var(--tm-text-primary)]">{team.name}</span>
                    <span {...skeletonBlock(2, 'line', 0.82, 12)} className="mt-1.5 flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] tabular-nums text-[var(--tm-text-secondary)]">{team.ownerName}负责 · {team.memberIds.length}人</span>
                        <MobileTag tone={isPublicTeam ? 'secondary' : 'brand'}>
                            {isPublicTeam ? '公开' : '私密'}
                        </MobileTag>
                    </span>
                </span>
            </button>
            {isTeamOwner && (
                <button type="button" aria-label={`${team.name}更多操作`} onClick={() => setActiveActionTeamId(team.id)} className="absolute right-1 top-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-disabled)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]">
                    <span {...skeletonBlock(1, 'circle')} className="block h-5 w-5"><WechatMoreIcon className="h-5 w-5" /></span>
                </button>
            )}
            <div className="relative mt-3">
                <div className="h-[var(--tm-class-list-divider-thickness)] bg-[var(--tm-class-list-divider)]" aria-hidden="true" />
                <div data-skeleton-align-to={`team-content-${team.id}`} className="relative grid h-[var(--tm-class-list-card-action-content-height)] grid-cols-2 items-center">
                    <button
                        {...skeletonBlock(3, 'line', 0.78, 13)}
                        type="button"
                        onClick={() => onSelectStudentTeam(team.id)}
                        className="flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-action)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <UsersIcon className="h-[var(--tm-class-list-action-icon-size)] w-[var(--tm-class-list-action-icon-size)] text-[var(--tm-action-icon-neutral)] [stroke-width:2.2]" aria-hidden="true" />
                        成员列表
                    </button>
                    <button
                        {...skeletonBlock(3, 'line', 0.78, 13)}
                        type="button"
                        onClick={() => onSelectStudentTeamReport(team.id)}
                        data-skeleton-anchor={`team-action-end-${team.id}`}
                        className="flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-action)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <ChartIcon className="h-[var(--tm-class-list-action-icon-size)] w-[var(--tm-class-list-action-icon-size)] text-[var(--tm-action-icon-neutral)] [stroke-width:2.2]" aria-hidden="true" />
                        数据概览
                    </button>
                    <span data-skeleton-decoration className="pointer-events-none absolute left-1/2 top-1/2 h-[var(--tm-class-list-divider-vertical-height)] w-[var(--tm-class-list-divider-thickness)] -translate-x-1/2 -translate-y-1/2 bg-[var(--tm-class-list-divider)]" aria-hidden="true" />
                </div>
            </div>
        </article>
        );
    };

    if (teamEditor?.mode === 'members' && editingStudentTeam) {
        return (
            <StudentTeamEditorView
                open
                mode="members"
                team={editingStudentTeam}
                classes={studentTeamEditableClasses}
                getStudentsForClass={getStudentsForClass}
                searchStudentsByExactName={searchStudentsByExactName}
                getStudentLabelById={getStudentLabelById}
                getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, currentSpace)}
                currentSpace={currentSpace}
                onClose={() => setTeamEditor(null)}
                onSave={value => {
                    if (teamEditor.teamId) onUpdateStudentTeam(teamEditor.teamId, value);
                    setTeamEditor(null);
                }}
            />
        );
    }

    if (teamCreateOpen) {
        return (
            <StudentTeamCreateView
                classes={studentTeamEditableClasses}
                getStudentsForClass={getStudentsForClass}
                searchStudentsByExactName={searchStudentsByExactName}
                getStudentLabelById={getStudentLabelById}
                getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, currentSpace)}
                currentSpace={currentSpace}
                onBack={() => setTeamCreateOpen(false)}
                onSave={value => {
                    onCreateStudentTeam(value);
                    setTeamCreateOpen(false);
                }}
            />
        );
    }

    return (
        <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
            <MobileToast message={copyFeedback?.message ?? ''} />
            <header
                className={`relative z-20 shrink-0 bg-transparent px-4 ${addDemoTopBreathingSpace ? 'pt-5' : 'pt-0'}`}
            >
                <section className="space-y-0 px-1">
                    <div className="flex h-[var(--mini-program-title-bar-height,44px)] items-center [padding-right:var(--mini-program-capsule-right-inset,0px)]">
                        {isSchoolSpace ? (
                            <MobileFramelessTabBar
                                value={activeListTab}
                                items={[
                                    { value: 'class', label: '班级' },
                                    { value: 'team', label: '社团与团队' },
                                ]}
                                onChange={onListTabChange}
                                ariaLabel="班级内容分类"
                            />
                        ) : (
                            <h1 className="text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">班级</h1>
                        )}
                    </div>
                </section>

                <section className="space-y-0 px-1">
                    {activeListTab === 'class' && canFilterByGrade && (
                        <div className="space-y-0">
                            <TeacherClassListToolbar gradeFilter={gradeFilter} showGradeFilter={showGradeFilter}
                                showTeachingFilter={isSchoolSpace}
                                showTeachingOnly={showTeachingOnly} onOpenGradeFilter={() => setShowGradeFilter(true)}
                                onTeachingOnlyChange={setShowTeachingOnly} showLeaderboard={showLeaderboard}
                                onViewLeaderboard={onViewLeaderboard} />
                        </div>
                    )}

                    {activeListTab === 'team' && (isSchoolManager || canCreateStudentTeam) && (
                        <div className="space-y-0">
                            <div className="flex min-h-11 items-center justify-between gap-2">
                                {isSchoolManager ? (
                                    <button
                                        type="button"
                                        aria-pressed={showParticipatingTeamsOnly}
                                        onClick={() => setShowParticipatingTeamsOnly(current => !current)}
                                        className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-[var(--tm-radius-control-compact)] bg-transparent pl-[var(--tm-space-1)] pr-[var(--tm-space-4)] text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <span className={`flex h-4 w-4 items-center justify-center rounded-[4px] ${showParticipatingTeamsOnly ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]' : 'border border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)]'}`} aria-hidden="true">
                                            {showParticipatingTeamsOnly && <Check className="h-3 w-3" strokeWidth={3} />}
                                        </span>
                                        我参与的
                                    </button>
                                ) : <span />}
                                {canCreateStudentTeam && (
                                    <button
                                        type="button"
                                        onClick={() => openTeamEditor('create')}
                                        className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-2 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <Plus className="h-4 w-4" />
                                        新建
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </section>
            </header>
            <div
                ref={listScrollRef}
                className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(var(--teacher-tabbar-height,66px)+var(--teacher-tabbar-bottom,16px)+var(--teacher-tabbar-content-gap,24px))] no-scrollbar"
            >
                <MobileSkeletonList key={loadKey} loading={listLoading} label={activeListTab === 'class' ? '班级列表' : '社团与团队列表'}>
                <div className={isSchoolSpace ? 'space-y-[var(--tm-class-list-toolbar-card-gap)]' : 'space-y-[var(--tm-layout-card-gap)]'}>
                    <section className="space-y-0 px-1">
                        {activeListTab === 'class' && canManagePersonal && (classes.length > 0 || listLoading) && (
                            <div className="flex min-h-11 items-center justify-between gap-3">
                                <span {...skeletonBlock(0, 'line', 1.2, 12)} data-skeleton-count data-skeleton-motion="fade" className="pl-[var(--tm-space-1)] text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] tabular-nums text-[var(--tm-text-secondary)]">
                                    {hiddenClassIds.size > 0
                                        ? `显示${visibleClasses.length}/${classes.length}个班级`
                                        : `共${classes.length}个班级`}
                                </span>
                                <button
                                    type="button"
                                    disabled={listLoading}
                                    onClick={() => setShowClassManagement(true)}
                                    className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-2 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <SlidersHorizontal className="h-4 w-4" />
                                    班级管理
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}

                        {activeListTab === 'class' && isSchoolSpace && (
                            <span
                                className="block h-[18px] whitespace-nowrap pl-[var(--tm-space-1)] text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] tabular-nums text-[var(--tm-text-secondary)]"
                                aria-live="polite"
                                aria-atomic="true"
                            >
                                <span {...listCountSkeleton} data-skeleton-count data-skeleton-motion="fade" className="inline-block align-top">共{visibleClasses.length}个</span>
                            </span>
                        )}
                        {activeListTab === 'team' && (
                            <span
                                className="block h-[18px] whitespace-nowrap pl-[var(--tm-space-1)] text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] tabular-nums text-[var(--tm-text-secondary)]"
                                aria-live="polite"
                                aria-atomic="true"
                            >
                                <span {...listCountSkeleton} data-skeleton-count data-skeleton-motion="fade" className="inline-block align-top">共{visibleStudentTeams.length}个</span>
                            </span>
                        )}
                    </section>

                {activeListTab === 'class' && (
                    <div className="space-y-[var(--tm-space-3)]">
                        {listLoading && classCards.length === 0 && <ClassListLoadingCards variant="class" />}
                        {classCards.map(renderClassCard)}
                    </div>
                )}

                {activeListTab === 'team' && (
                    <div className="space-y-[var(--tm-space-3)]">
                        {listLoading && teamCards.length === 0 && <ClassListLoadingCards variant="team" />}
                        {teamCards.map(renderStudentTeamCard)}
                    </div>
                )}

                {activeListTab === 'class' && (
                    <>
                        {!listLoading && visibleClasses.length === 0 && (
                            <section className="px-2 py-6 text-center">
                                <MobileEmptyState
                                    imageSrc={ASSETS.DEFAULT_STATE.CHAIR}
                                    title={isSchoolSpace || hasActiveGradeFilter ? '没有符合条件的班级' : classes.length === 0 ? '暂无班级' : '暂无显示班级'}
                                />
                                {!isSchoolSpace && !hasActiveGradeFilter && (classes.length === 0 ? (
                                    <div className="mt-3 grid gap-[var(--tm-space-2)]">
                                        <button type="button" onClick={onCreateClass} className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary-soft)] px-3 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-brand-primary-strong)]">
                                            <Plus className="h-4 w-4" aria-hidden="true" />
                                            创建班级
                                        </button>
                                        <button type="button" onClick={onJoinClass} className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] px-3 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-secondary)]">
                                            <LogIn className="h-4 w-4" aria-hidden="true" />
                                            加入已有班级
                                        </button>
                                    </div>
                                ) : (
                                    <button type="button" onClick={() => setShowDisplaySettings(true)} className="mt-3 min-h-11 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary-soft)] px-4 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-brand-primary-strong)]">调整显示</button>
                                ))}
                            </section>
                        )}
                    </>
                )}

                {!listLoading && activeListTab === 'team' && visibleStudentTeams.length === 0 && (
                    <section className="px-2 py-6 text-center">
                        <MobileEmptyState
                            imageSrc={ASSETS.DEFAULT_STATE.CHAIR}
                            title={showParticipatingTeamsOnly && studentTeams.length > 0 ? '还没有参与社团或团队' : '暂无社团或团队'}
                        />
                    </section>
                )}
                </div>
                </MobileSkeletonList>
            </div>

            <MobileGradePickerSheet
                open={showGradeFilter}
                selectionMode="single"
                value={gradeFilter}
                title="选择年级"
                options={gradeOptions.map(option => ({
                    value: option,
                    label: option,
                    stage: getTeacherGradeStage(option),
                }))}
                showAllGradesOption
                allGradesValue="全部"
                showStageName={shouldGroupTeacherGrades(currentSpace, gradeOptions)}
                onChange={setGradeFilter}
                onClose={() => setShowGradeFilter(false)}
                ariaLabel="班级列表年级筛选"
            />

            <MobileBottomSheet
                open={Boolean(activeActionTeam)}
                title="团队更多操作"
                onClose={closeTeamActionSheet}
                showHandle={false}
                header={activeActionTeam ? (
                    <header className="shrink-0 px-[var(--tm-space-4)] pb-[var(--tm-class-action-header-bottom-space)] pt-[var(--tm-space-5)]">
                        <div>
                            <div className="flex items-center gap-[var(--tm-space-2)]">
                                <button
                                    type="button"
                                    onClick={() => { closeTeamActionSheet(); onSelectStudentTeamInfo(activeActionTeam.id); }}
                                    className="group flex min-h-[var(--tm-size-touch)] min-w-0 flex-1 items-center gap-[var(--tm-space-1)] rounded-[var(--tm-radius-control-compact)] text-left"
                                    aria-label={`查看${activeActionTeam.name}详情`}
                                >
                                    <span className="flex min-w-0 items-center gap-[var(--tm-space-2)]">
                                        <span className="min-w-0 truncate text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{activeActionTeam.name}</span>
                                        <span className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-full bg-[var(--tm-bg-surface-soft)] pl-2.5 pr-1.5 text-[length:var(--tm-font-size-meta)] font-medium leading-none text-[var(--tm-text-secondary)]">
                                            详情
                                            <ChevronRight className="h-3.5 w-3.5 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                                        </span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={closeTeamActionSheet}
                                    className="-mr-[var(--tm-space-2)] flex h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)]"
                                    aria-label="关闭团队更多操作"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                    </header>
                ) : undefined}
            >
                {activeActionTeam && (
                    <StudentTeamManagementActions
                        onEditMembers={() => openTeamEditor('members', activeActionTeam.id)}
                        onInvite={openStudentTeamInvite}
                    />
                )}
            </MobileBottomSheet>

            <StudentTeamEditorView
                open={Boolean(teamEditor)}
                mode={teamEditor?.mode ?? 'create'}
                team={editingStudentTeam}
                classes={studentTeamEditableClasses}
                getStudentsForClass={getStudentsForClass}
                searchStudentsByExactName={searchStudentsByExactName}
                getStudentLabelById={getStudentLabelById}
                getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, currentSpace)}
                onClose={() => setTeamEditor(null)}
                onSave={value => {
                    if (teamEditor?.teamId) onUpdateStudentTeam(teamEditor.teamId, value);
                    else onCreateStudentTeam(value);
                    setTeamEditor(null);
                }}
            />

            {invitedStudentTeam && (
                <ClassInviteFlow open audience="teacher" studentTeam={{ id: invitedStudentTeam.id, name: invitedStudentTeam.name }} inviterName={teacherProfile.name} schoolName={currentSpace.title} onClose={() => setStudentTeamInviteId(null)} />
            )}

            <MobileBottomSheet open={canManagePersonal && showClassManagement} title="班级管理" showHandle={false} onClose={() => setShowClassManagement(false)}>
                <div className="space-y-[var(--tm-layout-list-gap-compact)]">
                    {[
                        { label: '创建班级', icon: Plus, onClick: onCreateClass },
                        { label: '加入班级', icon: LogIn, onClick: onJoinClass },
                        { label: '显示设置', icon: SlidersHorizontal, onClick: () => setShowDisplaySettings(true) },
                    ].map(item => {
                        const Icon = item.icon;
                        return (
                            <button
                                key={item.label}
                                type="button"
                                onClick={() => {
                                    setShowClassManagement(false);
                                    item.onClick();
                                }}
                                className="flex min-h-[56px] w-full items-center gap-[var(--tm-space-3)] rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] px-[var(--tm-space-4)] text-left"
                            >
                                <span className="flex h-9 w-9 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] text-[var(--tm-brand-primary-strong)] [box-shadow:var(--tm-shadow-control)]"><Icon className="h-[18px] w-[18px]" /></span>
                                <span className="flex-1 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">{item.label}</span>
                                <ChevronRight className="h-4 w-4 text-[var(--tm-text-disabled)]" />
                            </button>
                        );
                    })}
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet open={showDisplaySettings} title="显示班级" showHandle={false} onClose={() => setShowDisplaySettings(false)}>
                <div className="space-y-[var(--tm-layout-list-gap-compact)]">
                    {classes.map(classInfo => {
                        const visible = !hiddenClassIds.has(classInfo.id);
                        return (
                            <MobileSettingsSwitchRow
                                key={classInfo.id}
                                shape="subtle"
                                surface="soft"
                                label={getTeacherClassDisplayName(classInfo, currentSpace)}
                                checked={visible}
                                onChange={() => toggleClassVisibility(classInfo.id)}
                                className="min-h-[56px]"
                            />
                        );
                    })}
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={Boolean(activeActionClass && actionGroups.length > 0)}
                title="班级更多操作"
                onClose={closeActionSheet}
                showHandle={false}
                header={activeActionClass ? (
                    <header className="shrink-0 px-[var(--tm-space-4)] pb-[var(--tm-class-action-header-bottom-space)] pt-[var(--tm-space-5)]">
                        <div>
                            <div className="flex items-center gap-[var(--tm-space-2)]">
                                <button
                                    type="button"
                                    onClick={() => runClassAction(onEditClassInfo)}
                                    className="group flex min-h-[var(--tm-size-touch)] min-w-0 flex-1 items-center gap-[var(--tm-space-1)] rounded-[var(--tm-radius-control-compact)] text-left"
                                    aria-label={`查看${getTeacherClassDisplayName(activeActionClass, currentSpace)}班级详情`}
                                >
                                    <span className="flex min-w-0 items-center gap-[var(--tm-space-2)]">
                                        <span className="min-w-0 truncate text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{getTeacherClassDisplayName(activeActionClass, currentSpace)}</span>
                                        <span className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-full bg-[var(--tm-bg-surface-soft)] pl-2.5 pr-1.5 text-[length:var(--tm-font-size-meta)] font-medium leading-none text-[var(--tm-text-secondary)]">
                                            详情
                                            <ChevronRight className="h-3.5 w-3.5 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                                        </span>
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={closeActionSheet}
                                    className="-mr-[var(--tm-space-2)] flex h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)]"
                                    aria-label="关闭班级更多操作"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => copyClassCode(activeActionClass)}
                                className="-mt-2 inline-flex min-h-[var(--tm-size-touch)] items-center gap-[var(--tm-space-2)] rounded-[var(--tm-radius-control-compact)] text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]"
                                aria-label={`复制${getTeacherClassDisplayName(activeActionClass, currentSpace)}班级号${activeActionClass.classCode}`}
                            >
                                <span>班级号</span>
                                <span className="tabular-nums text-[var(--tm-text-primary)]">{formatClassCode(activeActionClass.classCode)}</span>
                                {copyFeedback?.classId === activeActionClass.id && copyFeedback.success
                                    ? <Check className="h-4 w-4 text-[var(--tm-status-positive)]" />
                                    : <Copy className="h-4 w-4" />}
                            </button>
                        </div>
                    </header>
                ) : undefined}
            >
                {activeActionClass && (
                    <div className="space-y-[var(--tm-class-action-group-gap)]">
                        {actionGroups.map(group => (
                            <section key={group.title}>
                                <h4 className="mb-[var(--tm-class-action-title-grid-gap)] px-[var(--tm-space-1)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-tertiary)]">{group.title}</h4>
                                <div className="grid grid-cols-4 gap-x-[var(--tm-space-3)] gap-y-[var(--tm-space-3)]">
                                    {group.items.map(item => {
                                        const Icon = item.icon;
                                        return (
                                            <button
                                                key={item.label}
                                                type="button"
                                                aria-label={item.ariaLabel}
                                                onClick={item.onClick}
                                                className="group flex min-h-[var(--tm-action-grid-item-height)] min-w-0 flex-col items-center justify-center gap-[var(--tm-space-2)] rounded-[var(--tm-radius-control-compact)] px-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                <span className={`relative flex h-[var(--tm-action-grid-icon-bg-size)] w-[var(--tm-action-grid-icon-bg-size)] shrink-0 items-center justify-center rounded-[var(--tm-action-grid-icon-radius)] ${actionGroupIconBackgroundClass[group.tone]} transition-transform duration-150 group-active:scale-95`}>
                                                    <Icon className={`h-[var(--tm-action-grid-icon-size)] w-[var(--tm-action-grid-icon-size)] [stroke-width:1.85] ${actionGroupIconClass[group.tone]}`} />
                                                    {item.badge && (
                                                        <span className="absolute -right-1 -top-1 rounded-[var(--tm-tag-radius)] bg-[var(--tm-brand-primary)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--tm-brand-primary-foreground)]">
                                                            {item.badge}
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="h-[var(--tm-action-grid-label-height)] max-w-full truncate whitespace-nowrap text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] text-[var(--tm-text-primary)]">{item.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </MobileBottomSheet>

            <MobileBottomSheet
                open={Boolean(parentVisibilityClass)}
                title="家长端评价展示"
                showHandle={false}
                onClose={() => setParentVisibilityClassId(null)}
                size="content"
            >
                {parentVisibilityClass && (() => {
                    const effective = getEffectiveParentEvaluationVisibility(parentVisibilityClass.id, currentSpace.id);
                    return (
                        <ParentEvaluationVisibilitySettings
                            key={`${parentVisibilityClass.id}-${parentVisibilityRevision}`}
                            controlShape="subtle"
                            settings={effective.settings}
                            readOnly={effective.isReadOnly}
                            readOnlyNotice={effective.isReadOnly ? '学校已开启全校统一管控，当前规则由学校统一设置，班主任仅可查看效果。' : undefined}
                            onChange={settings => onUpdateParentEvaluationVisibility(parentVisibilityClass.id, settings)}
                        />
                    );
                })()}
            </MobileBottomSheet>

            <MobileBottomSheet open={showLeftStudentSheet} title="离校学生" showHandle={false} onClose={() => setLeftStudentClassId(null)}>
                <div className="space-y-[var(--tm-layout-list-gap-compact)]">
                    {leftStudents.length === 0 && (
                        <MobileEmptyState
                            imageSrc={ASSETS.DEFAULT_STATE.CHAIR}
                            title="暂无离校学生"
                            className="py-6"
                        />
                    )}
                    {leftStudents.map(student => (
                        <div key={student.id} className="flex items-center gap-[var(--tm-space-3)] rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] p-[var(--tm-space-3)]">
                            <StudentAvatarImage src={student.avatar} alt={`${student.name}头像`} className="h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] shrink-0 rounded-full bg-[var(--tm-bg-surface)] object-cover" />
                            <div className="min-w-0 flex-1">
                                <div className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">{student.name}</div>
                                <div className="mt-[var(--tm-space-1)] truncate text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{student.studentNo || student.id} · {leftStudentClass ? getTeacherClassDisplayName(leftStudentClass, currentSpace) : student.class}</div>
                            </div>
                            <button type="button" onClick={() => onRestoreStudentStatus(student)} className="min-h-[var(--tm-size-touch)] shrink-0 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-status-positive-soft)] px-[var(--tm-space-3)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-status-positive-strong)]">
                                恢复
                            </button>
                        </div>
                    ))}
                </div>
            </MobileBottomSheet>

            {inviteContext && (
                <ClassInviteFlow
                    open
                    audience={inviteContext.audience}
                    classInfo={inviteContext.classInfo}
                    inviterName={teacherProfile.name}
                    schoolName={currentSpace.title}
                    getClassLabel={classInfoItem => getTeacherClassDisplayName(classInfoItem, currentSpace)}
                    onClose={() => setInviteContext(null)}
                />
            )}
        </div>
    );
};

export default ClassListView;
