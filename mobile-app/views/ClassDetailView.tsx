import { ChevronRight, CircleHelp, FileText, X } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Student, ClassInfo, GroupPlan, StudentGroup, type GroupCardDisplaySettings, type StudentCardDisplaySettings, type StudentGroupAvatarKey } from '../types';
import { BackIcon, MaleIcon, FemaleIcon, CheckIcon, CircleIcon, SearchIcon, ChevronDownIcon, PlusIcon, MenuIcon, EditIcon, DeleteIcon, CloseIcon, EyeIcon } from '../components/Icons';
import { ASSETS } from '../assets/images';
import {
    getAvailableStudentGroupAvatarKey,
    getStudentGroupAvatarOption,
    studentGroupAvatarKeys,
    studentGroupAvatarOptions,
} from '../assets/groupAvatarCatalog';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobileSearchInput from '../components/ui/MobileSearchInput';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import { mobileSheetActionClass } from '../components/ui/mobileSheetActionStyles';
import '../components/ui/MobilePressHelp.css';
import { MobileImageSelectionTile } from '../components/ui/MobileImageTile';
import StudentIdentityDisplaySettings from '../components/student/StudentIdentityDisplaySettings';
import CardEvaluationDisplaySettings from '../components/student-performance/CardEvaluationDisplaySettings';
import CardLevelDisplaySettings from '../components/student-performance/CardLevelDisplaySettings';
import MobileConfirmSheet from '../components/ui/MobileConfirmSheet';
import MobileToast from '../components/ui/MobileToast';
import GroupCardDisplaySettingsPanel from '../components/group/GroupCardDisplaySettings';
import GroupPerformanceMeta from '../components/group/GroupPerformanceMeta';
import MobileGroupSortControl from '../components/group/MobileGroupSortControl';
import StudentCompactSelectGrid, { type StudentCompactSelectSection } from '../components/student/StudentCompactSelectGrid';
import MobileStudentPickerSheet from '../components/student/MobileStudentPickerSheet';
import StudentRosterCard, { StudentRosterAddCard } from '../components/student/StudentRosterCard';
import StudentRosterLoadingCards from '../components/student/StudentRosterLoadingCards';
import MobileSkeletonList from '../components/ui/MobileSkeletonList';
import { useStudentListFirstLoad } from '../hooks/useStudentListFirstLoad';
import {
    createDemoStudentPerformanceSummary,
    type StudentPerformanceSummary,
} from '../domain/studentPerformance';
import {
    GROUP_SCORING_RULES,
    summarizeGroupPerformance,
    type GroupPerformanceSummary,
} from '../domain/groupPerformance';
import { getStudentCardDisplaySettings, getVisibleStudentCardDisplaySettings } from '../domain/studentCardDisplay';
import {
    resolveClassTermReportStickyBarState,
    summarizeClassTermReportProgress,
    type ClassTermReportProgressSummary,
} from '../domain/termReportParentReads';
import {
    getMobileGroupCardDisplayState,
    updateMobileGroupCardDisplaySettings,
} from '../domain/groupCardDisplay';

import CompactSegmentedControl from '../components/ui/CompactSegmentedControl';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import { readSchoolClassPetSettings } from '../../shared/classPetSettings';
import { CLASS_PET_ROSTER_EVENT, readClassPetRoster, saveClassPetRoster, claimClassPetEggs, getClaimedPetGrowth } from '../../shared/classPetRoster';
import { useGroupListSort } from '../../shared/groupListSort';
import { clearClassGroupScores, getClassGroupingStorageKey, useClassGrouping } from '../../shared/classGroupingStore';
import { useScrollEdges } from '../hooks/useScrollEdges';

type ClassDetailActionTarget = 'student' | 'group';

export interface ClassGroupLocation {
    planId: string;
    groupId: string;
}

interface ClassDetailViewProps {
    schoolId?: string;
    classInfo: ClassInfo;
    students: Student[];
    loading?: boolean;
    hasLoaded?: boolean;
    demoLoadDuration?: number;
    demoLoadKey?: number;
    demoHoldLoading?: boolean;
    currentTeacherName: string;
    initialGroup?: ClassGroupLocation;
    onSelectStudent: (student: Student, fromGroup?: ClassGroupLocation) => void;
    /** 本班期末综合素质报告待确认的学生 ID 集合 */
    pendingTermReportStudentIds?: ReadonlySet<string>;
    /** 点击顶部“期末报告待确认”提醒条，直达第一位待确认学生连续审阅 */
    onReviewPendingTermReports?: (firstPendingStudent: Student) => void;
    /** 本班期末报告审阅与家长查看进度汇总 */
    termReportProgress?: ClassTermReportProgressSummary;
    /** 全班确认完成后是否已手动收起吸顶提醒条 */
    termReportStickyDismissed?: boolean;
    /** 手动收起吸顶提醒条 */
    onDismissTermReportStickyBar?: () => void;
    /** 打开“期末报告查看情况”全班列表页 */
    onOpenTermReportTracking?: () => void;
    /** 是否有权限审核与查看期末报告进度（默认 true） */
    canManageTermReportReview?: boolean;
    // Lifted selection props
    isSelectionMode: boolean;
    onToggleSelectionMode: () => void;
    selectedIds: Set<string>;
    onSelectionChange: (ids: Set<string>) => void;
    onGroupSelectionStateChange?: (state: { active: boolean; count: number; groupIds?: readonly string[] }) => void;
    onStartRecord?: (studentIds: string[]) => void;
    onViewRecords?: () => void;
    onBack?: () => void;
    onInputBarHiddenChange?: (hidden: boolean) => void;
    scrollFooter?: HTMLElement | null;
    onScrollBelowChange?: (hasOverflowBelow: boolean) => void;
    performanceByStudentId?: Record<string, StudentPerformanceSummary>;
    groupPerformanceByGroupId?: Record<string, GroupPerformanceSummary>;
    levelNetScoreByStudentId?: Record<string, number>;
    canAddStudent: boolean;
    onAddStudent: () => void;
    onUpdateStudentCardDisplaySettings: (settings: StudentCardDisplaySettings) => void;
    groupCardDisplaySettings?: GroupCardDisplaySettings;
    onUpdateGroupCardDisplaySettings: (settings: GroupCardDisplaySettings) => void;
    showUnreleasedStudentCardDisplay?: boolean;
    onStudentCardDisplayPreviewVisibilityChange?: (visible: boolean) => void;
    renderGroupDetailComposer?: (target: {
        groupId: string;
        groupName: string;
        memberIds: string[];
        onCloseDetail: () => void;
    }) => React.ReactNode;
}

const GroupAvatar: React.FC<{ avatarKey?: StudentGroupAvatarKey; index?: number; size?: 'card' | 'header' | 'sheet' }> = ({ avatarKey, index = 0, size = 'card' }) => {
    const avatar = getStudentGroupAvatarOption(avatarKey, index);
    const sizeClass = size === 'sheet' ? 'h-14 w-14' : size === 'header' ? 'h-7 w-7' : 'h-11 w-11';
    return (
        <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-muted)] ${sizeClass}`} aria-hidden="true">
            <img src={avatar.src} alt="" className="h-full w-full object-cover" decoding="async" />
        </span>
    );
};

const getDefaultGroupPlanName = (teacherName: string) => {
    const normalizedTeacherName = teacherName.trim();
    return normalizedTeacherName ? `${normalizedTeacherName}的分组方案` : '我的分组方案';
};

const getGroupMemberSummary = (members: Student[]) => {
    if (members.length === 0) return '暂无学生';
    const names = members.slice(0, 3).map(student => student.name).join('、');
    return members.length > 3
        ? `${names}等${members.length}名学生`
        : `${names}，共${members.length}名学生`;
};

const getGroupedStudentSelectionSections = (
    visibleStudents: Student[],
    membershipByStudentId: Map<string, StudentGroup>,
    groups: StudentGroup[],
): StudentCompactSelectSection[] => {
    const sections: StudentCompactSelectSection[] = [];
    const ungroupedStudents = visibleStudents.filter(student => !membershipByStudentId.has(student.id));
    if (ungroupedStudents.length > 0) sections.push({ id: 'ungrouped', label: '未分组', students: ungroupedStudents });

    groups.forEach(group => {
        const groupStudents = visibleStudents.filter(student => membershipByStudentId.get(student.id)?.id === group.id);
        if (groupStudents.length > 0) sections.push({ id: group.id, label: group.name, students: groupStudents });
    });
    return sections;
};

interface ClassDetailTabToolbarProps {
    children: React.ReactNode;
    rowClassName?: string;
}

const ClassDetailTabToolbar: React.FC<ClassDetailTabToolbarProps> = ({ children, rowClassName = '' }) => (
    <div className="class-detail-tab-toolbar shrink-0 bg-[var(--tm-bg-surface)] px-4 py-1">
        <div className={`flex min-h-11 items-center ${rowClassName}`}>{children}</div>
    </div>
);

interface ClassDetailMultiSelectButtonProps {
    active: boolean;
    disabled?: boolean;
    onClick: () => void;
}

const ClassDetailMultiSelectButton: React.FC<ClassDetailMultiSelectButtonProps> = ({ active, disabled = false, onClick }) => (
    <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={`min-h-11 shrink-0 rounded-[var(--tm-radius-control-compact)] px-2.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:text-[var(--tm-text-disabled)] ${active ? 'text-[var(--tm-text-secondary)]' : 'text-[var(--tm-text-primary)]'}`}
    >
        {active ? '取消' : '多选'}
    </button>
);

interface OnlyUngroupedFilterProps {
    checked: boolean;
    ungroupedCount: number;
    onChange: (checked: boolean) => void;
}

const OnlyUngroupedFilter: React.FC<OnlyUngroupedFilterProps> = ({ checked, ungroupedCount, onChange }) => (
    <label className="flex min-h-11 select-none items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-primary)]">
        <input
            type="checkbox"
            checked={checked}
            onChange={event => onChange(event.target.checked)}
            className="sr-only"
        />
        <span
            aria-hidden="true"
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors [transition-duration:var(--tm-duration-fast)] ${checked ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]' : 'border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)]'}`}
        >
            {checked && <CheckIcon className="h-3 w-3 [stroke-width:3]" />}
        </span>
        <span>仅看未分组</span>
        {checked && (
            <span className="ml-auto text-[length:var(--tm-font-size-meta)] tm-font-regular text-[var(--tm-text-secondary)]">{ungroupedCount}人</span>
        )}
    </label>
);

const MobileActionToast: React.FC<{ message: string }> = ({ message }) => (
    message ? (
        <div className="pointer-events-none absolute bottom-[64px] left-1/2 z-30 w-max max-w-[calc(100%-16px)] -translate-x-1/2 rounded-full bg-[var(--tm-text-primary)] px-3.5 py-2 text-center text-[length:var(--tm-font-size-compact)] font-semibold leading-5 text-[var(--tm-text-inverse)] [box-shadow:var(--tm-shadow-card-raised)]" role="status" aria-live="polite">
            {message}
        </div>
    ) : null
);

const ClassDetailView: React.FC<ClassDetailViewProps> = ({
    schoolId = '',
    classInfo,
    students,
    loading = false,
    hasLoaded,
    demoLoadDuration = 0,
    demoLoadKey = 0,
    demoHoldLoading = false,
    currentTeacherName,
    initialGroup,
    onSelectStudent,
    pendingTermReportStudentIds,
    onReviewPendingTermReports,
    termReportProgress,
    termReportStickyDismissed = false,
    onDismissTermReportStickyBar,
    onOpenTermReportTracking,
    canManageTermReportReview = true,
    isSelectionMode,
    onToggleSelectionMode,
    selectedIds,
    onSelectionChange,
    onGroupSelectionStateChange,
    onBack,
    onInputBarHiddenChange,
    scrollFooter,
    onScrollBelowChange,
    performanceByStudentId = {},
    groupPerformanceByGroupId = {},
    levelNetScoreByStudentId = {},
    canAddStudent,
    onAddStudent,
    onUpdateStudentCardDisplaySettings,
    groupCardDisplaySettings = classInfo.groupCardDisplaySettings,
    onUpdateGroupCardDisplaySettings,
    showUnreleasedStudentCardDisplay = false,
    onStudentCardDisplayPreviewVisibilityChange,
    renderGroupDetailComposer,
}) => {
    const [petSettings, setPetSettings] = useState(() => readSchoolClassPetSettings(schoolId));
    const [petRoster, setPetRoster] = useState(() => readClassPetRoster(schoolId, classInfo.id));
    const [showPetClaim, setShowPetClaim] = useState(false);
    const [petClaimError, setPetClaimError] = useState('');
    const [petNotice, setPetNotice] = useState('');
    useEffect(() => {
        const refresh = () => {
            setPetSettings(readSchoolClassPetSettings(schoolId));
            setPetRoster(readClassPetRoster(schoolId, classInfo.id));
        };
        refresh();
        window.addEventListener(CLASS_PET_ROSTER_EVENT, refresh);
        window.addEventListener('school-class-pet-settings-updated', refresh);
        window.addEventListener('storage', refresh);
        return () => {
            window.removeEventListener(CLASS_PET_ROSTER_EVENT, refresh);
            window.removeEventListener('school-class-pet-settings-updated', refresh);
            window.removeEventListener('storage', refresh);
        };
    }, [schoolId, classInfo.id]);
    useEffect(() => {
        if (!petNotice) return;
        const timer = window.setTimeout(() => setPetNotice(''), 2500);
        return () => window.clearTimeout(timer);
    }, [petNotice]);
    const showPets = showUnreleasedStudentCardDisplay && petSettings.enabled && petRoster?.view === 'pet';
    const changeStudentView = (view: 'pet' | 'student-info') => {
        if (view === 'pet' && !petRoster) {
            if (petSettings.claimMethod === 'teacher') {
                setCardDisplayTarget(null);
                setPetClaimError('');
                setShowPetClaim(true);
            } else setPetNotice('请学生先领取宠物');
            return;
        }
        if (petRoster) {
            try { saveClassPetRoster(schoolId, classInfo.id, { ...petRoster, view }); }
            catch { setPetNotice('保存失败，请重试'); }
        }
    };
    const confirmPetClaim = () => {
        setPetClaimError('');
        try {
            const roster = claimClassPetEggs(schoolId, classInfo.id, students.map(student => student.id));
            setPetRoster(roster);
            setShowPetClaim(false);
            setPetNotice('已为全班学生领取初始蛋');
        } catch (error) { setPetClaimError(error instanceof Error ? error.message : '领取失败，请重试'); }
    };
    const savedStudentCardDisplaySettings = getStudentCardDisplaySettings({
        ...(classInfo.studentCardDisplaySettings ?? { showEvaluation: false }),
        showLevel: classInfo.studentCardDisplaySettings?.showLevel ?? false,
    });
    const studentCardDisplaySettings = getVisibleStudentCardDisplaySettings(savedStudentCardDisplaySettings, showUnreleasedStudentCardDisplay);
    const groupCardDisplayState = getMobileGroupCardDisplayState(groupCardDisplaySettings);
    const [activeView, setActiveView] = useState<'student' | 'group'>(initialGroup ? 'group' : 'student');
    const [searchQuery, setSearchQuery] = useState('');
    const {
        plans: groupPlans, activePlanId: activeGroupPlanId, setActivePlanId: setActiveGroupPlanId,
        setGroupPlans, updateGrouping,
    } = useClassGrouping<GroupPlan>(getClassGroupingStorageKey('teacher-mobile', schoolId, classInfo.id));
    const [showGroupPlanSheet, setShowGroupPlanSheet] = useState(false);
    const [isGroupSelectionMode, setIsGroupSelectionMode] = useState(false);
    const [groupSelectionIds, setGroupSelectionIds] = useState<Set<string>>(new Set());
    const [groupEditor, setGroupEditor] = useState<{ mode: 'create' | 'create-first' | 'add-group'; planId: string; name: string; groups: StudentGroup[] } | null>(null);
    const [newGroupName, setNewGroupName] = useState('');
    const [showNewGroupNameSheet, setShowNewGroupNameSheet] = useState(false);
    const [newStudentGroupName, setNewStudentGroupName] = useState('');
    const [showNewStudentGroupNameSheet, setShowNewStudentGroupNameSheet] = useState(false);
    const [addStudentGroupStep, setAddStudentGroupStep] = useState<'name' | 'members'>('name');
    const [addGroupShowOnlyUngrouped, setAddGroupShowOnlyUngrouped] = useState(true);
    const [groupPlanActionTarget, setGroupPlanActionTarget] = useState<GroupPlan | null>(null);
    const [renameGroupPlanTarget, setRenameGroupPlanTarget] = useState<GroupPlan | null>(null);
    const [renameGroupPlanName, setRenameGroupPlanName] = useState('');
    const [deleteGroupPlanTarget, setDeleteGroupPlanTarget] = useState<GroupPlan | null>(null);
    const [groupDetailMode, setGroupDetailMode] = useState<'view' | 'adjust' | 'settings'>('view');
    const [adjustStudentGroupMemberIds, setAdjustStudentGroupMemberIds] = useState<Set<string>>(new Set());
    const [adjustStudentGroupSearchQuery, setAdjustStudentGroupSearchQuery] = useState('');
    const [adjustStudentGroupShowOnlyUngrouped, setAdjustStudentGroupShowOnlyUngrouped] = useState(true);
    const [renameStudentGroupName, setRenameStudentGroupName] = useState('');
    const [studentGroupAvatarKey, setStudentGroupAvatarKey] = useState<StudentGroupAvatarKey>(studentGroupAvatarKeys[0]);
    const [dissolveStudentGroupTargetId, setDissolveStudentGroupTargetId] = useState<string | null>(null);
    const [groupingToastMessage, setGroupingToastMessage] = useState('');
    const [studentSelectionMoveNotice, setStudentSelectionMoveNotice] = useState('');
    const [draftActiveGroupId, setDraftActiveGroupId] = useState('');
    const [draftSearchQuery, setDraftSearchQuery] = useState('');
    const [moreActionTarget, setMoreActionTarget] = useState<ClassDetailActionTarget | null>(null);
    const [showGroupScoringRules, setShowGroupScoringRules] = useState(false);
    const [isEnteringClearGroupScores, setIsEnteringClearGroupScores] = useState(false);
    const [isClearingGroupScores, setIsClearingGroupScores] = useState(false);
    const [showClearScoreConfirm, setShowClearScoreConfirm] = useState(false);
    const [clearGroupIds, setClearGroupIds] = useState<string[]>([]);
    const clearScoreEnterTimerRef = useRef<number | null>(null);
    const [cardDisplayTarget, setCardDisplayTarget] = useState<ClassDetailActionTarget | null>(null);
    const activeStudents = useMemo(() => students.filter(student => (student.status ?? 'active') === 'active'), [students]);
    const studentListSessionKey = `${currentTeacherName}:${schoolId || 'personal'}:class:${classInfo.id}`;
    const {
        loadKey: studentListLoadKey,
        listLoading: studentListLoading,
        showPlaceholderCards: showStudentSkeletonCards,
    } = useStudentListFirstLoad({
        loading,
        hasLoaded,
        hasItems: activeStudents.length > 0,
        demoLoadDuration,
        demoLoadKey,
        demoHoldLoading,
        sessionKey: studentListSessionKey,
    });
    const activeStudentKey = activeStudents.map(student => student.id).join('|');
    const rosterKey = `${studentListSessionKey}:${activeStudentKey}`;
    const previousRosterKey = useRef(rosterKey);
    const orderedGroupPlans = useMemo(() => (
        [...groupPlans].sort((left, right) => {
            const leftOwned = left.ownerName === currentTeacherName ? 0 : 1;
            const rightOwned = right.ownerName === currentTeacherName ? 0 : 1;
            return leftOwned - rightOwned;
        })
    ), [currentTeacherName, groupPlans]);

    const activeGroupPlan = useMemo(() => (
        groupPlans.find(plan => plan.id === activeGroupPlanId) || orderedGroupPlans[0] || null
    ), [activeGroupPlanId, groupPlans, orderedGroupPlans]);
    const [groupDetailTargetId, setGroupDetailTargetId] = useState<string | null>(() =>
        initialGroup && activeGroupPlan?.id === initialGroup.planId ? initialGroup.groupId : null
    );
    const studentsByGender = useMemo(() => ({
        male: activeStudents.filter(student => student.gender === 'male'),
        female: activeStudents.filter(student => student.gender === 'female'),
    }), [activeStudents]);
    const hasSearchQuery = searchQuery.trim().length > 0;

    useEffect(() => {
        setShowGroupPlanSheet(false);
        setIsGroupSelectionMode(false);
        setGroupSelectionIds(new Set());
        onGroupSelectionStateChange?.({ active: false, count: 0 });
        setGroupEditor(null);
        setNewGroupName('');
        setShowNewGroupNameSheet(false);
        setNewStudentGroupName('');
        setShowNewStudentGroupNameSheet(false);
        setAddStudentGroupStep('name');
        setAddGroupShowOnlyUngrouped(true);
        setGroupPlanActionTarget(null);
        setRenameGroupPlanTarget(null);
        setDeleteGroupPlanTarget(null);
        // 首次挂载保留返回时恢复的小组，只有花名册变化才清空。
        if (previousRosterKey.current !== rosterKey) {
            previousRosterKey.current = rosterKey;
            setGroupDetailTargetId(null);
        }
        setGroupDetailMode('view');
        setAdjustStudentGroupMemberIds(new Set());
        setAdjustStudentGroupSearchQuery('');
        setAdjustStudentGroupShowOnlyUngrouped(true);
        setRenameStudentGroupName('');
        setDissolveStudentGroupTargetId(null);
        setGroupingToastMessage('');
        setStudentSelectionMoveNotice('');
        setDraftSearchQuery('');
        setSearchQuery('');
        if (clearScoreEnterTimerRef.current !== null) {
            window.clearTimeout(clearScoreEnterTimerRef.current);
            clearScoreEnterTimerRef.current = null;
        }
        setMoreActionTarget(null);
        setShowGroupScoringRules(false);
        setIsEnteringClearGroupScores(false);
        setIsClearingGroupScores(false);
        setShowClearScoreConfirm(false);
        setClearGroupIds([]);
        setCardDisplayTarget(null);
    }, [rosterKey]);

    useEffect(() => {
        if (!groupingToastMessage) return undefined;
        const timer = window.setTimeout(() => setGroupingToastMessage(''), 1800);
        return () => window.clearTimeout(timer);
    }, [groupingToastMessage]);

    useEffect(() => {
        if (!studentSelectionMoveNotice) return undefined;
        const timer = window.setTimeout(() => setStudentSelectionMoveNotice(''), 1800);
        return () => window.clearTimeout(timer);
    }, [studentSelectionMoveNotice]);

    useEffect(() => () => {
        if (clearScoreEnterTimerRef.current !== null) {
            window.clearTimeout(clearScoreEnterTimerRef.current);
            clearScoreEnterTimerRef.current = null;
        }
    }, []);

    useEffect(() => {
        onStudentCardDisplayPreviewVisibilityChange?.(cardDisplayTarget === 'student');
        return () => onStudentCardDisplayPreviewVisibilityChange?.(false);
    }, [cardDisplayTarget, onStudentCardDisplayPreviewVisibilityChange]);

    const isActiveGroupPlanOwnedByCurrentTeacher = Boolean(activeGroupPlan && activeGroupPlan.ownerName === currentTeacherName);
    const hasActiveStudentGroups = Boolean(activeGroupPlan?.groups.length);
    const isEmptyGroupView = activeView === 'group' && !hasActiveStudentGroups;
    const hideInputBar = isEmptyGroupView || Boolean(
        groupEditor || moreActionTarget || cardDisplayTarget || showGroupScoringRules || isEnteringClearGroupScores || isClearingGroupScores
    );

    useLayoutEffect(() => {
        onInputBarHiddenChange?.(hideInputBar);
        return () => onInputBarHiddenChange?.(false);
    }, [hideInputBar, onInputBarHiddenChange]);

    const studentById = useMemo(() => new Map(activeStudents.map(student => [student.id, student])), [activeStudents]);

    const getDisplayedStudentPerformance = (student: Student) => (
        performanceByStudentId[student.id] ?? createDemoStudentPerformanceSummary(student)
    );
    const getDisplayedGroupPerformance = (groupId: string) => (
        groupPerformanceByGroupId[groupId] ?? summarizeGroupPerformance([], groupId)
    );
    const { sort: groupSort, setSort: setGroupSort, displayedGroups } = useGroupListSort(
        activeGroupPlan?.groups ?? [],
        JSON.stringify([classInfo.id, activeGroupPlan?.id]),
        activeView === 'group' && (isGroupSelectionMode || isClearingGroupScores),
        groupId => getDisplayedGroupPerformance(groupId).netScore,
    );
    const groupIndexById = useMemo(() => new Map(
        activeGroupPlan?.groups.map((group, index) => [group.id, index]),
    ), [activeGroupPlan]);

    const groupDetailTarget = activeGroupPlan?.groups.find(group => group.id === groupDetailTargetId) ?? null;
    const groupDetailMembers = groupDetailTarget?.memberIds.map(id => studentById.get(id)).filter(Boolean) as Student[] | undefined;
    const dissolveStudentGroupTarget = activeGroupPlan?.groups.find(group => group.id === dissolveStudentGroupTargetId) ?? null;

    const activeGroupMembershipByStudentId = useMemo(() => {
        const membership = new Map<string, StudentGroup>();
        activeGroupPlan?.groups.forEach(group => group.memberIds.forEach(studentId => membership.set(studentId, group)));
        return membership;
    }, [activeGroupPlan]);

    const activeGroupUngroupedCount = activeStudents.filter(student => !activeGroupMembershipByStudentId.has(student.id)).length;

    const adjustStudentGroupVisibleStudents = useMemo(() => {
        const normalizedQuery = adjustStudentGroupSearchQuery.trim().replace(/\s+/g, '').toLowerCase();
        return activeStudents.filter(student => {
            const assignedGroup = activeGroupMembershipByStudentId.get(student.id);
            const isCurrentOrSelected = assignedGroup?.id === groupDetailTarget?.id || adjustStudentGroupMemberIds.has(student.id);
            if (adjustStudentGroupShowOnlyUngrouped && assignedGroup && !isCurrentOrSelected) return false;
            return !normalizedQuery
                || student.name.includes(normalizedQuery)
                || student.id.toLowerCase().includes(normalizedQuery)
                || (student.studentNo || '').toLowerCase().includes(normalizedQuery);
        });
    }, [activeGroupMembershipByStudentId, activeStudents, adjustStudentGroupMemberIds, adjustStudentGroupSearchQuery, adjustStudentGroupShowOnlyUngrouped, groupDetailTarget?.id]);

    const addGroupUngroupedStudentIds = useMemo(() => {
        if (groupEditor?.mode !== 'add-group') return null;
        const sourcePlan = groupPlans.find(plan => plan.id === groupEditor.planId);
        const assignedIds = new Set(sourcePlan?.groups.flatMap(group => group.memberIds) ?? []);
        return new Set(activeStudents.filter(student => !assignedIds.has(student.id)).map(student => student.id));
    }, [activeStudents, groupEditor?.mode, groupEditor?.planId, groupPlans]);

    const draftActiveGroup = groupEditor?.groups.find(group => group.id === draftActiveGroupId) || groupEditor?.groups[0] || null;

    const addGroupMovedStudentCount = useMemo(() => (
        groupEditor?.mode === 'add-group'
            ? (draftActiveGroup?.memberIds.filter(studentId => activeGroupMembershipByStudentId.has(studentId)).length ?? 0)
            : 0
    ), [activeGroupMembershipByStudentId, draftActiveGroup?.memberIds, groupEditor?.mode]);

    const adjustStudentGroupMovedStudentCount = useMemo(() => (
        groupDetailTarget
            ? Array.from(adjustStudentGroupMemberIds).filter(studentId => {
                const assignedGroup = activeGroupMembershipByStudentId.get(studentId);
                return assignedGroup && assignedGroup.id !== groupDetailTarget.id;
            }).length
            : 0
    ), [activeGroupMembershipByStudentId, adjustStudentGroupMemberIds, groupDetailTarget]);

    const draftVisibleStudents = useMemo(() => {
        const normalizedQuery = draftSearchQuery.trim().replace(/\s+/g, '').toLowerCase();
        return activeStudents.filter(student => {
            const isSelected = draftActiveGroup?.memberIds.includes(student.id) ?? false;
            if (groupEditor?.mode === 'add-group' && addGroupShowOnlyUngrouped && !addGroupUngroupedStudentIds?.has(student.id) && !isSelected) return false;
            return !normalizedQuery
                || student.name.includes(normalizedQuery)
                || student.id.toLowerCase().includes(normalizedQuery)
                || (student.studentNo || '').toLowerCase().includes(normalizedQuery);
        });
    }, [activeStudents, addGroupShowOnlyUngrouped, addGroupUngroupedStudentIds, draftActiveGroup?.memberIds, draftSearchQuery, groupEditor?.mode]);

    const draftStudentSelectionSections = useMemo<StudentCompactSelectSection[]>(() => (
        groupEditor?.mode === 'add-group' && !addGroupShowOnlyUngrouped
            ? getGroupedStudentSelectionSections(draftVisibleStudents, activeGroupMembershipByStudentId, activeGroupPlan?.groups ?? [])
            : [{ id: 'visible-students', students: draftVisibleStudents }]
    ), [activeGroupMembershipByStudentId, activeGroupPlan?.groups, addGroupShowOnlyUngrouped, draftVisibleStudents, groupEditor?.mode]);

    const adjustStudentSelectionSections = useMemo<StudentCompactSelectSection[]>(() => (
        !adjustStudentGroupShowOnlyUngrouped
            ? getGroupedStudentSelectionSections(adjustStudentGroupVisibleStudents, activeGroupMembershipByStudentId, activeGroupPlan?.groups ?? [])
            : [{ id: 'visible-students', students: adjustStudentGroupVisibleStudents }]
    ), [activeGroupMembershipByStudentId, activeGroupPlan?.groups, adjustStudentGroupShowOnlyUngrouped, adjustStudentGroupVisibleStudents]);

    const visibleStudents = useMemo(() => {
        const normalizedSearchQuery = searchQuery.trim().replace(/\s+/g, '').toLowerCase();
        return activeStudents.filter(student => {
            return !normalizedSearchQuery
                || student.name.includes(normalizedSearchQuery)
                || student.id.toLowerCase().includes(normalizedSearchQuery)
                || (student.studentNo || '').toLowerCase().includes(normalizedSearchQuery);
        });
    }, [activeStudents, searchQuery]);

    const activeStudentSelectionIds = selectedIds;
    const isStudentSelectionActive = isSelectionMode;
    const listScrollRef = useRef<HTMLDivElement>(null);
    const listContentRef = useRef<HTMLDivElement>(null);
    const listScrollPositions = useRef({ student: 0, group: 0 });
    const previousView = useRef(activeView);
    const { hasOverflowAbove, hasOverflowBelow, syncScrollEdges } = useScrollEdges(listScrollRef, {
        enabled: activeView === 'student'
            ? visibleStudents.length > 0 || (canAddStudent && !isStudentSelectionActive && !hasSearchQuery)
            : hasActiveStudentGroups,
        contentRef: listContentRef,
        bottomBoundary: scrollFooter,
        layoutKey: activeView,
    });

    useLayoutEffect(() => {
        const list = listScrollRef.current;
        if (!list || previousView.current === activeView) return;
        previousView.current = activeView;
        list.scrollTop = listScrollPositions.current[activeView];
        syncScrollEdges();
    }, [activeView, syncScrollEdges]);

    useLayoutEffect(() => {
        onScrollBelowChange?.(hasOverflowBelow);
        return () => onScrollBelowChange?.(false);
    }, [hasOverflowBelow, onScrollBelowChange]);
    const isAllVisibleSelected = useMemo(() => {
        return visibleStudents.length > 0 && visibleStudents.every(student => activeStudentSelectionIds.has(student.id));
    }, [activeStudentSelectionIds, visibleStudents]);
    const isMaleQuickSelectionActive = studentsByGender.male.length > 0
        && activeStudentSelectionIds.size === studentsByGender.male.length
        && studentsByGender.male.every(student => activeStudentSelectionIds.has(student.id));
    const isFemaleQuickSelectionActive = studentsByGender.female.length > 0
        && activeStudentSelectionIds.size === studentsByGender.female.length
        && studentsByGender.female.every(student => activeStudentSelectionIds.has(student.id));

    const updateActiveStudentSelection = (next: Set<string>) => {
        onGroupSelectionStateChange?.({ active: false, count: 0 });
        onSelectionChange(next);
    };

    const toggleSelection = (id: string) => {
        const newSet = new Set(activeStudentSelectionIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        updateActiveStudentSelection(newSet);
    };

    const handleStudentClick = (student: Student) => {
        if (isStudentSelectionActive) {
            toggleSelection(student.id);
        } else {
            onSelectStudent(student);
        }
    };

    const handleSelectAllVisibleStudents = () => {
        const next = new Set(activeStudentSelectionIds);
        visibleStudents.forEach(student => next.add(student.id));
        updateActiveStudentSelection(next);
    };

    const handleClearVisibleStudents = () => {
        const visibleIds = new Set(visibleStudents.map(student => student.id));
        const next = new Set(Array.from(activeStudentSelectionIds).filter(id => !visibleIds.has(id)));
        updateActiveStudentSelection(next);
    };

    const handleInvertVisibleStudents = () => {
        const next = new Set(activeStudentSelectionIds);
        visibleStudents.forEach(student => {
            if (next.has(student.id)) next.delete(student.id);
            else next.add(student.id);
        });
        updateActiveStudentSelection(next);
    };

    const handleToggleGenderSelection = (gender: Student['gender']) => {
        const genderStudents = studentsByGender[gender];
        const isCurrentQuickSelectionActive = gender === 'male'
            ? isMaleQuickSelectionActive
            : isFemaleQuickSelectionActive;
        updateActiveStudentSelection(isCurrentQuickSelectionActive
            ? new Set()
            : new Set(genderStudents.map(student => student.id)));
    };

    const handleRestoreSearchMode = () => {
        if (!isSelectionMode) return;
        onToggleSelectionMode();
    };

    const stopClearingGroupScores = () => {
        if (clearScoreEnterTimerRef.current !== null) {
            window.clearTimeout(clearScoreEnterTimerRef.current);
            clearScoreEnterTimerRef.current = null;
        }
        setIsEnteringClearGroupScores(false);
        setShowClearScoreConfirm(false);
        setIsClearingGroupScores(false);
        setClearGroupIds([]);
    };

    const handleStartClearingGroupScores = () => {
        if (clearScoreEnterTimerRef.current !== null) {
            window.clearTimeout(clearScoreEnterTimerRef.current);
            clearScoreEnterTimerRef.current = null;
        }
        setMoreActionTarget(null);
        setClearGroupIds([]);
        if (!clearableGroupIds.length) {
            setIsEnteringClearGroupScores(false);
            setIsClearingGroupScores(false);
            setGroupingToastMessage('当前分组暂无可清空的小组积分');
            return;
        }
        const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) {
            setIsEnteringClearGroupScores(false);
            setIsClearingGroupScores(true);
            return;
        }
        setIsEnteringClearGroupScores(true);
        clearScoreEnterTimerRef.current = window.setTimeout(() => {
            clearScoreEnterTimerRef.current = null;
            setIsEnteringClearGroupScores(false);
            setIsClearingGroupScores(true);
        }, 180);
    };

    const handleToggleClearGroup = (groupId: string) => {
        setClearGroupIds(current => current.includes(groupId) ? current.filter(id => id !== groupId) : [...current, groupId]);
    };

    const handleSwitchView = (view: 'student' | 'group') => {
        if (activeView === view) return;
        stopClearingGroupScores();
        listScrollPositions.current[activeView] = Math.max(0, listScrollRef.current?.scrollTop ?? 0);
        if (isSelectionMode) onToggleSelectionMode();
        setIsGroupSelectionMode(false);
        setGroupSelectionIds(new Set());
        onGroupSelectionStateChange?.({ active: false, count: 0 });
        onSelectionChange(new Set());
        setActiveView(view);
    };

    const handleToggleGroupSelection = (groupId: string) => {
        const next = new Set(groupSelectionIds);
        if (next.has(groupId)) next.delete(groupId);
        else next.add(groupId);
        setGroupSelectionIds(next);
        onGroupSelectionStateChange?.({ active: true, count: next.size, groupIds: [...next] });
        const memberIds = activeGroupPlan?.groups
            .filter(group => next.has(group.id))
            .flatMap(group => group.memberIds) ?? [];
        onSelectionChange(new Set(memberIds));
    };

    const handleOpenCardDisplaySettings = (target: ClassDetailActionTarget) => {
        setMoreActionTarget(null);
        setCardDisplayTarget(target);
    };

    const createDraftGroups = (planId: string, groupName = '第1组') => ([{
        id: `${planId}-group-1-${Date.now()}`,
        name: groupName,
        memberIds: [],
        avatarKey: studentGroupAvatarKeys[0],
    }]);

    const handleStartFirstGrouping = () => {
        if (isActiveGroupPlanOwnedByCurrentTeacher) {
            setGroupEditor(null);
        } else {
            const planId = `${classInfo.id}-custom-plan-${Date.now()}`;
            const groups = createDraftGroups(planId, '');
            setDraftActiveGroupId(groups[0].id);
            setGroupEditor({ mode: 'create-first', planId, name: getDefaultGroupPlanName(currentTeacherName), groups });
        }
        setNewStudentGroupName('');
        setAddStudentGroupStep('name');
        setAddGroupShowOnlyUngrouped(true);
        setDraftSearchQuery('');
        setStudentSelectionMoveNotice('');
        setShowGroupPlanSheet(false);
        setShowNewStudentGroupNameSheet(true);
    };

    const handleStartNewGrouping = () => {
        setNewGroupName('');
        setNewStudentGroupName('');
        setGroupEditor(null);
        setDraftSearchQuery('');
        setStudentSelectionMoveNotice('');
        setAddGroupShowOnlyUngrouped(true);
        setShowGroupPlanSheet(false);
        setShowNewGroupNameSheet(true);
    };

    const handleCreateNamedGrouping = () => {
        const name = newGroupName.trim();
        const groupName = newStudentGroupName.trim();
        if (!name || !groupName) return;
        if (groupEditor?.mode === 'create') {
            setGroupEditor({
                ...groupEditor,
                name,
                groups: groupEditor.groups.map((group, index) => index === 0 ? { ...group, name: groupName } : group),
            });
        } else {
            const planId = `${classInfo.id}-custom-plan-${Date.now()}`;
            const groups = createDraftGroups(planId, groupName);
            setDraftActiveGroupId(groups[0].id);
            setGroupEditor({ mode: 'create', planId, name, groups });
        }
        setDraftSearchQuery('');
        setStudentSelectionMoveNotice('');
        setAddStudentGroupStep('members');
        setShowNewGroupNameSheet(false);
        setShowNewStudentGroupNameSheet(true);
    };

    const handleToggleDraftStudent = (studentId: string) => {
        if (!groupEditor || !draftActiveGroup) return;
        const isSelected = draftActiveGroup.memberIds.includes(studentId);
        const assignedGroup = groupEditor.mode === 'add-group' ? activeGroupMembershipByStudentId.get(studentId) : undefined;
        const student = studentById.get(studentId);
        if (!isSelected && assignedGroup && student) {
            setStudentSelectionMoveNotice(`${student.name}将从${assignedGroup.name}移入`);
        }
        setGroupEditor(current => {
            if (!current) return current;
            return {
                ...current,
                groups: current.groups.map(group => {
                    if (group.id === draftActiveGroup.id) {
                        return {
                            ...group,
                            memberIds: group.memberIds.includes(studentId)
                                ? group.memberIds.filter(id => id !== studentId)
                                : [...group.memberIds, studentId],
                        };
                    }
                    return { ...group, memberIds: group.memberIds.filter(id => id !== studentId) };
                }),
            };
        });
    };

    const handleStartAddStudentGroup = () => {
        if (!activeGroupPlan || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        setNewStudentGroupName('');
        setAddStudentGroupStep('name');
        setAddGroupShowOnlyUngrouped(true);
        setStudentSelectionMoveNotice('');
        setShowNewStudentGroupNameSheet(true);
    };

    const handleConfirmStudentGroupName = () => {
        const groupName = newStudentGroupName.trim();
        if (!groupName) return;
        if (groupEditor && groupEditor.mode !== 'create') {
            setGroupEditor({
                ...groupEditor,
                groups: groupEditor.groups.map((group, index) => index === 0 ? { ...group, name: groupName } : group),
            });
            setAddStudentGroupStep('members');
            return;
        }
        if (!activeGroupPlan || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        const nextGroup: StudentGroup = {
            id: `${activeGroupPlan.id}-group-${Date.now()}`,
            name: groupName,
            memberIds: [],
            avatarKey: getAvailableStudentGroupAvatarKey(
                activeGroupPlan.groups.map(group => group.avatarKey),
                activeGroupPlan.groups.length,
            ),
        };
        setDraftActiveGroupId(nextGroup.id);
        setDraftSearchQuery('');
        setGroupEditor({ mode: 'add-group', planId: activeGroupPlan.id, name: activeGroupPlan.name, groups: [nextGroup] });
        setAddStudentGroupStep('members');
    };

    const handleReturnToStudentGroupName = () => {
        if (groupEditor?.mode === 'create') {
            setStudentSelectionMoveNotice('');
            setNewGroupName(groupEditor.name);
            setNewStudentGroupName(draftActiveGroup?.name || '');
            setShowNewStudentGroupNameSheet(false);
            setShowNewGroupNameSheet(true);
            return;
        }
        if (!groupEditor) return;
        setStudentSelectionMoveNotice('');
        setNewStudentGroupName(draftActiveGroup?.name || '');
        setAddStudentGroupStep('name');
    };

    const handleCloseGroupingEditor = () => {
        setShowNewGroupNameSheet(false);
        setShowNewStudentGroupNameSheet(false);
        setNewGroupName('');
        setNewStudentGroupName('');
        setAddStudentGroupStep('name');
        setAddGroupShowOnlyUngrouped(true);
        setGroupEditor(null);
        setDraftActiveGroupId('');
        setDraftSearchQuery('');
        setStudentSelectionMoveNotice('');
    };

    const resetAdjustStudentGroupDraft = () => {
        setAdjustStudentGroupMemberIds(new Set());
        setAdjustStudentGroupSearchQuery('');
        setAdjustStudentGroupShowOnlyUngrouped(true);
        setStudentSelectionMoveNotice('');
    };

    const handleOpenStudentGroupDetail = (groupId: string) => {
        setGroupDetailTargetId(groupId);
        setGroupDetailMode('view');
        resetAdjustStudentGroupDraft();
    };

    const handleStartAdjustStudentGroup = () => {
        if (!groupDetailTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        setAdjustStudentGroupMemberIds(new Set(groupDetailTarget.memberIds));
        setAdjustStudentGroupSearchQuery('');
        setAdjustStudentGroupShowOnlyUngrouped(true);
        setGroupDetailMode('adjust');
    };

    const handleToggleAdjustStudentGroupMember = (studentId: string) => {
        const assignedGroup = activeGroupMembershipByStudentId.get(studentId);
        const student = studentById.get(studentId);
        if (!adjustStudentGroupMemberIds.has(studentId) && assignedGroup && assignedGroup.id !== groupDetailTarget?.id && student) {
            setStudentSelectionMoveNotice(`${student.name}将从${assignedGroup.name}移入`);
        }
        setAdjustStudentGroupMemberIds(current => {
            const next = new Set(current);
            if (next.has(studentId)) next.delete(studentId);
            else next.add(studentId);
            return next;
        });
    };

    const handleBackToStudentGroupDetail = () => {
        setGroupDetailMode('view');
        setRenameStudentGroupName('');
        resetAdjustStudentGroupDraft();
    };

    const handleCloseStudentGroupDetail = () => {
        setGroupDetailTargetId(null);
        setGroupDetailMode('view');
        setRenameStudentGroupName('');
        resetAdjustStudentGroupDraft();
    };

    const handleOpenGroupMemberStudent = (student: Student) => {
        if (!activeGroupPlan || !groupDetailTarget) return;
        onSelectStudent(student, { planId: activeGroupPlan.id, groupId: groupDetailTarget.id });
    };

    const handleSaveAdjustStudentGroup = () => {
        if (!activeGroupPlan || !groupDetailTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        const memberIds = activeStudents
            .filter(student => adjustStudentGroupMemberIds.has(student.id))
            .map(student => student.id);
        const memberIdSet = new Set(memberIds);
        setGroupPlans(current => current.map(plan => plan.id === activeGroupPlan.id
            ? {
                ...plan,
                groups: plan.groups.map(group => group.id === groupDetailTarget.id
                    ? { ...group, memberIds }
                    : { ...group, memberIds: group.memberIds.filter(studentId => !memberIdSet.has(studentId)) }),
            }
            : plan));
        setGroupDetailMode('view');
        resetAdjustStudentGroupDraft();
    };

    const handleStartEditStudentGroup = () => {
        if (!groupDetailTarget || !activeGroupPlan || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        const groupIndex = activeGroupPlan.groups.findIndex(group => group.id === groupDetailTarget.id);
        setRenameStudentGroupName(groupDetailTarget.name);
        setStudentGroupAvatarKey(getStudentGroupAvatarOption(groupDetailTarget.avatarKey, Math.max(groupIndex, 0)).key);
        setGroupDetailMode('settings');
    };

    const handleSaveStudentGroupSettings = () => {
        const name = renameStudentGroupName.trim();
        if (!activeGroupPlan || !groupDetailTarget || !name || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        setGroupPlans(current => current.map(plan => plan.id === activeGroupPlan.id
            ? {
                ...plan,
                groups: plan.groups.map(group => group.id === groupDetailTarget.id
                    ? { ...group, name, avatarKey: studentGroupAvatarKey }
                    : group),
            }
            : plan));
        setGroupDetailMode('view');
        setRenameStudentGroupName('');
    };

    const handleRequestDissolveStudentGroup = () => {
        if (!groupDetailTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        setDissolveStudentGroupTargetId(groupDetailTarget.id);
    };

    const handleConfirmDissolveStudentGroup = () => {
        if (!activeGroupPlan || !dissolveStudentGroupTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
        setGroupPlans(current => current.map(plan => plan.id === activeGroupPlan.id
            ? { ...plan, groups: plan.groups.filter(group => group.id !== dissolveStudentGroupTarget.id) }
            : plan));
        setDissolveStudentGroupTargetId(null);
        setGroupDetailTargetId(null);
        setGroupDetailMode('view');
        resetAdjustStudentGroupDraft();
    };

    const handleOpenGroupPlanActions = (plan: GroupPlan) => {
        if (plan.ownerName !== currentTeacherName) return;
        setShowGroupPlanSheet(false);
        setGroupPlanActionTarget(plan);
    };

    const handleStartRenameGroupPlan = () => {
        if (!groupPlanActionTarget) return;
        setRenameGroupPlanName(groupPlanActionTarget.name);
        setRenameGroupPlanTarget(groupPlanActionTarget);
        setGroupPlanActionTarget(null);
    };

    const handleConfirmRenameGroupPlan = () => {
        const name = renameGroupPlanName.trim();
        if (!renameGroupPlanTarget || !name) return;
        setGroupPlans(current => current.map(plan => (
            plan.id === renameGroupPlanTarget.id ? { ...plan, name } : plan
        )));
        setRenameGroupPlanTarget(null);
        setRenameGroupPlanName('');
    };

    const handleRequestDeleteGroupPlan = () => {
        if (!groupPlanActionTarget) return;
        setDeleteGroupPlanTarget(groupPlanActionTarget);
        setGroupPlanActionTarget(null);
    };

    const handleConfirmDeleteGroupPlan = () => {
        if (!deleteGroupPlanTarget || deleteGroupPlanTarget.ownerName !== currentTeacherName) return;
        const deletedPlanId = deleteGroupPlanTarget.id;
        const deletedPlanIndex = orderedGroupPlans.findIndex(plan => plan.id === deletedPlanId);
        const remainingPlans = orderedGroupPlans.filter(plan => plan.id !== deletedPlanId);
        const nextPlan = remainingPlans[Math.min(Math.max(deletedPlanIndex, 0), remainingPlans.length - 1)] ?? null;
        updateGrouping(current => ({
            ...current,
            plans: current.plans.filter(plan => plan.id !== deletedPlanId),
            activePlanId: activeGroupPlan?.id === deletedPlanId ? nextPlan?.id ?? null : current.activePlanId,
        }));
        setDeleteGroupPlanTarget(null);
        setIsGroupSelectionMode(false);
        setGroupSelectionIds(new Set());
        onSelectionChange(new Set());
    };

    const handleFinishGrouping = () => {
        if (!groupEditor) return;
        if (groupEditor.mode === 'add-group') {
            const nextGroup = groupEditor.groups[0];
            if (!nextGroup || nextGroup.memberIds.length === 0) return;
            const movedStudentCount = addGroupMovedStudentCount;
            const nextMemberIds = new Set(nextGroup.memberIds);
            updateGrouping(current => ({
                ...current,
                plans: current.plans.map(plan => plan.id === groupEditor.planId
                    ? {
                        ...plan,
                        groups: [
                            ...plan.groups.map(group => ({
                                ...group,
                                memberIds: group.memberIds.filter(studentId => !nextMemberIds.has(studentId)),
                            })),
                            nextGroup,
                        ],
                    }
                    : plan),
                activePlanId: groupEditor.planId,
            }));
            setShowNewStudentGroupNameSheet(false);
            setAddStudentGroupStep('name');
            setAddGroupShowOnlyUngrouped(true);
            setGroupEditor(null);
            setDraftSearchQuery('');
            setActiveView('group');
            if (movedStudentCount > 0) {
                setGroupingToastMessage(`${movedStudentCount}名学生已从原小组移入`);
            }
            return;
        }
        const nextPlan: GroupPlan = {
            id: groupEditor.planId,
            name: groupEditor.name,
            subject: '自定义',
            ownerName: currentTeacherName,
            groups: groupEditor.groups,
        };
        updateGrouping(current => ({ ...current, plans: [...current.plans, nextPlan], activePlanId: nextPlan.id }));
        setShowNewStudentGroupNameSheet(false);
        setNewGroupName('');
        setNewStudentGroupName('');
        setAddStudentGroupStep('name');
        setAddGroupShowOnlyUngrouped(true);
        setGroupEditor(null);
        setDraftSearchQuery('');
        setActiveView('group');
    };

    const renderStudentToolbar = () => (
        <ClassDetailTabToolbar rowClassName="student-action-row gap-1.5">
            <div className={`relative text-left transition-all duration-300 ease-out ${isSelectionMode ? 'w-11 flex-none opacity-70' : 'min-w-0 flex-1 opacity-100'}`}>
                    {isSelectionMode ? (
                        <button
                            type="button"
                            onClick={handleRestoreSearchMode}
                            aria-label="恢复搜索"
                            className="flex h-11 w-11 items-center justify-center rounded-full"
                        >
                            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--tm-border-subtle)] bg-white [box-shadow:var(--tm-shadow-control)]">
                                <SearchIcon className="h-4 w-4 text-[var(--tm-text-disabled)]" />
                            </span>
                        </button>
                    ) : (
                        <MobileSearchInput
                            value={searchQuery}
                            disabled={studentListLoading}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder="搜索姓名、学号"
                            aria-label="搜索学生"
                            density="compact"
                            appearance="filled"
                            containerClassName="flex min-h-11 items-center"
                        />
                    )}
            </div>

            <div className="selection-tools-next-to-cancel ml-auto flex shrink-0 items-center gap-1">
                    {isSelectionMode && (
                        <>
                            <button
                                type="button"
                                onClick={isAllVisibleSelected ? handleClearVisibleStudents : handleSelectAllVisibleStudents}
                                className="flex min-h-11 shrink-0 items-center justify-center p-0 text-[13px] font-semibold text-[var(--tm-text-secondary)]"
                            >
                                <span className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--tm-border-subtle)] bg-white px-3 [box-shadow:var(--tm-shadow-control)]">
                                    {isAllVisibleSelected ? '取消全选' : '全选'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={handleInvertVisibleStudents}
                                className="flex min-h-11 shrink-0 items-center justify-center p-0 text-[13px] font-semibold text-[var(--tm-text-secondary)]"
                            >
                                <span className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--tm-border-subtle)] bg-white px-3 [box-shadow:var(--tm-shadow-control)]">反选</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleToggleGenderSelection('male')}
                                aria-label={isMaleQuickSelectionActive ? '取消全选男生' : '全选男生'}
                                aria-pressed={isMaleQuickSelectionActive}
                                className="flex h-11 w-11 shrink-0 items-center justify-center"
                            >
                                <span className={`flex h-8 w-10 items-center justify-center rounded-full border transition-colors [transition-duration:var(--tm-duration-standard)] [box-shadow:var(--tm-shadow-control)] ${isMaleQuickSelectionActive ? 'border-[var(--tm-gender-male-selection-bg)] bg-[var(--tm-gender-male-selection-bg)] text-white' : 'border-[var(--tm-border-subtle)] bg-white text-[var(--tm-gender-male)]'}`}>
                                    <MaleIcon className="h-4 w-4" />
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleToggleGenderSelection('female')}
                                aria-label={isFemaleQuickSelectionActive ? '取消全选女生' : '全选女生'}
                                aria-pressed={isFemaleQuickSelectionActive}
                                className="flex h-11 w-11 shrink-0 items-center justify-center"
                            >
                                <span className={`flex h-8 w-10 items-center justify-center rounded-full border transition-colors [transition-duration:var(--tm-duration-standard)] [box-shadow:var(--tm-shadow-control)] ${isFemaleQuickSelectionActive ? 'border-[var(--tm-gender-female-selection-bg)] bg-[var(--tm-gender-female-selection-bg)] text-white' : 'border-[var(--tm-border-subtle)] bg-white text-[var(--tm-gender-female)]'}`}>
                                    <FemaleIcon className="h-4 w-4" />
                                </span>
                            </button>
                        </>
                    )}

                    <ClassDetailMultiSelectButton
                        active={isSelectionMode}
                        disabled={studentListLoading}
                        onClick={() => {
                            if (!isSelectionMode) {
                                setSearchQuery('');
                            }
                            onGroupSelectionStateChange?.({ active: false, count: 0 });
                            onToggleSelectionMode();
                        }}
                    />
                    {!isSelectionMode && (
                        <button type="button" disabled={studentListLoading} onClick={() => setMoreActionTarget('student')} aria-label="学生更多操作" aria-haspopup="dialog" aria-expanded={moreActionTarget === 'student'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] disabled:cursor-not-allowed disabled:opacity-40">
                            <MenuIcon className="h-5 w-5" />
                        </button>
                    )}
            </div>
        </ClassDetailTabToolbar>
    );

    const pendingTermReportStudents = useMemo(() => (
        pendingTermReportStudentIds && pendingTermReportStudentIds.size > 0
            ? students.filter(student => (student.status ?? 'active') === 'active' && pendingTermReportStudentIds.has(student.id))
            : []
    ), [pendingTermReportStudentIds, students]);

    const resolvedTermReportProgress = useMemo(() => (
        termReportProgress ?? summarizeClassTermReportProgress({
            students,
            isStudentPendingConfirmation: studentId => Boolean(pendingTermReportStudentIds?.has(studentId)),
            getStudentReadRecords: () => ({}),
        })
    ), [pendingTermReportStudentIds, students, termReportProgress]);

    const hasTermReportStickySource = Boolean(
        onReviewPendingTermReports
        || onOpenTermReportTracking
        || termReportProgress
        || (pendingTermReportStudentIds && pendingTermReportStudentIds.size > 0),
    );

    const termReportStickyBarState = useMemo(() => resolveClassTermReportStickyBarState({
        termReportGenerated: hasTermReportStickySource,
        canManageReview: canManageTermReportReview,
        isStudentView: activeView === 'student',
        isLoading: showStudentSkeletonCards,
        isSelectionMode: isStudentSelectionActive,
        dismissedAfterCompletion: termReportStickyDismissed,
        progress: resolvedTermReportProgress,
    }), [
        activeView,
        canManageTermReportReview,
        hasTermReportStickySource,
        isStudentSelectionActive,
        resolvedTermReportProgress,
        showStudentSkeletonCards,
        termReportStickyDismissed,
    ]);

    const renderStudentGrid = () => (
        <div key="student" data-record-scroll data-teacher-demo-context="student-roster-loading" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-40 pt-3" ref={listScrollRef} onScroll={syncScrollEdges}>
            <MobileSkeletonList key={studentListLoadKey} loading={studentListLoading} label="学生列表">
                <div className="student-roster-grid grid shrink-0 gap-x-2.5 gap-y-3" ref={listContentRef}>
                    {showStudentSkeletonCards ? (
                        <StudentRosterLoadingCards
                            displaySettings={studentCardDisplaySettings}
                            petView={Boolean(showPets)}
                        />
                    ) : (
                        <>
                            {visibleStudents.map((student, index) => {
                                const isSelected = activeStudentSelectionIds.has(student.id);
                                const performance = getDisplayedStudentPerformance(student);
                                return (
                                    <StudentRosterCard
                                        shape="subtle"
                                        key={student.id}
                                        student={student}
                                        index={index}
                                        performance={performance}
                                        levelNetScore={levelNetScoreByStudentId[student.id]}
                                        displaySettings={studentCardDisplaySettings}
                                        pet={showPets ? (petRoster?.students[student.id] ? getClaimedPetGrowth(petRoster.students[student.id].evaluations, petSettings, petRoster.students[student.id].highestStage) : 'unclaimed') : undefined}
                                        hasPendingTermReport={canManageTermReportReview && Boolean(pendingTermReportStudentIds?.has(student.id))}
                                        showSelection={isStudentSelectionActive}
                                        selected={isSelected}
                                        onClick={() => handleStudentClick(student)}
                                    />
                                );
                            })}
                            {canAddStudent && !isStudentSelectionActive && !hasSearchQuery && (
                                <StudentRosterAddCard
                                    petView={Boolean(showPets)}
                                    shape="subtle"
                                    displaySettings={studentCardDisplaySettings}
                                    onClick={onAddStudent}
                                />
                            )}
                        </>
                    )}
                </div>
            </MobileSkeletonList>

            {!studentListLoading && visibleStudents.length === 0 && (hasSearchQuery || !canAddStudent) && (
                <MobileEmptyState
                    imageSrc={hasSearchQuery ? ASSETS.DEFAULT_STATE.MAGNIFIER : ASSETS.DEFAULT_STATE.CHAIR}
                    title={hasSearchQuery ? '没有匹配的学生' : '暂无学生'}
                    className="flex-1 pb-14"
                />
            )}

            <div data-record-scroll-spacer className="h-10 shrink-0" aria-hidden="true" />
        </div>
    );

    const clearableGroupIds = useMemo(() => (
        activeGroupPlan?.groups
            .filter(group => {
                const summary = groupPerformanceByGroupId[group.id] ?? summarizeGroupPerformance([], group.id);
                return summary.netScore !== 0 || summary.praiseCount > 0 || summary.criticismCount > 0;
            })
            .map(group => group.id) ?? []
    ), [activeGroupPlan, groupPerformanceByGroupId]);

    const allGroupsSelectedForClearing = Boolean(clearableGroupIds.length
        && clearableGroupIds.every(groupId => clearGroupIds.includes(groupId)));

    const renderGroupToolbar = () => (
        activeGroupPlan && (hasActiveStudentGroups || orderedGroupPlans.length > 1) ? (
            <ClassDetailTabToolbar rowClassName="justify-between gap-2">
                {isClearingGroupScores ? (
                    <div className="min-h-11 flex-1" aria-hidden="true" />
                ) : (
                    <button
                        type="button"
                        onClick={() => setShowGroupPlanSheet(true)}
                        aria-label="切换分组"
                        className="flex min-h-11 min-w-0 flex-1 items-center pr-2 text-left"
                    >
                        <span className="flex max-w-full items-center gap-1">
                            <span className="truncate text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-primary)]">{activeGroupPlan.name}</span>
                            <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" />
                        </span>
                    </button>
                )}
                <div className="flex shrink-0 items-center gap-1">
                    {isClearingGroupScores ? (
                        <button
                            type="button"
                            disabled={!clearableGroupIds.length}
                            aria-pressed={allGroupsSelectedForClearing}
                            onClick={() => setClearGroupIds(allGroupsSelectedForClearing ? [] : clearableGroupIds)}
                            className={`flex min-h-11 shrink-0 items-center rounded-[var(--tm-radius-control-compact)] px-2.5 text-[13px] font-semibold transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] disabled:cursor-not-allowed disabled:text-[var(--tm-text-disabled)] disabled:active:bg-transparent ${allGroupsSelectedForClearing ? 'text-[var(--tm-text-secondary)]' : 'text-[var(--tm-text-primary)]'}`}
                        >
                            {allGroupsSelectedForClearing ? '取消全选' : '全选'}
                        </button>
                    ) : (
                        <>
                            <ClassDetailMultiSelectButton
                                active={isGroupSelectionMode}
                                onClick={() => {
                                    const nextActive = !isGroupSelectionMode;
                                    setIsGroupSelectionMode(nextActive);
                                    setGroupSelectionIds(new Set());
                                    onSelectionChange(new Set());
                                    onGroupSelectionStateChange?.({ active: nextActive, count: 0 });
                                    if (isSelectionMode !== nextActive) onToggleSelectionMode();
                                }}
                            />
                            {!isGroupSelectionMode && hasActiveStudentGroups && (
                                <button type="button" onClick={() => setMoreActionTarget('group')} aria-label="小组更多操作" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)]">
                                    <MenuIcon className="h-5 w-5" />
                                </button>
                            )}
                        </>
                    )}
                </div>
            </ClassDetailTabToolbar>
        ) : null
    );

    const renderGroupList = () => (
        <div key="group" data-record-scroll data-view-scroll-root className={`min-h-0 flex-1 overflow-y-auto bg-[var(--tm-page-plain-content-bg)] px-4 ${isEmptyGroupView || isClearingGroupScores ? 'pb-4' : 'pb-40'}`} ref={listScrollRef} onScroll={syncScrollEdges}>
            {activeGroupPlan && hasActiveStudentGroups ? (
                <>
                    <div className={`flex items-center gap-2 ${isClearingGroupScores ? 'justify-end' : 'justify-between'}`}>
                        {!isClearingGroupScores && (
                            <div className="flex items-center gap-1 text-[var(--tm-text-secondary)]">
                                <span className="text-[length:var(--tm-font-size-meta)]">共{activeGroupPlan.groups.length}个小组</span>
                                <button
                                    type="button"
                                    aria-label="分组计分和清零规则"
                                    aria-haspopup="dialog"
                                    onClick={() => setShowGroupScoringRules(true)}
                                    className="tm-help-tooltip-trigger tm-help-tooltip-trigger--icon"
                                >
                                    <span>
                                        <CircleHelp aria-hidden="true" className="h-[15px] w-[15px] shrink-0" strokeWidth={2} />
                                    </span>
                                </button>
                            </div>
                        )}
                        <MobileGroupSortControl
                            key={activeGroupPlan.id}
                            value={groupSort}
                            disabled={isGroupSelectionMode || isClearingGroupScores}
                            onChange={setGroupSort}
                        />
                    </div>
                    <div className="space-y-3" ref={listContentRef}>
                        {displayedGroups.map(group => {
                            const members = group.memberIds.map(id => studentById.get(id)).filter(Boolean) as Student[];
                            const groupPerformance = getDisplayedGroupPerformance(group.id);
                            const hasClearableScore = groupPerformance.netScore !== 0
                                || groupPerformance.praiseCount > 0
                                || groupPerformance.criticismCount > 0;
                            const isClearDisabled = isClearingGroupScores && !hasClearableScore;
                            const isSelectable = isGroupSelectionMode || (isClearingGroupScores && hasClearableScore);
                            const isSelected = isClearingGroupScores ? clearGroupIds.includes(group.id) : groupSelectionIds.has(group.id);
                            const hasGroupMetrics = groupCardDisplayState.showNetScore
                                || groupCardDisplayState.showPraise
                                || groupCardDisplayState.showCriticism;
                            return (
                                <button
                                    type="button"
                                    key={group.id}
                                    disabled={isClearDisabled}
                                    onClick={() => {
                                        if (isClearingGroupScores) {
                                            if (hasClearableScore) handleToggleClearGroup(group.id);
                                        } else if (isGroupSelectionMode) {
                                            handleToggleGroupSelection(group.id);
                                        } else {
                                            handleOpenStudentGroupDetail(group.id);
                                        }
                                    }}
                                    aria-pressed={isSelectable ? isSelected : undefined}
                                    aria-label={isClearDisabled
                                        ? `${group.name}，暂无积分可清空`
                                        : isSelectable
                                            ? `${isSelected ? '取消选择' : '选择'}${group.name}`
                                            : `查看${group.name}`}
                                    className={`relative flex min-h-[76px] w-full items-center gap-3 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-4 py-3 text-left [box-shadow:var(--tm-shadow-card)] transition-[background-color,opacity] [transition-duration:var(--tm-duration-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                        isClearDisabled
                                            ? 'cursor-not-allowed opacity-55'
                                            : isClearingGroupScores
                                                ? 'active:bg-[var(--tm-brand-primary-soft)]'
                                                : ''
                                    }`}
                                >
                                    <GroupAvatar avatarKey={group.avatarKey} index={groupIndexById.get(group.id)} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">{group.name}</span>
                                        <span className="mt-1 block truncate text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">{getGroupMemberSummary(members)}</span>
                                    </span>
                                    {!isGroupSelectionMode && hasGroupMetrics && (
                                        <GroupPerformanceMeta
                                            summary={groupPerformance}
                                            showNetScore={groupCardDisplayState.showNetScore}
                                            showPraise={groupCardDisplayState.showPraise}
                                            showCriticism={groupCardDisplayState.showCriticism}
                                            className="pl-1"
                                        />
                                    )}
                                    {isSelectable && (
                                        <span className="shrink-0" aria-hidden="true">
                                            {isSelected ? (
                                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]">
                                                    <CheckIcon className="h-3.5 w-3.5 [stroke-width:3]" />
                                                </span>
                                            ) : (
                                                <CircleIcon className="h-5 w-5 text-[var(--tm-border-control)]" />
                                            )}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                        {isActiveGroupPlanOwnedByCurrentTeacher && !isGroupSelectionMode && !isClearingGroupScores && (
                            <button
                                type="button"
                                onClick={handleStartAddStudentGroup}
                                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] [box-shadow:var(--tm-shadow-card)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-brand-primary-soft)]"
                            >
                                <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]">
                                    <PlusIcon className="h-3.5 w-3.5 [stroke-width:2.5]" />
                                </span>
                                添加小组
                            </button>
                        )}
                    </div>
                </>
            ) : (
                <div className="flex min-h-[380px] flex-col items-center justify-center gap-4 mt-3">
                    <MobileEmptyState imageSrc={ASSETS.DEFAULT_STATE.CHAIR} title="还没有分组" className="py-4" />
                    <button
                        type="button"
                        onClick={handleStartFirstGrouping}
                        className="flex min-h-[46px] min-w-[144px] items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] px-6 text-[length:var(--tm-font-size-body)] font-bold text-[var(--tm-brand-primary-foreground)] [box-shadow:var(--tm-shadow-control)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-2"
                    >
                        <PlusIcon className="h-4 w-4 [stroke-width:2.5]" />
                        开始分组
                    </button>
                </div>
            )}
        </div>
    );

    const sunlitSheetProps = {
        sheetClassName: 'tm-gold-sheet',
        showHandle: false,
    } as const;
    const sunlitPrimaryActionClass = 'flex min-h-[52px] w-full items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] text-[length:var(--tm-font-size-body)] font-bold text-[var(--tm-brand-primary-foreground)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[var(--tm-bg-surface-muted)] disabled:text-[var(--tm-text-disabled)]';

    return (
        <div
            className="relative flex h-full flex-col bg-[var(--tm-page-plain-content-bg)]"
            data-color-theme="yellow"
        >
            <div
                data-header-elevated={hasOverflowAbove}
                className="tm-scroll-header-edge relative z-[45] -mt-px shrink-0 bg-[var(--tm-page-plain-header-bg)] pt-px"
            >
                <div className="class-detail-titlebar-switcher flex h-11 items-center justify-between bg-[var(--tm-page-plain-header-bg)] px-4">
                    {isClearingGroupScores ? (
                        <button
                            type="button"
                            onClick={stopClearingGroupScores}
                            aria-label="退出清空小组积分"
                            className="flex h-10 w-10 -ml-2 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <BackIcon className="h-5 w-5 text-[var(--tm-text-secondary)]" />
                        </button>
                    ) : onBack ? (
                        <button onClick={onBack} aria-label="返回班级列表" className="flex h-10 w-10 -ml-2 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)]">
                            <BackIcon className="h-5 w-5 text-[var(--tm-text-secondary)]" />
                        </button>
                    ) : (
                        <div className="w-10" aria-hidden="true" />
                    )}
                    {isClearingGroupScores ? (
                        <div className="h-11 w-40" aria-hidden="true" />
                    ) : (
                        <div className="relative grid w-40 grid-cols-2 text-center text-[15px]" role="tablist" aria-label="班级成员视图">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeView === 'student'}
                                onClick={() => handleSwitchView('student')}
                                className={`relative h-11 transition-colors [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${activeView === 'student' ? 'font-bold text-[var(--tm-text-primary)]' : 'font-medium text-[var(--tm-text-secondary)]'}`}
                            >
                                学生
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeView === 'group'}
                                onClick={() => handleSwitchView('group')}
                                className={`relative h-11 transition-colors [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${activeView === 'group' ? 'font-bold text-[var(--tm-text-primary)]' : 'font-medium text-[var(--tm-text-secondary)]'}`}
                            >
                                分组
                            </button>
                            <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute bottom-0.5 left-0 flex w-1/2 justify-center transition-transform [transition-duration:var(--tm-selection-segment-slide-duration)] [transition-timing-function:var(--tm-selection-segment-slide-easing)] motion-reduce:transition-none ${activeView === 'group' ? 'translate-x-full' : 'translate-x-0'}`}
                            >
                                <span className="h-[var(--tm-selection-underline-height)] w-[var(--tm-selection-underline-width)] rounded-full bg-[var(--tm-brand-primary)]" />
                            </span>
                        </div>
                    )}
                    <div className="w-10" aria-hidden="true" />
                </div>
                {activeView === 'student' ? renderStudentToolbar() : renderGroupToolbar()}
                {termReportStickyBarState.visible && (
                    <div className="bg-[var(--tm-page-plain-header-bg)] px-4 pb-2 pt-0.5">
                        {termReportStickyBarState.phase === 'tracking' ? (
                            <div
                                data-term-report-sticky-bar="tracking"
                                className={`flex h-8 w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact,8px)] border pl-2.5 pr-1 ${
                                    resolvedTermReportProgress.allRead
                                        ? 'border-[var(--tm-status-positive-border,#C3ECCF)] bg-[var(--tm-status-positive-soft,#F3FFF6)]'
                                        : 'border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface-soft,#F3F6FA)]'
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => onOpenTermReportTracking?.()}
                                    aria-label={`期末报告 ${resolvedTermReportProgress.readStudentCount}/${resolvedTermReportProgress.totalActiveCount} ${resolvedTermReportProgress.allRead ? '已全部查看' : '已看'}，查看明细`}
                                    className="flex h-8 min-w-0 flex-1 items-center gap-2 text-left transition-opacity active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                            resolvedTermReportProgress.allRead
                                                ? 'bg-[var(--tm-status-positive-strong,#16984A)]'
                                                : 'bg-[var(--tm-accent-sky-graphic,#2486E8)]'
                                        }`}
                                    />
                                    <span className="min-w-0 truncate text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-primary)]">
                                        期末报告{' '}
                                        <span
                                            className={`tm-numeral text-[13px] font-bold ${
                                                resolvedTermReportProgress.allRead
                                                    ? 'text-[var(--tm-status-positive-strong,#16984A)]'
                                                    : 'text-[var(--tm-brand-primary-strong,#9E5D00)]'
                                            }`}
                                        >
                                            {resolvedTermReportProgress.readStudentCount}/{resolvedTermReportProgress.totalActiveCount}
                                        </span>{' '}
                                        {resolvedTermReportProgress.allRead ? '已全部查看' : '已看'}
                                    </span>
                                    <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-brand-primary-strong,#9E5D00)]">
                                        <span>查看明细</span>
                                        <ChevronRight size={13} strokeWidth={2.2} aria-hidden="true" />
                                    </span>
                                </button>
                                {termReportStickyBarState.canDismiss && onDismissTermReportStickyBar && (
                                    <button
                                        type="button"
                                        onClick={onDismissTermReportStickyBar}
                                        aria-label="收起期末报告提醒条"
                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-tertiary)] transition-colors active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                    >
                                        <X size={14} strokeWidth={2.1} aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        ) : termReportStickyBarState.phase === 'review_and_track' ? (
                            <div
                                data-term-report-sticky-bar="review-and-track"
                                className="flex h-8 w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-notification-badge-soft-strong,rgba(224,58,58,0.20))] bg-[var(--tm-notification-badge-soft,#FFF4F2)] px-2.5"
                            >
                                <button
                                    type="button"
                                    onClick={() => (onOpenTermReportTracking ? onOpenTermReportTracking() : onReviewPendingTermReports?.(pendingTermReportStudents[0]))}
                                    aria-label={`期末报告 ${resolvedTermReportProgress.pendingCount} 人待确认，${resolvedTermReportProgress.readStudentCount}/${resolvedTermReportProgress.totalActiveCount} 已看，点击查看明细`}
                                    className="flex h-8 min-w-0 flex-1 items-center gap-2 text-left transition-opacity active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                >
                                    <span className="tm-pending-breathing-dot tm-pending-breathing-dot--sm shrink-0" aria-hidden="true" />
                                    <span className="min-w-0 truncate text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-notification-badge-text,#D13232)]">
                                        期末报告{' '}
                                        <span className="tm-numeral text-[13px] font-bold">{resolvedTermReportProgress.pendingCount}</span> 人待确认
                                        <span className="font-medium text-[var(--tm-text-secondary)]">
                                            {' '}·{' '}
                                            <span className="tm-numeral font-semibold text-[var(--tm-text-primary)]">
                                                {resolvedTermReportProgress.readStudentCount}/{resolvedTermReportProgress.totalActiveCount}
                                            </span>{' '}
                                            已看
                                        </span>
                                    </span>
                                </button>
                                <div className="flex shrink-0 items-center gap-2">
                                    {onOpenTermReportTracking && (
                                        <button
                                            type="button"
                                            onClick={onOpenTermReportTracking}
                                            className="inline-flex h-8 items-center text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-secondary)] active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            明细
                                        </button>
                                    )}
                                    {onReviewPendingTermReports && pendingTermReportStudents[0] && (
                                        <button
                                            type="button"
                                            data-term-report-pending-banner=""
                                            onClick={() => onReviewPendingTermReports(pendingTermReportStudents[0])}
                                            aria-label={`去确认待审核的 ${resolvedTermReportProgress.pendingCount} 份期末报告`}
                                            className="inline-flex h-8 items-center gap-0.5 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-notification-badge-text,#D13232)] active:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            <span>去确认</span>
                                            <ChevronRight size={13} strokeWidth={2.2} aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                data-term-report-sticky-bar="review-only"
                                data-term-report-pending-banner=""
                                onClick={() => onReviewPendingTermReports?.(pendingTermReportStudents[0])}
                                aria-label={`期末报告有${pendingTermReportStudents.length}人待确认，去确认`}
                                className="flex h-8 w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact,8px)] border border-[var(--tm-notification-badge-soft-strong,rgba(224,58,58,0.20))] bg-[var(--tm-notification-badge-soft,#FFF4F2)] px-2.5 text-left transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                            >
                                <span className="flex min-w-0 items-center gap-2">
                                    <span className="tm-pending-breathing-dot tm-pending-breathing-dot--sm shrink-0" aria-hidden="true" />
                                    <span className="truncate text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-notification-badge-text,#D13232)]">
                                        期末报告有 <span className="tm-numeral text-[13px] font-bold">{pendingTermReportStudents.length}</span> 人待确认
                                    </span>
                                </span>
                                <span className="inline-flex shrink-0 items-center gap-0.5 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-notification-badge-text,#D13232)]">
                                    <span>去确认</span>
                                    <ChevronRight size={13} strokeWidth={2.2} aria-hidden="true" />
                                </span>
                            </button>
                        )}
                    </div>
                )}
            </div>

            {activeView === 'student' ? renderStudentGrid() : renderGroupList()}

            {isClearingGroupScores && (
                <div className="tm-bottom-action-safe-area relative z-10 grid shrink-0 grid-cols-2 gap-3 border-t border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] px-4 pt-3 [box-shadow:0_-6px_18px_-14px_rgb(38_45_52_/_16%)]">
                    <button
                        type="button"
                        onClick={stopClearingGroupScores}
                        className={`${mobileSheetActionClass} inline-flex items-center justify-center bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] px-4 font-medium text-[var(--tm-text-primary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
                    >
                        取消
                    </button>
                    <button
                        type="button"
                        disabled={!clearGroupIds.length}
                        onClick={() => setShowClearScoreConfirm(true)}
                        className={`${mobileSheetActionClass} inline-flex items-center justify-center bg-[var(--tm-brand-primary)] px-4 font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] disabled:cursor-not-allowed disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] disabled:active:bg-[var(--tm-input-disabled-bg)]`}
                    >
                        清空积分{clearGroupIds.length > 0 && `（${clearGroupIds.length}组）`}
                    </button>
                </div>
            )}

            <MobileBottomSheet
                open={Boolean(moreActionTarget)}
                title="更多操作"
                contentInset="none"
                header={<MobileSunlitSheetHeader title="更多操作" onClose={() => setMoreActionTarget(null)} />}
                onClose={() => setMoreActionTarget(null)}
                {...sunlitSheetProps}
            >
                <div className="tm-gold-sheet-body space-y-1 pb-4">
                    {moreActionTarget && (
                        <button
                            type="button"
                            onClick={() => handleOpenCardDisplaySettings(moreActionTarget)}
                            className="flex min-h-[52px] w-full items-center gap-3 rounded-[var(--tm-radius-control-compact)] px-2 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)]"
                        >
                            <EyeIcon className="h-5 w-5 text-[var(--tm-action-icon-neutral)]" />
                            {moreActionTarget === 'group' ? '小组卡片展示' : '学生卡片展示'}
                        </button>
                    )}
                    {moreActionTarget === 'student' && canManageTermReportReview && onOpenTermReportTracking && (
                        <button
                            type="button"
                            onClick={() => {
                                setMoreActionTarget(null);
                                onOpenTermReportTracking();
                            }}
                            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[var(--tm-radius-control-compact)] px-2 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)]"
                        >
                            <span className="flex min-w-0 items-center gap-3">
                                <FileText className="h-5 w-5 shrink-0 text-[var(--tm-action-icon-neutral)]" />
                                <span>期末报告查看情况</span>
                            </span>
                            <span className="tm-numeral shrink-0 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                                {resolvedTermReportProgress.pendingCount > 0
                                    ? `${resolvedTermReportProgress.pendingCount}人待确认`
                                    : `${resolvedTermReportProgress.readStudentCount}/${resolvedTermReportProgress.totalActiveCount} 已看`}
                            </span>
                        </button>
                    )}
                    {moreActionTarget === 'group' && Boolean(activeGroupPlan?.groups.length) && (
                        <button
                            type="button"
                            onClick={handleStartClearingGroupScores}
                            className="flex min-h-[52px] w-full items-center gap-3 rounded-[var(--tm-radius-control-compact)] px-2 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-status-negative)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-status-negative-soft-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        >
                            <DeleteIcon className="h-5 w-5" />
                            清空小组积分
                        </button>
                    )}
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showGroupScoringRules}
                title="分组计分和清零规则"
                header={<MobileSunlitSheetHeader title="分组计分和清零规则" onClose={() => setShowGroupScoringRules(false)} />}
                onClose={() => setShowGroupScoringRules(false)}
                contentInset="none"
                {...sunlitSheetProps}
            >
                <ol className="tm-gold-sheet-body list-inside list-decimal space-y-2 pb-5 text-sm leading-6 text-[var(--tm-text-primary)]">
                    {GROUP_SCORING_RULES.map(rule => <li key={rule}>{rule}</li>)}
                </ol>
            </MobileBottomSheet>

            <MobileConfirmSheet
                shape="subtle"
                open={showClearScoreConfirm}
                title="清空所选小组积分？"
                description={`将所选 ${clearGroupIds.length} 个小组的积分清零，学生个人积分保持原值。`}
                confirmLabel="确认清空"
                tone="danger"
                header={<MobileSunlitSheetHeader title="清空所选小组积分？" onClose={() => setShowClearScoreConfirm(false)} />}
                onClose={() => setShowClearScoreConfirm(false)}
                onConfirm={() => {
                    updateGrouping(current => clearClassGroupScores(current, clearGroupIds));
                    stopClearingGroupScores();
                    setGroupingToastMessage('已清空所选小组积分');
                }}
                {...sunlitSheetProps}
            />

            <MobileBottomSheet
                open={Boolean(cardDisplayTarget)}
                title={cardDisplayTarget === 'group' ? '小组卡片展示' : '学生卡片展示'}
                contentInset="none"
                header={
                    <MobileSunlitSheetHeader
                        title={cardDisplayTarget === 'group' ? '小组卡片展示' : '学生卡片展示'}
                        onClose={() => setCardDisplayTarget(null)}
                    />
                }
                onClose={() => setCardDisplayTarget(null)}
                {...sunlitSheetProps}
            >
                <div className="tm-gold-sheet-body space-y-[var(--tm-layout-card-gap)] pb-4">
                    {cardDisplayTarget === 'student' ? (
                        <>
                            {showUnreleasedStudentCardDisplay && petSettings.enabled && (
                                <div className="flex min-h-[var(--tm-size-touch)] items-center justify-between gap-3">
                                    <span className="text-[length:var(--tm-font-size-compact)] text-[var(--tm-text-secondary)]">展示内容</span>
                                    <CompactSegmentedControl shape="subtle" value={showPets ? 'pet' : 'student-info'} items={[{ value: 'student-info', label: '学生' }, { value: 'pet', label: '宠物' }]} onChange={changeStudentView} ariaLabel="学生卡片展示内容" semantics="group" variant="settings" sizing="content" />
                                </div>
                            )}
                            {!showPets && (
                                <>
                                    <CardLevelDisplaySettings
                                        showLevel={studentCardDisplaySettings.showLevel}
                                        levelForm={savedStudentCardDisplaySettings.levelForm}
                                        allowLevelIcons={showUnreleasedStudentCardDisplay}
                                        onChange={settings => onUpdateStudentCardDisplaySettings({ ...savedStudentCardDisplaySettings, ...settings })}
                                    />
                                    <StudentIdentityDisplaySettings
                                        settings={savedStudentCardDisplaySettings}
                                        onChange={settings => onUpdateStudentCardDisplaySettings({ ...savedStudentCardDisplaySettings, ...settings })}
                                    />
                                    {showUnreleasedStudentCardDisplay && (
                                        <CardEvaluationDisplaySettings
                                            settings={studentCardDisplaySettings}
                                            onChange={settings => onUpdateStudentCardDisplaySettings({ ...savedStudentCardDisplaySettings, ...settings })}
                                        />
                                    )}
                                </>
                            )}
                        </>
                    ) : cardDisplayTarget === 'group' ? (
                        <GroupCardDisplaySettingsPanel
                            value={groupCardDisplayState}
                            onChange={patch => onUpdateGroupCardDisplaySettings(
                                updateMobileGroupCardDisplaySettings(groupCardDisplaySettings, patch),
                            )}
                        />
                    ) : null}
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showGroupPlanSheet}
                title="切换分组方案"
                contentInset="none"
                header={<MobileSunlitSheetHeader title="切换分组方案" onClose={() => setShowGroupPlanSheet(false)} />}
                onClose={() => setShowGroupPlanSheet(false)}
                {...sunlitSheetProps}
            >
                <div className="tm-gold-sheet-body pb-4">
                    <div className="space-y-2">
                        {orderedGroupPlans.map(plan => {
                            const memberCount = new Set(plan.groups.flatMap(group => group.memberIds)).size;
                            const isCurrent = plan.id === activeGroupPlan?.id;
                            const isOwned = plan.ownerName === currentTeacherName;
                            return (
                                <div
                                    key={plan.id}
                                    className={`flex min-h-[64px] items-center rounded-[var(--tm-radius-control-compact)] border transition-colors [transition-duration:var(--tm-duration-fast)] ${isCurrent ? 'border-[var(--tm-gold-sheet-option-active-border)] bg-[var(--tm-gold-sheet-option-active-bg)]' : 'border-[var(--tm-border-subtle)] bg-[var(--tm-gold-sheet-option-bg)]'}`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveGroupPlanId(plan.id);
                                            setShowGroupPlanSheet(false);
                                            setIsGroupSelectionMode(false);
                                            setGroupSelectionIds(new Set());
                                            onSelectionChange(new Set());
                                        }}
                                        aria-pressed={isCurrent}
                                        className={`flex min-h-[64px] min-w-0 flex-1 items-center gap-3 rounded-[var(--tm-radius-control-compact)] py-2.5 pl-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)] ${isOwned ? 'pr-2' : 'pr-3.5'}`}
                                    >
                                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors [transition-duration:var(--tm-duration-fast)] ${isCurrent ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]' : 'border-[var(--tm-gold-sheet-checkbox-border)] bg-[var(--tm-bg-surface)]'}`}>
                                            {isCurrent && <CheckIcon className="h-3 w-3 [stroke-width:3]" />}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">{plan.name}</span>
                                            <span className="mt-1 block truncate text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">{plan.ownerName}创建 · {plan.groups.length}个小组 · {memberCount}人</span>
                                        </span>
                                    </button>
                                    {isOwned && (
                                        <button type="button" onClick={() => handleOpenGroupPlanActions(plan)} aria-label={`管理${plan.name}`} className="mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]">
                                            <MenuIcon className="h-5 w-5" />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    <button
                        type="button"
                        onClick={groupPlans.length > 0 ? handleStartNewGrouping : handleStartFirstGrouping}
                        className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-4 text-[length:var(--tm-font-size-body)] transition-colors [transition-duration:var(--tm-duration-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-2 ${groupPlans.length > 0 ? 'bg-[var(--tm-gold-sheet-secondary-btn-bg)] font-semibold text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg)]' : 'bg-[var(--tm-brand-primary)] font-bold text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed)]'}`}
                    >
                        <PlusIcon className="h-4 w-4 [stroke-width:2.5]" />
                        {groupPlans.length > 0 ? '新建另一套分组' : '开始分组'}
                    </button>
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showNewGroupNameSheet}
                title="新建另一套分组"
                contentInset="none"
                header={<MobileSunlitSheetHeader title="新建另一套分组" onClose={handleCloseGroupingEditor} />}
                onClose={handleCloseGroupingEditor}
                footerDivider={false}
                {...sunlitSheetProps}
                footer={(
                    <button type="button" onClick={handleCreateNamedGrouping} disabled={!newGroupName.trim() || !newStudentGroupName.trim()} className={sunlitPrimaryActionClass}>选择学生</button>
                )}
            >
                <div className="tm-gold-sheet-body space-y-4 pb-2">
                    <label className="block">
                        <span className="mb-2 block text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">分组方案名称</span>
                        <input value={newGroupName} onChange={event => setNewGroupName(event.target.value)} maxLength={20} placeholder="例如：数学分组" aria-label="分组方案名称" className="h-[var(--tm-size-touch)] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-input-text)] outline-none placeholder:text-[var(--tm-input-placeholder)]" />
                    </label>
                    <label className="block">
                        <span className="mb-2 block text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">第一个小组名称</span>
                        <input value={newStudentGroupName} onChange={event => setNewStudentGroupName(event.target.value)} maxLength={20} placeholder="例如：数学1组" aria-label="第一个小组名称" className="h-[var(--tm-size-touch)] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-input-text)] outline-none placeholder:text-[var(--tm-input-placeholder)]" />
                    </label>
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={showNewStudentGroupNameSheet && addStudentGroupStep === 'name'}
                title="添加小组"
                contentInset="none"
                header={<MobileSunlitSheetHeader title="添加小组" onClose={handleCloseGroupingEditor} />}
                onClose={handleCloseGroupingEditor}
                footerDivider={false}
                {...sunlitSheetProps}
                footer={(
                    <button type="button" onClick={handleConfirmStudentGroupName} disabled={!newStudentGroupName.trim()} className={sunlitPrimaryActionClass}>选择学生</button>
                )}
            >
                <label className="tm-gold-sheet-body block pb-2">
                    <span className="mb-2 block text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">小组名称</span>
                    <input value={newStudentGroupName} onChange={event => setNewStudentGroupName(event.target.value)} maxLength={20} placeholder="例如：语文1组" aria-label="小组名称" className="h-[var(--tm-size-touch)] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-input-text)] outline-none placeholder:text-[var(--tm-input-placeholder)]" />
                </label>
            </MobileBottomSheet>

            <MobileStudentPickerSheet
                open={showNewStudentGroupNameSheet && addStudentGroupStep === 'members'}
                title="选择学生"
                onBack={handleReturnToStudentGroupName}
                onClose={handleCloseGroupingEditor}
                searchValue={draftSearchQuery}
                onSearchChange={event => setDraftSearchQuery(event.target.value)}
                sections={draftStudentSelectionSections}
                isSelected={studentId => draftActiveGroup?.memberIds.includes(studentId) ?? false}
                getSelectionDescription={student => {
                    const assignedGroup = groupEditor?.mode === 'add-group' ? activeGroupMembershipByStudentId.get(student.id) : undefined;
                    return assignedGroup ? `当前在${assignedGroup.name}` : '未分组';
                }}
                onToggle={handleToggleDraftStudent}
                auxiliary={groupEditor?.mode === 'add-group' ? (
                    <OnlyUngroupedFilter
                        checked={addGroupShowOnlyUngrouped}
                        ungroupedCount={addGroupUngroupedStudentIds?.size ?? 0}
                        onChange={setAddGroupShowOnlyUngrouped}
                    />
                ) : undefined}
                emptyImageSrc={draftSearchQuery.trim() ? ASSETS.DEFAULT_STATE.MAGNIFIER : ASSETS.DEFAULT_STATE.CHAIR}
                emptyTitle={draftSearchQuery.trim() ? '没有匹配的学生' : groupEditor?.mode === 'add-group' && addGroupShowOnlyUngrouped ? '没有未分组学生' : '暂无学生'}
                {...sunlitSheetProps}
                footer={(
                    <div className="relative">
                        <MobileActionToast message={studentSelectionMoveNotice} />
                        <button type="button" onClick={handleFinishGrouping} disabled={!draftActiveGroup?.memberIds.length} className={sunlitPrimaryActionClass}>
                            {draftActiveGroup?.memberIds.length
                                ? `完成（${draftActiveGroup.memberIds.length}人${addGroupMovedStudentCount > 0 ? `，含移动${addGroupMovedStudentCount}人` : ''}）`
                                : '完成'}
                        </button>
                    </div>
                )}
            />

            <MobileBottomSheet
                open={Boolean(groupDetailTarget) && groupDetailMode !== 'adjust'}
                title={groupDetailMode === 'settings' ? '小组设置' : (groupDetailTarget?.name || '小组详情')}
                size="tall"
                contentInset="compact"
                contentTone="plain"
                footerTone={groupDetailMode === 'view' ? 'floating' : 'glass'}
                footerDivider={false}
                onClose={handleCloseStudentGroupDetail}
                {...sunlitSheetProps}
                header={(
                    <header className="flex h-14 shrink-0 items-center px-2">
                        {groupDetailMode === 'settings' ? (
                            <>
                                <button type="button" onClick={handleBackToStudentGroupDetail} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)]" aria-label="返回小组详情">
                                    <BackIcon className="h-5 w-5" />
                                </button>
                                <h2 className="min-w-0 flex-1 truncate text-[17px] font-bold text-[var(--tm-text-primary)]">小组设置</h2>
                            </>
                        ) : (
                            <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-2">
                                <GroupAvatar
                                    avatarKey={groupDetailTarget?.avatarKey}
                                    index={Math.max(activeGroupPlan?.groups.findIndex(group => group.id === groupDetailTarget?.id) ?? 0, 0)}
                                    size="header"
                                />
                                <h2 className="min-w-0 flex-1 truncate text-[17px] font-bold text-[var(--tm-text-primary)]">{groupDetailTarget?.name}</h2>
                            </div>
                        )}
                        <div className="flex shrink-0 items-center">
                            {groupDetailMode === 'view' && isActiveGroupPlanOwnedByCurrentTeacher && (
                                <button
                                    type="button"
                                    onClick={handleStartEditStudentGroup}
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)]"
                                    aria-label="编辑小组信息"
                                >
                                    <EditIcon className="h-4 w-4 [stroke-width:1.9]" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleCloseStudentGroupDetail}
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)]"
                                aria-label="关闭小组详情"
                            >
                                <CloseIcon className="h-5 w-5" />
                            </button>
                        </div>
                    </header>
                )}
                footer={groupDetailMode === 'settings' ? (
                    <div className="space-y-1">
                        <button type="button" onClick={handleSaveStudentGroupSettings} disabled={!renameStudentGroupName.trim()} className={sunlitPrimaryActionClass}>
                            保存
                        </button>
                        {isActiveGroupPlanOwnedByCurrentTeacher && (
                            <button
                                type="button"
                                onClick={handleRequestDissolveStudentGroup}
                                className="flex min-h-[44px] w-full items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-status-negative)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-status-negative-soft)]"
                                aria-label="解散小组"
                            >
                                解散小组
                            </button>
                        )}
                    </div>
                ) : groupDetailTarget && renderGroupDetailComposer ? (
                    renderGroupDetailComposer({
                        groupId: groupDetailTarget.id,
                        groupName: groupDetailTarget.name,
                        memberIds: groupDetailTarget.memberIds,
                        onCloseDetail: handleCloseStudentGroupDetail,
                    })
                ) : undefined}
            >
                {groupDetailMode === 'view' ? (
                    <div className="min-h-full pb-3">
                        {(groupDetailMembers?.length || 0) > 0 ? (
                            <>
                                <div className="flex items-center justify-between pt-3">
                                    <span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">{groupDetailMembers?.length || 0}名学生</span>
                                    {isActiveGroupPlanOwnedByCurrentTeacher && (
                                        <button
                                            type="button"
                                            onClick={handleStartAdjustStudentGroup}
                                            className="-my-2 -mr-1 flex min-h-11 items-center px-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:opacity-70"
                                        >
                                            调整成员
                                        </button>
                                    )}
                                </div>
                                <div className="student-roster-grid grid gap-x-2.5 gap-y-3 pt-2">
                                    {groupDetailMembers?.map((student, index) => {
                                        const performance = getDisplayedStudentPerformance(student);
                                        return (
                                            <StudentRosterCard
                                                shape="subtle"
                                                key={student.id}
                                                student={student}
                                                index={index}
                                                performance={performance}
                                                levelNetScore={levelNetScoreByStudentId[student.id]}
                                                displaySettings={studentCardDisplaySettings}
                                                showSelection={false}
                                                selected={false}
                                                onClick={() => handleOpenGroupMemberStudent(student)}
                                            />
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 py-4">
                                <MobileEmptyState imageSrc={ASSETS.DEFAULT_STATE.CHAIR} title="暂无学生" className="py-2" />
                                {isActiveGroupPlanOwnedByCurrentTeacher && (
                                    <button
                                        type="button"
                                        onClick={handleStartAdjustStudentGroup}
                                        className="flex min-h-[44px] min-w-[136px] items-center justify-center gap-1.5 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] px-5 text-[length:var(--tm-font-size-body)] font-bold text-[var(--tm-brand-primary-foreground)] [box-shadow:var(--tm-shadow-control)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-brand-primary-pressed)]"
                                    >
                                        <PlusIcon className="h-4 w-4 [stroke-width:2.5]" />
                                        添加学生
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="-mx-3 min-h-full space-y-3 pb-3">
                        <section className="bg-[var(--tm-bg-surface)] px-4 py-4">
                            <label className="block">
                                <span className="mb-2 block text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">小组名称</span>
                                <input value={renameStudentGroupName} onChange={event => setRenameStudentGroupName(event.target.value)} maxLength={20} aria-label="小组名称" className="h-[var(--tm-size-touch)] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-input-text)] outline-none" />
                            </label>
                        </section>
                        <section className="bg-[var(--tm-bg-surface)] px-4 py-4">
                            <h3 className="text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">小组头像</h3>
                            <div className="mt-3 grid grid-cols-4 gap-3">
                                {studentGroupAvatarOptions.map((preset) => {
                                    const selected = preset.key === studentGroupAvatarKey;
                                    return (
                                        <MobileImageSelectionTile
                                            key={preset.key}
                                            onClick={() => setStudentGroupAvatarKey(preset.key)}
                                            selected={selected}
                                            ariaLabel={`${selected ? '已选择' : '选择'}${preset.label}小组头像`}
                                        >
                                            <img src={preset.src} alt="" className="h-full w-full object-cover" decoding="async" />
                                        </MobileImageSelectionTile>
                                    );
                                })}
                            </div>
                        </section>
                    </div>
                )}
            </MobileBottomSheet>

            <MobileStudentPickerSheet
                open={Boolean(groupDetailTarget) && groupDetailMode === 'adjust'}
                title="调整学生"
                onBack={handleBackToStudentGroupDetail}
                onClose={handleCloseStudentGroupDetail}
                searchValue={adjustStudentGroupSearchQuery}
                onSearchChange={event => setAdjustStudentGroupSearchQuery(event.target.value)}
                sections={adjustStudentSelectionSections}
                isSelected={studentId => adjustStudentGroupMemberIds.has(studentId)}
                getSelectionDescription={student => {
                    const assignedGroup = activeGroupMembershipByStudentId.get(student.id);
                    return assignedGroup ? `当前在${assignedGroup.name}` : '未分组';
                }}
                onToggle={handleToggleAdjustStudentGroupMember}
                auxiliary={(
                    <OnlyUngroupedFilter
                        checked={adjustStudentGroupShowOnlyUngrouped}
                        ungroupedCount={activeGroupUngroupedCount}
                        onChange={setAdjustStudentGroupShowOnlyUngrouped}
                    />
                )}
                emptyImageSrc={adjustStudentGroupSearchQuery.trim() ? ASSETS.DEFAULT_STATE.MAGNIFIER : ASSETS.DEFAULT_STATE.CHAIR}
                emptyTitle={adjustStudentGroupSearchQuery.trim() ? '没有匹配的学生' : adjustStudentGroupShowOnlyUngrouped ? '没有未分组学生' : '暂无学生'}
                {...sunlitSheetProps}
                footer={(
                    <div className="relative">
                        <MobileActionToast message={studentSelectionMoveNotice} />
                        <button type="button" onClick={handleSaveAdjustStudentGroup} className={sunlitPrimaryActionClass}>
                            {`保存（${adjustStudentGroupMemberIds.size}人${adjustStudentGroupMovedStudentCount > 0 ? `，含移动${adjustStudentGroupMovedStudentCount}人` : ''}）`}
                        </button>
                    </div>
                )}
            />

            <MobileBottomSheet
                open={Boolean(groupPlanActionTarget)}
                title={groupPlanActionTarget?.name || '分组管理'}
                contentInset="none"
                header={<MobileSunlitSheetHeader title={groupPlanActionTarget?.name || '分组管理'} onClose={() => setGroupPlanActionTarget(null)} />}
                onClose={() => setGroupPlanActionTarget(null)}
                {...sunlitSheetProps}
            >
                <div className="tm-gold-sheet-body space-y-1 pb-4">
                    <button type="button" onClick={handleStartRenameGroupPlan} className="flex min-h-[52px] w-full items-center gap-3 rounded-[var(--tm-radius-control-compact)] px-2 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-bg-surface-soft)]">
                        <EditIcon className="h-5 w-5 text-[var(--tm-action-icon-neutral)]" />
                        重命名
                    </button>
                    <button type="button" onClick={handleRequestDeleteGroupPlan} className="flex min-h-[52px] w-full items-center gap-3 rounded-[var(--tm-radius-control-compact)] px-2 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-status-negative)] transition-colors [transition-duration:var(--tm-duration-fast)] active:bg-[var(--tm-status-negative-soft)]">
                        <DeleteIcon className="h-5 w-5 text-[var(--tm-action-icon-danger)]" />
                        删除这套分组方案
                    </button>
                </div>
            </MobileBottomSheet>

            <MobileBottomSheet
                open={Boolean(renameGroupPlanTarget)}
                title="重命名分组"
                contentInset="none"
                header={<MobileSunlitSheetHeader title="重命名分组" onClose={() => setRenameGroupPlanTarget(null)} />}
                onClose={() => setRenameGroupPlanTarget(null)}
                footerDivider={false}
                {...sunlitSheetProps}
                footer={(
                    <button type="button" onClick={handleConfirmRenameGroupPlan} disabled={!renameGroupPlanName.trim()} className={sunlitPrimaryActionClass}>保存</button>
                )}
            >
                <label className="tm-gold-sheet-body block pb-2">
                    <span className="mb-2 block text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">分组名称</span>
                    <input value={renameGroupPlanName} onChange={event => setRenameGroupPlanName(event.target.value)} maxLength={20} aria-label="新的分组名称" className="h-[var(--tm-size-touch)] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-input-text)] outline-none" />
                </label>
            </MobileBottomSheet>

            <MobileConfirmSheet shape="subtle"
                open={Boolean(deleteGroupPlanTarget)}
                title={`删除“${deleteGroupPlanTarget?.name || ''}”？`}
                description={`其中的${deleteGroupPlanTarget?.groups.length || 0}个小组将一起删除，学生信息不会受到影响。`}
                confirmLabel="确认删除"
                tone="danger"
                header={<MobileSunlitSheetHeader title={`删除“${deleteGroupPlanTarget?.name || ''}”？`} onClose={() => setDeleteGroupPlanTarget(null)} />}
                onClose={() => setDeleteGroupPlanTarget(null)}
                onConfirm={handleConfirmDeleteGroupPlan}
                {...sunlitSheetProps}
            />

            <MobileConfirmSheet shape="subtle"
                open={Boolean(dissolveStudentGroupTarget)}
                title={`解散“${dissolveStudentGroupTarget?.name || ''}”？`}
                description={`组内${dissolveStudentGroupTarget?.memberIds.length || 0}名学生将变为未分组，学生信息不会删除。`}
                confirmLabel="确认解散"
                tone="danger"
                header={<MobileSunlitSheetHeader title={`解散“${dissolveStudentGroupTarget?.name || ''}”？`} onClose={() => setDissolveStudentGroupTargetId(null)} />}
                onClose={() => setDissolveStudentGroupTargetId(null)}
                onConfirm={handleConfirmDissolveStudentGroup}
                {...sunlitSheetProps}
            />

            <MobileConfirmSheet
                open={showPetClaim && petSettings.enabled && petSettings.claimMethod === 'teacher'}
                shape="subtle"
                title="在本班开启AI宠物"
                description="学校已开启AI宠物。AI将结合每位学生的画像、评价记录等信息，生成专属宠物。领取后，本班所有学生将获得初始蛋；从领取时起，新增评价将影响宠物的成长与进化。是否在本班使用？"
                errorMessage={petClaimError}
                cancelLabel="暂不使用"
                confirmLabel="领取初始蛋"
                header={<MobileSunlitSheetHeader title="在本班开启AI宠物" onClose={() => setShowPetClaim(false)} />}
                onClose={() => setShowPetClaim(false)}
                onConfirm={confirmPetClaim}
                {...sunlitSheetProps}
            />
            <MobileToast message={petNotice || groupingToastMessage} />

        </div>
    );
};

export default ClassDetailView;
