import React from 'react';
import {
    Award,
    BookOpen,
    Bluetooth,
    PawPrint,
    CalendarRange,
    Check,
    ChevronRight,
    ClipboardList,
    PackageCheck,
    Coins,
    FileCog,
    FileSliders,
    Laptop,
    ScanLine,
    MessageCircle,
    MessageCircleHeart,
    MonitorSmartphone,
    Network,
    Settings,
    Tag,
} from 'lucide-react';
import { ASSETS } from '../assets/images';
import { RECORD_TAGS_FEATURE_ENABLED } from '../../shared/recordTags';
import {
    AssistantEntryRow,
    MoreToolsCard,
    ReportEntryCard,
    UnifiedCoreEntryCard,
    type MenuEntry,
    type TeacherMeCoreLayoutMode,
    type TeacherMeRolePreviewMode,
} from '../components/me/TeacherMeTools';
import TeacherMeServiceCard, { type TeacherMeServiceItem } from '../components/me/TeacherMeServiceCard';
import ClassSourceTrigger, { ClassSourceIcon } from '../components/ClassSourceTrigger';
import MobileBottomSheet from '../components/ui/MobileBottomSheet';
import MobileTag from '../components/ui/MobileTag';
import type { TeacherProfile } from '../types';
import {
    getTeacherSpaceMenuPolicy,
    type TeacherManagementToolId,
    type TeacherMoreToolId,
    type TeacherServiceToolId,
    type TeacherSpaceOption,
} from '../domain/teacherSpaceAccess';
import {
    resolveTermReportMeCornerBadge,
    type TermReportLifecycleStatus,
} from '../domain/termReportParentReads';
import '../components/me/TeacherMe.css';

export type { TeacherSpaceOption } from '../domain/teacherSpaceAccess';

const getClassSourceTypeLabel = (space: TeacherSpaceOption) => (
    space.type === 'personal' ? '个人' : space.type === 'collaboration' ? '协作' : '学校'
);

interface MeViewProps {
    showUnreleasedTools?: boolean;
    coreLayoutMode?: TeacherMeCoreLayoutMode;
    rolePreviewMode?: TeacherMeRolePreviewMode;
    availableTools?: {
        managementTools: readonly TeacherManagementToolId[];
        moreTools: readonly TeacherMoreToolId[];
        serviceTools?: readonly TeacherServiceToolId[];
    };
    teacherProfile: TeacherProfile;
    currentSpace: TeacherSpaceOption;
    canSwitchSpace?: boolean;
    isSpaceSheetOpen: boolean;
    onNavigateToFiles?: () => void;
    onEditTeacherProfile: () => void;
    onOpenTermGenerateModal?: () => void;
    termReportLifecycleStatus?: TermReportLifecycleStatus;
    termReportApplyEnabled?: boolean;
    termReportApplied?: boolean;
    onViewLeaderReport?: () => void;
    onOpenMoralEducationCockpit?: () => void;
    onOpenWeeklyDutySchedule?: () => void;
    onOpenParentRecordingSettings?: () => void;
    onOpenParentEvaluationVisibility?: () => void;
    onOpenRecordTagManagement?: () => void;
    onOpenClassPetSettings?: () => void;
    onOpenMedalSettings?: () => void;
    onOpenHomeworkBatchImport?: () => void;
    onOpenSettings: () => void;
    onOpenSubjectManagement?: () => void;
    onOpenDepartmentManagement?: () => void;
    onOpenCoinIssuance?: () => void;
    onOpenVendingExchange?: () => void;
    onOpenSuggestionFeedback?: () => void;
    onOpenPcPortal?: () => void;
    onOpenBluetoothDevices?: () => void;
    onOpenQuestionnaire?: () => void;
    pendingCollectionCount: number;
    onOpenAssignedCollections?: () => void;
    onOpenArchiveDesign?: () => void;
    onOpenReportManagement?: () => void;
    onOpenAiHeadteacherAssistant?: () => void;
    onOpenAiPrincipalAssistant?: () => void;
    onToggleSpaceSheet: () => void;
}

export const ClassSourceSheet: React.FC<{
    currentSpace: TeacherSpaceOption;
    spaceOptions: TeacherSpaceOption[];
    onClose: () => void;
    onSelectSpace: (spaceId: string) => void;
}> = ({ currentSpace, spaceOptions, onClose, onSelectSpace }) => (
    <MobileBottomSheet open title="切换班级来源" onClose={onClose} contentTone="plain">
        <div className="space-y-[var(--tm-layout-card-gap)] py-[var(--tm-space-3)]">
            {spaceOptions.map(space => {
                const isActive = space.id === currentSpace.id;
                const sourceTypeLabel = getClassSourceTypeLabel(space);
                const versionLabel = space.type === 'school' ? '学校版' : '个人版';
                return (
                    <button
                        key={space.id}
                        type="button"
                        aria-pressed={isActive}
                        aria-label={`${isActive ? '当前' : '切换至'}${space.title}，${versionLabel}，${sourceTypeLabel}`}
                        onClick={() => {
                            onClose();
                            onSelectSpace(space.id);
                        }}
                        className="flex min-h-[72px] w-full items-center justify-between rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-4 py-3 text-left shadow-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center text-[var(--tm-text-secondary)]">
                                <ClassSourceIcon type={space.type} className="h-5 w-5" />
                            </span>
                            <span className="min-w-0 flex-1 space-y-1">
                                <span className="block truncate text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-text-primary)]">{space.title}</span>
                                <span className="flex flex-wrap items-center gap-1.5">
                                    <MobileTag tone="brand">{versionLabel}</MobileTag>
                                </span>
                            </span>
                        </span>
                        <span className="ml-3 flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
                            {isActive && <Check className="h-5 w-5 text-[var(--tm-brand-primary-strong)]" strokeWidth={2.5} />}
                        </span>
                    </button>
                );
            })}
        </div>
    </MobileBottomSheet>
);

const MeView: React.FC<MeViewProps> = ({
    showUnreleasedTools = false,
    coreLayoutMode = 'split',
    rolePreviewMode = 'account',
    availableTools,
    teacherProfile,
    currentSpace,
    canSwitchSpace = true,
    isSpaceSheetOpen,
    onEditTeacherProfile,
    onOpenTermGenerateModal,
    termReportLifecycleStatus,
    termReportApplyEnabled = false,
    termReportApplied = false,
    onViewLeaderReport,
    onOpenMoralEducationCockpit,
    onOpenWeeklyDutySchedule,
    onOpenParentRecordingSettings,
    onOpenParentEvaluationVisibility,
    onOpenRecordTagManagement,
    onOpenClassPetSettings,
    onOpenMedalSettings,
    onOpenHomeworkBatchImport,
    onOpenSettings,
    onOpenSubjectManagement,
    onOpenDepartmentManagement,
    onOpenCoinIssuance,
    onOpenVendingExchange,
    onOpenSuggestionFeedback,
    onOpenPcPortal,
    onOpenBluetoothDevices,
    onOpenQuestionnaire,
    pendingCollectionCount,
    onOpenAssignedCollections,
    onOpenArchiveDesign,
    onOpenReportManagement,
    onOpenAiHeadteacherAssistant,
    onOpenAiPrincipalAssistant,
    onToggleSpaceSheet,
}) => {
    const menuPolicy = getTeacherSpaceMenuPolicy(currentSpace);
    const allowedManagementTools = new Set(menuPolicy.managementTools.filter(id => !availableTools || availableTools.managementTools.includes(id)));
    const allowedMoreTools = new Set(menuPolicy.moreTools.filter(id => !availableTools || availableTools.moreTools.includes(id)));
    const allowedServiceTools = new Set(
        menuPolicy.serviceTools.filter(id => !availableTools || (availableTools.serviceTools ?? []).includes(id)),
    );
    // 设备是 App 本机能力，由版本开放，不依赖学校管理工具权限。
    if (availableTools?.moreTools.includes('bluetoothDevices') && onOpenBluetoothDevices) allowedMoreTools.add('bluetoothDevices');

    const ROLE_PREVIEW_MANAGEMENT_TOOLS: Record<Exclude<TeacherMeRolePreviewMode, 'account'>, readonly TeacherManagementToolId[]> = {
        'leader-both': ['headteacherAssistant', 'principalAssistant', 'schoolReport', 'moralEducationCockpit', 'termReport'],
        'leader-student': ['headteacherAssistant', 'principalAssistant', 'schoolReport', 'termReport'],
        'leader-class': ['headteacherAssistant', 'principalAssistant', 'moralEducationCockpit'],
        headteacher: ['headteacherAssistant'],
        'subject-teacher': [],
    };
    const effectiveManagementTools = rolePreviewMode === 'account'
        ? allowedManagementTools
        : new Set<TeacherManagementToolId>(ROLE_PREVIEW_MANAGEMENT_TOOLS[rolePreviewMode]);

    const allAssistantTools: MenuEntry<TeacherManagementToolId>[] = [
        {
            id: 'headteacherAssistant',
            title: '班主任助理',
            imageSrc: ASSETS.MANAGEMENT.AI_HEADTEACHER_ASSISTANT,
            imageAlt: '班主任助理图标',
            tone: 'headteacher',
            onClick: onOpenAiHeadteacherAssistant,
        },
        {
            id: 'principalAssistant',
            title: '校长助理',
            imageSrc: ASSETS.MANAGEMENT.AI_PRINCIPAL_ASSISTANT,
            imageAlt: '校长助理图标',
            tone: 'principal',
            onClick: onOpenAiPrincipalAssistant,
        },
    ];
    const assistantTools = allAssistantTools.filter(item => (
        effectiveManagementTools.has(item.id)
        && Boolean(item.onClick)
    ));

    const allReportTools: MenuEntry<TeacherManagementToolId>[] = [
        {
            id: 'schoolReport',
            title: '学生评价报表',
            subtitle: '全校与各年级学生成长评价总览',
            shortLabel: '学评报表',
            imageSrc: ASSETS.MANAGEMENT.ME_STUDENT_REPORT_GLASS,
            imageAlt: '学生评价报表图标',
            tone: 'sky',
            onClick: onViewLeaderReport,
        },
        {
            id: 'moralEducationCockpit',
            title: '班级评价报表',
            subtitle: '全校班级常规考核与年级对比',
            shortLabel: '班评报表',
            imageSrc: ASSETS.MANAGEMENT.ME_CLASS_REPORT_GLASS,
            imageAlt: '班级评价报表图标',
            tone: 'gold',
            onClick: onOpenMoralEducationCockpit,
        },
        {
            id: 'termReport',
            title: '期末报告',
            subtitle: '学期综合成长报告生成与申请',
            shortLabel: '期末报告',
            imageSrc: ASSETS.MANAGEMENT.ME_TERM_REPORT_GLASS,
            imageAlt: '期末报告图标',
            tone: 'apricot',
            ...(() => {
                const badge = resolveTermReportMeCornerBadge({
                    lifecycleStatus: termReportLifecycleStatus,
                    termReportApplyEnabled,
                    termReportApplied,
                });
                return {
                    cornerBadgeText: badge.text,
                    cornerBadgeTone: badge.tone,
                };
            })(),
            onClick: onOpenTermGenerateModal,
        },
    ];
    const reportTools = allReportTools.filter(item => (
        effectiveManagementTools.has(item.id)
        && Boolean(item.onClick)
    ));
    const regularReportTools = reportTools.filter(item => item.id !== 'termReport');
    const termReportTools = reportTools.filter(item => item.id === 'termReport');

    const allMoreTools: MenuEntry<TeacherMoreToolId>[] = [
        {
            id: 'bluetoothDevices',
            title: '蓝牙设备',
            shortLabel: '蓝牙设备',
            icon: Bluetooth,
            onClick: onOpenBluetoothDevices,
        },
        {
            id: 'coinIssuance',
            title: '成长币发放',
            shortLabel: '成长币',
            icon: Coins,
            onClick: onOpenCoinIssuance,
        },
        {
            id: 'vendingExchange',
            title: '货柜管理',
            shortLabel: '货柜管理',
            icon: PackageCheck,
            onClick: onOpenVendingExchange,
        },
        {
            id: 'weeklyDutySchedule',
            title: '值周安排',
            shortLabel: '值周安排',
            icon: CalendarRange,
            onClick: onOpenWeeklyDutySchedule,
        },
        {
            id: 'questionnaire',
            title: '问卷采集',
            shortLabel: '问卷采集',
            icon: ClipboardList,
            onClick: onOpenQuestionnaire,
        },
        {
            id: 'medalSettings',
            title: '奖章设置',
            shortLabel: '奖章设置',
            icon: Award,
            onClick: onOpenMedalSettings,
        },
        {
            id: 'homeworkBatchImport',
            title: '作业录入',
            shortLabel: '作业录入',
            icon: ScanLine,
            onClick: onOpenHomeworkBatchImport,
        },
        {
            id: 'parentRecordingSettings',
            title: '家长记录设置',
            shortLabel: '家长记录',
            icon: MessageCircleHeart,
            onClick: onOpenParentRecordingSettings,
        },
        {
            id: 'parentEvaluationVisibility',
            title: '家长端展示',
            shortLabel: '家长展示',
            icon: MonitorSmartphone,
            onClick: onOpenParentEvaluationVisibility,
        },
        {
            id: 'recordTagManagement',
            title: '记录标签',
            shortLabel: '记录标签',
            icon: Tag,
            onClick: RECORD_TAGS_FEATURE_ENABLED ? onOpenRecordTagManagement : undefined,
        },
        {
            id: 'archiveDesign',
            title: '档案设计',
            shortLabel: '档案设计',
            icon: FileCog,
            onClick: onOpenArchiveDesign,
        },
        {
            id: 'subjectManagement',
            title: '科目管理',
            shortLabel: '科目管理',
            icon: BookOpen,
            onClick: onOpenSubjectManagement,
        },
        {
            id: 'departmentManagement',
            title: '部门管理',
            shortLabel: '部门管理',
            icon: Network,
            onClick: onOpenDepartmentManagement,
        },
        {
            id: 'classPetSettings',
            title: 'AI宠物',
            shortLabel: 'AI宠物',
            icon: PawPrint,
            onClick: onOpenClassPetSettings,
        },
        {
            id: 'reportManagement',
            title: '报告配置',
            shortLabel: '报告配置',
            icon: FileSliders,
            onClick: onOpenReportManagement,
        },
    ];
    const moreTools = rolePreviewMode === 'headteacher' || rolePreviewMode === 'subject-teacher'
        ? []
        : allMoreTools.filter(item => allowedMoreTools.has(item.id) && Boolean(item.onClick)
            && (showUnreleasedTools || !['homeworkBatchImport', 'classPetSettings', 'reportManagement'].includes(item.id)));

    const allServiceTools: TeacherMeServiceItem[] = [
        {
            id: 'pcPortal',
            title: '电脑端',
            ariaLabel: '电脑端后台',
            tone: 'neutral',
            icon: Laptop,
            onClick: onOpenPcPortal,
        },
        {
            id: 'suggestionFeedback',
            title: '建议反馈',
            tone: 'neutral',
            icon: MessageCircle,
            onClick: onOpenSuggestionFeedback,
        },
    ];
    const serviceTools: TeacherMeServiceItem[] = [
        ...allServiceTools.filter(item => allowedServiceTools.has(item.id as TeacherServiceToolId) && Boolean(item.onClick)),
        {
            id: 'settings',
            title: '设置',
            ariaLabel: '设置',
            tone: 'neutral',
            icon: Settings,
            onClick: onOpenSettings,
        },
    ];

    const teacherName = teacherProfile.name || '刘飞';
    const classSourceName = currentSpace.title || '成都市未来实验小学';

    return (
        <div className="relative overflow-hidden bg-transparent font-sans text-[var(--tm-text-primary)]">
            {/* 顶部开放式身份区：严格避让微信右上角胶囊，头像/姓名/学校紧凑对齐，编辑按钮右侧对齐 */}
            <div className="relative px-4 pt-[max(20px,calc(var(--mini-program-title-bar-height,44px)+6px))] pb-5">
                <div className="relative z-10 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onEditTeacherProfile}
                        className="relative h-[56px] w-[56px] shrink-0 overflow-hidden rounded-full bg-white/60 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                        aria-label="编辑教师信息"
                    >
                        <img
                            src={teacherProfile.avatar}
                            alt={`${teacherName}头像`}
                            className="h-full w-full object-cover object-center"
                        />
                    </button>

                    <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                        <div className="flex min-w-0 items-center">
                            <button
                                type="button"
                                onClick={onEditTeacherProfile}
                                className="inline-flex min-w-0 items-center text-left [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] rounded-[var(--tm-radius-control)]"
                                aria-label="编辑姓名"
                            >
                                <h2 className="truncate text-[20px] font-bold leading-[26px] tracking-tight text-[var(--tm-text-primary)]">
                                    {teacherName}
                                </h2>
                            </button>
                        </div>

                        <div className="flex items-center">
                            <ClassSourceTrigger
                                name={classSourceName}
                                type={currentSpace.type}
                                onClick={onToggleSpaceSheet}
                                expanded={isSpaceSheetOpen}
                                variant="inline"
                                canSwitch={canSwitchSpace}
                            />
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onEditTeacherProfile}
                        className="inline-flex min-h-11 shrink-0 items-center justify-end gap-0.5 pl-2 pr-0 text-[12px] font-medium text-[var(--tm-brand-primary-strong)] opacity-85 [-webkit-tap-highlight-color:transparent] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] rounded-[var(--tm-radius-control)]"
                        aria-label="编辑个人资料"
                    >
                        <span>编辑</span>
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden="true" />
                    </button>
                </div>
            </div>

            <div className="relative z-10 space-y-[var(--tm-layout-card-gap)] px-4">
                {pendingCollectionCount > 0 && (
                    <button
                        type="button"
                        onClick={onOpenAssignedCollections}
                        className="tm-me-todo-bar tm-me-frosted-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
                    >
                        <span className="tm-me-todo-icon" aria-hidden="true">
                            <ClipboardList className="h-[15px] w-[15px]" strokeWidth={2} />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-[var(--tm-text-primary)]">
                            待填写采集
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                            <span className="tm-numeral flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--tm-status-negative)] px-1.5 text-[11px] font-bold text-white">
                                {pendingCollectionCount}
                            </span>
                            <ChevronRight className="h-4 w-4 text-[var(--tm-text-disabled)]" aria-hidden="true" />
                        </span>
                    </button>
                )}

                {coreLayoutMode === 'unified' ? (
                    <UnifiedCoreEntryCard
                        primaryItems={[...assistantTools, ...regularReportTools]}
                        secondaryItems={termReportTools}
                    />
                ) : coreLayoutMode === 'adaptive' ? (
                    <>
                        <AssistantEntryRow items={assistantTools} adaptive />
                        <ReportEntryCard items={reportTools} adaptive />
                    </>
                ) : (
                    <>
                        <AssistantEntryRow items={assistantTools} />
                        <ReportEntryCard items={reportTools} />
                    </>
                )}
                <MoreToolsCard title="更多工具" items={moreTools} />
                <TeacherMeServiceCard items={serviceTools} />
            </div>
        </div>
    );
};

export default MeView;
