import { CURRENT_STUDENT_TERM, STUDENT_TERM_OPTIONS, TERM_REPORT_STATS_TERM_OPTIONS } from './domain/studentTerms';
import {
    buildTermReportStudentSwitcherState,
    DEFAULT_TERM_REPORT_GENERATED_AT,
    getDefaultStudentReportVisibility,
    isTermReportPendingConfirmation,
    pickNextTermReportReviewStudent,
    TERM_REPORT_ID,
} from './domain/studentReportVisibility';
import {
    formatMonthlyReportTitle,
    formatStudentReportDisplayTitle,
} from './domain/studentReportNaming';
import {
    loadStudentReportVisibility,
    notifyStudentReportVisibilityListeners,
    saveStudentReportVisibility,
    subscribeStudentReportVisibility,
} from './services/studentReportVisibilityStore';
import {
    buildTermReportIdForTerm,
    isWithinTermReportTrackingWindow,
    summarizeSchoolTermReportOverview,
} from './domain/termReportParentReads';
import {
    ensureDemoClassTermReportShowcaseBatch,
    ensureDemoTermReportTrackingAllTabsPopulated,
    loadClassTermReportProgressForTerm,
    loadTermReportStickyDismissed,
    saveTermReportStickyDismissed,
    subscribeTermReportParentReads,
} from './services/termReportParentReadStore';
import { readParentBehaviorRecords } from '../shared/parentBehaviorRecords';
import { parentRecordingSchoolId } from '../shared/parentRecordingSettings';
import ParentRecordingSettingsView from './views/ParentRecordingSettingsView';
import { DEFAULT_TEACHER_PROFILE, INITIAL_TEACHER_PROFILES_BY_SPACE, TEACHER_PROFILE_SUBJECTS, TEACHER_PROFILE_DEPARTMENTS } from './data/teacherProfile';
import { TEACHER_SPACE_OPTIONS } from './data/teacherSpaces';
import { getClassDirectoryWithKindergartenPreview, KINDERGARTEN_DEMO_CLASS } from './data/kindergartenDemo';
import { useTeacherRecordAnalysis } from './hooks/useTeacherRecordAnalysis';
import { updateClassPetEvaluation } from '../shared/classPetRoster';
import { canManageSchoolMedals, getTeacherSpaceMenuPolicy } from './domain/teacherSpaceAccess';
import { canIssueSchoolMedals, getManuallyIssuableMedals, getSchoolMedalCatalog } from './domain/schoolMedals';
import { deleteSchoolCustomMedal, issueSchoolMedals, readSchoolMedalSettings, readSchoolStudentMedalTerms, saveSchoolCustomMedal, subscribeToSchoolMedalSettings } from './data/schoolMedalStore';
import SchoolMedalSettingsView from './views/SchoolMedalSettingsView';
import ClassPetSettingsView from './views/ClassPetSettingsView';
import type { ClassReportCoverageTagPreviewMode, ClassReportOutlineItem } from '../shared/classReportOutline';
import { GrowthCoinScope } from '../components/GrowthCoinBranding';
import React, { lazy, Suspense, useMemo, useState, useRef, useEffect, useCallback, useSyncExternalStore } from 'react';
import Header from './components/Header';
import DashboardView from './views/DashboardView';
import ClassListView from './views/ClassListView';
import TeacherClassDirectoryView from './views/TeacherClassDirectoryView';
import { teacherAppFeatures, resolveTeacherAppRecordScopes, type TeacherAppEdition } from './config/teacherAppFeatures';
import { useAirecDemoDevice } from './hooks/useAirecDemoDevice';
import MobileToast from './components/ui/MobileToast';
import AirecDevicesView from './views/AirecDevicesView';
import AirecAddDeviceView from './views/AirecAddDeviceView';
import StudentTeamDetailView from './views/student-team/StudentTeamDetailView';
import StudentTeamInfoView from './views/student-team/StudentTeamInfoView';
import type { StudentTeamEditorValue, StudentTeamSearchResult } from './views/student-team/StudentTeamEditorView';
import ClassInfoView, { type ClassInfoRole } from './views/ClassInfoView';
import ClassDetailView, { type ClassGroupLocation } from './views/ClassDetailView';
import AddStudentView, { type AddStudentDraft } from './views/AddStudentView';
import RecordInputView from './views/RecordInputView';
import ClassRecordLogView, { INITIAL_LOGS, type TeacherRecordLog, type TeacherRecordSubmission } from './views/ClassRecordLogView';
import { getEventTotalScore, getRecordEvents, getRecordEventStudents, type RecordTarget } from './domain/teacherRecordLogModel';
import { countsTowardsGroupScore, createDemoGroupPerformanceSummary, summarizeGroupPerformance } from './domain/groupPerformance';
import { getClassGroupingStorageKey, readClassGrouping, useClassGrouping } from '../shared/classGroupingStore';
import { LIST_DEMO_LOAD_MS } from '../shared/classListLoadingPreview';
import MeView, { ClassSourceSheet, type TeacherSpaceOption } from './views/MeView';
import type { TeacherMeCoreLayoutMode, TeacherMeRolePreviewMode } from './components/me/TeacherMeTools';
import PcPortalSheet from './components/me/PcPortalSheet';
import WeeklyDutyScheduleView from './views/WeeklyDutyScheduleView';
import MyFilesView from './views/MyFilesView';
import ClassLeaderboardView from './views/ClassLeaderboardView';
import EvaluationRecordsLogView from './views/EvaluationRecordsLogView';
import MoralEducationCockpitView from './views/MoralEducationCockpitView';
import RewardVerificationView from './views/reward-verification/RewardVerificationView';
import ClassExchangeRecordsDemoView from './views/class-exchange-records/ClassExchangeRecordsDemoView';
import VendingExchangeDemoView from './views/vending-exchange/VendingExchangeDemoView';
import MedalIssuanceView from './views/MedalIssuanceView';
import FaceUpdateView from './views/face-update/FaceUpdateView';
import { applyFaceAvatars, seedClassFaceLibrary, useStudentFaceLibrary } from './domain/studentFaceLibrary';
import { BankPasswordView } from './views/bank-password/BankPasswordView';
import HomeworkEntryView from './views/HomeworkEntryView';
import HomeworkBatchImportView from './views/HomeworkBatchImportView';
import StudentBatchEditView from './views/StudentBatchEditView';
import TeacherProfileEditView from './views/TeacherProfileEditView';
import TeacherProfileSetupView from './views/TeacherProfileSetupView';
import StudentBasicEditView from './views/StudentBasicEditView';
import StudentCollectionRecordDetailView from './views/student-collection/StudentCollectionRecordDetailView';
import StudentBodyMeasurementsView from './views/student-growth/StudentBodyMeasurementsView';
import { getStudentEvaluationIndicatorScores, type StudentEvaluationRecord } from './views/student-evaluation/types';
import TeacherLoginView from './views/TeacherLoginView';
import type { TeacherLoginAccount, TeacherLoginSession } from './domain/teacherLoginAccess';
import { groupCardDisplayPreferenceKey, readGroupCardDisplayPreference, saveGroupCardDisplayPreference } from './services/groupCardDisplayPreferenceStore';
import { RECENT_TEACHER_LOGIN_PHONE, resolveDemoTeacherSwitch, type DemoTeacherSwitchHandler, type TeacherSupportDialogPreview } from './data/teacherLoginAccounts';
import { getAvailableRecentTeacherLogins, getRecentTeacherLoginDestination, readRecentTeacherLogins, RECENT_TEACHER_LOGINS_STORAGE_KEY, rememberRecentTeacherLogin, rememberRecentTeacherLoginSpace, type RecentTeacherLogin } from './data/recentTeacherLogins';
import { findDemoTeacherAccount } from '../shared/demoTeacherAccounts';
import { getVerifiedDemoTeacherSupportMode, hasDemoTeacherSupportAccess, subscribeToDemoTeacherSupportAccess } from '../shared/demoTeacherSupportAccess';
import AiHeadteacherAssistantV2View from './views/AiHeadteacherAssistantV2View';
import WeeklyActionAdviceView from './views/WeeklyActionAdviceView';
import WeeklyActionAdviceHistoryView from './views/WeeklyActionAdviceHistoryView';
import TeacherEvaluationReviewView from './views/TeacherEvaluationReviewView';
import TeacherEvaluationReviewHistoryView from './views/TeacherEvaluationReviewHistoryView';
import AiPrincipalAssistantView from './views/AiPrincipalAssistantView';
import RecordTagManagementView from './views/RecordTagManagementView';
import { useSchoolRecordTagConfig } from './hooks/useSchoolRecordTagConfig';
import { RECORD_TAGS_FEATURE_ENABLED } from '../shared/recordTags';
import type { ClassReportEvaluationRecord } from './domain/classReportEvaluationRecords';
import type { SharedEvaluationRecordsPagePayload } from './views/SharedEvaluationRecordsPageView';
import PrincipalPeriodicReportView from './views/PrincipalPeriodicReportView';
import PrincipalReportHistoryView from './views/PrincipalReportHistoryView';
import PrincipalTermReportView from './views/PrincipalTermReportView';
import TermReportApplySheet, { type PersonalTermReportEligibility } from './components/term-report/TermReportApplySheet';
import TermReportNotReadySheet from './components/term-report/TermReportNotReadySheet';
import TermReportTrackingView from './views/TermReportTrackingView';
import SchoolTermReportOverviewView from './views/SchoolTermReportOverviewView';
import { createOperationsTodos } from '../components/operations-pc/operationsTodos';
import { readTermReportConfig } from '../shared/termReportConfig';
import {
    appendTermReportApplicationToStore,
    CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT,
    CLASS_TERM_REPORT_PREVIEW_STATE_EVENT,
    findTermReportApplication,
    OPERATIONS_TODOS_EVENT,
    readTermReportApplyEnabled,
    removeTermReportApplicationFromStore,
    resolveTermReportLifecycleStatus,
    saveTermReportApplyEnabled,
    SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT,
    SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT,
    subscribeTermReportApplyEnabled,
    TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT,
    TERM_REPORT_EDITION_PREVIEW_STATE_EVENT,
    TERM_REPORT_ME_PREVIEW_COMMAND_EVENT,
    TERM_REPORT_ME_PREVIEW_STATE_EVENT,
    TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT,
    TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT,
    upsertTermReportApplicationStatusInStore,
    type ClassTermReportPreviewMode,
    type PersonalRecordThresholdMode,
    type SchoolTermReportStatsPreviewMode,
    type TermReportEditionPreviewMode,
    type TermReportMePreviewStatus,
    type TermReportTrackingPreviewMode,
} from '../shared/termReportApplicationStore';
import {
    CoinIssuanceView,
    DeleteConfirmSheet,
    DepartmentManagementView,
    MineSettingsView,
    SubjectManagementView,
    SuggestionFeedbackView,
    TextEditSheet,
    type SchoolDepartmentItem,
    type SchoolSubjectItem,
} from './views/MeFeatureViews';
import ParentEvaluationVisibilityManagementView from './views/ParentEvaluationVisibilityManagementView';
import { useHoldToTalk } from './hooks/useHoldToTalk';
import { createVoicePressSession } from './hooks/voicePressSession';
import { useTeacherRecordPhotos } from './hooks/useTeacherRecordPhotos';
import TeacherMobileScreenBackground from './components/TeacherMobileScreenBackground';
import TeacherBottomNavigation, { type TeacherBottomTab } from './components/TeacherBottomNavigation';
import TeacherRecordInputBar from './components/TeacherRecordInputBar';
import { DraftMobileInputComposer } from './components/ui/MobileInputComposer';
import MobilePhotoCapture from './components/ui/MobilePhotoCapture';
import MobileGradePickerSheet from './components/ui/MobileGradePickerSheet';
import MobileConfirmSheet from './components/ui/MobileConfirmSheet';
import { recordHomePageVariables, teacherBrandCssVariables } from './styles/teacherMobileTokens';
import {
    defaultTeacherGradientPreview,
    type TeacherGradientPreviewConfig,
} from './styles/teacherGradientPreview';
import { DeviceWrapper } from '../components/DeviceWrapper';
import PhoneMockup, { type DevicePreviewBounds } from '../components/PhoneMockup';
import { ASSETS } from './assets/images';
import {
    PlusIcon, FileIcon, CloseIcon, ChevronDownIcon, AlertCircleIcon,
    CheckCircleIcon
} from './components/Icons';

import {
    HomeIcon as Home, UserIcon as User, ActivityIcon as Activity, CameraIcon as Camera, VolumeIcon as Volume,
    PlusIcon as Plus, FileIcon as File, CloseIcon as Close, ChevronDownIcon as ChevronDown, AlertCircleIcon as AlertCircle,
    CheckCircleIcon as CheckCircle
} from './components/Icons';

import {
    HomeIcon as HomeLucide, UserIcon as UserLucide, ActivityIcon as ActivityLucide, CameraIcon as CameraLucide, VolumeIcon as VolumeLucide,
    AlertCircleIcon as AlertCircleLucide, BarChartIcon as BarChartLucide, CheckIcon as CheckLucide,
    SearchIcon as SearchLucide, ClockIcon as ClockLucide, MapPinIcon as MapPinLucide, LogOutIcon as LogOutLucide,
    BellIcon as BellLucide, ActivityIcon as ActivityBaseLucide, Camera as CameraLucideComponent, History as HistoryLucide, ChevronLeft as ChevronLeftLucide, ShieldCheck as ShieldCheckLucide,
    Smartphone as SmartphoneLucide, FileText as FileTextLucide, BookOpen as BookOpenLucide, User as UserLucideComponent, MoreHorizontal as MoreHorizontalLucide, Activity as ActivityComponent
} from 'lucide-react';

import TeacherCampaignModal from './components/TeacherCampaignModal';
import {
    getNextTeacherCampaign,
    readTeacherCampaigns,
    recordTeacherCampaignEvent,
    TEACHER_CAMPAIGNS_UPDATED_EVENT,
    type TeacherCampaign,
} from './data/teacherCampaigns';
import { preloadCampaignImage } from './utils/preloadCampaignImage';
import {
    applyCoinLedgerPatch,
    createCoinLedgerEntry,
    EMPTY_COIN_LEDGER_PATCH,
    expandCoinLedgerForStudent,
    expandCoinLedgerRefundsForStudent,
    formatCoinLedgerTimeValue,
    getCoinLedgerAssetChange,
    isCoinLedgerEntryRevocable,
    recordCoinLedgerEntry,
    revokeCoinLedgerEntry,
    type CampusCoinLedgerEntry,
    type CampusCoinLedgerShare,
} from './domain/campusCoinLedger';
import { createDemoCoinLedger } from './data/campusCoinLedger';
import { parseDemoCoinAccountSnapshot, readDemoCoinAccountSnapshot, subscribeToDemoCoinAccount, updateDemoCoinAccount, type DemoCoinAccountState } from './data/demoCoinAccountStore';

import './styles/navigation.css';

const TEACHER_CAMPAIGN_MIN_DELAY_MS = 600;

import {
    MOCK_CLASSES,
    MOCK_STUDENTS_CLASS_1,
    MOCK_SCORES,
    MOCK_SUBJECTS,
    MOCK_GROWTH_REPORTS,
    MOCK_PE_REPORT_DETAILS,
    DEFAULT_COIN_ISSUANCE_CONFIG,
    GET_MOCK_STUDENTS_FOR_CLASS,
    GET_MOCK_CAMPUS_COIN_DETAIL,
    MOCK_BEHAVIOR_RECORDS,
    MOCK_MULTI_INDICATOR_STUDENT_EVALUATION,
} from './constants';
import { ClassInfo, Student, TeacherDepartment, TeacherProfile, type CoinIssuanceConfig, type GroupCardDisplaySettings, type GroupPlan, type SchoolStudentTeam, type StudentCardDisplaySettings, type StudentTeamLabel } from './types';
import { createClassStudentAvatarPicker } from './assets/studentAvatarCatalog';
import { applyVendingCorrection, getVendingCorrectionBalanceChange, getVendingCorrectionPreview, getVendingExchangeCoinFlows, normalizeCoinBalance, type VendingExchangeActions, type VendingExchangeRecord } from './domain/vendingExchange';
import {
    QUESTIONNAIRE_STORE_EVENT,
    getCompletedStudentCollectionHistory,
    getPendingAssignedStudentCollections,
    readQuestionnaires,
    type StudentCollectionHistoryItem,
} from '../shared/questionnaireStore';
import {
    STUDENT_GROWTH_STORE_EVENT,
    ensureStudentGrowthProfile,
} from '../shared/studentGrowthStore';
import { getCurrentStudentArchives, readArchiveWorkspace } from '../shared/studentArchiveStore';
import {
    readParentEvaluationVisibility,
    writeParentEvaluationVisibility,
    readSchoolParentEvaluationVisibility,
    writeSchoolParentEvaluationVisibility,
} from '../shared/parentEvaluationVisibility';
import {
    CURRENT_WEEKLY_ACTION_ADVICE,
    WEEKLY_ACTION_ADVICE_CURRENT_BY_CLASS,
} from './data/weeklyActionAdvice';
import {
    CURRENT_TEACHER_EVALUATION_REVIEW,
    TEACHER_EVALUATION_REVIEW_CURRENT_BY_CLASS,
} from './data/teacherEvaluationReview';
import { CURRENT_PRINCIPAL_TERM } from './data/principalTermReport';
import { canManagePersonalClasses, canTeacherSpaceRecordClass, getHeadteacherAssistantScopes, getTeacherClassDisplayName, getTeacherSchoolGradeOptions, resolveHeadteacherAssistantScopes } from './domain/teacherSpaceAccess';
import {
    getHeadteacherAssistantScopePreviewMode,
    type HeadteacherAssistantScopePreviewMode,
} from '../shared/headteacherAssistantScopePreview';
import { useReportGenerationTask } from './hooks/useReportGenerationTask';
import {
    applyStudentPerformanceEvent,
    createDemoStudentLevelEvaluationRecords,
    createDemoStudentPerformanceSummary,
    getStudentLevelNetScore,
    summarizeStudentPerformance,
} from './domain/studentPerformance';
import {
    buildRosterVersion,
    getCurrentRosterVersions,
    getHomeworkConflict,
    type HomeworkAssignment,
    type HomeworkImportDraft,
    type HomeworkRosterVersion,
} from './domain/homework';
import { createDemoHomeworkAssignments } from './data/homeworkDemoData';
import { getSchoolStudentReportContent, getSchoolTermReportProfile } from './data/schoolTermReportProfiles';

const ClassReportView = lazy(() => import('./views/ClassReportView'));
const SharedEvaluationRecordsPageView = lazy(() => import('./views/SharedEvaluationRecordsPageView'));
const TermReportView = lazy(() => import('./views/TermReportView'));
const StudentInitialImagingReportView = lazy(() => import('./views/StudentInitialImagingReportView'));
const LeaderReportView = lazy(() => import('./views/LeaderReportView'));
const StudentCoinDetailView = lazy(() => import('./views/StudentCoinDetailView'));
const StudentMedalDetailView = lazy(() => import('./views/StudentMedalDetailView'));
const QuestionnaireManagementView = lazy(() => import('./views/questionnaire/QuestionnaireManagementView'));
const ReportManagementView = lazy(() => import('./views/ReportManagementView'));
const ArchiveDesignView = lazy(() => import('./views/archive-design/ArchiveDesignView'));
const StudentArchiveView = lazy(() => import('./views/archive-design/StudentArchiveView'));
const TeacherIndicatorCatalogView = lazy(() => import('./views/TeacherIndicatorCatalogView'));

const TERMS = [
    "2026-2027学年 上学期",
    "2025-2026学年 下学期",
    "2025-2026学年 上学期",
    "2024-2025学年 下学期",
];

const GRADE_SCOPES = [
    '全年级',
    '一年级',
    '二年级',
    '三年级',
    '四年级',
    '五年级',
    '六年级'
];

const TeacherRouteSkeleton = () => (
    <div
        className="flex h-full min-h-0 flex-col bg-[var(--tm-page-plain-content-bg)] px-[var(--tm-space-4)] pt-[var(--tm-space-4)]"
        role="status"
        aria-live="polite"
        aria-label="页面加载中"
    >
        <span className="sr-only">页面加载中</span>
        <div className="mx-auto h-5 w-24 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-muted)] motion-safe:animate-pulse" aria-hidden="true" />
        <div className="mt-[var(--tm-space-5)] h-20 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)] motion-safe:animate-pulse" aria-hidden="true" />
        <div className="mt-[var(--tm-layout-card-gap)] h-32 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)] motion-safe:animate-pulse" aria-hidden="true" />
    </div>
);

const SUBJECT_SCOPES = [
    '全学科',
    ...Array.from(new Set(MOCK_SUBJECTS.map(subject => subject.subject)))
];

const DEFAULT_TERM = TERMS[0];
const DEFAULT_GRADE_SCOPE = GRADE_SCOPES[0];
const DEFAULT_SUBJECT_SCOPE = SUBJECT_SCOPES[0];
const DEFAULT_TEACHER_SPACE_ID = 'school-star';
const DEFAULT_WEEKLY_ADVICE_CLASS_ID = 'c_2025_4';
const teacherDemoClasses = [...MOCK_CLASSES, KINDERGARTEN_DEMO_CLASS];
const CLASS_MEMBERSHIP_BY_SPACE: Record<string, Record<string, 'created' | 'joined'>> = {
    personal: {
        c_2025_1: 'created',
        [KINDERGARTEN_DEMO_CLASS.id]: 'created',
    },
    'collab-li': {
        c_2025_2: 'joined',
    },
};
const EMPTY_CLASS_MEMBERSHIP: Record<string, 'created' | 'joined'> = {};

const INITIAL_SCHOOL_SUBJECTS: SchoolSubjectItem[] = [
    { id: 'subject-cn', name: '语文' },
    { id: 'subject-math', name: '数学' },
    { id: 'subject-en', name: '英语' },
    { id: 'subject-pe', name: '体育' },
    { id: 'subject-calligraphy', name: '书法' },
];

const INITIAL_SCHOOL_DEPARTMENTS: SchoolDepartmentItem[] = [
    { id: 'department-student-development', name: '学发中心' },
    { id: 'department-moral', name: '德育处' },
    { id: 'department-academic', name: '教务处' },
    { id: 'department-art', name: '艺体组' },
];

const getDemoStudentIds = (classId: string, indexes: number[]) => {
    const students = GET_MOCK_STUDENTS_FOR_CLASS(classId);
    return indexes.map(index => students[index]?.id).filter((id): id is string => Boolean(id));
};

const INITIAL_SCHOOL_STUDENT_TEAMS: SchoolStudentTeam[] = [
    {
        id: 'team-basketball',
        spaceId: 'school-star',
        name: '篮球社',
        ownerId: 'teacher-liufei',
        ownerName: '刘飞',
        collaboratorIds: ['teacher-zhoutingting'],
        collaboratorNames: ['周婷婷'],
        visibility: 'collaborators',
        memberIds: [
            ...getDemoStudentIds('c_2025_1', [1, 4, 8, 12]),
            ...getDemoStudentIds('c_2024_3', [0, 5, 11, 17]),
            ...getDemoStudentIds('c_2023_2', [2, 7, 14, 20]),
        ],
        avatarKey: 'sports-basketball',
        status: 'active',
    },
    {
        id: 'team-choir',
        spaceId: 'school-star',
        name: '合唱团',
        ownerId: 'teacher-zhoutingting',
        ownerName: '周婷婷',
        collaboratorIds: [],
        collaboratorNames: [],
        visibility: 'management',
        memberIds: [
            ...getDemoStudentIds('c_2025_2', [0, 3, 6, 9, 12]),
            ...getDemoStudentIds('c_2024_1', [2, 5, 8, 11, 14]),
        ],
        avatarKey: 'dance-music-note',
        status: 'active',
    },
    {
        id: 'team-student-leaders',
        spaceId: 'school-star',
        name: '学生干部',
        ownerId: 'teacher-liufei',
        ownerName: '刘飞',
        collaboratorIds: [],
        collaboratorNames: [],
        visibility: 'management',
        memberIds: [
            ...getDemoStudentIds('c_2025_4', [0, 1, 2]),
            ...getDemoStudentIds('c_2024_2', [0, 1, 2]),
            ...getDemoStudentIds('c_2023_1', [0, 1, 2]),
        ],
        avatarKey: 'growth-handshake',
        status: 'active',
    },
    {
        id: 'team-track',
        spaceId: 'school-star',
        name: '田径队',
        ownerId: 'teacher-zhoutingting',
        ownerName: '周婷婷',
        collaboratorIds: [],
        collaboratorNames: [],
        visibility: 'collaborators',
        memberIds: [
            ...getDemoStudentIds('c_2025_3', [0, 3, 7]),
            ...getDemoStudentIds('c_2024_5', [1, 6, 12]),
        ],
        avatarKey: 'sports-basketball',
        status: 'active',
    },
];

const DEMO_STUDENT_TEAM_INVITE = {
    teamId: 'team-track',
    teamName: '田径队',
    inviterName: '周婷婷',
};

const createInitialStudentEvaluationRecords = (): StudentEvaluationRecord[] => (
    ([MOCK_MULTI_INDICATOR_STUDENT_EVALUATION, ...MOCK_BEHAVIOR_RECORDS] as StudentEvaluationRecord[]).map(record => ({
        ...record,
        indicatorPath: [...record.indicatorPath],
        additionalIndicatorScores: record.additionalIndicatorScores?.map(score => ({ ...score, indicatorPath: [...score.indicatorPath] })),
        revisions: [...(record.revisions ?? [])],
    }))
);

const describeGradeScope = (grade: string) => grade === DEFAULT_GRADE_SCOPE ? '全校学生' : `${grade}学生`;
const describeSubjectScope = (subject: string) => subject === DEFAULT_SUBJECT_SCOPE ? '全部学科' : `${subject}学科`;

// App View States (Removed 'record_result')
type ViewState = 'home_log' | 'airec_devices' | 'airec_add_device' | 'indicator_catalog' | 'class_list' | 'class_info' | 'class_detail' | 'term_report_tracking' | 'school_term_report_overview' | 'student_add' | 'class_report' | 'student_team_detail' | 'student_team_info' | 'student_team_report' | 'shared_evaluation_records' | 'student_batch_edit' | 'student_detail' | 'student_archive' | 'student_collection_detail' | 'student_body_measurements' | 'student_basic_edit' | 'student_coin_detail' | 'student_medal_detail' | 'student_initial_imaging_report' | 'term_report' | 'record_input' | 'me' | 'my_files' | 'teacher_profile_edit' | 'mine_settings' | 'subject_management' | 'department_management' | 'coin_issuance' | 'vending_exchange' | 'suggestion_feedback' | 'questionnaire' | 'archive_design' | 'report_management' | 'weekly_duty_schedule' | 'parent_recording_settings' | 'parent_evaluation_visibility' | 'record_tag_management' | 'class_pet_settings' | 'medal_settings' | 'homework_batch_import' | 'ai_headteacher_assistant' | 'ai_headteacher_assistant_v2' | 'weekly_action_advice' | 'weekly_action_history' | 'teacher_evaluation_review' | 'teacher_evaluation_review_history' | 'ai_principal_assistant' | 'principal_weekly_report' | 'principal_weekly_history' | 'principal_monthly_report' | 'principal_monthly_history' | 'principal_term_report' | 'principal_term_history' | 'class_leaderboard' | 'class_evaluation_records' | 'leader_report' | 'moral_education_cockpit' | 'reward_verification' | 'class_exchange_records' | 'medal_issuance' | 'face_update' | 'bank_password' | 'homework_entry';

const PRINCIPAL_REPORT_VIEWS: ViewState[] = [
    'principal_weekly_report',
    'principal_weekly_history',
    'principal_monthly_report',
    'principal_monthly_history',
    'principal_term_report',
    'principal_term_history',
];

const HEADTEACHER_REPORT_VIEWS: ViewState[] = [
    'weekly_action_advice',
    'weekly_action_history',
    'teacher_evaluation_review',
    'teacher_evaluation_review_history',
];

const PLAIN_BACKGROUND_VIEWS: ViewState[] = [
    'airec_devices',
    'airec_add_device',
    'indicator_catalog',
    'class_info',
    'class_detail',
    'term_report_tracking',
    'school_term_report_overview',
    'student_add',
    'class_report',
    'student_team_detail',
    'student_team_info',
    'student_team_report',
    'shared_evaluation_records',
    'class_evaluation_records',
    'student_batch_edit',
    'reward_verification',
    'class_exchange_records',
    'medal_issuance',
    'face_update',
    'bank_password',
    'homework_entry',
    'homework_batch_import',
    'student_detail',
    'student_initial_imaging_report',
    'student_archive',
    'student_body_measurements',
    'mine_settings',
    'subject_management',
    'department_management',
    'coin_issuance',
    'vending_exchange',
    'suggestion_feedback',
    'questionnaire',
    'archive_design', 'report_management',
    'weekly_duty_schedule',
    'parent_recording_settings',
    'parent_evaluation_visibility',
    'record_tag_management',
    'class_pet_settings',
    'medal_settings',
    'moral_education_cockpit',
];

interface MobileAppProps {
    edition?: TeacherAppEdition;
    onGradientPreviewVisibilityChange?: (visible: boolean) => void;
    onMePreviewVisibilityChange?: (visible: boolean) => void;
    onSchoolTermReportPagePreviewVisibilityChange?: (visible: boolean) => void;
    onSchoolTermReportStatsPreviewVisibilityChange?: (visible: boolean) => void;
    onClassTermReportPreviewVisibilityChange?: (visible: boolean) => void;
    onTermReportTrackingPreviewVisibilityChange?: (visible: boolean) => void;
    onSupportDialogOpenChange?: (open: boolean) => void;
    supportDialogPreview?: TeacherSupportDialogPreview;
    recentAccountsPreview?: boolean;
    onSupportAccessPreviewChange?: (preview: { enabled: boolean; simulated: boolean; verified: boolean; hasMultipleAccounts: boolean; onChange: (enabled: boolean) => void } | null) => void;
    onAirecPreviewVisibilityChange?: (visible: boolean) => void;
    classReportOutline?: ClassReportOutlineItem[];
    classReportCoverageTagPreview?: ClassReportCoverageTagPreviewMode;
    onClassReportViewChange?: (active: boolean) => void;
    showPhoneShell?: boolean;
    /** 演示设备视口；页面继续沿用手机端布局。 */
    previewDevice?: 'phone' | 'tablet';
    onPreviewDeviceBoundsChange?: (bounds: DevicePreviewBounds) => void;
    /** 预览档位：只覆盖班主任助理的板块组合，不改变学校真实权限；未点选时为空 */
    headteacherAssistantScopePreview?: HeadteacherAssistantScopePreviewMode | null;
    /** 把学校配置对应的默认档位回传给预览浮层，作为滑块的选中项 */
    onHeadteacherAssistantScopePreviewDefaultChange?: (mode: HeadteacherAssistantScopePreviewMode | null) => void;
    /** 预览浮层点选档位，或传空值表示回到学校配置档 */
    onHeadteacherAssistantScopePreviewChange?: (mode: HeadteacherAssistantScopePreviewMode | null) => void;
    /** 当前页面是否为班主任助理相关页面，预览浮层据此决定是否展示能力切换卡片 */
    onHeadteacherAssistantViewChange?: (active: boolean) => void;
    showUnreleasedTools?: boolean;
    meCoreLayoutMode?: TeacherMeCoreLayoutMode;
    meRolePreviewMode?: TeacherMeRolePreviewMode;
    showUnreleasedClassTools?: boolean;
    onClassActionsPreviewVisibilityChange?: (visible: boolean) => void;
    showUnreleasedStudentCardDisplay?: boolean;
    onStudentCardDisplayPreviewVisibilityChange?: (visible: boolean) => void;
    classExchangePreviewHasCabinet?: boolean;
    onClassExchangePreviewVisibilityChange?: (visible: boolean) => void;
    gradientPreview?: TeacherGradientPreviewConfig;
    onGradientPreviewChange?: (config: TeacherGradientPreviewConfig) => void;
    campaignPreviewEveryEntry?: boolean;
    /** 演示开关：模拟当前老师收到一条协作邀请，打开「确认加入」弹窗 */
    studentTeamInvitePreview?: boolean;
    onStudentTeamInvitePreviewChange?: (active: boolean) => void;
    /** 当前是否处于班级/社团列表页，供预览浮层按页面显示邀请开关 */
    onStudentTeamListViewChange?: (active: boolean) => void;
    screenRef?: React.Ref<HTMLDivElement>;
}

const App: React.FC<MobileAppProps> = ({
    edition = 'full',
    classReportOutline,
    classReportCoverageTagPreview = 'without-tags',
    onClassReportViewChange,
    onGradientPreviewVisibilityChange,
    onMePreviewVisibilityChange,
    onSchoolTermReportPagePreviewVisibilityChange,
    onSchoolTermReportStatsPreviewVisibilityChange,
    onClassTermReportPreviewVisibilityChange,
    onTermReportTrackingPreviewVisibilityChange,
    onSupportDialogOpenChange,
    supportDialogPreview,
    recentAccountsPreview,
    onSupportAccessPreviewChange,
    onAirecPreviewVisibilityChange,
    showPhoneShell = true,
    previewDevice = 'phone',
    onPreviewDeviceBoundsChange,
    headteacherAssistantScopePreview = null,
    onHeadteacherAssistantScopePreviewDefaultChange,
    onHeadteacherAssistantScopePreviewChange,
    onHeadteacherAssistantViewChange,
    showUnreleasedTools = false,
    meCoreLayoutMode = 'split',
    meRolePreviewMode = 'account',
    showUnreleasedClassTools = false,
    onClassActionsPreviewVisibilityChange,
    showUnreleasedStudentCardDisplay = false,
    onStudentCardDisplayPreviewVisibilityChange,
    classExchangePreviewHasCabinet,
    onClassExchangePreviewVisibilityChange,
    gradientPreview,
    onGradientPreviewChange,
    campaignPreviewEveryEntry = false,
    studentTeamInvitePreview = false,
    onStudentTeamInvitePreviewChange,
    onStudentTeamListViewChange,
    screenRef,
}) => {
    const features = teacherAppFeatures[edition];
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [loginAccount, setLoginAccount] = useState<TeacherLoginAccount | null>(null);
    const [recentTeacherLogins, setRecentTeacherLogins] = useState(() => edition === 'full' ? readRecentTeacherLogins() : []);
    const [supportAccessPreviewOverrides, setSupportAccessPreviewOverrides] = useState<Record<string, boolean>>({});
    const loginPhone = loginAccount?.phone;
    const canPreviewAccountAccess = Boolean(onSupportAccessPreviewChange);
    const supportAccessPreviewOverride = loginPhone && canPreviewAccountAccess ? supportAccessPreviewOverrides[loginPhone] : undefined;
    const updateSupportAccessPreview = useCallback((enabled: boolean) => {
        if (loginPhone) setSupportAccessPreviewOverrides(current => ({ ...current, [loginPhone]: enabled }));
    }, [loginPhone]);
    const hasSupportAccess = useSyncExternalStore(
        subscribeToDemoTeacherSupportAccess,
        () => edition === 'full' && isAuthenticated && hasDemoTeacherSupportAccess(loginAccount?.phone),
        () => false,
    );
    const canSwitchDemoAccount = edition === 'full' && isAuthenticated && Boolean(loginAccount?.phone)
        && (supportAccessPreviewOverride ?? hasSupportAccess);
    const simulatesSupportAccess = canSwitchDemoAccount && !hasSupportAccess;
    const verifiedSupport = useSyncExternalStore<'granted' | 'preview' | null>(
        subscribeToDemoTeacherSupportAccess,
        // 账号历史读取已验证的授权，与长按入口的身份预览分开。
        () => edition === 'full' && isAuthenticated ? getVerifiedDemoTeacherSupportMode(loginPhone, canPreviewAccountAccess) : null,
        () => null,
    );
    // 个人版首次进入先补充姓名与学校，完成后再进入个人空间。
    const [personalProfileSetup, setPersonalProfileSetup] = useState(false);
    // Default view is now the Log (Stream)
    const [currentView, setCurrentView] = useState<ViewState>('home_log');
    const [reportDetailNavigation, setReportDetailNavigation] = useState<{ title: string; onBack: () => void } | null>(null);
    const handleReportDetailPageChange = useCallback((page: { title: string; onBack: () => void } | null) => setReportDetailNavigation(page), []);
    const [sharedEvaluationRecordsPage, setSharedEvaluationRecordsPage] = useState<SharedEvaluationRecordsPagePayload<any> | null>(null);

    const [history, setHistory] = useState<{ view: ViewState; group?: ClassGroupLocation }[]>([]);
    const [initialClassGroup, setInitialClassGroup] = useState<ClassGroupLocation>();
    const scrollPositionsRef = useRef<Partial<Record<ViewState, number>>>({});
    const pendingScrollTopRef = useRef<number | null>(0);

    const getActiveTabIndex = (view: ViewState): number => {
        if (view === 'home_log' || view === 'airec_devices' || view === 'airec_add_device' || view === 'indicator_catalog' || view === 'record_input') return 0;
        if (view === 'class_list' || view === 'class_info' || view === 'class_detail' || view === 'term_report_tracking' || view === 'student_add' || view === 'class_report' || view === 'student_team_detail' || view === 'student_team_info' || view === 'student_team_report' || view === 'shared_evaluation_records' || view === 'student_batch_edit' || view === 'student_detail' || view === 'student_initial_imaging_report' || view === 'student_archive' || view === 'student_collection_detail' || view === 'student_body_measurements' || view === 'student_basic_edit' || view === 'student_coin_detail' || view === 'student_medal_detail' || view === 'class_leaderboard' || view === 'class_evaluation_records' || view === 'leader_report' || view === 'reward_verification' || view === 'class_exchange_records' || view === 'medal_issuance' || view === 'face_update' || view === 'bank_password' || view === 'homework_entry') return 1;
        if (view === 'me' || view === 'school_term_report_overview' || view === 'my_files' || view === 'teacher_profile_edit' || view === 'mine_settings' || view === 'subject_management' || view === 'department_management' || view === 'coin_issuance' || view === 'vending_exchange' || view === 'suggestion_feedback' || view === 'questionnaire' || view === 'archive_design' || view === 'report_management' || view === 'weekly_duty_schedule' || view === 'parent_recording_settings' || view === 'parent_evaluation_visibility' || view === 'record_tag_management' || view === 'class_pet_settings' || view === 'medal_settings' || view === 'homework_batch_import' || view === 'moral_education_cockpit' || view === 'ai_headteacher_assistant' || view === 'ai_headteacher_assistant_v2' || view === 'weekly_action_advice' || view === 'weekly_action_history' || view === 'teacher_evaluation_review' || view === 'teacher_evaluation_review_history' || view === 'ai_principal_assistant' || view === 'principal_weekly_report' || view === 'principal_weekly_history' || view === 'principal_monthly_report' || view === 'principal_monthly_history' || view === 'principal_term_report' || view === 'principal_term_history') return 2;
        return 0;
    };
    const activeIndex = getActiveTabIndex(currentView);

    // Selection States
    const [selectedClassId, setSelectedClassId] = useState<string>('');
    const [classListTab, setClassListTab] = useState<'class' | 'team'>('class');
    const [isStudentTeamFullPageOpen, setIsStudentTeamFullPageOpen] = useState(false);
    const [selectedStudent, setSelectedStudent] = useState<Student>(MOCK_STUDENTS_CLASS_1[0]);
    const [studentDetailInitialSection, setStudentDetailInitialSection] = useState<'evaluation' | 'report' | 'collection'>('evaluation');
    const [studentDetailTerm, setStudentDetailTerm] = useState<string>(CURRENT_STUDENT_TERM.value);
    const [schoolTermReportTerm, setSchoolTermReportTerm] = useState<string>(CURRENT_STUDENT_TERM.value);
    const [termReportTrackingTerm, setTermReportTrackingTerm] = useState<string>(CURRENT_STUDENT_TERM.value);
    const [termReportTrackingSource, setTermReportTrackingSource] = useState<'class' | 'school' | 'personal_me'>('class');
    const [termReportVisibilityVersion, setTermReportVisibilityVersion] = useState(0);
    useEffect(() => {
        const unsubVisibility = subscribeStudentReportVisibility(() => {
            setTermReportVisibilityVersion(current => current + 1);
        });
        const unsubReads = subscribeTermReportParentReads(() => {
            setTermReportVisibilityVersion(current => current + 1);
        });
        return () => {
            unsubVisibility();
            unsubReads();
        };
    }, []);
    const [activeTermReportMeta, setActiveTermReportMeta] = useState<{
        reportId: string;
        reportTitle: string;
        kind: 'term' | 'monthly';
        generatedAt?: string;
        reviewPendingOnly?: boolean;
    }>({
        reportId: TERM_REPORT_ID,
        reportTitle: formatStudentReportDisplayTitle('term'),
        kind: 'term',
        generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
    });
    const [activeStudentCollectionRecord, setActiveStudentCollectionRecord] = useState<StudentCollectionHistoryItem | null>(null);
    const [studentOverrides, setStudentOverrides] = useState<Record<string, Student>>({});
    const [studentAdditionsByClassId, setStudentAdditionsByClassId] = useState<Record<string, Student[]>>({});
    const [classOverrides, setClassOverrides] = useState<Record<string, ClassInfo>>(() => (
        Object.fromEntries(teacherDemoClasses.map(classInfo => [
            classInfo.id,
            {
                ...classInfo,
                parentEvaluationVisibility: readParentEvaluationVisibility(classInfo.id),
            },
        ]))
    ));
    const classes = useMemo(
        () => teacherDemoClasses.map(classInfo => classOverrides[classInfo.id] ?? classInfo),
        [classOverrides],
    );
    const [groupCardDisplayPreferences, setGroupCardDisplayPreferences] = useState<Record<string, GroupCardDisplaySettings>>({});
    const [homeworkRosterVersions] = useState<HomeworkRosterVersion[]>(() => (
        MOCK_CLASSES.map(classInfo => buildRosterVersion({
            schoolId: DEFAULT_TEACHER_SPACE_ID,
            schoolName: '星河实验学校',
            classInfo,
            students: GET_MOCK_STUDENTS_FOR_CLASS(classInfo.id),
        }))
    ));
    const [homeworkAssignments, setHomeworkAssignments] = useState<HomeworkAssignment[]>(() => (
        [
            ...createDemoHomeworkAssignments({
                schoolId: DEFAULT_TEACHER_SPACE_ID,
                schoolName: '星河实验学校',
                classInfo: MOCK_CLASSES[0],
                students: GET_MOCK_STUDENTS_FOR_CLASS(MOCK_CLASSES[0].id),
                teacherName: DEFAULT_TEACHER_PROFILE.name,
                subject: '语文',
                entries: [
                    { title: '分数应用题', dayOffset: -1, source: 'ai_import' },
                    { title: '第二单元《秋天的雨》课文预习、生字词整理及课后习题第一至第三题订正', dayOffset: -1 },
                    { title: '课文背诵', dayOffset: -3 },
                    { title: '第二单元订正', dayOffset: -7 },
                ],
            }),
            ...createDemoHomeworkAssignments({
                schoolId: DEFAULT_TEACHER_SPACE_ID,
                schoolName: '星河实验学校',
                classInfo: MOCK_CLASSES[0],
                students: GET_MOCK_STUDENTS_FOR_CLASS(MOCK_CLASSES[0].id),
                teacherName: DEFAULT_TEACHER_PROFILE.name,
                subject: '书法',
                entries: [
                    { title: '硬笔临摹', dayOffset: -2 },
                    { title: '偏旁部首练习', dayOffset: -5 },
                ],
            }),
        ]
    ));
    const [homeworkImportTasks, setHomeworkImportTasks] = useState<HomeworkImportDraft[]>([]);
    const [studentTeams, setStudentTeams] = useState<SchoolStudentTeam[]>(INITIAL_SCHOOL_STUDENT_TEAMS);
    const [selectedStudentTeamId, setSelectedStudentTeamId] = useState('team-basketball');
    const [evaluationRecordsByStudentId, setEvaluationRecordsByStudentId] = useState<Record<string, StudentEvaluationRecord[]>>({});
    const activeStudent = studentOverrides[selectedStudent.id] ?? selectedStudent;
    const [coinIssuanceConfig, setCoinIssuanceConfig] = useState<CoinIssuanceConfig>(DEFAULT_COIN_ISSUANCE_CONFIG);
    const [growthProfile, setGrowthProfile] = useState(() => ensureStudentGrowthProfile(activeStudent.id));
    const schoolStudentEvaluationRecords = useMemo(
        () => evaluationRecordsByStudentId[activeStudent.id] ?? createInitialStudentEvaluationRecords(),
        [activeStudent.id, evaluationRecordsByStudentId],
    );
    const [selectedSubject, setSelectedSubject] = useState<string>('');
    const [batchStudentIds, setBatchStudentIds] = useState<string[]>([]);
    const [isClassInputBarHidden, setIsClassInputBarHidden] = useState(false);
    const [classDetailScrollFooter, setClassDetailScrollFooter] = useState<HTMLDivElement | null>(null);
    const [classDetailHasOverflowBelow, setClassDetailHasOverflowBelow] = useState(false);
    const [teacherProfileEdits, setTeacherProfileEdits] = useState<Record<string, Record<string, TeacherProfile>>>({});
    useEffect(() => {
        const visible = isAuthenticated && !personalProfileSetup && ['home_log', 'class_list', 'me'].includes(currentView) && !(currentView === 'class_list' && isStudentTeamFullPageOpen);
        onGradientPreviewVisibilityChange?.(visible);
        return () => onGradientPreviewVisibilityChange?.(false);
    }, [currentView, isAuthenticated, personalProfileSetup, isStudentTeamFullPageOpen, onGradientPreviewVisibilityChange]);

    useEffect(() => {
        onMePreviewVisibilityChange?.(isAuthenticated && currentView === 'me');
        return () => onMePreviewVisibilityChange?.(false);
    }, [currentView, isAuthenticated, onMePreviewVisibilityChange]);

    useEffect(() => {
        if (edition !== 'full') return;
        const refreshRecentLogins = (event: StorageEvent) => {
            if (event.key === RECENT_TEACHER_LOGINS_STORAGE_KEY || event.key === null) setRecentTeacherLogins(readRecentTeacherLogins());
        };
        window.addEventListener('storage', refreshRecentLogins);
        return () => window.removeEventListener('storage', refreshRecentLogins);
    }, [edition]);

    useEffect(() => {
        onAirecPreviewVisibilityChange?.(isAuthenticated && features.bluetoothDevices && currentView === 'airec_devices');
        return () => onAirecPreviewVisibilityChange?.(false);
    }, [currentView, isAuthenticated, features.bluetoothDevices, onAirecPreviewVisibilityChange]);

    const [headteacherAssistantClassId, setHeadteacherAssistantClassId] = useState(DEFAULT_WEEKLY_ADVICE_CLASS_ID);
    const principalWeeklyReportTask = useReportGenerationTask({ stepCount: 4 });
    const principalMonthlyReportTask = useReportGenerationTask({ stepCount: 4 });
    const principalTermReportTask = useReportGenerationTask({ stepCount: 4, initialStatus: 'generated' });
    const [currentTeacherSpaceId, setCurrentTeacherSpaceId] = useState(DEFAULT_TEACHER_SPACE_ID);
    const teacherSpaceOptions = TEACHER_SPACE_OPTIONS.filter(space => {
        if (edition === 'lite') return resolveTeacherAppRecordScopes(edition, space).length > 0;
        if (!loginAccount || space.type === 'personal') return true;
        return space.type === 'school'
            ? loginAccount.schoolSpaceIds.includes(space.id)
            : loginAccount.collaborationSpaceIds.includes(space.id);
    });
    const activeTeacherSpace = teacherSpaceOptions.find(space => space.id === currentTeacherSpaceId) ?? teacherSpaceOptions[0] ?? TEACHER_SPACE_OPTIONS[0];
    const subscribeToCoinAccount = useCallback((onChange: () => void) => subscribeToDemoCoinAccount(activeTeacherSpace.id, onChange), [activeTeacherSpace.id]);
    const readCoinAccount = useCallback(() => readDemoCoinAccountSnapshot(activeTeacherSpace.id), [activeTeacherSpace.id]);
    const coinAccountSnapshot = useSyncExternalStore(subscribeToCoinAccount, readCoinAccount, () => '');
    const coinAccount = useMemo(() => parseDemoCoinAccountSnapshot(coinAccountSnapshot), [coinAccountSnapshot]);
    const [, refreshSchoolMedalSettings] = useState(0);
    useEffect(() => subscribeToSchoolMedalSettings(
        activeTeacherSpace.id,
        () => refreshSchoolMedalSettings(version => version + 1),
    ), [activeTeacherSpace.id]);
    const schoolMedalSettings = activeTeacherSpace.type === 'school' ? readSchoolMedalSettings(activeTeacherSpace.id) : null;
    const isStudentMedalDetailView = currentView === 'student_medal_detail';
    const canAccessMedalSettings = canManageSchoolMedals(activeTeacherSpace)
        && (!features.meTools || features.meTools.moreTools.includes('medalSettings'));
    const [recordLogsByOwner, setRecordLogsByOwner] = useState<Record<string, TeacherRecordLog[]>>(() => {
        try {
            const parsed = JSON.parse(localStorage.getItem('campus-teacher-record-logs:v1') ?? '{}') ?? {};
            const seedFlagKey = 'campus-teacher-record-logs:group-demo-seeded:v1';
            if (typeof parsed === 'object' && parsed !== null && !localStorage.getItem(seedFlagKey)) {
                const defaultGroupLogs = INITIAL_LOGS.filter(log => log.id.startsWith('rec_s_group_'));
                if (defaultGroupLogs.length > 0) {
                    Object.keys(parsed).forEach(owner => {
                        const existing = parsed[owner];
                        if (!Array.isArray(existing)) return;
                        const existingIds = new Set(existing.map((item: TeacherRecordLog) => item.id));
                        const missingGroupLogs = defaultGroupLogs.filter(log => !existingIds.has(log.id));
                        if (missingGroupLogs.length > 0) {
                            parsed[owner] = [...missingGroupLogs, ...existing];
                        }
                    });
                }
                localStorage.setItem(seedFlagKey, '1');
            }
            return parsed;
        } catch {
            return {};
        }
    });
    useEffect(() => {
        try {
            const savedLogs = Object.fromEntries(Object.entries(recordLogsByOwner).map(([owner, logs]) => [
                owner,
                logs.filter(log => log.status !== 'processing').map(log => ({
                    ...log,
                    photos: undefined,
                    events: log.events?.map(event => ({
                        ...event,
                        photos: event.photos?.filter(photo => !photo.isObjectUrl),
                    })),
                })),
            ]));
            localStorage.setItem('campus-teacher-record-logs:v1', JSON.stringify(savedLogs));
        } catch {
            // The current session remains usable when browser storage is unavailable.
        }
    }, [recordLogsByOwner]);
    const { config: schoolRecordTagConfig, updateConfig: updateSchoolRecordTagConfig } = useSchoolRecordTagConfig();
    const recordEvaluationByStudentId = useMemo(() => {
        const byStudent: Record<string, StudentEvaluationRecord[]> = {};
        Object.entries(recordLogsByOwner).forEach(([owner, logs]) => {
            const [phone, teacherId, spaceId] = JSON.parse(owner) as [string, string, string];
            if (spaceId !== activeTeacherSpace.id) return;
            logs.forEach(log => {
                if (log.status !== 'done' || log.scope !== 'student' || !log.recordedAt) return;
                getRecordEvents(log).forEach(event => {
                    if (!event.scores.length) return;
                    const [primaryScore, ...extraScores] = event.scores;
                    const primaryValue = primaryScore.value;
                    const totalScoreChange = getEventTotalScore(event);
                    const record: StudentEvaluationRecord = {
                        id: `record-log:${event.id}`,
                        source: 'school',
                        sourceType: log.type === 'voice' ? 'voice' : 'text',
                        ...(log.type === 'voice' ? { audioDuration: log.audioDuration, audioTranscript: log.content } : {}),
                        evaluation_date: event.occurredDate,
                        timestamp: log.time,
                        description: log.content,
                        aiComment: event.aiSummary,
                        images: event.photos?.map(photo => photo.url),
                        tagIds: event.tagIds?.length ? [...event.tagIds] : undefined,
                        indicatorPath: primaryScore.label.split('-'),
                        ...(extraScores.length > 0 ? {
                            additionalIndicatorScores: extraScores.map(item => ({
                                indicatorPath: item.label.split('-'),
                                points: Math.abs(item.value),
                                scoreChange: item.value,
                            })),
                        } : {}),
                        scoreChange: primaryValue,
                        isBad: totalScoreChange < 0,
                        teacherId,
                        teacherName: teacherProfileEdits[phone]?.[spaceId]?.name
                            ?? findDemoTeacherAccount(phone ?? '')?.name
                            ?? (INITIAL_TEACHER_PROFILES_BY_SPACE[spaceId] ?? DEFAULT_TEACHER_PROFILE).name,
                    };
                    getRecordEventStudents(event).forEach(student => {
                        (byStudent[student.id] ??= []).push(record);
                    });
                });
            });
        });
        return byStudent;
    }, [activeTeacherSpace.id, recordLogsByOwner, teacherProfileEdits]);
    const liveClassReportRecords = useMemo<ClassReportEvaluationRecord[]>(() => {
        const rows: ClassReportEvaluationRecord[] = [];
        Object.entries(recordLogsByOwner).forEach(([owner, logs]) => {
            const [phone, teacherId, spaceId] = JSON.parse(owner) as [string, string, string];
            if (spaceId !== activeTeacherSpace.id) return;
            const teacherName = teacherProfileEdits[phone]?.[spaceId]?.name
                ?? findDemoTeacherAccount(phone ?? '')?.name
                ?? (INITIAL_TEACHER_PROFILES_BY_SPACE[spaceId] ?? DEFAULT_TEACHER_PROFILE).name;
            logs.forEach(log => {
                if (log.status !== 'done' || log.scope !== 'student') return;
                getRecordEvents(log).forEach(event => {
                    if (!event.scores.length) return;
                    const [primaryScore, ...extraScores] = event.scores;
                    const primaryValue = primaryScore.value;
                    const totalScoreChange = getEventTotalScore(event);
                    getRecordEventStudents(event).forEach(student => {
                        rows.push({
                            id: `live-report:${event.id}:${student.id}`,
                            studentId: student.id,
                            studentName: student.name,
                            source: 'school',
                            sourceType: log.type === 'voice' ? 'voice' : 'text',
                            ...(log.type === 'voice' ? { audioDuration: log.audioDuration, audioTranscript: log.content } : {}),
                            evaluation_date: event.occurredDate,
                            timestamp: log.time,
                            description: log.content,
                            aiComment: event.aiSummary,
                            images: event.photos?.map(photo => photo.url),
                            tagIds: event.tagIds?.length ? [...event.tagIds] : undefined,
                            indicatorPath: primaryScore.label.split('-'),
                            ...(extraScores.length > 0 ? {
                                additionalIndicatorScores: extraScores.map(item => ({
                                    indicatorPath: item.label.split('-'),
                                    points: Math.abs(item.value),
                                    scoreChange: item.value,
                                })),
                            } : {}),
                            scoreChange: primaryValue,
                            isBad: totalScoreChange < 0,
                            teacherId,
                            teacherName,
                        });
                    });
                });
            });
        });
        return rows;
    }, [activeTeacherSpace.id, recordLogsByOwner, teacherProfileEdits]);
    const usedRecordTagIds = useMemo(() => {
        const used = new Set<string>();
        liveClassReportRecords.forEach(record => {
            record.tagIds?.forEach(id => used.add(id));
        });
        Object.values(evaluationRecordsByStudentId).forEach(records => {
            records.forEach(record => record.tagIds?.forEach(id => used.add(id)));
        });
        schoolStudentEvaluationRecords.forEach(record => {
            record.tagIds?.forEach(id => used.add(id));
        });
        return used;
    }, [evaluationRecordsByStudentId, liveClassReportRecords, schoolStudentEvaluationRecords]);
    const activeStudentEvaluationRecords = useMemo<StudentEvaluationRecord[]>(() => {
        if (currentView !== 'student_detail') return [];
        return [
            ...(recordEvaluationByStudentId[activeStudent.id] ?? []),
            ...schoolStudentEvaluationRecords,
            ...readParentBehaviorRecords().filter(record =>
                parentRecordingSchoolId(record.subject.schoolCode) === activeTeacherSpace.id
                && record.subject.studentNo === (activeStudent.studentNo || activeStudent.id)
            ).map(record => {
                const createdDate = Number.isFinite(record.createdAt) ? new Date(record.createdAt) : null;
                const timePart = createdDate && !Number.isNaN(createdDate.getTime())
                    ? `${String(createdDate.getHours()).padStart(2, '0')}:${String(createdDate.getMinutes()).padStart(2, '0')}:${String(createdDate.getSeconds()).padStart(2, '0')}`
                    : '';
                const timestamp = timePart ? `${record.occurredOn} ${timePart}` : record.occurredOn;
                return {
                    id: `parent:${record.id}`, source: 'parent' as const,
                    evaluation_date: record.occurredOn, timestamp, images: record.images,
                    description: record.content, aiComment: '', indicatorPath: [],
                    scoreChange: 0, isBad: false,
                    teacherId: `parent:${record.guardianId}`, teacherName: record.author,
                    guardianRelation: activeStudent.guardianContacts?.find(contact => contact.phone === record.guardianId)?.relation || record.author || '家长',
                };
            }),
        ];
    }, [activeStudent.guardianContacts, activeStudent.id, activeStudent.studentNo, activeTeacherSpace.id, currentView, recordEvaluationByStudentId, schoolStudentEvaluationRecords]);
    const activeSchoolTermReportProfile = getSchoolTermReportProfile(activeTeacherSpace.id);
    const activeStudentReportContent = getSchoolStudentReportContent(activeTeacherSpace.id, activeStudent.name);
    const gradeScopeOptions = ['全年级', ...(getTeacherSchoolGradeOptions(activeTeacherSpace) ?? GRADE_SCOPES.slice(1))];
    const spaceHeadteacherAssistantScopes = getHeadteacherAssistantScopes(activeTeacherSpace);
    const defaultHeadteacherAssistantScopePreview = getHeadteacherAssistantScopePreviewMode(spaceHeadteacherAssistantScopes);
    const headteacherAssistantScopes = resolveHeadteacherAssistantScopes(
        spaceHeadteacherAssistantScopes,
        headteacherAssistantScopePreview,
    );
    useEffect(() => {
        onHeadteacherAssistantScopePreviewDefaultChange?.(defaultHeadteacherAssistantScopePreview);
    }, [defaultHeadteacherAssistantScopePreview, onHeadteacherAssistantScopePreviewDefaultChange]);
    const isHeadteacherAssistantView = currentView === 'ai_headteacher_assistant' || currentView === 'ai_headteacher_assistant_v2';
    useEffect(() => {
        onHeadteacherAssistantViewChange?.(isHeadteacherAssistantView);
        // 手机端切走时同步收回预览卡片，避免下一个应用沿用上一次的显示状态。
        return () => onHeadteacherAssistantViewChange?.(false);
    }, [isHeadteacherAssistantView, onHeadteacherAssistantViewChange]);
    const isClassReportView = currentView === 'class_report' && reportDetailNavigation == null;
    useEffect(() => {
        onClassReportViewChange?.(isClassReportView);
        return () => onClassReportViewChange?.(false);
    }, [isClassReportView, onClassReportViewChange]);
    const isStudentTeamListView = features.classManagement && currentView === 'class_list';
    useEffect(() => {
        onStudentTeamListViewChange?.(isStudentTeamListView);
        return () => onStudentTeamListViewChange?.(false);
    }, [isStudentTeamListView, onStudentTeamListViewChange]);
    useEffect(() => {
        if (studentTeamInvitePreview) setClassListTab('team');
    }, [studentTeamInvitePreview]);
    const canRecordClassForActiveSpace = canTeacherSpaceRecordClass(activeTeacherSpace);
    const profilePhone = loginAccount?.phone ?? RECENT_TEACHER_LOGIN_PHONE;
    const groupCardDisplayKey = groupCardDisplayPreferenceKey(profilePhone, activeTeacherSpace.id, selectedClassId);
    const cachedGroupCardDisplaySettings = useMemo(() => readGroupCardDisplayPreference(groupCardDisplayKey), [groupCardDisplayKey]);
    const groupCardDisplaySettings = groupCardDisplayPreferences[groupCardDisplayKey] ?? cachedGroupCardDisplaySettings;
    const getTeacherProfile = (phone: string, spaceId: string): TeacherProfile => {
        const edited = teacherProfileEdits[phone]?.[spaceId];
        if (edited) return edited;
        const demoTeacher = findDemoTeacherAccount(phone);
        const base = INITIAL_TEACHER_PROFILES_BY_SPACE[spaceId] ?? DEFAULT_TEACHER_PROFILE;
        const saved = spaceId === 'personal' ? recentTeacherLogins.find(entry => entry.account.phone === phone && entry.spaceId === spaceId) : undefined;
        if (!saved && (!demoTeacher || demoTeacher.id === base.id)) return base;
        return {
            ...base,
            id: demoTeacher?.id ?? base.id,
            name: saved?.name ?? (demoTeacher && demoTeacher.id !== base.id ? demoTeacher.name : base.name),
            schoolName: saved?.schoolName ?? base.schoolName,
        };
    };
    const teacherProfile = getTeacherProfile(profilePhone, activeTeacherSpace.id);
    const activeStudentMedalTerms = currentView === 'student_detail' || isStudentMedalDetailView
        ? readSchoolStudentMedalTerms(activeTeacherSpace.id, activeStudent.id, schoolMedalSettings, teacherProfile)
        : [];
    const availableRecentLogins = getAvailableRecentTeacherLogins(recentTeacherLogins, loginAccount ? {
        account: loginAccount, spaceId: activeTeacherSpace.id, name: teacherProfile.name, schoolName: teacherProfile.schoolName || '个人空间',
    } : undefined, verifiedSupport);
    const hasMultipleAccounts = availableRecentLogins.length > 1;
    useEffect(() => {
        const visible = edition === 'full' && isAuthenticated && !personalProfileSetup && currentView === 'mine_settings';
        onSupportAccessPreviewChange?.(visible
            ? { enabled: canSwitchDemoAccount, simulated: simulatesSupportAccess, verified: verifiedSupport !== null, hasMultipleAccounts, onChange: updateSupportAccessPreview }
            : null);
    }, [edition, isAuthenticated, personalProfileSetup, currentView, canSwitchDemoAccount, simulatesSupportAccess, verifiedSupport, hasMultipleAccounts, onSupportAccessPreviewChange, updateSupportAccessPreview]);
    useEffect(() => () => onSupportAccessPreviewChange?.(null), [onSupportAccessPreviewChange]);
    const saveTeacherProfile = (spaceId: string, nextProfile: TeacherProfile) => {
        setTeacherProfileEdits(current => ({
            ...current,
            [profilePhone]: { ...current[profilePhone], [spaceId]: nextProfile },
        }));
    };
    const activeTeacherId = teacherProfile.id;
    const [airecSyncToastVersion, setAirecSyncToastVersion] = useState(0);
    const handleAirecSyncComplete = useCallback(() => setAirecSyncToastVersion(version => version + 1), []);
    const airecDevice = useAirecDemoDevice(activeTeacherSpace.id, activeTeacherId, features.bluetoothDevices && isAuthenticated, handleAirecSyncComplete);
    useEffect(() => {
        if (!airecSyncToastVersion) return;
        const timer = window.setTimeout(() => setAirecSyncToastVersion(0), 1800);
        return () => window.clearTimeout(timer);
    }, [airecSyncToastVersion]);
    useEffect(() => setAirecSyncToastVersion(0), [activeTeacherSpace.id, activeTeacherId, isAuthenticated]);
    const activeTeacherEdition: TeacherCampaignEdition = activeTeacherSpace.type === 'school' ? 'school' : 'personal';
    const isSchoolManager = activeTeacherSpace.type === 'school' && Boolean(teacherProfile.departmentId);
    const activeClassMembershipById = CLASS_MEMBERSHIP_BY_SPACE[activeTeacherSpace.id] ?? EMPTY_CLASS_MEMBERSHIP;
    const activeSpaceClasses = useMemo(() => (
        activeTeacherSpace.type === 'school'
            ? classes.filter(classInfo => classInfo.id !== KINDERGARTEN_DEMO_CLASS.id)
            : classes.filter(classInfo => activeClassMembershipById[classInfo.id])
    ), [activeTeacherSpace.type, classes, activeClassMembershipById]);
    const classDirectoryClasses = useMemo(() => getClassDirectoryWithKindergartenPreview(
        activeTeacherSpace.id, activeSpaceClasses, classOverrides[KINDERGARTEN_DEMO_CLASS.id],
    ), [activeSpaceClasses, activeTeacherSpace.id, classOverrides]);
    const activeSpaceStudentTeams = studentTeams.filter(team => (
        team.spaceId === activeTeacherSpace.id
        && team.status === 'active'
        && (
            team.ownerId === activeTeacherId
            || team.collaboratorIds.includes(activeTeacherId)
            || (isSchoolManager && team.visibility === 'management')
        )
    ));
    const hasSchoolWideQuestionnaireAccess = activeTeacherSpace.type === 'school'
        && (activeTeacherSpace.role === 'leader' || activeTeacherSpace.role === 'administrator');
    // Demo only: this list simulates the permission-filtered classes returned by the backend.
    const questionnaireAuthorizedClasses = hasSchoolWideQuestionnaireAccess
        ? activeSpaceClasses
        : activeSpaceClasses.filter(classInfo => (
            teacherProfile.homeroomClassIds.includes(classInfo.id)
            || (teacherProfile.deputyHomeroomClassIds ?? []).includes(classInfo.id)
            || teacherProfile.teachingAssignments.some(item => item.classId === classInfo.id)
        ));
    const activeStudentClassId = classes.find(classInfo => classInfo.name === activeStudent.class)?.id ?? selectedClassId;
    const activeStudentClassSize = classes.find(classInfo => classInfo.id === activeStudentClassId)?.studentCount ?? 60;
    const activeCampusCoinDetail = useMemo(
        () => GET_MOCK_CAMPUS_COIN_DETAIL(activeStudent, coinIssuanceConfig, activeStudentClassSize),
        [activeStudent, coinIssuanceConfig, activeStudentClassSize],
    );
    const canCorrectVendingRecord = (record: VendingExchangeRecord) => {
        if (activeTeacherSpace.type !== 'school' || record.schoolId !== activeTeacherSpace.id) return false;
        if (activeTeacherSpace.role === 'administrator' || activeTeacherSpace.role === 'leader') return true;
        return teacherProfile.homeroomClassIds.includes(record.classId)
            || (teacherProfile.deputyHomeroomClassIds ?? []).includes(record.classId);
    };
    const canEditOtherTeachersEvaluationRecords = teacherProfile.homeroomClassIds.includes(activeStudentClassId);
    const canEditClassEvaluationRecords = activeTeacherSpace.type === 'school'
        && ['administrator', 'leader', 'homeroomTeacher', 'teacher'].includes(activeTeacherSpace.role);
    const canDeleteClassEvaluationRecords = activeTeacherSpace.type === 'school'
        && (activeTeacherSpace.role === 'administrator' || activeTeacherSpace.role === 'leader');
    const canEditStudentHealth = activeTeacherSpace.type === 'school'
        && (activeTeacherSpace.role === 'leader'
            || activeTeacherSpace.role === 'administrator'
            || teacherProfile.homeroomClassIds.includes(activeStudentClassId));
    const [questionnaireEntryMode, setQuestionnaireEntryMode] = useState<'owned' | 'assigned'>('owned');
    const [questionnaireInitialArchiveTemplateId, setQuestionnaireInitialArchiveTemplateId] = useState('');
    const [questionnaireInitialRecordId, setQuestionnaireInitialRecordId] = useState('');
    const [pendingCollectionCount, setPendingCollectionCount] = useState(0);
    const [showTeacherSpaceSheet, setShowTeacherSpaceSheet] = useState(false);
    const [showPcPortalSheet, setShowPcPortalSheet] = useState(false);
    const [schoolSubjects, setSchoolSubjects] = useState<SchoolSubjectItem[]>(INITIAL_SCHOOL_SUBJECTS);
    const [schoolDepartments, setSchoolDepartments] = useState<SchoolDepartmentItem[]>(INITIAL_SCHOOL_DEPARTMENTS);
    const [draggingSubjectId, setDraggingSubjectId] = useState<string | null>(null);
    const [activeNameEditor, setActiveNameEditor] = useState<'subject' | 'department' | null>(null);
    const [subjectDraftTarget, setSubjectDraftTarget] = useState<SchoolSubjectItem | null>(null);
    const [departmentDraftTarget, setDepartmentDraftTarget] = useState<SchoolDepartmentItem | null>(null);
    const [nameDraft, setNameDraft] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<{ type: 'subject' | 'department'; id: string; name: string } | null>(null);
    const [suggestionText, setSuggestionText] = useState('');
    const [suggestionImages, setSuggestionImages] = useState<string[]>([]);

    useEffect(() => {
        principalWeeklyReportTask.reset();
        principalMonthlyReportTask.reset();
        principalTermReportTask.reset();
    }, [
        currentTeacherSpaceId,
        principalMonthlyReportTask.reset,
        principalTermReportTask.reset,
        principalWeeklyReportTask.reset,
    ]);

    useEffect(() => {
        const refreshPendingCollections = () => {
            setPendingCollectionCount(getPendingAssignedStudentCollections(
                readQuestionnaires(),
                activeTeacherId,
                teacherProfile.name,
                activeTeacherSpace.id,
            ).length);
        };
        refreshPendingCollections();
        window.addEventListener(QUESTIONNAIRE_STORE_EVENT, refreshPendingCollections);
        window.addEventListener('storage', refreshPendingCollections);
        return () => {
            window.removeEventListener(QUESTIONNAIRE_STORE_EVENT, refreshPendingCollections);
            window.removeEventListener('storage', refreshPendingCollections);
        };
    }, [activeTeacherId, activeTeacherSpace.id, teacherProfile.name]);

    useEffect(() => {
        const refreshGrowthProfile = () => setGrowthProfile(ensureStudentGrowthProfile(activeStudent.id));
        refreshGrowthProfile();
        window.addEventListener(STUDENT_GROWTH_STORE_EVENT, refreshGrowthProfile);
        window.addEventListener('storage', refreshGrowthProfile);
        return () => {
            window.removeEventListener(STUDENT_GROWTH_STORE_EVENT, refreshGrowthProfile);
            window.removeEventListener('storage', refreshGrowthProfile);
        };
    }, [activeStudent.id]);

    // Multi-Selection State for Class Detail
    const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
    const [multiSelectIds, setMultiSelectIds] = useState<Set<string>>(new Set());
    const [classGroupSelectionState, setClassGroupSelectionState] = useState<{ active: boolean; count: number; groupIds?: readonly string[] }>({ active: false, count: 0 });
    const groupDetailVoiceTarget = useRef<RecordTarget | null>(null);
    const groupPhotoTarget = useRef<RecordTarget | null>(null);

    const [activeLogTab, setActiveLogTab] = useState<'student' | 'class'>('class');
    const [recordGuidePending, setRecordGuidePending] = useState<Record<'student' | 'class', boolean>>({
        student: false,
        class: false,
    });
    const [recordContextToast, setRecordContextToast] = useState('');
    const recordOwner = JSON.stringify([loginAccount?.phone, activeTeacherId, activeTeacherSpace.id]);
    const { plans: selectedClassGroupPlans, scoreResetAtByGroupId } = useClassGrouping<GroupPlan>(
        getClassGroupingStorageKey('teacher-mobile', activeTeacherSpace.id, selectedClassId),
    );
    const groupPerformanceByGroupId = useMemo(() => {
        const evaluations = Object.entries(recordLogsByOwner).flatMap(([owner, logs]) => (
            JSON.parse(owner)[2] === activeTeacherSpace.id
                ? logs.flatMap(log => log.status === 'done' && log.recordedAt ? getRecordEvents(log).flatMap(event => (
                    [...new Set(event.targets.filter(target => target.group).map(target => target.id))]
                        .filter(groupId => event.scores.length && countsTowardsGroupScore(event.occurredDate, log.recordedAt, scoreResetAtByGroupId?.[groupId]))
                        .map(groupId => ({ groupId, scoreChange: getEventTotalScore(event) }))
                )) : [])
                : []
        ));
        const allGroupIds = new Set<string>([
            ...selectedClassGroupPlans.flatMap(plan => plan.groups.map(group => group.id)),
            ...evaluations.map(item => item.groupId),
        ]);
        return Object.fromEntries([...allGroupIds].map(id => {
            const evaluated = summarizeGroupPerformance(evaluations, id);
            if (scoreResetAtByGroupId?.[id]) return [id, evaluated];
            const demo = createDemoGroupPerformanceSummary(id);
            return [id, {
                netScore: demo.netScore + evaluated.netScore,
                praiseCount: demo.praiseCount + evaluated.praiseCount,
                criticismCount: demo.criticismCount + evaluated.criticismCount,
                praiseScore: demo.praiseScore + evaluated.praiseScore,
                criticismScore: demo.criticismScore + evaluated.criticismScore,
            }];
        }));
    }, [recordLogsByOwner, activeTeacherSpace.id, selectedClassGroupPlans, scoreResetAtByGroupId]);
    const updateRecordLogs = useCallback((update: React.SetStateAction<TeacherRecordLog[]>) => {
        setRecordLogsByOwner(current => {
            const previous = current[recordOwner] ?? INITIAL_LOGS;
            const next = typeof update === 'function' ? update(previous) : update;
            return next === previous ? current : { ...current, [recordOwner]: next };
        });
    }, [recordOwner]);
    const recordPhotoDraft = useTeacherRecordPhotos(JSON.stringify([
        isAuthenticated, recordOwner, currentView,
        currentView === 'home_log' ? activeLogTab : null,
        currentView === 'class_detail' ? selectedClassId : null,
        currentView === 'student_team_detail' ? selectedStudentTeamId : null,
        isMultiSelectMode, Array.from(multiSelectIds).sort(),
    ]));
    useEffect(() => { groupPhotoTarget.current = null; }, [recordOwner, currentView, selectedClassId, isMultiSelectMode, multiSelectIds]);
    const [recordMode, setRecordMode] = useState<'voice' | 'camera' | 'text'>('voice');
    const [recordCandidateStudentIds, setRecordCandidateStudentIds] = useState<string[]>([]);

    useEffect(() => {
        if (!recordContextToast) return;
        const timer = window.setTimeout(() => setRecordContextToast(''), 2400);
        return () => window.clearTimeout(timer);
    }, [recordContextToast]);

    const handleSelectTeacherSpace = (spaceId: string) => {
        const nextSpace = teacherSpaceOptions.find(space => space.id === spaceId);
        if (!nextSpace) return;

        // 学校换了，预览滑块回到新学校配置对应的默认档位。
        onHeadteacherAssistantScopePreviewChange?.(null);

        const nextRecordScopes = resolveTeacherAppRecordScopes(edition, nextSpace);
        const nextRecordScope = nextRecordScopes.includes(activeLogTab) ? activeLogTab : nextRecordScopes[0] ?? 'student';
        setCurrentTeacherSpaceId(spaceId);
        if (edition === 'full' && loginPhone && nextSpace.type !== 'collaboration') {
            setRecentTeacherLogins(rememberRecentTeacherLoginSpace(recentTeacherLogins, loginPhone, spaceId));
        }
        setClassListTab('class');
        if (nextRecordScope !== activeLogTab) {
            setActiveLogTab(nextRecordScope);
            if (currentView === 'home_log') {
                setRecordContextToast(`已切换至${nextSpace.title}，当前为记录${nextRecordScope === 'class' ? '班级' : '学生'}`);
            }
        }
        setShowTeacherSpaceSheet(false);
    };

    // UI States
    const [showPlusMenu, setShowPlusMenu] = useState(false);
    const plusMenuRef = useRef<HTMLDivElement>(null);

    // --- Modal States (Lifted from MeView) ---
    const [showGenModal, setShowGenModal] = useState(false);
    const [showTermReportNotReadySheet, setShowTermReportNotReadySheet] = useState(false);
    const [showTermReportApplySheet, setShowTermReportApplySheet] = useState(false);
    const [termReportApplyInitialStep, setTermReportApplyInitialStep] = useState<'preview' | 'config'>('preview');
    const [schoolTermReportInitialTab, setSchoolTermReportInitialTab] = useState<'stats' | 'config'>('stats');
    const [schoolTermReportActiveTab, setSchoolTermReportActiveTab] = useState<'stats' | 'config'>('stats');
    const [schoolTermReportStatsPreviewOverride, setSchoolTermReportStatsPreviewOverride] = useState<SchoolTermReportStatsPreviewMode | null>(null);
    const [termReportEditionPreviewOverride, setTermReportEditionPreviewOverride] = useState<TermReportEditionPreviewMode | null>(null);
    const [classTermReportPreviewOverride, setClassTermReportPreviewOverride] = useState<ClassTermReportPreviewMode | null>(null);
    const [termReportTrackingPreviewOverride, setTermReportTrackingPreviewOverride] = useState<TermReportTrackingPreviewMode | null>(null);
    const [termReportApplyEnabled, setTermReportApplyEnabled] = useState<boolean>(readTermReportApplyEnabled);
    const [termReportAppliedVersion, setTermReportAppliedVersion] = useState(0);
    const [personalRecordThresholdMode, setPersonalRecordThresholdMode] = useState<PersonalRecordThresholdMode>('auto');
    const [genModalType, setGenModalType] = useState<'subject' | 'term'>('subject'); // Track which report type
    const [selectedTerm, setSelectedTerm] = useState(DEFAULT_TERM);
    const [selectedGradeScope, setSelectedGradeScope] = useState(DEFAULT_GRADE_SCOPE);
    const [selectedSubjectScope, setSelectedSubjectScope] = useState(DEFAULT_SUBJECT_SCOPE);
    const [showTermSelect, setShowTermSelect] = useState(false);
    const [showGradeSelect, setShowGradeSelect] = useState(false);
    const [showSubjectScopeSelect, setShowSubjectScopeSelect] = useState(false);
    const [showSuccessToast, setShowSuccessToast] = useState(false);
    const [successToastMessage, setSuccessToastMessage] = useState({
        title: 'AI 生成中...',
        body: '数据量较大，稍后可以在学生详情页进行查看',
    });
    const [isOverlayActive, setIsOverlayActive] = useState(false);
    const [teacherCampaigns, setTeacherCampaigns] = useState<TeacherCampaign[]>(() => readTeacherCampaigns());
    const [activeCampaignModal, setActiveCampaignModal] = useState<TeacherCampaign | null>(null);
    const [campaignOpportunityConsumed, setCampaignOpportunityConsumed] = useState(false);

    useEffect(() => {
        const refreshCampaigns = () => setTeacherCampaigns(readTeacherCampaigns());
        window.addEventListener(TEACHER_CAMPAIGNS_UPDATED_EVENT, refreshCampaigns);
        window.addEventListener('storage', refreshCampaigns);
        return () => {
            window.removeEventListener(TEACHER_CAMPAIGNS_UPDATED_EVENT, refreshCampaigns);
            window.removeEventListener('storage', refreshCampaigns);
        };
    }, []);

    useEffect(() => {
        if (!campaignPreviewEveryEntry) {
            // 正式投放模式在切换页面后继续寻找尚未达到频控的广告。
            setCampaignOpportunityConsumed(false);
        }
    }, [campaignPreviewEveryEntry, currentView]);

    // Keyboard States（打字草稿状态隔离在录入组件内部，避免每次敲字触发主页面整树重渲染）
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [hasInputDraft, setHasInputDraft] = useState(false);
    const [inputDraftResetKey, setInputDraftResetKey] = useState(0);
    const resetInputDraft = useCallback(() => {
        setInputDraftResetKey(key => key + 1);
        setHasInputDraft(false);
    }, []);

    useEffect(() => {
        if (!features.campaigns || !isAuthenticated || activeCampaignModal || campaignOpportunityConsumed) return undefined;
        const eligibleSurface = ['home_log', 'class_list', 'me'].includes(currentView);
        const safeToShow = eligibleSurface && !showKeyboard && !isOverlayActive && !showPlusMenu && !recordPhotoDraft.cameraOpen;
        if (!safeToShow) return undefined;
        const campaign = getNextTeacherCampaign(teacherCampaigns, activeTeacherId, activeTeacherEdition, undefined, {
            schoolId: activeTeacherSpace.type === 'school' ? activeTeacherSpace.id : undefined,
            role: activeTeacherSpace.role,
            isPaidPersonal: activeTeacherEdition === 'personal' ? false : undefined,
            page: currentView as 'home_log' | 'class_list' | 'me',
        }, {
            ignoreImpressionHistory: campaignPreviewEveryEntry,
        });
        if (!campaign) return undefined;

        let cancelled = false;
        const minimumDelay = new Promise<void>(resolve => {
            window.setTimeout(resolve, TEACHER_CAMPAIGN_MIN_DELAY_MS);
        });
        void Promise.all([
            minimumDelay,
            preloadCampaignImage(campaign.imageUrl),
        ]).then(([, imageReady]) => {
            if (cancelled) return;
            setCampaignOpportunityConsumed(true);
            if (!imageReady) return;
            recordTeacherCampaignEvent(campaign, activeTeacherId, 'impression');
            setActiveCampaignModal(campaign);
        });

        return () => {
            cancelled = true;
        };
    }, [features.campaigns, activeCampaignModal, activeTeacherEdition, activeTeacherId, campaignOpportunityConsumed, campaignPreviewEveryEntry, currentView, isAuthenticated, isOverlayActive, showKeyboard, showPlusMenu, teacherCampaigns, recordPhotoDraft.cameraOpen]);

    // Close plus menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (plusMenuRef.current && !plusMenuRef.current.contains(event.target as Node)) {
                setShowPlusMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // 助理子页面（含入口页与报告页）由页面自己持有滚动容器（标题栏需承接屏幕级角色背景），
    // 滚动记忆与恢复必须同时兼容这类页面内的滚动容器。
    const getScrollContainer = () => (
        document.querySelector<HTMLElement>('[data-view-scroll-root]')
        ?? document.getElementById('main-scroll-container')
    );

    useEffect(() => {
        if (pendingScrollTopRef.current === null) return;
        const targetScrollTop = pendingScrollTopRef.current;
        pendingScrollTopRef.current = null;
        const frame = window.requestAnimationFrame(() => {
            const container = getScrollContainer();
            if (container) container.scrollTop = targetScrollTop;
        });
        return () => window.cancelAnimationFrame(frame);
    }, [currentView]);

    const rememberCurrentScroll = () => {
        const container = getScrollContainer();
        if (container) scrollPositionsRef.current[currentView] = container.scrollTop;
    };

    // Helper to change view and push to history
    const navigateTo = (view: ViewState, fromGroup?: ClassGroupLocation) => {
        // 每次进入班主任助理都从学校配置档开始预览，避免上一次的预览被误当成线上配置。
        if (view === 'ai_headteacher_assistant' || view === 'ai_headteacher_assistant_v2') {
            onHeadteacherAssistantScopePreviewChange?.(null);
        }
        rememberCurrentScroll();
        pendingScrollTopRef.current = 0;
        setHistory(prev => [...prev, { view: currentView, group: fromGroup }]);
        setInitialClassGroup(undefined);
        setCurrentView(view);
        setShowTeacherSpaceSheet(false);

        // Reset multi-select when navigating away (optional, but good UX)
        if (view !== 'record_input') {
            setIsMultiSelectMode(false);
            setMultiSelectIds(new Set());
        }
    };

    const goBack = () => {
        if (history.length === 0) return;
        rememberCurrentScroll();
        const { view: prev, group } = history[history.length - 1];
        setInitialClassGroup(group);
        pendingScrollTopRef.current = scrollPositionsRef.current[prev] ?? 0;
        setHistory(prevHist => prevHist.slice(0, -1));
        setCurrentView(prev);

        // Reset multi-select when going back
        setIsMultiSelectMode(false);
        setMultiSelectIds(new Set());
    };

    const switchTab = (tab: ViewState) => {
        rememberCurrentScroll();
        pendingScrollTopRef.current = 0;
        setHistory([]);
        setCurrentView(tab);
        setShowTeacherSpaceSheet(false);

        // Reset multi-select
        setIsMultiSelectMode(false);
        setMultiSelectIds(new Set());
    };

    const resetAuthenticatedNavigation = () => {
        scrollPositionsRef.current = {};
        pendingScrollTopRef.current = 0;
        setHistory([]);
        setCurrentView('home_log');
        setSelectedClassId('');
        setClassListTab('class');
        setBatchStudentIds([]);
        setRecordCandidateStudentIds([]);
        setIsMultiSelectMode(false);
        setMultiSelectIds(new Set());
        setShowTeacherSpaceSheet(false);
        setShowPlusMenu(false);
        setShowGenModal(false);
        setShowTermSelect(false);
        setShowGradeSelect(false);
        setShowSubjectScopeSelect(false);
        setShowSuccessToast(false);
        setIsOverlayActive(false);
        setShowKeyboard(false);
        resetInputDraft();
        setActiveCampaignModal(null);
        setCampaignOpportunityConsumed(false);
    };

    const handleCampaignJump = (campaign: TeacherCampaign) => {
        const target = campaign.actionTarget?.trim();
        if (!target) return;

        recordTeacherCampaignEvent(campaign, activeTeacherId, 'click');
        setActiveCampaignModal(null);

        if (/^https?:\/\//i.test(target)) {
            window.open(target, '_blank', 'noopener,noreferrer');
            return;
        }

        const internalRoutes: Record<string, ViewState> = {
            '/teacher/records': 'home_log',
            '/teacher/classes': 'class_list',
            '/teacher/me': 'me',
        };
        const targetView = internalRoutes[target];
        if (targetView) switchTab(targetView);
    };

    const handleTeacherLogout = () => {
        resetAuthenticatedNavigation();
        setIsAuthenticated(false);
        setLoginAccount(null);
        setSupportAccessPreviewOverrides({});
        setPersonalProfileSetup(false);
    };

    const rememberTeacherSession = (session: TeacherLoginSession, profile: TeacherProfile, support?: RecentTeacherLogin['support']) => {
        if (edition !== 'full') return;
        setRecentTeacherLogins(rememberRecentTeacherLogin(recentTeacherLogins, {
            ...session, name: profile.name, schoolName: profile.schoolName || '个人空间', support,
        }));
    };

    const enterTeacherSession = (session: TeacherLoginSession | undefined, mode: 'login' | 'recent' | 'support' | 'preview', support?: RecentTeacherLogin['support']) => {
        resetAuthenticatedNavigation();
        setRecordContextToast('');
        onHeadteacherAssistantScopePreviewChange?.(null);
        const needsProfile = mode === 'login' && session?.spaceId === 'personal';
        if (session) {
            setLoginAccount(session.account);
            setCurrentTeacherSpaceId(session.spaceId);
            const nextSpace = TEACHER_SPACE_OPTIONS.find(space => space.id === session.spaceId);
            const scopes = nextSpace ? resolveTeacherAppRecordScopes(edition, nextSpace) : [];
            setActiveLogTab(scopes.includes('student') ? 'student' : scopes[0] ?? 'student');
            if (!needsProfile && mode !== 'preview') {
                rememberTeacherSession(session, getTeacherProfile(session.account.phone, session.spaceId), support);
            }
        }
        setPersonalProfileSetup(needsProfile);
        setIsAuthenticated(true);
    };

    const handleTeacherLogin = (session?: TeacherLoginSession) => enterTeacherSession(session, 'login');

    const handleSwitchDemoAccount: DemoTeacherSwitchHandler = async (phone, code, signal, dialogPreview) => {
        const operatorPhone = loginAccount?.phone;
        if (!canSwitchDemoAccount || !operatorPhone) return { error: '当前账号未获排查授权' };
        const result = await resolveDemoTeacherSwitch(operatorPhone, phone, code, simulatesSupportAccess, signal, dialogPreview);
        if (!signal.aborted && 'session' in result) {
            if (dialogPreview?.codeEntered !== undefined) enterTeacherSession(result.session, 'preview');
            else enterTeacherSession(result.session, 'support', { operatorPhone, preview: simulatesSupportAccess });
        }
        return result;
    };

    const handleSwitchRecentAccount = async (phone: string, signal: AbortSignal): Promise<string | undefined> => {
        const login = availableRecentLogins.find(entry => entry.account.phone === phone);
        if (!login || !isAuthenticated || phone === loginAccount?.phone || signal.aborted) return '该账号暂时无法切换，请重新登录';
        if (login.support) {
            const result = await resolveDemoTeacherSwitch(loginPhone, phone, undefined, login.support.preview, signal);
            if ('error' in result) return result.error;
            if ('needsSecurityCode' in result) return '请先在「问题排查」中验证安全码';
            if (!signal.aborted) {
                const { account } = result.session;
                const { spaceId } = getRecentTeacherLoginDestination(login, account);
                enterTeacherSession({ account, spaceId }, 'support', login.support);
            }
        } else {
            const { spaceId } = getRecentTeacherLoginDestination(login);
            enterTeacherSession({ account: login.account, spaceId }, 'recent');
        }
    };

    const handlePersonalProfileSubmit = ({ name, schoolName }: { name: string; schoolName: string }) => {
        const profile = { ...teacherProfile, name, schoolName };
        saveTeacherProfile('personal', profile);
        if (loginAccount) rememberTeacherSession({ account: loginAccount, spaceId: 'personal' }, profile);
        setPersonalProfileSetup(false);
    };

    const handleSelectClass = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('class_detail');
    };

    const handleViewClassReport = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('class_report');
    };

    const handleViewLeaderboard = () => {
        navigateTo('class_leaderboard');
    };

    const handleViewClassEvaluationRecords = () => {
        navigateTo('class_evaluation_records');
    };

    const handleViewLeaderReport = () => {
        navigateTo('leader_report');
    };

    const handleSelectStudent = (student: Student, fromGroup?: ClassGroupLocation) => {
        setSelectedStudent(studentOverrides[student.id] ?? student);
        setStudentDetailInitialSection('evaluation');
        setStudentDetailTerm(CURRENT_STUDENT_TERM.value);
        navigateTo('student_detail', fromGroup);
    };

    // 订阅共享人脸库：老师录入人脸后，所有展示学生头像的页面一起刷新。
    const studentFaceLibraryVersion = useStudentFaceLibrary();

    const currentRosterVersions = useMemo(
        () => getCurrentRosterVersions(homeworkRosterVersions),
        [homeworkRosterVersions],
    );

    const getMergedStudentsForClass = useCallback((classId: string, showRecordedFaces = true) => {
        const sourceClassInfo = teacherDemoClasses.find(classInfo => classInfo.id === classId);
        const currentClassInfo = classes.find(classInfo => classInfo.id === classId) ?? sourceClassInfo;
        const importedRoster = currentRosterVersions
            .find(roster => roster.classId === classId && (roster.version > 1 || !sourceClassInfo));
        const sourceStudents: Student[] = importedRoster
            ? importedRoster.students.map((student, index) => ({
                id: student.studentId,
                studentNo: student.studentNo,
                name: student.name,
                gender: index % 2 === 0 ? 'male' : 'female',
                grade: currentClassInfo?.gradeLevel ?? importedRoster.className.split('级')[0],
                class: currentClassInfo?.name ?? importedRoster.className,
                status: student.status,
            }))
            : GET_MOCK_STUDENTS_FOR_CLASS(classId);
        const sourceStudentIds = new Set(sourceStudents.map(student => student.id));
        const addedStudents = (studentAdditionsByClassId[classId] ?? [])
            .filter(student => !sourceStudentIds.has(student.id));
        const mergedStudents = [...sourceStudents, ...addedStudents].map(student => {
            const mergedStudent = studentOverrides[student.id] ?? student;
            if (!sourceClassInfo || !currentClassInfo || mergedStudent.class !== sourceClassInfo.name) return mergedStudent;
            return {
                ...mergedStudent,
                class: currentClassInfo.name,
                grade: currentClassInfo.gradeLevel,
            };
        });
        const pickAvatar = createClassStudentAvatarPicker(
            classId, currentClassInfo?.gradeLevel ?? importedRoster?.className, mergedStudents,
        );
        const studentsWithAvatars = mergedStudents.map(student => student.avatar
            ? student : { ...student, avatar: pickAvatar(student.gender) });
        // 只用原名册预置演示人脸，避免新分配的头像被当成已录入人脸。
        seedClassFaceLibrary(classId, mergedStudents);
        return showRecordedFaces ? applyFaceAvatars(studentsWithAvatars) : studentsWithAvatars;
    }, [classes, currentRosterVersions, studentAdditionsByClassId, studentOverrides, studentFaceLibraryVersion]);

    useEffect(() => {
        if (!isAuthenticated) return;
        const targetClassIds = new Set<string>(['c_2026_1', 'c_2025_4', 'c_2025_1']);
        if (selectedClassId) targetClassIds.add(selectedClassId);
        ensureDemoClassTermReportShowcaseBatch(
            Array.from(targetClassIds).map(classId => ({
                spaceId: activeTeacherSpace.id,
                classId,
                students: () => getMergedStudentsForClass(classId),
            })),
        );
    }, [activeTeacherSpace.id, getMergedStudentsForClass, isAuthenticated, selectedClassId]);

    const coinLedgerToday = useMemo(() => new Date(), []);

    const getActiveRoster = (classId: string) => getMergedStudentsForClass(classId)
        .filter(student => (student.status ?? 'active') === 'active');

    const getBaseCoinLedger = (classId: string) => createDemoCoinLedger({
        classId,
        students: getActiveRoster(classId),
        operator: INITIAL_TEACHER_PROFILES_BY_SPACE[activeTeacherSpace.id]?.name ?? DEFAULT_TEACHER_PROFILE.name,
        today: coinLedgerToday,
    });

    const getCoinLedgerForClass = (classId: string, account = coinAccount): CampusCoinLedgerEntry[] => (
        classId ? applyCoinLedgerPatch(getBaseCoinLedger(classId), account.classPatches[classId] ?? EMPTY_COIN_LEDGER_PATCH) : []
    );

    const getStudentVendingCorrections = (studentId: string, account: DemoCoinAccountState) => (
        Object.values(account.vendingCorrections).filter(record => record.studentId === studentId)
    );

    const getStudentCoinAssets = (studentId: string, account = coinAccount) => {
        const base = GET_MOCK_CAMPUS_COIN_DETAIL({ id: studentId });
        let balance = base.balance + getStudentVendingCorrections(studentId, account)
            .reduce((total, record) => total + getVendingCorrectionBalanceChange(record), 0);
        let bankDeposit = base.bankDeposit;
        for (const patch of Object.values(account.classPatches)) {
            const change = getCoinLedgerAssetChange(patch, studentId);
            balance += change.balance;
            bankDeposit += change.bankDeposit;
        }
        return { balance: normalizeCoinBalance(balance), bankDeposit: normalizeCoinBalance(bankDeposit) };
    };

    const vendingExchangeActions: VendingExchangeActions = {
        preview: record => canCorrectVendingRecord(record)
            ? getVendingCorrectionPreview(record, getStudentCoinAssets(record.studentId).balance)
            : null,
        confirm: (record, expected) => updateDemoCoinAccount(activeTeacherSpace.id, current => {
            const latest = current.vendingCorrections[record.id] ?? record;
            if (!canCorrectVendingRecord(latest)) throw new Error('你没有权限处理这笔兑换');
            if ((latest.operations?.length ?? 0) !== (record.operations?.length ?? 0)) {
                throw new Error('这笔兑换已更新，请核对后再操作');
            }
            const available = getStudentCoinAssets(latest.studentId, current).balance;
            const preview = getVendingCorrectionPreview(latest, available);
            if (!preview || preview.type !== expected.type || preview.amount !== expected.amount) {
                throw new Error('兑换状态或余额已变化，请核对后重新确认');
            }
            const time = new Date();
            const corrected = applyVendingCorrection(latest, preview, {
                id: teacherProfile.id,
                name: teacherProfile.name,
                time: `${formatCoinLedgerTimeValue(time)}:${String(time.getSeconds()).padStart(2, '0')}`,
            });
            return {
                state: { ...current, vendingCorrections: { ...current.vendingCorrections, [record.id]: corrected } },
                result: corrected.operations[corrected.operations.length - 1],
            };
        }),
    };

    const handleRecordCoinTransaction = async (
        classId: string, type: 'redeem' | 'clear', shares: CampusCoinLedgerShare[], productName?: string,
    ) => {
        if (!classId || !shares.length) return;
        const entry = createCoinLedgerEntry({
            classId, type, time: formatCoinLedgerTimeValue(new Date()), operator: teacherProfile.name, productName, shares,
        });
        await updateDemoCoinAccount(activeTeacherSpace.id, current => {
            for (const share of shares) {
                const assets = getStudentCoinAssets(share.studentId, current);
                const availableChanged = type === 'clear' ? share.amount !== assets.balance : share.amount > assets.balance;
                const bankChanged = !!share.bankAmount && share.bankAmount !== assets.bankDeposit;
                if (availableChanged || bankChanged) {
                    throw new Error('学生余额已变化，请核对后重试');
                }
            }
            const classPatches = {
                ...current.classPatches,
                [classId]: recordCoinLedgerEntry(current.classPatches[classId] ?? EMPTY_COIN_LEDGER_PATCH, entry),
            };
            return { state: { ...current, classPatches }, result: undefined };
        });
    };

    const handleRevokeCoinLedgerEntry = async (classId: string, entryId: string) => {
        if (!classId) return;
        const revokedAt = formatCoinLedgerTimeValue(new Date());
        await updateDemoCoinAccount(activeTeacherSpace.id, current => {
            const patch = current.classPatches[classId] ?? EMPTY_COIN_LEDGER_PATCH;
            if (patch.revocationsById[entryId]) return { state: current, result: undefined };
            const currentEntry = patch.entries.find(entry => entry.id === entryId);
            const originalEntry = currentEntry ? undefined : getBaseCoinLedger(classId).find(entry => entry.id === entryId);
            const target = currentEntry ?? originalEntry;
            if (!target || !isCoinLedgerEntryRevocable(target)) throw new Error('这笔班级兑换无法撤回');
            const revoked = revokeCoinLedgerEntry(patch, entryId, revokedAt, teacherProfile.name, originalEntry);
            return {
                state: { ...current, classPatches: { ...current.classPatches, [classId]: revoked } },
                result: undefined,
            };
        });
    };

    const activeStudentCoinAssets = getStudentCoinAssets(activeStudent.id);
    const activeStudentCampusCoinDetail = useMemo(() => {
        if (currentView !== 'student_coin_detail') return activeCampusCoinDetail;
        const entries = getCoinLedgerForClass(activeStudentClassId);
        const { expenses, incomes } = getVendingExchangeCoinFlows(getStudentVendingCorrections(activeStudent.id, coinAccount));
        return {
            ...activeCampusCoinDetail,
            ...activeStudentCoinAssets,
            issueRecords: [...activeCampusCoinDetail.issueRecords, ...expandCoinLedgerRefundsForStudent(entries, activeStudent.id), ...incomes],
            consumeRecords: [...activeCampusCoinDetail.consumeRecords, ...expandCoinLedgerForStudent(entries, activeStudent.id), ...expenses],
        };
    }, [activeCampusCoinDetail, activeStudent.id, activeStudentClassId, activeStudentCoinAssets, coinAccount, currentView]);

    const activeSpaceStudents = useMemo(
        () => activeSpaceClasses.flatMap(classInfo => getMergedStudentsForClass(classInfo.id)),
        [activeSpaceClasses, getMergedStudentsForClass],
    );
    const searchStudentsByExactName = (query: string): StudentTeamSearchResult[] => {
        const normalizedQuery = query.trim().replace(/\s+/g, '');
        if (!normalizedQuery) return [];
        return activeSpaceStudents
            .filter(student => (
                (student.status ?? 'active') === 'active'
                && student.name.trim().replace(/\s+/g, '') === normalizedQuery
            ))
            .map(student => {
                const classInfo = activeSpaceClasses.find(item => item.name === student.class);
                return {
                    id: student.id,
                    name: student.name,
                    gender: student.gender,
                    grade: student.grade,
                    class: student.class,
                    avatar: student.avatar,
                    classLabel: classInfo
                        ? getTeacherClassDisplayName(classInfo, activeTeacherSpace)
                        : student.class,
                };
            });
    };
    const activeTeacherClassIds = useMemo(() => new Set([
        ...teacherProfile.teachingAssignments.map(item => item.classId),
        ...teacherProfile.homeroomClassIds,
        ...(teacherProfile.deputyHomeroomClassIds ?? []),
    ]), [teacherProfile.teachingAssignments, teacherProfile.homeroomClassIds, teacherProfile.deputyHomeroomClassIds]);
    const studentTeamEditableClasses = useMemo(() => (
        isSchoolManager
            ? activeSpaceClasses
            : activeSpaceClasses.filter(classInfo => activeTeacherClassIds.has(classInfo.id))
    ), [isSchoolManager, activeSpaceClasses, activeTeacherClassIds]);
    const activeSpaceStudentById = useMemo(
        () => new Map(activeSpaceStudents.map(student => [student.id, student])),
        [activeSpaceStudents],
    );
    const hasSchoolWideRecordAccess = activeTeacherSpace.type === 'school'
        && (
            activeTeacherSpace.role === 'leader'
            || activeTeacherSpace.role === 'administrator'
            || isSchoolManager
        );
    const recordAuthorizedClasses = useMemo(() => (
        hasSchoolWideRecordAccess || activeTeacherSpace.type !== 'school'
            ? activeSpaceClasses
            : activeSpaceClasses.filter(classInfo => activeTeacherClassIds.has(classInfo.id))
    ), [hasSchoolWideRecordAccess, activeTeacherSpace.type, activeSpaceClasses, activeTeacherClassIds]);
    const recordAuthorizedClassNames = useMemo(
        () => new Set(recordAuthorizedClasses.map(classInfo => classInfo.name)),
        [recordAuthorizedClasses],
    );
    const recordStudentTargets = useMemo<RecordTarget[]>(
        () => activeSpaceStudents
            .filter(student => recordAuthorizedClassNames.has(student.class))
            .map(student => ({ id: student.id, name: student.name, className: student.class })),
        [activeSpaceStudents, recordAuthorizedClassNames],
    );
    const getGroupRecordTargets = useCallback((classInfo: ClassInfo): RecordTarget[] => {
        const { plans } = readClassGrouping<GroupPlan>(getClassGroupingStorageKey('teacher-mobile', activeTeacherSpace.id, classInfo.id));
        if (plans.length === 0) return [];
        const members = new Map(getMergedStudentsForClass(classInfo.id)
            .filter(student => (student.status ?? 'active') === 'active')
            .map(student => [student.id, { id: student.id, name: student.name, className: classInfo.name }] as const));
        return plans.flatMap(plan => plan.groups.map(group => ({
            id: group.id,
            name: group.name,
            className: classInfo.name,
            group: {
                classId: classInfo.id, planId: plan.id, planName: plan.name,
                memberIds: group.memberIds.filter(id => members.has(id)),
                members: group.memberIds.flatMap(id => members.get(id) ?? []),
            },
        }))).filter(target => target.group.memberIds.length > 0);
    }, [activeTeacherSpace.id, getMergedStudentsForClass]);
    const recordGroupTargets = useMemo<RecordTarget[]>(
        () => activeSpaceClasses
            .filter(classInfo => activeTeacherSpace.type !== 'school' || isSchoolManager || activeTeacherClassIds.has(classInfo.id))
            .flatMap(getGroupRecordTargets),
        [activeSpaceClasses, activeTeacherSpace.type, isSchoolManager, activeTeacherClassIds, getGroupRecordTargets, selectedClassGroupPlans],
    );
    const recordAnalysis = useTeacherRecordAnalysis({
        setLogs: updateRecordLogs,
        classes: recordAuthorizedClasses,
        studentTargets: recordStudentTargets,
        groupTargets: recordGroupTargets,
        onStudentEvaluationChange: (record, remove) => {
            for (const classInfo of activeSpaceClasses) {
                const members = new Set(getMergedStudentsForClass(classInfo.id).map(student => student.id));
                updateClassPetEvaluation(activeTeacherSpace.id, classInfo.id, record.studentIds.filter(id => members.has(id)), { id: record.id, score: record.score, recordedAt: record.recordedAt }, remove);
            }
        },
    });
    const getSelectedRecordGroups = () => {
        if (currentView === 'class_detail' && recordPhotoDraft.photos.length && groupPhotoTarget.current?.group?.classId === selectedClassId) {
            return [groupPhotoTarget.current];
        }
        if (currentView !== 'class_detail' || !isMultiSelectMode || !classGroupSelectionState.active || !selectedClassInfo) return [];
        return getGroupRecordTargets(selectedClassInfo).filter(target => classGroupSelectionState.groupIds?.includes(target.id));
    };
    const getStudentLabelById = (studentId: string): StudentTeamLabel | undefined => {
        const student = activeSpaceStudentById.get(studentId);
        if (!student) return undefined;
        const classInfo = activeSpaceClasses.find(item => item.name === student.class);
        return {
            name: student.name,
            classLabel: classInfo ? getTeacherClassDisplayName(classInfo, activeTeacherSpace) : student.class,
            avatar: student.avatar || (student.gender === 'female' ? ASSETS.AVATAR.GENERIC_GIRL : ASSETS.AVATAR.GENERIC_BOY),
            studentNo: student.studentNo || student.id,
        };
    };
    const selectedStudentTeam = activeSpaceStudentTeams.find(team => team.id === selectedStudentTeamId);
    const selectedStudentTeamStudents = selectedStudentTeam
        ? selectedStudentTeam.memberIds
            .map(studentId => activeSpaceStudentById.get(studentId))
            .filter((student): student is Student => Boolean(student) && (student.status ?? 'active') === 'active')
        : [];
    const selectedStudentTeamCandidateIds = selectedStudentTeamStudents.map(student => student.id);

    const handleSelectStudentTeam = (teamId: string) => {
        setClassListTab('team');
        setSelectedStudentTeamId(teamId);
        navigateTo('student_team_detail');
    };

    const handleSelectStudentTeamInfo = (teamId: string) => {
        setSelectedStudentTeamId(teamId);
        navigateTo('student_team_info');
    };

    const handleSelectStudentTeamReport = (teamId: string) => {
        setSelectedStudentTeamId(teamId);
        navigateTo('student_team_report');
    };

    const handleCreateStudentTeam = (value: StudentTeamEditorValue) => {
        const teamId = `team-${Date.now()}`;
        setStudentTeams(current => [...current, {
            id: teamId,
            spaceId: activeTeacherSpace.id,
            name: value.name,
            ownerId: activeTeacherId,
            ownerName: teacherProfile.name,
            collaboratorIds: [],
            collaboratorNames: [],
            visibility: value.visibility,
            memberIds: value.memberIds,
            avatarKey: value.avatarKey ?? 'sports-basketball',
            status: 'active',
        }]);
        setSelectedStudentTeamId(teamId);
        navigateTo('student_team_detail');
    };

    const handleUpdateStudentTeam = (teamId: string, value: StudentTeamEditorValue) => {
        const team = studentTeams.find(item => item.id === teamId);
        if (!team || team.ownerId !== activeTeacherId) return;
        setStudentTeams(current => current.map(item => item.id === teamId
            ? { ...item, name: value.name, memberIds: value.memberIds, visibility: value.visibility, avatarKey: value.avatarKey ?? item.avatarKey ?? 'sports-basketball' }
            : item));
    };

    const handleArchiveStudentTeam = (teamId: string) => {
        const team = studentTeams.find(item => item.id === teamId);
        if (!team || team.ownerId !== activeTeacherId) return;
        setStudentTeams(current => current.map(item => item.id === teamId
            ? { ...item, status: 'archived' }
            : item));
        if ((currentView === 'student_team_detail' || currentView === 'student_team_info') && selectedStudentTeamId === teamId) goBack();
    };

    const handleJoinStudentTeam = (teamId: string) => {
        const team = studentTeams.find(item => item.id === teamId);
        if (!team || team.ownerId === activeTeacherId || team.collaboratorIds.includes(activeTeacherId)) return;
        setStudentTeams(current => current.map(item => item.id === teamId
            ? {
                ...item,
                collaboratorIds: [...item.collaboratorIds, activeTeacherId],
                collaboratorNames: [...item.collaboratorNames, teacherProfile.name],
            }
            : item));
    };

    const handleRemoveStudentTeamCollaborator = (teamId: string, collaboratorId: string) => {
        const team = studentTeams.find(item => item.id === teamId);
        if (!team || team.ownerId !== activeTeacherId) return;
        setStudentTeams(current => current.map(item => {
            if (item.id !== teamId) return item;
            const index = item.collaboratorIds.indexOf(collaboratorId);
            if (index < 0) return item;
            return {
                ...item,
                collaboratorIds: item.collaboratorIds.filter(id => id !== collaboratorId),
                collaboratorNames: item.collaboratorNames.filter((_, nameIndex) => nameIndex !== index),
            };
        }));
    };

    const handleTransferStudentTeamOwner = (teamId: string, nextOwnerId: string) => {
        const team = studentTeams.find(item => item.id === teamId);
        if (!team || team.ownerId !== activeTeacherId || !team.collaboratorIds.includes(nextOwnerId)) return;
        const nextOwnerIndex = team.collaboratorIds.indexOf(nextOwnerId);
        const nextOwnerName = team.collaboratorNames[nextOwnerIndex] ?? '';
        setStudentTeams(current => current.map(item => {
            if (item.id !== teamId) return item;
            return {
                ...item,
                ownerId: nextOwnerId,
                ownerName: nextOwnerName,
                collaboratorIds: [...item.collaboratorIds.filter(id => id !== nextOwnerId), activeTeacherId],
                collaboratorNames: [...item.collaboratorNames.filter((_, index) => index !== nextOwnerIndex), teacherProfile.name],
            };
        }));
    };

    const handleChangeStudentBasicInfo = (student: Student) => {
        setStudentOverrides(prev => ({ ...prev, [student.id]: student }));
        setSelectedStudent(student);
    };

    const handleRestoreStudentStatus = (student: Student) => {
        const nextStudent = { ...student, status: 'active' as const };
        setStudentOverrides(prev => ({ ...prev, [student.id]: nextStudent }));
        setSelectedStudent(prev => prev.id === student.id ? nextStudent : prev);
    };

    const handleUpdateStudentStatus = (student: Student, status: Student['status']) => {
        const nextStudent = { ...student, status };
        setStudentOverrides(prev => ({ ...prev, [student.id]: nextStudent }));
        setSelectedStudent(nextStudent);
    };

    const handleUpdateEvaluationRecord = (nextRecord: StudentEvaluationRecord) => {
        const resolveLogEventId = (id: string): string | null => {
            if (id.startsWith('record-log:')) return id.slice('record-log:'.length);
            if (id.startsWith('live-report:')) {
                const rest = id.slice('live-report:'.length);
                const colonIdx = rest.indexOf(':');
                return colonIdx >= 0 ? rest.slice(0, colonIdx) : rest;
            }
            return null;
        };
        const targetEventId = resolveLogEventId(nextRecord.id);
        if (targetEventId) {
            const nextIndicatorScores = getStudentEvaluationIndicatorScores(nextRecord);
            setRecordLogsByOwner(current => {
                const updated: typeof current = {};
                Object.entries(current).forEach(([owner, logs]) => {
                    updated[owner] = logs.map(log => {
                        if (!log.events?.some(event => event.id === targetEventId)) return log;
                        return {
                            ...log,
                            events: log.events.map(event => (
                                event.id === targetEventId
                                    ? {
                                        ...event,
                                        occurredDate: nextRecord.evaluation_date.slice(0, 10),
                                        aiSummary: nextRecord.aiComment,
                                        scores: nextIndicatorScores.length > 0
                                            ? nextIndicatorScores.map((entry, idx) => ({
                                                id: event.scores[idx]?.id ?? `${event.id}_score_${idx}`,
                                                label: entry.indicatorPath.join('-'),
                                                value: entry.scoreChange,
                                            }))
                                            : event.scores,
                                        photos: nextRecord.images !== undefined
                                            ? nextRecord.images.map((url, idx) => {
                                                const existing = event.photos?.find(photo => photo.url === url);
                                                return existing ?? {
                                                    id: `${event.id}_photo_${idx}`,
                                                    url,
                                                };
                                            })
                                            : event.photos,
                                        tagIds: nextRecord.tagIds ? [...nextRecord.tagIds] : [],
                                        editedByTeacher: true,
                                    }
                                    : event
                            )),
                        };
                    });
                });
                return updated;
            });
            return;
        }
        const targetStudentId = 'studentId' in nextRecord && typeof (nextRecord as { studentId?: unknown }).studentId === 'string'
            ? (nextRecord as { studentId: string }).studentId
            : activeStudent.id;
        setEvaluationRecordsByStudentId(current => {
            const studentRecords = current[targetStudentId] ?? createInitialStudentEvaluationRecords();
            return {
                ...current,
                [targetStudentId]: studentRecords.map(record => record.id === nextRecord.id ? nextRecord : record),
            };
        });
    };

    const handleDeleteEvaluationRecord = (recordId: string, explicitStudentId?: string) => {
        let logEventId: string | null = null;
        let targetStudentId: string | undefined = explicitStudentId;

        if (recordId.startsWith('record-log:')) {
            logEventId = recordId.slice('record-log:'.length);
            targetStudentId = targetStudentId ?? activeStudent.id;
        } else if (recordId.startsWith('live-report:')) {
            const rest = recordId.slice('live-report:'.length);
            const colonIdx = rest.indexOf(':');
            if (colonIdx >= 0) {
                logEventId = rest.slice(0, colonIdx);
                targetStudentId = rest.slice(colonIdx + 1) || targetStudentId;
            } else {
                logEventId = rest;
            }
        }

        if (logEventId) {
            setRecordLogsByOwner(current => {
                const updated: typeof current = {};
                Object.entries(current).forEach(([owner, logs]) => {
                    updated[owner] = logs.flatMap(log => {
                        if (!log.events?.some(event => event.id === logEventId)) return [log];
                        const nextEvents = log.events.flatMap(event => {
                            if (event.id !== logEventId) return [event];
                            if (!targetStudentId) return [];
                            if (event.targets.some(target => Boolean(target.group))) {
                                const remainingStudents = getRecordEventStudents(event).filter(stu => stu.id !== targetStudentId);
                                return [{
                                    ...event,
                                    studentTargets: remainingStudents,
                                    editedByTeacher: true,
                                }];
                            }
                            const nextTargets = event.targets.filter(target => target.id !== targetStudentId);
                            if (nextTargets.length === 0) return [];
                            return [{
                                ...event,
                                targets: nextTargets,
                                ...(event.studentTargets ? {
                                    studentTargets: event.studentTargets.filter(stu => stu.id !== targetStudentId),
                                } : {}),
                                editedByTeacher: true,
                            }];
                        });
                        if (nextEvents.length === 0) return [];
                        return [{ ...log, events: nextEvents }];
                    });
                });
                return updated;
            });
            setRecordContextToast('已删除评价记录');
            return;
        }

        setEvaluationRecordsByStudentId(current => {
            if (targetStudentId) {
                const studentRecords = current[targetStudentId] ?? createInitialStudentEvaluationRecords();
                return {
                    ...current,
                    [targetStudentId]: studentRecords.filter(record => record.id !== recordId),
                };
            }
            const next: typeof current = {};
            Object.entries(current).forEach(([stuId, list]) => {
                next[stuId] = list.filter(record => record.id !== recordId);
            });
            return next;
        });
        setRecordContextToast('已删除评价记录');
    };

    const openSharedEvaluationRecordsPage = <TRecord extends ClassReportEvaluationRecord>(
        payload: SharedEvaluationRecordsPagePayload<TRecord>,
    ) => {
        setSharedEvaluationRecordsPage(payload);
        navigateTo('shared_evaluation_records');
    };

    const handleViewTermReport = (growthReport?: { id: string; title: string; date: string; generatedAt?: string }) => {
        setStudentDetailInitialSection('report');
        if (growthReport) {
            setActiveTermReportMeta({
                reportId: `monthly-${growthReport.id}`,
                reportTitle: formatMonthlyReportTitle({ title: growthReport.title, date: growthReport.date }),
                kind: 'monthly',
                generatedAt: growthReport.generatedAt ?? growthReport.date,
            });
        } else {
            setActiveTermReportMeta({
                reportId: TERM_REPORT_ID,
                reportTitle: formatStudentReportDisplayTitle('term'),
                kind: 'term',
                generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
            });
        }
        navigateTo('term_report');
    };

    const handleReviewPendingTermReports = (
        firstPendingStudent: Student,
        reviewPendingOnly = true,
        termValue = CURRENT_STUDENT_TERM.value,
    ) => {
        const targetReportId = buildTermReportIdForTerm(termValue);
        if (reviewPendingOnly && termValue === CURRENT_STUDENT_TERM.value) {
            const currentVisibility = loadStudentReportVisibility({
                spaceId: activeTeacherSpace.id,
                studentId: firstPendingStudent.id,
                reportId: targetReportId,
                kind: 'term',
                generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
            });
            if (!isTermReportPendingConfirmation(currentVisibility)) {
                saveStudentReportVisibility(
                    {
                        spaceId: activeTeacherSpace.id,
                        studentId: firstPendingStudent.id,
                        reportId: targetReportId,
                        kind: 'term',
                        generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
                    },
                    getDefaultStudentReportVisibility('term', { generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT }),
                );
            }
        }
        setSelectedStudent(firstPendingStudent);
        setActiveTermReportMeta({
            reportId: targetReportId,
            reportTitle: formatStudentReportDisplayTitle('term'),
            kind: 'term',
            generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
            reviewPendingOnly: reviewPendingOnly && termValue === CURRENT_STUDENT_TERM.value,
        });
        navigateTo('term_report');
    };

    const handleOpenTermReportTracking = (
        classId?: string,
        options?: { source?: 'class' | 'school' | 'personal_me'; initialTerm?: string },
    ) => {
        if (classId) {
            setSelectedClassId(classId);
        }
        setTermReportTrackingSource(options?.source ?? 'class');
        setTermReportTrackingTerm(options?.initialTerm ?? CURRENT_STUDENT_TERM.value);
        setTermReportTrackingPreviewOverride(null);
        navigateTo('term_report_tracking');
    };

    const handleOpenSchoolTermReportHistory = () => {
        setSchoolTermReportTerm(CURRENT_STUDENT_TERM.value);
        setSchoolTermReportInitialTab('stats');
        setSchoolTermReportActiveTab('stats');
        setSchoolTermReportStatsPreviewOverride(null);
        navigateTo('school_term_report_overview');
    };

    const handleOpenSchoolTermReportOverview = () => {
        // 学校版与个人版保持一致：三态统一进入「期末报告」双页签页（数据统计 | 报告配置）
        // 学期默认永远选中当前学期（对齐学生个人详情页规则）
        setSchoolTermReportTerm(CURRENT_STUDENT_TERM.value);
        setSchoolTermReportStatsPreviewOverride(null);
        setTermReportEditionPreviewOverride(null);
        const defaultTab = currentTermReportPreviewStatus === 'open' ? 'config' : 'stats';
        setSchoolTermReportInitialTab(defaultTab);
        setSchoolTermReportActiveTab(defaultTab);
        navigateTo('school_term_report_overview');
    };

    const handleViewRewardVerification = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('reward_verification');
    };

    const canIssueMedalsInClass = (classId: string) => features.classManagement
        && activeSpaceClasses.some(classInfo => classInfo.id === classId)
        && (!schoolMedalSettings || canIssueSchoolMedals(schoolMedalSettings, teacherProfile, classId));

    const handleIssueSchoolMedals = async (studentIds: string[], medalIds: string[]) => {
        if (!schoolMedalSettings || !canIssueMedalsInClass(selectedClassId)) throw new Error('学校已关闭奖章功能或调整了发放权限');
        const activeStudentIds = new Set(getMergedStudentsForClass(selectedClassId)
            .filter(student => (student.status ?? 'active') === 'active')
            .map(student => student.id));
        if (studentIds.some(id => !activeStudentIds.has(id))) throw new Error('班级学生已更新，请返回修改');
        const composed = await issueSchoolMedals(activeTeacherSpace.id, teacherProfile, selectedClassId, studentIds, medalIds);
        if (!composed.length) return '发放成功';
        if (composed.length === 1) {
            const name = getSchoolMedalCatalog(schoolMedalSettings).find(medal => medal.id === composed[0].medalId)?.name;
            if (name) return `发放成功，已合成「${name}」`;
        }
        return `发放成功，另有 ${composed.length} 枚奖章自动合成`;
    };

    const handleViewMedalIssuance = (classId: string) => {
        if (!canIssueMedalsInClass(classId)) return;
        setSelectedClassId(classId);
        navigateTo('medal_issuance');
    };

    const handleViewFaceUpdate = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('face_update');
    };

    const handleViewBankPassword = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('bank_password');
    };

    const handleViewHomeworkEntry = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('homework_entry');
    };

    const handleSaveHomeworkAssignment = (assignment: HomeworkAssignment) => {
        setHomeworkAssignments(current => {
            const exists = current.some(item => item.id === assignment.id);
            return exists
                ? current.map(item => item.id === assignment.id ? assignment : item)
                : [assignment, ...current];
        });
    };

    const handleSubmitRecognizedHomework = (recognizedAssignments: HomeworkAssignment[]) => {
        let saved = 0;
        let skipped = 0;
        const next = [...homeworkAssignments];
        recognizedAssignments.forEach(assignment => {
            if (getHomeworkConflict(assignment, next) !== 'none') {
                skipped += 1;
                return;
            }
            next.unshift(assignment);
            saved += 1;
        });
        setHomeworkAssignments(next);
        return { saved, skipped };
    };

    const handleSyncRecognizedHomework = (recognizedAssignments: HomeworkAssignment[]) => {
        const recognizedIds = new Set(recognizedAssignments.map(assignment => assignment.id));
        setHomeworkAssignments(current => [
            ...recognizedAssignments,
            ...current.filter(assignment => !recognizedIds.has(assignment.id)),
        ]);
    };

    const handleDeleteHomeworkImportTask = (task: HomeworkImportDraft) => {
        const assignmentIds = new Set(task.assignments.map(assignment => assignment.id));
        setHomeworkAssignments(current => current.filter(assignment => !assignmentIds.has(assignment.id)));
        setHomeworkImportTasks(current => current.filter(item => item.id !== task.id));
    };

    const handleViewStudentBatchEdit = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('student_batch_edit');
    };

    const handleSaveStudentBatch = (students: Student[]) => {
        setStudentOverrides(current => {
            const next = { ...current };
            students.forEach(student => {
                next[student.id] = student;
            });
            return next;
        });
        setCurrentView('class_detail');
    };

    const handleAddStudents = (drafts: AddStudentDraft[]) => {
        const classInfo = classes.find(item => item.id === selectedClassId);
        if (!classInfo || drafts.length === 0) return;
        const existingStudents = getMergedStudentsForClass(selectedClassId, false);
        const pickAvatar = createClassStudentAvatarPicker(selectedClassId, classInfo.gradeLevel, existingStudents);
        const createdAt = Date.now();
        const addedStudents = drafts.map((draft, index): Student => ({
            id: `student-added-${selectedClassId}-${createdAt}-${index + 1}`,
            name: draft.name,
            studentNo: draft.studentNo,
            gender: draft.gender,
            grade: classInfo.gradeLevel,
            class: classInfo.name,
            avatar: pickAvatar(draft.gender),
            status: 'active',
        }));

        setStudentAdditionsByClassId(current => ({
            ...current,
            [selectedClassId]: [...(current[selectedClassId] ?? []), ...addedStudents],
        }));
        setClassOverrides(current => ({
            ...current,
            [selectedClassId]: {
                ...(current[selectedClassId] ?? classInfo),
                studentCount: existingStudents.length + addedStudents.length,
            },
        }));
        goBack();
    };

    const handleCreateClass = () => {
        if (!canManagePersonalClasses(activeTeacherSpace)) return;
        alert('创建班级流程演示中');
    };

    const handleJoinClass = () => {
        alert('加入班级流程演示中');
    };

    const handleEditClassInfo = (classId: string) => {
        setSelectedClassId(classId);
        navigateTo('class_info');
    };

    const handleSaveClassInfo = (classInfo: ClassInfo) => {
        setClassOverrides(current => ({ ...current, [classInfo.id]: classInfo }));
    };

    const handleUpdateStudentCardDisplaySettings = (classId: string, settings: StudentCardDisplaySettings) => {
        setClassOverrides(current => {
            const classInfo = current[classId] ?? MOCK_CLASSES.find(item => item.id === classId);
            if (!classInfo) return current;
            return {
                ...current,
                [classId]: { ...classInfo, studentCardDisplaySettings: settings },
            };
        });
    };

    const handleUpdateGroupCardDisplaySettings = (settings: GroupCardDisplaySettings) => {
        saveGroupCardDisplayPreference(groupCardDisplayKey, settings);
        setGroupCardDisplayPreferences(current => ({ ...current, [groupCardDisplayKey]: settings }));
    };

    const handleUpdateParentEvaluationVisibility = (
        classId: string,
        settings: NonNullable<ClassInfo['parentEvaluationVisibility']>,
    ) => {
        writeParentEvaluationVisibility(classId, settings);
        setClassOverrides(current => {
            const classInfo = current[classId] ?? MOCK_CLASSES.find(item => item.id === classId);
            if (!classInfo) return current;
            return {
                ...current,
                [classId]: { ...classInfo, parentEvaluationVisibility: settings },
            };
        });
    };

    const openSubjectEditor = (item?: SchoolSubjectItem) => {
        setActiveNameEditor('subject');
        setSubjectDraftTarget(item ?? null);
        setNameDraft(item?.name ?? '');
    };

    const openDepartmentEditor = (item?: SchoolDepartmentItem) => {
        setActiveNameEditor('department');
        setDepartmentDraftTarget(item ?? null);
        setNameDraft(item?.name ?? '');
    };

    const closeNameEditor = () => {
        setActiveNameEditor(null);
        setSubjectDraftTarget(null);
        setDepartmentDraftTarget(null);
        setNameDraft('');
    };

    const saveNameEditor = () => {
        const nextName = nameDraft.trim();
        if (!nextName) return;

        if (activeNameEditor === 'subject') {
            setSchoolSubjects(prev => subjectDraftTarget
                ? prev.map(item => item.id === subjectDraftTarget.id ? { ...item, name: nextName } : item)
                : [...prev, { id: `subject-${Date.now()}`, name: nextName }]
            );
        }

        if (activeNameEditor === 'department') {
            setSchoolDepartments(prev => departmentDraftTarget
                ? prev.map(item => item.id === departmentDraftTarget.id ? { ...item, name: nextName } : item)
                : [...prev, { id: `department-${Date.now()}`, name: nextName }]
            );
        }

        closeNameEditor();
    };

    const moveSubjectItem = (dragId: string, targetId: string) => {
        if (dragId === targetId) return;
        setSchoolSubjects(prev => {
            const fromIndex = prev.findIndex(item => item.id === dragId);
            const toIndex = prev.findIndex(item => item.id === targetId);
            if (fromIndex < 0 || toIndex < 0) return prev;
            const next = [...prev];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
    };

    const confirmDeleteMineFeatureItem = () => {
        if (!deleteTarget) return;
        if (deleteTarget.type === 'subject') {
            setSchoolSubjects(prev => prev.filter(item => item.id !== deleteTarget.id));
        } else {
            setSchoolDepartments(prev => prev.filter(item => item.id !== deleteTarget.id));
        }
        setDeleteTarget(null);
    };

    const addSuggestionImage = () => {
        setSuggestionImages(prev => prev.length >= 5 ? prev : [...prev, `图片${prev.length + 1}`]);
    };

    const submitSuggestion = () => {
        if (!suggestionText.trim()) return;
        setSuggestionText('');
        setSuggestionImages([]);
        setRecordContextToast('反馈已提交');
        navigateTo('me');
    };

    const handleStartRecord = (studentIds: string[], mode: 'voice' | 'camera' | 'text' = 'voice') => {
        setBatchStudentIds(studentIds);
        setRecordCandidateStudentIds(
            currentView === 'student_team_detail' ? selectedStudentTeamCandidateIds : [],
        );
        setRecordMode(mode);
        navigateTo('record_input');
        setShowPlusMenu(false);

        // Reset selection mode after starting record
        setIsMultiSelectMode(false);
        setMultiSelectIds(new Set());
        setClassGroupSelectionState({ active: false, count: 0 });
    };

    const isClassDetailRecording = currentView === 'class_detail'
        || (currentView === 'record_input' && history.at(-1)?.view === 'class_detail');
    const recordScope = isClassDetailRecording ? 'student' : activeLogTab;

    const handleAnalysisComplete = (result: TeacherRecordSubmission & { candidateStudentIds?: string[] }) => {
        const shouldReturnToStudentTeam = currentView === 'student_team_detail'
            || (currentView === 'record_input' && history.at(-1)?.view === 'student_team_detail');
        const photos = recordPhotoDraft.photos.map(photo => photo.file);
        if (!photos.length && result.type !== 'file' && !(result.text ?? '').trim()) {
            return;
        }
        const scope = result.groupTargets?.length || (photos.length && currentView !== 'home_log') ? 'student' : recordScope;
        recordAnalysis.submitRecord({
            ...result,
            scope,
            photos,
            photoTargets: photos.length ? (result.mockStudents ?? []).map(id => ({
                id,
                name: activeSpaceStudentById.get(id)?.name ?? id,
            })) : undefined,
            requestId: typeof crypto?.randomUUID === 'function'
                ? crypto.randomUUID()
                : `record_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        });
        setRecordGuidePending(current => current[scope] ? { ...current, [scope]: false } : current);
        recordPhotoDraft.clearPhotos();
        groupPhotoTarget.current = null;
        if (photos.length) resetInputDraft();
        if (showKeyboard) {
            setShowKeyboard(false);
            resetInputDraft();
        }
        if (isClassDetailRecording) {
            if (currentView === 'record_input') goBack();
            setRecordContextToast('记录已提交');
            return;
        }
        if (shouldReturnToStudentTeam) {
            if (currentView === 'record_input') {
                setHistory(current => current.slice(0, -1));
            }
            setCurrentView('student_team_detail');
            setRecordContextToast('记录已提交');
            return;
        }
        if (photos.length || result.groupTargets?.length) setActiveLogTab(scope);
        setHistory([]);
        setCurrentView('home_log');
    };

    // 演示评价适配器只提供提交内容；手势、取消和反馈与两个助理共用。
    const recordVoice = useHoldToTalk(() => {}, () => {}, {
        createSession: callbacks => {
            const detailTarget = groupDetailVoiceTarget.current;
            const groupTargets = detailTarget ? [detailTarget] : getSelectedRecordGroups();
            const targetIds = isMultiSelectMode ? Array.from(multiSelectIds) : [];
            const submitVoice = (text: string) => handleAnalysisComplete({
                type: 'voice', text, mockStudents: targetIds, groupTargets,
                candidateStudentIds: currentView === 'student_team_detail' ? selectedStudentTeamCandidateIds : [],
            });
            const Recognition = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
            if (window.isSecureContext && Recognition) {
                return createVoicePressSession(new Recognition(), {
                    ...callbacks, submit: submitVoice, fail: () => setRecordContextToast('请在右上角的小程序设置中，开启麦克风权限'),
                });
            }
            let closed = false;
            return {
                start() {
                    if (currentView === 'home_log' && recordGuidePending[activeLogTab]) {
                        setRecordGuidePending(current => ({ ...current, [activeLogTab]: false }));
                    }
                },
                release() {
                    if (closed) return;
                    closed = true;
                    callbacks.finish();
                    const targetNames = targetIds.map(id => activeSpaceStudentById.get(id)?.name).filter(Boolean).join('、');
                    const groupNames = groupTargets.map(target => target.name).join('、');
                    submitVoice(groupNames ? `${groupNames}课堂上积极回答问题。`
                        : recordScope === 'class' ? '三年级2班早操队伍整齐，做操规范。'
                            : `今天数学课，${targetNames || '大家'}表现都很积极，主动回答问题。`);
                },
                cancel() { closed = true; callbacks.finish(); },
            };
        },
    });
    // 页面、身份或评价对象变化后，旧会话必须丢弃。
    useEffect(() => { recordVoice.cancel(); }, [currentView, activeTeacherId, activeTeacherSpace.id, isMultiSelectMode, multiSelectIds]);

    const handleImportWeChat = () => {
        setShowPlusMenu(false);
        alert("即将打开微信文件选择器...");
    };

    const closeAllSelectDropdowns = () => {
        setShowTermSelect(false);
        setShowGradeSelect(false);
        setShowSubjectScopeSelect(false);
    };

    const resetScopeSelections = () => {
        setSelectedTerm(DEFAULT_TERM);
        setSelectedGradeScope(DEFAULT_GRADE_SCOPE);
        setSelectedSubjectScope(DEFAULT_SUBJECT_SCOPE);
    };

    const handleCloseGenModal = () => {
        setShowGenModal(false);
        closeAllSelectDropdowns();
    };

    const handleToggleTermSelect = () => {
        setShowTermSelect(prev => !prev);
        setShowGradeSelect(false);
        setShowSubjectScopeSelect(false);
    };

    const handleToggleGradeSelect = () => {
        setShowGradeSelect(prev => !prev);
        setShowTermSelect(false);
        setShowSubjectScopeSelect(false);
    };

    const handleToggleSubjectScopeSelect = () => {
        setShowSubjectScopeSelect(prev => !prev);
        setShowTermSelect(false);
        setShowGradeSelect(false);
    };

    const renderModalScopeMessage = () => {
        if (genModalType === 'subject') {
            const gradeText = describeGradeScope(selectedGradeScope);
            const subjectText = describeSubjectScope(selectedSubjectScope);
            return (
                <>
                    系统将基于 <span className="font-bold underline decoration-orange-300">{selectedTerm}</span> 数据，为
                    <span className="font-bold underline decoration-orange-300 ml-1 mr-1">{gradeText}</span>
                    的
                    <span className="font-bold underline decoration-orange-300 ml-1">{subjectText}</span>
                    生成学科报告。请确保相关任课老师已完成数据录入。
                </>
            );
        }
        if (genModalType === 'term') {
            const gradeText = describeGradeScope(selectedGradeScope);
            return (
                <>
                    系统将基于 <span className="font-bold underline decoration-orange-300">{selectedTerm}</span> 数据，为
                    <span className="font-bold underline decoration-orange-300 ml-1">{gradeText}</span>
                    生成期末综合素质报告。请确保全学科指标均已完成录入。
                </>
            );
        }
        return null;
    };

    const handleConfirmGenerate = () => {
        setShowGenModal(false);
        closeAllSelectDropdowns();
        setSuccessToastMessage({
            title: 'AI 生成中...',
            body: '数据量较大，稍后可以在学生详情页进行查看',
        });
        setShowSuccessToast(true);
        // Removed setTimeout to allow manual close
    };

    const handleToggleMultiSelect = () => {
        if (isMultiSelectMode) {
            setIsMultiSelectMode(false);
            setMultiSelectIds(new Set());
            setClassGroupSelectionState({ active: false, count: 0 });
        } else {
            setIsMultiSelectMode(true);
        }
    };

    const handleMultiSelectionChange = (ids: Set<string>) => {
        setMultiSelectIds(ids);
    };

    // Modal Handlers
    const handleOpenSubjectGenModal = () => {
        resetScopeSelections();
        closeAllSelectDropdowns();
        setGenModalType('subject');
        setShowGenModal(true);
    };

    const handleOpenTermGenModal = (initialStep: 'preview' | 'config' = 'preview') => {
        closeAllSelectDropdowns();
        if (termReportApplyEnabled || termReportApplied) {
            setTermReportApplyInitialStep(initialStep);
            setShowTermReportApplySheet(true);
            return;
        }
        setShowTermReportNotReadySheet(true);
    };

    useEffect(() => subscribeTermReportApplyEnabled(setTermReportApplyEnabled), []);
    useEffect(() => {
        const handleTodosChange = () => setTermReportAppliedVersion(version => version + 1);
        window.addEventListener(OPERATIONS_TODOS_EVENT, handleTodosChange);
        return () => window.removeEventListener(OPERATIONS_TODOS_EVENT, handleTodosChange);
    }, []);

    const isPersonalTermReportSpace = activeTeacherSpace.type === 'personal';
    const effectiveTermReportEdition: TermReportEditionPreviewMode =
        termReportEditionPreviewOverride ?? (isPersonalTermReportSpace ? 'personal' : 'school');
    const isEffectivePersonalTermReport = effectiveTermReportEdition === 'personal';
    const termReportEdition = effectiveTermReportEdition;
    const termReportSchoolName = isEffectivePersonalTermReport ? '个人版空间' : activeTeacherSpace.name;
    const personalTermReportEligibility = useMemo<PersonalTermReportEligibility>(() => {
        const minAvgExclusive = 2;
        const rawTargetClasses = activeSpaceClasses.length > 0 ? activeSpaceClasses : classes.slice(0, 1);
        const targetClasses = !isPersonalTermReportSpace && isEffectivePersonalTermReport
            ? rawTargetClasses.slice(0, 3)
            : rawTargetClasses;
        const classStats = targetClasses.map(classInfo => {
            const activeStudents = getMergedStudentsForClass(classInfo.id).filter(
                student => (student.status ?? 'active') === 'active',
            );
            const studentCount = activeStudents.length > 0 ? activeStudents.length : (classInfo.studentCount ?? 0);
            const actualRecordCount = activeStudents.reduce(
                (sum, student) => sum + (recordEvaluationByStudentId[student.id]?.length ?? 0),
                0,
            );
            let recordCount = actualRecordCount;
            if (personalRecordThresholdMode === 'insufficient') {
                recordCount = Math.max(0, Math.floor(studentCount * 1.3));
            } else if (personalRecordThresholdMode === 'sufficient') {
                recordCount = Math.max(actualRecordCount, Math.floor(studentCount * 3.2) + 1);
            }
            const avgRecordsPerStudent = studentCount > 0 ? recordCount / studentCount : 0;
            return {
                classId: classInfo.id,
                className: classInfo.name,
                studentCount,
                recordCount,
                avgRecordsPerStudent,
                eligible: studentCount > 0 && avgRecordsPerStudent > minAvgExclusive,
            };
        });
        const totalStudents = classStats.reduce((sum, item) => sum + item.studentCount, 0);
        const totalRecords = classStats.reduce((sum, item) => sum + item.recordCount, 0);
        const overallAvg = totalStudents > 0 ? totalRecords / totalStudents : 0;
        const eligible = totalStudents > 0 && overallAvg > minAvgExclusive;
        return {
            minAvgExclusive,
            eligible,
            totalStudents,
            totalRecords,
            overallAvg,
            classStats,
        };
    }, [activeSpaceClasses, classes, getMergedStudentsForClass, isEffectivePersonalTermReport, isPersonalTermReportSpace, personalRecordThresholdMode, recordEvaluationByStudentId]);

    const termReportStudentCount = useMemo(() => {
        if (isEffectivePersonalTermReport) {
            return personalTermReportEligibility.totalStudents;
        }
        const currentStudents = activeSpaceClasses.reduce(
            (sum, item) => {
                const activeCount = getMergedStudentsForClass(item.id).filter(
                    student => (student.status ?? 'active') === 'active',
                ).length;
                return sum + (activeCount > 0 ? activeCount : (item.studentCount ?? 0));
            },
            0,
        );
        return Math.max(currentStudents, 1620);
    }, [activeSpaceClasses, getMergedStudentsForClass, isEffectivePersonalTermReport, personalTermReportEligibility.totalStudents]);
    const termReportScopeSummary = `共 ${termReportStudentCount.toLocaleString('zh-CN')} 名在读学生`;
    const currentTermReportApplication = useMemo(
        () => findTermReportApplication(termReportSchoolName, DEFAULT_TERM),
        [termReportSchoolName, termReportAppliedVersion],
    );
    const termReportApplied = Boolean(currentTermReportApplication);

    const currentTermReportPreviewStatus: TermReportMePreviewStatus = useMemo(
        () => resolveTermReportLifecycleStatus({
            applyEnabled: termReportApplyEnabled,
            application: currentTermReportApplication,
        }),
        [currentTermReportApplication, termReportApplyEnabled],
    );

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(TERM_REPORT_ME_PREVIEW_STATE_EVENT, {
            detail: {
                status: currentTermReportPreviewStatus,
                isPersonal: isPersonalTermReportSpace,
                thresholdMode: personalRecordThresholdMode,
            },
        }));
    }, [currentTermReportPreviewStatus, isPersonalTermReportSpace, personalRecordThresholdMode]);

    useEffect(() => {
        const handlePreviewCommand = (event: Event) => {
            const command = (event as CustomEvent<
                TermReportMePreviewStatus | 'sync' | { type: 'threshold'; mode: PersonalRecordThresholdMode }
            >).detail;
            if (command && typeof command === 'object' && command.type === 'threshold') {
                setPersonalRecordThresholdMode(command.mode);
                return;
            }
            if (command === 'sync') {
                window.dispatchEvent(new CustomEvent(TERM_REPORT_ME_PREVIEW_STATE_EVENT, {
                    detail: {
                        status: currentTermReportPreviewStatus,
                        isPersonal: isPersonalTermReportSpace,
                        thresholdMode: personalRecordThresholdMode,
                    },
                }));
                return;
            }
            if (command === 'closed') {
                saveTermReportApplyEnabled(false);
                removeTermReportApplicationFromStore(termReportSchoolName, DEFAULT_TERM, createOperationsTodos);
                setShowTermReportApplySheet(false);
                setSchoolTermReportInitialTab('stats');
                return;
            }
            if (command === 'open') {
                saveTermReportApplyEnabled(true);
                removeTermReportApplicationFromStore(termReportSchoolName, DEFAULT_TERM, createOperationsTodos);
                setShowTermReportNotReadySheet(false);
                setSchoolTermReportInitialTab('config');
                return;
            }
            if (command === 'applied') {
                saveTermReportApplyEnabled(true);
                const appliedSectionIds = readTermReportConfig(
                    activeTeacherSpace.id,
                    isPersonalTermReportSpace ? 'personal' : 'school',
                ).sections.filter(section => section.enabled).map(section => section.id);
                upsertTermReportApplicationStatusInStore({
                    schoolId: activeTeacherSpace.id,
                    schoolName: termReportSchoolName,
                    edition: isPersonalTermReportSpace ? '个人版' : '学校版',
                    termName: DEFAULT_TERM,
                    applicantName: teacherProfile.name || '刘飞',
                    phone: teacherProfile.phone || '13900000001',
                    studentCount: termReportStudentCount,
                    appliedSectionIds,
                }, createOperationsTodos);
                setShowTermReportNotReadySheet(false);
                setSchoolTermReportInitialTab('stats');
            }
        };
        window.addEventListener(TERM_REPORT_ME_PREVIEW_COMMAND_EVENT, handlePreviewCommand);
        return () => window.removeEventListener(TERM_REPORT_ME_PREVIEW_COMMAND_EVENT, handlePreviewCommand);
    }, [
        activeTeacherSpace.id,
        currentTermReportPreviewStatus,
        isPersonalTermReportSpace,
        teacherProfile.name,
        teacherProfile.phone,
        termReportSchoolName,
        termReportStudentCount,
    ]);

    const handleSubmitTermReportApplication = () => {
        const appliedSectionIds = readTermReportConfig(
            activeTeacherSpace.id,
            termReportEdition,
        ).sections.filter(section => section.enabled).map(section => section.id);
        appendTermReportApplicationToStore({
            schoolId: activeTeacherSpace.id,
            schoolName: termReportSchoolName,
            edition: isPersonalTermReportSpace ? '个人版' : '学校版',
            termName: DEFAULT_TERM,
            applicantName: teacherProfile.name || '刘飞',
            phone: teacherProfile.phone || '13900000001',
            studentCount: termReportStudentCount,
            appliedSectionIds,
        }, createOperationsTodos);
        if (!isPersonalTermReportSpace) {
            setSchoolTermReportTerm(CURRENT_STUDENT_TERM.value);
        }
        setShowTermReportApplySheet(false);
        setRecordContextToast('已提交期末报告生成申请，平台核对后将为您生成');
    };

    const getHeaderTitle = () => {
        switch (currentView) {
            case 'home_log': return '老师记录';
            case 'airec_devices': return '蓝牙设备';
            case 'airec_add_device': return '添加设备';
            case 'class_list': return '我的班级';
            case 'class_report': return '班级报告';
            case 'student_team_detail': return selectedStudentTeam?.name ?? '社团与团队';
            case 'student_team_info': return '社团详情';
            case 'student_team_report': return '团队报告';
            case 'shared_evaluation_records': return sharedEvaluationRecordsPage?.title ?? '评价明细';
            case 'student_detail': return '学生详情';
            case 'student_archive': return '学生成长档案';
            case 'student_collection_detail': return '采集详情';
            case 'student_basic_edit': return '基础信息编辑';
            case 'student_coin_detail': return '校园币详情';
            case 'report_detail': return `${selectedSubject}报告`;
            case 'term_report': return '';
            case 'me': return '';
            case 'my_files': return '我的文件';
            case 'teacher_profile_edit': return '编辑教师信息';
            case 'mine_settings': return '设置';
            case 'subject_management': return '科目管理';
            case 'department_management': return '部门管理';
            case 'coin_issuance': return '成长币发放';
            case 'vending_exchange': return '货柜管理';
            case 'suggestion_feedback': return '建议反馈';
            case 'questionnaire': return '问卷采集';
            case 'archive_design': return '档案设计';
            case 'report_management': return '报告配置';
            case 'weekly_duty_schedule': return '值周安排';
            case 'class_pet_settings': return 'AI宠物';
            case 'medal_settings': return '奖章设置';
            case 'parent_recording_settings': return '家长记录设置';
            case 'parent_evaluation_visibility': return '家长端展示';
            case 'record_tag_management': return '记录标签';
            case 'homework_batch_import': return '作业录入';
            case 'ai_headteacher_assistant':
            case 'ai_headteacher_assistant_v2': return '班主任助理';
            case 'weekly_action_advice': return '本周行动建议';
            case 'weekly_action_history': return '往期建议';
            case 'teacher_evaluation_review': return '我的评价复盘';
            case 'teacher_evaluation_review_history': return '往期复盘';
            case 'ai_principal_assistant': return 'AI校长助理';
            case 'principal_weekly_report': return '本周管理建议';
            case 'principal_weekly_history': return '往期管理建议';
            case 'principal_monthly_report': return '上月学校复盘';
            case 'principal_monthly_history': return '往期学校复盘';
            case 'principal_term_report': return '学期学校报告';
            case 'principal_term_history': return '往期学期报告';
            case 'class_leaderboard': return '排行榜';
            case 'class_evaluation_records': return '评价记录明细';
            case 'leader_report': return '学生评价报表';
            case 'moral_education_cockpit': return '班级评价报表';
            case 'reward_verification': return '班级奖励兑换';
            case 'class_exchange_records': return '兑换记录';
            case 'term_report_tracking': return '期末报告管理';
            case 'school_term_report_overview': return '期末报告';
            case 'medal_issuance': return '发放奖章';
            case 'face_update': return '更新人脸';
            case 'bank_password': return '设置兑换密码';
            case 'homework_entry': {
                const classInfo = classes.find(c => c.id === selectedClassId);
                return classInfo ? getTeacherClassDisplayName(classInfo, activeTeacherSpace) : '作业录入';
            }
            default: return '';
        }
    };

    const selectedClassInfo = classes.find(classInfo => classInfo.id === selectedClassId);
    const isClassExchangePreviewVisible = isAuthenticated && !personalProfileSetup
        && currentView === 'class_exchange_records' && activeTeacherSpace.type === 'school' && Boolean(selectedClassInfo);
    useEffect(() => {
        onClassExchangePreviewVisibilityChange?.(isClassExchangePreviewVisible);
        return () => onClassExchangePreviewVisibilityChange?.(false);
    }, [isClassExchangePreviewVisible, onClassExchangePreviewVisibilityChange]);
    const canViewMedalIssuance = Boolean(selectedClassInfo && canIssueMedalsInClass(selectedClassInfo.id));
    const selectedClassRole: ClassInfoRole = selectedClassInfo && (
        (activeTeacherSpace.type === 'personal'
            && activeTeacherSpace.role === 'owner'
            && activeClassMembershipById[selectedClassInfo.id] === 'created')
        || teacherProfile.homeroomClassIds.includes(selectedClassInfo.id)
    )
        ? 'headTeacher'
        : selectedClassInfo && (teacherProfile.deputyHomeroomClassIds ?? []).includes(selectedClassInfo.id)
            ? 'deputyHeadTeacher'
            : 'teacher';
    const homeroomClasses = classes.filter(classInfo => teacherProfile.homeroomClassIds.includes(classInfo.id));
    const activeWeeklyAdvice = WEEKLY_ACTION_ADVICE_CURRENT_BY_CLASS[headteacherAssistantClassId] ?? CURRENT_WEEKLY_ACTION_ADVICE;
    const activeEvaluationReview = TEACHER_EVALUATION_REVIEW_CURRENT_BY_CLASS[headteacherAssistantClassId]
        ?? CURRENT_TEACHER_EVALUATION_REVIEW;
    const canManageTermReportReviewForClass = useCallback((classId?: string) => {
        if (!classId) return false;
        if (activeTeacherSpace.type === 'personal') {
            return activeTeacherSpace.role === 'owner' && activeClassMembershipById[classId] === 'created';
        }
        return teacherProfile.homeroomClassIds.includes(classId);
    }, [activeClassMembershipById, activeTeacherSpace.role, activeTeacherSpace.type, teacherProfile.homeroomClassIds]);

    const canViewTermReportTrackingForClass = useCallback((classId: string) => (
        canManageTermReportReviewForClass(classId)
    ), [canManageTermReportReviewForClass]);

    const schoolTermReportTermOptions = TERM_REPORT_STATS_TERM_OPTIONS;
    const selectedSchoolTermReportOption = useMemo(
        () => schoolTermReportTermOptions.find(option => option.value === schoolTermReportTerm)
            ?? CURRENT_STUDENT_TERM,
        [schoolTermReportTerm, schoolTermReportTermOptions],
    );
    const schoolTermReportNaturalHasData = !selectedSchoolTermReportOption.isCurrent
        || currentTermReportPreviewStatus === 'applied';
    const schoolTermReportHasStatsData = schoolTermReportStatsPreviewOverride
        ? schoolTermReportStatsPreviewOverride === 'has-data'
        : schoolTermReportNaturalHasData;

    useEffect(() => {
        setSchoolTermReportStatsPreviewOverride(null);
    }, [selectedSchoolTermReportOption.value, currentTermReportPreviewStatus]);

    useEffect(() => {
        setTermReportEditionPreviewOverride(null);
    }, [activeTeacherSpace.id]);

    useEffect(() => {
        onSchoolTermReportPagePreviewVisibilityChange?.(
            isAuthenticated && currentView === 'school_term_report_overview',
        );
        return () => onSchoolTermReportPagePreviewVisibilityChange?.(false);
    }, [currentView, isAuthenticated, onSchoolTermReportPagePreviewVisibilityChange]);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(TERM_REPORT_EDITION_PREVIEW_STATE_EVENT, {
            detail: {
                edition: effectiveTermReportEdition,
                thresholdMode: personalRecordThresholdMode,
            },
        }));
    }, [effectiveTermReportEdition, personalRecordThresholdMode]);

    useEffect(() => {
        const handleEditionPreviewCommand = (event: Event) => {
            const command = (event as CustomEvent<TermReportEditionPreviewMode | 'sync'>).detail;
            if (command === 'sync') {
                window.dispatchEvent(new CustomEvent(TERM_REPORT_EDITION_PREVIEW_STATE_EVENT, {
                    detail: {
                        edition: effectiveTermReportEdition,
                        thresholdMode: personalRecordThresholdMode,
                    },
                }));
                return;
            }
            if (command === 'school' || command === 'personal') {
                setTermReportEditionPreviewOverride(command);
            }
        };
        window.addEventListener(TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT, handleEditionPreviewCommand);
        return () => window.removeEventListener(TERM_REPORT_EDITION_PREVIEW_COMMAND_EVENT, handleEditionPreviewCommand);
    }, [effectiveTermReportEdition, personalRecordThresholdMode]);

    useEffect(() => {
        const visible = isAuthenticated
            && currentView === 'school_term_report_overview'
            && schoolTermReportActiveTab === 'stats';
        onSchoolTermReportStatsPreviewVisibilityChange?.(visible);
        return () => onSchoolTermReportStatsPreviewVisibilityChange?.(false);
    }, [
        currentView,
        isAuthenticated,
        onSchoolTermReportStatsPreviewVisibilityChange,
        schoolTermReportActiveTab,
    ]);

    useEffect(() => {
        const currentMode: SchoolTermReportStatsPreviewMode = schoolTermReportHasStatsData ? 'has-data' : 'empty';
        window.dispatchEvent(new CustomEvent(SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT, {
            detail: { mode: currentMode },
        }));
    }, [schoolTermReportHasStatsData]);

    useEffect(() => {
        const handleStatsPreviewCommand = (event: Event) => {
            const command = (event as CustomEvent<SchoolTermReportStatsPreviewMode | 'sync'>).detail;
            if (command === 'sync') {
                const currentMode: SchoolTermReportStatsPreviewMode = schoolTermReportHasStatsData ? 'has-data' : 'empty';
                window.dispatchEvent(new CustomEvent(SCHOOL_TERM_REPORT_STATS_PREVIEW_STATE_EVENT, {
                    detail: { mode: currentMode },
                }));
                return;
            }
            if (command === 'has-data' || command === 'empty') {
                setSchoolTermReportStatsPreviewOverride(command);
            }
        };
        window.addEventListener(SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT, handleStatsPreviewCommand);
        return () => window.removeEventListener(SCHOOL_TERM_REPORT_STATS_PREVIEW_COMMAND_EVENT, handleStatsPreviewCommand);
    }, [schoolTermReportHasStatsData]);
    const selectedTermReportTrackingOption = useMemo(
        () => TERM_REPORT_STATS_TERM_OPTIONS.find(option => option.value === termReportTrackingTerm) ?? CURRENT_STUDENT_TERM,
        [termReportTrackingTerm],
    );
    const resolveClassHeadTeacherName = useCallback((classInfo: ClassInfo) => {
        if (teacherProfile.homeroomClassIds.includes(classInfo.id)) {
            return teacherProfile.name;
        }
        const demoHeadTeachers = ['李老师', '王老师', '陈老师', '刘老师', '周老师', '赵老师', '孙老师', '吴老师', '黄老师', '徐老师', '林老师', '杨老师'];
        const seed = classInfo.id.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
        return demoHeadTeachers[seed % demoHeadTeachers.length];
    }, [teacherProfile.homeroomClassIds, teacherProfile.name]);
    const managedTermReportClasses = useMemo(
        () => activeSpaceClasses.filter(classInfo => canManageTermReportReviewForClass(classInfo.id)),
        [activeSpaceClasses, canManageTermReportReviewForClass],
    );
    const isTermReportWithinTrackingWindow = useMemo(
        () => isWithinTermReportTrackingWindow({ publishedAt: DEFAULT_TERM_REPORT_GENERATED_AT }),
        [],
    );
    const isTermReportClassScopedView = currentView === 'class_detail' || currentView === 'term_report_tracking';
    const selectedClassMergedStudents = useMemo(
        () => (isTermReportClassScopedView ? getMergedStudentsForClass(selectedClassId) : []),
        [getMergedStudentsForClass, isTermReportClassScopedView, selectedClassId],
    );
    const selectedClassTermReportProgress = useMemo(() => {
        if (!isTermReportClassScopedView) return null;
        return loadClassTermReportProgressForTerm({
            spaceId: activeTeacherSpace.id,
            classId: selectedClassId,
            students: selectedClassMergedStudents,
            termOption: currentView === 'term_report_tracking' ? selectedTermReportTrackingOption : CURRENT_STUDENT_TERM,
            generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
        });
    }, [
        activeTeacherSpace.id,
        currentView,
        isTermReportClassScopedView,
        selectedClassId,
        selectedClassMergedStudents,
        selectedTermReportTrackingOption,
        termReportVisibilityVersion,
    ]);
    const schoolTermReportOverview = useMemo(() => {
        if (currentView !== 'school_term_report_overview') return null;
        const targetClasses = isEffectivePersonalTermReport && !isPersonalTermReportSpace
            ? activeSpaceClasses.slice(0, 3)
            : activeSpaceClasses;
        return summarizeSchoolTermReportOverview({
            classes: targetClasses,
            getClassProgress: classInfo => loadClassTermReportProgressForTerm({
                spaceId: activeTeacherSpace.id,
                classId: classInfo.id,
                students: getMergedStudentsForClass(classInfo.id),
                termOption: selectedSchoolTermReportOption,
                generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
            }),
            getHeadTeacherName: resolveClassHeadTeacherName,
        });
    }, [
        activeSpaceClasses,
        activeTeacherSpace.id,
        currentView,
        getMergedStudentsForClass,
        isEffectivePersonalTermReport,
        isPersonalTermReportSpace,
        resolveClassHeadTeacherName,
        selectedSchoolTermReportOption,
        termReportVisibilityVersion,
    ]);
    const selectedClassPendingTermReportStudentIds = useMemo(
        () => new Set(
            (selectedClassTermReportProgress?.students ?? [])
                .filter(item => item.isPendingConfirmation)
                .map(item => item.student.id),
        ),
        [selectedClassTermReportProgress],
    );
    const selectedClassTermReportStickyDismissed = useMemo(
        () => (isTermReportClassScopedView
            ? loadTermReportStickyDismissed({
                spaceId: activeTeacherSpace.id,
                classId: selectedClassId,
            })
            : false),
        [activeTeacherSpace.id, isTermReportClassScopedView, selectedClassId, termReportVisibilityVersion],
    );

    const naturalClassTermReportPreviewMode: ClassTermReportPreviewMode = useMemo(() => (
        selectedClassTermReportProgress && selectedClassTermReportProgress.pendingCount > 0
            ? 'has_pending'
            : 'no_pending'
    ), [selectedClassTermReportProgress]);

    const resolvedClassTermReportPreviewMode: ClassTermReportPreviewMode =
        classTermReportPreviewOverride ?? naturalClassTermReportPreviewMode;

    useEffect(() => {
        setClassTermReportPreviewOverride(null);
    }, [selectedClassId]);

    useEffect(() => {
        onClassTermReportPreviewVisibilityChange?.(isAuthenticated && currentView === 'class_detail');
        return () => onClassTermReportPreviewVisibilityChange?.(false);
    }, [currentView, isAuthenticated, onClassTermReportPreviewVisibilityChange]);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(CLASS_TERM_REPORT_PREVIEW_STATE_EVENT, {
            detail: { mode: resolvedClassTermReportPreviewMode },
        }));
    }, [resolvedClassTermReportPreviewMode]);

    useEffect(() => {
        const handleClassTermReportPreviewCommand = (event: Event) => {
            const command = (event as CustomEvent<ClassTermReportPreviewMode | 'sync'>).detail;
            if (command === 'sync') {
                window.dispatchEvent(new CustomEvent(CLASS_TERM_REPORT_PREVIEW_STATE_EVENT, {
                    detail: { mode: resolvedClassTermReportPreviewMode },
                }));
                return;
            }
            if (command === 'has_pending' || command === 'no_pending') {
                if (command === 'has_pending' && (!selectedClassTermReportProgress || selectedClassTermReportProgress.pendingCount <= 0)) {
                    const activeStudents = selectedClassMergedStudents.filter(student => (student.status ?? 'active') === 'active');
                    const resetTargets = activeStudents.slice(0, Math.min(5, activeStudents.length));
                    if (resetTargets.length > 0) {
                        const defaultPendingState = getDefaultStudentReportVisibility('term', {
                            generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
                        });
                        resetTargets.forEach(student => {
                            saveStudentReportVisibility(
                                {
                                    spaceId: activeTeacherSpace.id,
                                    studentId: student.id,
                                    reportId: TERM_REPORT_ID,
                                    kind: 'term',
                                    generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
                                },
                                defaultPendingState,
                                { silent: true },
                            );
                        });
                        notifyStudentReportVisibilityListeners();
                    }
                }
                setClassTermReportPreviewOverride(command);
            }
        };
        window.addEventListener(CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT, handleClassTermReportPreviewCommand);
        return () => window.removeEventListener(CLASS_TERM_REPORT_PREVIEW_COMMAND_EVENT, handleClassTermReportPreviewCommand);
    }, [activeTeacherSpace.id, resolvedClassTermReportPreviewMode, selectedClassMergedStudents, selectedClassTermReportProgress]);

    const naturalTermReportTrackingPreviewMode: TermReportTrackingPreviewMode = useMemo(() => (
        selectedClassTermReportProgress && selectedClassTermReportProgress.generatedReportCount > 0
            ? 'generated'
            : 'not_generated'
    ), [selectedClassTermReportProgress]);

    const resolvedTermReportTrackingPreviewMode: TermReportTrackingPreviewMode =
        termReportTrackingPreviewOverride ?? naturalTermReportTrackingPreviewMode;

    useEffect(() => {
        setTermReportTrackingPreviewOverride(null);
    }, [selectedClassId, termReportTrackingTerm]);

    useEffect(() => {
        onTermReportTrackingPreviewVisibilityChange?.(isAuthenticated && currentView === 'term_report_tracking');
        return () => onTermReportTrackingPreviewVisibilityChange?.(false);
    }, [currentView, isAuthenticated, onTermReportTrackingPreviewVisibilityChange]);

    useEffect(() => {
        window.dispatchEvent(new CustomEvent(TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT, {
            detail: { mode: resolvedTermReportTrackingPreviewMode },
        }));
    }, [resolvedTermReportTrackingPreviewMode]);

    useEffect(() => {
        const handleTrackingPreviewCommand = (event: Event) => {
            const command = (event as CustomEvent<TermReportTrackingPreviewMode | 'sync'>).detail;
            if (command === 'sync') {
                window.dispatchEvent(new CustomEvent(TERM_REPORT_TRACKING_PREVIEW_STATE_EVENT, {
                    detail: { mode: resolvedTermReportTrackingPreviewMode },
                }));
                return;
            }
            if (command === 'not_generated' || command === 'generated') {
                setTermReportTrackingPreviewOverride(command);
            }
        };
        window.addEventListener(TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT, handleTrackingPreviewCommand);
        return () => window.removeEventListener(TERM_REPORT_TRACKING_PREVIEW_COMMAND_EVENT, handleTrackingPreviewCommand);
    }, [resolvedTermReportTrackingPreviewMode]);

    const effectiveTermReportTrackingData = useMemo(() => {
        if (!selectedClassTermReportProgress) return null;
        const generated = resolvedTermReportTrackingPreviewMode === 'generated';
        if (!generated) {
            return {
                generated: false,
                progress: selectedClassTermReportProgress,
            };
        }
        return {
            generated: true,
            progress: ensureDemoTermReportTrackingAllTabsPopulated({
                progress: selectedClassTermReportProgress,
                students: selectedClassMergedStudents,
                isHistoricalTerm: !selectedTermReportTrackingOption.isCurrent,
            }),
        };
    }, [
        resolvedTermReportTrackingPreviewMode,
        selectedClassMergedStudents,
        selectedClassTermReportProgress,
        selectedTermReportTrackingOption.isCurrent,
    ]);

    const effectiveClassDetailTermReport = useMemo(() => {
        if (!selectedClassTermReportProgress) return null;
        if (!classTermReportPreviewOverride) {
            return {
                generated: selectedClassTermReportProgress.generatedReportCount > 0,
                progress: selectedClassTermReportProgress,
                pendingIds: selectedClassPendingTermReportStudentIds,
                dismissed: selectedClassTermReportStickyDismissed,
                canManage: canManageTermReportReviewForClass(selectedClassId),
            };
        }
        if (classTermReportPreviewOverride === 'no_pending') {
            return {
                generated: false,
                progress: {
                    ...selectedClassTermReportProgress,
                    pendingCount: 0,
                    allConfirmed: true,
                },
                pendingIds: new Set<string>(),
                dismissed: false,
                canManage: true,
            };
        }
        // has_pending
        if (selectedClassTermReportProgress.pendingCount > 0 && selectedClassTermReportProgress.generatedReportCount > 0) {
            return {
                generated: true,
                progress: selectedClassTermReportProgress,
                pendingIds: selectedClassPendingTermReportStudentIds,
                dismissed: false,
                canManage: true,
            };
        }
        const total = Math.max(selectedClassTermReportProgress.totalActiveCount, selectedClassTermReportProgress.students.length);
        const activeStudents = selectedClassMergedStudents.filter(student => (student.status ?? 'active') === 'active');
        const simulatedPendingCount = Math.min(5, Math.max(1, activeStudents.length));
        const simulatedPendingIds = new Set(activeStudents.slice(0, simulatedPendingCount).map(student => student.id));
        const simulatedPushedCount = Math.max(0, total - simulatedPendingCount);
        return {
            generated: true,
            progress: {
                ...selectedClassTermReportProgress,
                generatedReportCount: total,
                pendingCount: simulatedPendingCount,
                pushedCount: simulatedPushedCount,
                allConfirmed: false,
                allRead: false,
            },
            pendingIds: simulatedPendingIds,
            dismissed: false,
            canManage: true,
        };
    }, [
        canManageTermReportReviewForClass,
        classTermReportPreviewOverride,
        selectedClassId,
        selectedClassMergedStudents,
        selectedClassPendingTermReportStudentIds,
        selectedClassTermReportProgress,
        selectedClassTermReportStickyDismissed,
    ]);
    const selectedClassPerformanceByStudentId = useMemo(() => {
        if (currentView !== 'class_detail') return {};
        return Object.fromEntries(
            selectedClassMergedStudents.map(student => {
                const records = evaluationRecordsByStudentId[student.id];
                const initial = records ? summarizeStudentPerformance(records) : createDemoStudentPerformanceSummary(student);
                const performance = (recordEvaluationByStudentId[student.id] ?? []).reduce(
                    (current, record) => applyStudentPerformanceEvent(current, record.scoreChange),
                    initial,
                );
                return [student.id, performance];
            }),
        );
    }, [currentView, evaluationRecordsByStudentId, recordEvaluationByStudentId, selectedClassMergedStudents]);
    const selectedClassLevelNetScoreByStudentId = useMemo(() => {
        if (currentView !== 'class_detail') return {};
        return Object.fromEntries(
            selectedClassMergedStudents.map(student => {
                const confirmedRecords = evaluationRecordsByStudentId[student.id];
                const levelRecords = [
                    ...(confirmedRecords?.length ? confirmedRecords : createDemoStudentLevelEvaluationRecords(student, CURRENT_PRINCIPAL_TERM)),
                    ...(recordEvaluationByStudentId[student.id] ?? []),
                ];

                return [
                    student.id,
                    getStudentLevelNetScore(
                        levelRecords,
                        'term',
                        CURRENT_PRINCIPAL_TERM,
                    ),
                ];
            }),
        );
    }, [currentView, evaluationRecordsByStudentId, recordEvaluationByStudentId, selectedClassMergedStudents]);

    const getActiveStudentNames = () => {
        return batchStudentIds
            .map(studentId => activeSpaceStudentById.get(studentId)?.name)
            .filter((name): name is string => Boolean(name))
            .join('、');
    };

    // Shared record input: a quiet white action surface above the bottom navigation.
    const renderGlobalInputBar = () => {
        const targetIds: string[] = isMultiSelectMode ? Array.from(multiSelectIds) : [];
        const selectedGroups = getSelectedRecordGroups();
        const isGroupSelectionTarget = selectedGroups.length > 0 || (isMultiSelectMode && classGroupSelectionState.active);
        const selectedTargetCount = isGroupSelectionTarget ? selectedGroups.length : targetIds.length;
        const selectedTargetUnit = isGroupSelectionTarget ? '个小组' : '人';
        const emptySelectionPrompt = isGroupSelectionTarget ? '请选择小组' : recordScope === 'class' ? '请选择班级' : '请选择学生';
        const hasSelectionTarget = !isMultiSelectMode || selectedTargetCount > 0;
        return (
            <TeacherRecordInputBar
                showKeyboard={showKeyboard}
                showTabBar={showTabBar}
                draftResetKey={inputDraftResetKey}
                onDraftHasTextChange={setHasInputDraft}
                hasSelectionTarget={hasSelectionTarget}
                emptySelectionPrompt={emptySelectionPrompt}
                isMultiSelectMode={isMultiSelectMode || isGroupSelectionTarget}
                selectedTargetCount={selectedTargetCount}
                selectedTargetUnit={selectedTargetUnit}
                voicePressState={recordVoice.state}
                voice={recordVoice}
                attachments={recordPhotoDraft.photos}
                onRemoveAttachment={recordPhotoDraft.removePhoto}
                onSubmitText={text => {
                    if (!text.trim() && !recordPhotoDraft.photos.length) return;
                    handleAnalysisComplete({ type: text.trim() ? 'text' : 'camera', text, mockStudents: targetIds,
                        groupTargets: selectedGroups,
                        candidateStudentIds: currentView === 'student_team_detail' ? selectedStudentTeamCandidateIds : [] });
                }}
                onCloseKeyboard={() => setShowKeyboard(false)}
                onCameraClick={() => {
                    recordVoice.cancel();
                    recordPhotoDraft.setCameraOpen(true);
                }}
                onKeyboardClick={() => setShowKeyboard(true)}
                surfaceRef={currentView === 'class_detail' ? setClassDetailScrollFooter : undefined}
                showScrollShadow={currentView === 'class_detail' && classDetailHasOverflowBelow}
                themeStyle={currentView === 'home_log'
                    ? (recordHomePageVariables as React.CSSProperties)
                    : undefined}
            />
        );
    };

    const showInputBar = ['home_log', 'class_detail', 'student_team_detail'].includes(currentView)
        && !(currentView === 'class_detail' && isClassInputBarHidden);
    const showRecordCamera = showInputBar && recordPhotoDraft.cameraOpen;
    const isStudentTeamFullPage = currentView === 'class_list' && isStudentTeamFullPageOpen;
    const isAirecView = currentView === 'airec_devices' || currentView === 'airec_add_device';
    const showTabBar = ['home_log', 'class_list', 'me'].includes(currentView) && !isStudentTeamFullPage;
    // 新建社团与团队仍由班级列表承载，切换外层导航时不能卸载列表组件，否则会丢失新建表单状态。
    const primaryTabViewKey = isAirecView || currentView === 'class_list' || showTabBar ? 'teacher-primary-tabs' : currentView;
    const pageTransitionClass = showTabBar || isStudentTeamFullPage ? '' : 'animate-page-enter';
    const isPrincipalAssistantView = currentView === 'ai_principal_assistant';
    const hasPrincipalReportBackground = PRINCIPAL_REPORT_VIEWS.includes(currentView);
    const hasHeadteacherReportBackground = HEADTEACHER_REPORT_VIEWS.includes(currentView);
    // 助理各页面（含入口页与报告页）的标题栏必须承接屏幕级角色背景，所以由子页面自己持有滚动容器，
    // 避免透明标题栏与滚动正文互相压盖；滚动记忆与恢复通过 [data-view-scroll-root] 识别该容器。
    const isClassEvaluationReport = currentView === 'moral_education_cockpit';
    const isLeaderReportView = currentView === 'leader_report';
    const viewHandlesScroll = isAirecView || isStudentMedalDetailView || isClassEvaluationReport || ['home_log', 'indicator_catalog', 'class_list', 'class_info', 'class_detail', 'term_report_tracking', 'school_term_report_overview', 'student_add', 'class_report', 'student_team_detail', 'student_team_info', 'student_team_report', 'shared_evaluation_records', 'class_evaluation_records', 'leader_report', 'student_batch_edit', 'student_detail', 'student_archive', 'student_collection_detail', 'student_body_measurements', 'student_basic_edit', 'student_coin_detail', 'student_initial_imaging_report', 'term_report', 'report_detail', 'reward_verification', 'class_exchange_records', 'vending_exchange', 'medal_issuance', 'face_update', 'bank_password', 'homework_entry', 'homework_batch_import', 'questionnaire', 'archive_design', 'report_management', 'weekly_duty_schedule', 'parent_recording_settings', 'parent_evaluation_visibility', 'record_tag_management', 'class_pet_settings', 'medal_settings'].includes(currentView) || isHeadteacherAssistantView || isPrincipalAssistantView || hasPrincipalReportBackground;
    const hasPlainBackground = PLAIN_BACKGROUND_VIEWS.includes(currentView) || isStudentTeamFullPage;
    const hasPlainPageOwnHeader = isStudentMedalDetailView || isClassEvaluationReport || isLeaderReportView || (currentView === 'medal_issuance' && canViewMedalIssuance) || (currentView === 'medal_settings' && canAccessMedalSettings) || currentView === 'class_exchange_records' || currentView === 'vending_exchange' || currentView === 'report_management' || currentView === 'student_initial_imaging_report' || currentView === 'term_report_tracking' || currentView === 'school_term_report_overview';
    const hasStudentDetailBackground = currentView === 'student_detail';
    const hasScreenLevelBackground = isAirecView || ['home_log', 'class_list', 'class_info', 'class_detail', 'student_add', 'class_report', 'student_team_report', 'student_detail', 'student_archive', 'student_body_measurements', 'me', 'mine_settings', 'subject_management', 'department_management', 'coin_issuance', 'suggestion_feedback', 'questionnaire', 'archive_design', 'report_management', 'parent_recording_settings', 'parent_evaluation_visibility', 'record_tag_management', 'class_pet_settings', 'medal_settings'].includes(currentView) || isHeadteacherAssistantView || isPrincipalAssistantView || hasPrincipalReportBackground || hasHeadteacherReportBackground;
    const activeBottomTab: TeacherBottomTab = activeIndex === 1 ? 'class' : activeIndex === 2 ? 'me' : 'record';

    const getPhoneScreenBackground = () => {
        if (currentView === 'home_log') {
            return <TeacherMobileScreenBackground variant="record" recordMode={activeLogTab} preview={gradientPreview} />;
        }

        if (hasStudentDetailBackground) {
            return <TeacherMobileScreenBackground variant="student-detail" />;
        }

        if (hasPrincipalReportBackground) {
            return <div className="ai-assistant-theme-principal principal-report-screen-background absolute inset-0 overflow-hidden" aria-hidden="true" />;
        }

        if (hasHeadteacherReportBackground) {
            return <div className="ai-assistant-theme-headteacher headteacher-report-screen-background absolute inset-0 overflow-hidden" aria-hidden="true" />;
        }

        if (isHeadteacherAssistantView) {
            return <div className="ai-assistant-theme-headteacher headteacher-agent-gradient-page absolute inset-0 overflow-hidden" aria-hidden="true" />;
        }

        if (isPrincipalAssistantView) {
            return <div className="ai-assistant-theme-principal principal-agent-gradient-page absolute inset-0 overflow-hidden" aria-hidden="true" />;
        }

        if (hasPlainBackground) {
            return <TeacherMobileScreenBackground variant="plain" />;
        }

        if (currentView === 'me') {
            if (gradientPreview) {
                return <TeacherMobileScreenBackground variant="preview" preview={gradientPreview} />;
            }
            return <TeacherMobileScreenBackground variant="me" />;
        }

        if (['class_list'].includes(currentView)) {
            return <TeacherMobileScreenBackground variant="class-list" classListMode={classListTab} preview={gradientPreview} />;
        }

        return undefined;
    };

    // Local Header component to replace the imported one's styling for specific views
    const LocalHeader = ({ title, onBack }: { title: string; onBack?: () => void }) => (
        <div className={`h-11 shrink-0 flex items-center justify-between px-4 sticky top-0 z-[45] backdrop-blur-md ${isAirecView || currentView === 'class_report' || currentView === 'student_team_report' || currentView === 'shared_evaluation_records' || currentView === 'class_leaderboard' || currentView === 'class_evaluation_records' ? 'bg-[var(--tm-page-plain-header-bg)]' : hasScreenLevelBackground ? 'bg-white/38' : 'bg-[var(--tm-bg-page-glass)]'}`}>
            {onBack && (
                <button onClick={onBack} className="flex h-10 w-10 -ml-2 items-center justify-center rounded-full text-[var(--tm-text-secondary)]" aria-label="返回">
                    <ChevronLeftLucide className="w-5 h-5" />
                </button>
            )}
            <h2 className={`text-[17px] font-bold text-[var(--tm-text-primary)] tracking-tight ${!onBack ? 'mx-auto' : ''}`}>{title}</h2>
            {onBack && <div className="w-10" aria-hidden="true"></div>}
        </div>
    );

    if (!isAuthenticated) {
        return (
            <div
                className={`teacher-mobile-app flex h-[100dvh] w-screen items-center justify-center bg-[var(--tm-bg-page)] p-4 ${previewDevice === 'tablet' ? 'min-[901px]:pr-[320px]' : ''}`}
                style={teacherBrandCssVariables as React.CSSProperties}
            >
                <PhoneMockup
                    screenRef={screenRef}
                    showDeviceFrame={showPhoneShell}
                    deviceType={previewDevice}
                    onDeviceBoundsChange={onPreviewDeviceBoundsChange}
                    hideCapsule={!features.miniProgramCapsule}
                    contentTopInsetMode="none"
                    screenOverlayRootId="teacher-mobile-overlay-root"
                    screenBackground={gradientPreview
                        ? <TeacherMobileScreenBackground variant="preview" preview={gradientPreview} />
                        : undefined}
                >
                    <div className={`relative flex min-h-0 flex-1 flex-col overflow-hidden ${gradientPreview ? 'bg-transparent' : 'bg-[var(--tm-bg-surface)]'}`}>
                        <TeacherLoginView onLogin={handleTeacherLogin} showWechatLogin={features.wechatLogin} enableSchoolOnboarding={edition === 'full'} previewSchoolAccess={edition === 'full'} />
                    </div>
                </PhoneMockup>
            </div>
        );
    }

    if (personalProfileSetup) {
        return (
            <div
                className={`teacher-mobile-app flex h-[100dvh] w-screen items-center justify-center bg-[var(--tm-bg-page)] p-4 ${previewDevice === 'tablet' ? 'min-[901px]:pr-[320px]' : ''}`}
                style={teacherBrandCssVariables as React.CSSProperties}
            >
                <PhoneMockup
                    screenRef={screenRef}
                    showDeviceFrame={showPhoneShell}
                    deviceType={previewDevice}
                    onDeviceBoundsChange={onPreviewDeviceBoundsChange}
                    hideCapsule={!features.miniProgramCapsule}
                    contentTopInsetMode="status-bar"
                    screenOverlayRootId="teacher-mobile-overlay-root"
                    screenBackground={<TeacherMobileScreenBackground variant="plain" />}
                >
                    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                        <TeacherProfileSetupView
                            onBack={handleTeacherLogout}
                            onSubmit={handlePersonalProfileSubmit}
                        />
                    </div>
                </PhoneMockup>
            </div>
        );
    }

    return (
        <GrowthCoinScope schoolId={activeTeacherSpace.id}>
        <div
            className={`teacher-mobile-app flex h-[100dvh] w-screen items-center justify-center bg-[var(--tm-bg-page)] p-4 ${previewDevice === 'tablet' ? 'min-[901px]:pr-[320px]' : ''}`}
            style={teacherBrandCssVariables as React.CSSProperties}
        >
            <PhoneMockup
                screenRef={screenRef}
                showDeviceFrame={showPhoneShell}
                deviceType={previewDevice}
                onDeviceBoundsChange={onPreviewDeviceBoundsChange}
                hideCapsule={showRecordCamera || !features.miniProgramCapsule}
                contentTopInsetMode={showRecordCamera || currentView === 'student_detail' || isStudentMedalDetailView || isClassEvaluationReport || isLeaderReportView ? 'none' : 'status-bar'}
                chromeAppearance={showRecordCamera ? 'dark' : 'light'}
                screenOverlayRootId="teacher-mobile-overlay-root"
                screenBackground={getPhoneScreenBackground()}
                screenOverlay={(
                    <TeacherCampaignModal
                        campaign={activeCampaignModal}
                        onClose={() => {
                            if (activeCampaignModal) recordTeacherCampaignEvent(activeCampaignModal, activeTeacherId, 'close');
                            setActiveCampaignModal(null);
                        }}
                        onOpenDetail={() => activeCampaignModal && handleCampaignJump(activeCampaignModal)}
                    />
                )}
            >

                    <div
                        className={`flex-1 flex flex-col relative overflow-hidden ${hasStudentDetailBackground ? 'bg-transparent' : hasPlainBackground ? 'bg-[var(--tm-page-plain-content-bg)]' : hasScreenLevelBackground ? 'bg-transparent' : 'bg-white'}`}
                        data-color-theme={currentView === 'class_detail' ? 'yellow' : undefined}
                        style={undefined}
                    >
                        {hasPlainBackground && !hasStudentDetailBackground && !hasPlainPageOwnHeader && (
                            <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-11 bg-[var(--tm-page-plain-header-bg)]" aria-hidden="true" />
                        )}
                        {/* Only show LocalHeader for views that need it and are not handled by PhoneMockup's internal header */}
                        {currentView !== 'record_input' && currentView !== 'home_log' && currentView !== 'indicator_catalog' && currentView !== 'class_list' && currentView !== 'class_info' && currentView !== 'class_detail' && currentView !== 'student_add' && currentView !== 'student_team_detail' && currentView !== 'student_team_info' && currentView !== 'student_batch_edit' && currentView !== 'student_detail' && currentView !== 'student_archive' && currentView !== 'student_collection_detail' && currentView !== 'student_body_measurements' && currentView !== 'student_basic_edit' && currentView !== 'student_coin_detail' && currentView !== 'report_detail' && currentView !== 'term_report' && currentView !== 'me' && currentView !== 'my_files' && currentView !== 'teacher_profile_edit' && currentView !== 'leader_report' && currentView !== 'moral_education_cockpit' && currentView !== 'reward_verification' && currentView !== 'face_update' && currentView !== 'bank_password' && currentView !== 'homework_entry' && currentView !== 'homework_batch_import' && currentView !== 'questionnaire' && currentView !== 'archive_design' && currentView !== 'weekly_duty_schedule' && currentView !== 'ai_headteacher_assistant' && currentView !== 'ai_headteacher_assistant_v2' && currentView !== 'weekly_action_advice' && currentView !== 'weekly_action_history' && currentView !== 'teacher_evaluation_review' && currentView !== 'teacher_evaluation_review_history' && currentView !== 'ai_principal_assistant' && currentView !== 'principal_weekly_report' && currentView !== 'principal_weekly_history' && currentView !== 'principal_monthly_report' && currentView !== 'principal_monthly_history' && currentView !== 'principal_term_report' && currentView !== 'principal_term_history' && !hasPlainPageOwnHeader && (
                            <LocalHeader
                                title={(currentView === 'class_report' || currentView === 'student_team_report') && reportDetailNavigation ? reportDetailNavigation.title : getHeaderTitle()}
                                onBack={currentView === 'airec_add_device' ? () => { airecDevice.stopDiscovery(); goBack(); } : (currentView === 'class_report' || currentView === 'student_team_report') && reportDetailNavigation ? reportDetailNavigation.onBack : history.length > 0 ? goBack : undefined}
                            />
                        )}

                        {(currentView === 'home_log' || currentView === 'me' || currentView === 'my_files') && (
                            <div className="h-0 bg-transparent shrink-0"></div>
                        )}

                        {currentView === 'report_detail' && (
                            <button
                                onClick={goBack}
                                className="absolute top-4 left-4 z-50 p-2 bg-white/20 active:bg-white/30 backdrop-blur-md rounded-full text-white transition-colors border border-white/20"
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
                            </button>
                        )}


                        <main
                            key={primaryTabViewKey}
                            id="main-scroll-container"
                            data-record-photo-panel={showInputBar && recordPhotoDraft.photos.length > 0}
                            className={`min-h-0 flex-1 relative ${pageTransitionClass} ${showTabBar && !viewHandlesScroll ? 'has-floating-tabbar' : ''} ${isOverlayActive ? 'z-[100]' : hasPlainBackground ? 'z-[2]' : 'z-auto'} ${viewHandlesScroll ? 'overflow-hidden flex flex-col' : 'overflow-y-auto no-scrollbar'}`}
                        >
                            <Suspense fallback={<TeacherRouteSkeleton />}>
                            {(currentView === 'home_log' || isAirecView) && (
                                <div className={isAirecView ? 'hidden' : 'flex min-h-0 flex-1 flex-col'} aria-hidden={isAirecView || undefined}>
                                <ClassRecordLogView
                                    key={recordOwner}
                                    activeTab={activeLogTab}
                                    onTabChange={setActiveLogTab}
                                    showFirstRecordGuide={recordGuidePending[activeLogTab]}
                                    showFirstRecordGuideArrow={!hasInputDraft && recordPhotoDraft.photos.length === 0}
                                    onBack={goBack}
                                    isMainView={true}
                                    onStartRecord={() => handleStartRecord([], 'voice')}
                                    analysis={recordAnalysis}
                                    logsState={[recordLogsByOwner[recordOwner] ?? INITIAL_LOGS, updateRecordLogs]}
                                    onToggleModal={setIsOverlayActive}
                                    addDemoTopBreathingSpace={!showPhoneShell}
                                    canRecordClass={canRecordClassForActiveSpace}
                                    availableRecordScopes={resolveTeacherAppRecordScopes(edition, activeTeacherSpace)}
                                    onViewIndicators={() => navigateTo('indicator_catalog')}
                                    classes={recordAuthorizedClasses}
                                    currentSpace={activeTeacherSpace}
                                    studentTargets={recordStudentTargets}
                                    groupTargets={recordGroupTargets}
                                />
                                </div>
                            )}

                            {features.bluetoothDevices && currentView === 'airec_devices' && (
                                <AirecDevicesView controller={airecDevice} onAddDevice={() => { navigateTo('airec_add_device'); void airecDevice.scan(); }} />
                            )}
                            {features.bluetoothDevices && currentView === 'airec_add_device' && (
                                <AirecAddDeviceView controller={airecDevice} onConnected={goBack} />
                            )}

                            {currentView === 'indicator_catalog' && (
                                <TeacherIndicatorCatalogView
                                    scope={activeLogTab}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'class_list' && !features.classManagement && (
                                <TeacherClassDirectoryView
                                    key={activeTeacherSpace.id}
                                    classes={classDirectoryClasses}
                                    currentSpace={activeTeacherSpace}
                                    teacherProfile={teacherProfile}
                                    addDemoTopBreathingSpace={!showPhoneShell}
                                />
                            )}

                            {currentView === 'class_list' && features.classManagement && (
                                <ClassListView
                                    showUnreleasedClassTools={showUnreleasedClassTools}
                                    onClassActionsPreviewVisibilityChange={onClassActionsPreviewVisibilityChange}
                                    classes={classDirectoryClasses}
                                    hasLoaded={true /* 当前演示数据同步就绪；线上改接当前列表的成功结果标记。 */}
                                    demoLoadDuration={LIST_DEMO_LOAD_MS}
                                    demoInitialLoad
                                    teacherProfile={teacherProfile}
                                    currentSpace={activeTeacherSpace}
                                    classMembershipById={activeClassMembershipById}
                                    addDemoTopBreathingSpace={!showPhoneShell}
                                    onCreateClass={handleCreateClass}
                                    onJoinClass={handleJoinClass}
                                    onSelectClass={handleSelectClass}
                                    getStudentsForClass={getMergedStudentsForClass}
                                    onRestoreStudentStatus={handleRestoreStudentStatus}
                                    onViewClassReport={handleViewClassReport}
                                    onViewLeaderboard={handleViewLeaderboard}
                                    onViewRewardVerification={handleViewRewardVerification}
                                    onViewMedalIssuance={handleViewMedalIssuance}
                                    canIssueMedalsInClass={canIssueMedalsInClass}
                                    onViewTermReportTracking={classId => handleOpenTermReportTracking(classId, { source: 'class' })}
                                    canViewTermReportTracking={canViewTermReportTrackingForClass}
                                    onBatchEditStudents={handleViewStudentBatchEdit}
                                    onViewFaceUpdate={handleViewFaceUpdate}
                                    onViewBankPassword={handleViewBankPassword}
                                    onViewHomeworkEntry={handleViewHomeworkEntry}
                                    onEditClassInfo={handleEditClassInfo}
                                    onUpdateParentEvaluationVisibility={handleUpdateParentEvaluationVisibility}
                                    activeListTab={classListTab}
                                    onListTabChange={setClassListTab}
                                    studentTeams={activeSpaceStudentTeams}
                                    studentTeamEditableClasses={studentTeamEditableClasses}
                                    searchStudentsByExactName={searchStudentsByExactName}
                                    getStudentLabelById={getStudentLabelById}
                                    currentTeacherId={activeTeacherId}
                                    isSchoolManager={isSchoolManager}
                                    canCreateStudentTeam={activeTeacherSpace.type === 'school'}
                                    onCreateStudentTeam={handleCreateStudentTeam}
                                    onStudentTeamFullPageChange={setIsStudentTeamFullPageOpen}
                                    onUpdateStudentTeam={handleUpdateStudentTeam}
                                    onSelectStudentTeam={handleSelectStudentTeam}
                                    onSelectStudentTeamInfo={handleSelectStudentTeamInfo}
                                    onSelectStudentTeamReport={handleSelectStudentTeamReport}
                                />
                            )}

                            {currentView === 'class_info' && selectedClassInfo && (
                                <ClassInfoView
                                    classInfo={selectedClassInfo}
                                    classRole={selectedClassRole}
                                    spaceType={activeTeacherSpace.type}
                                    currentSpace={activeTeacherSpace}
                                    teacherProfile={teacherProfile}
                                    students={getMergedStudentsForClass(selectedClassInfo.id)}
                                    onBack={goBack}
                                    onSave={handleSaveClassInfo}
                                />
                            )}

                            {currentView === 'class_detail' && effectiveClassDetailTermReport && (
                                <ClassDetailView
                                    key={groupCardDisplayKey}
                                    initialGroup={initialClassGroup}
                                    schoolId={activeTeacherSpace.id}
                                    classInfo={classes.find(c => c.id === selectedClassId)!}
                                    students={selectedClassMergedStudents}
                                    hasLoaded={true /* 当前演示数据同步就绪；正式接入改传该班学生列表请求的成功标记。 */}
                                    demoLoadDuration={LIST_DEMO_LOAD_MS}
                                    currentTeacherName={teacherProfile.name}
                                    onSelectStudent={handleSelectStudent}
                                    pendingTermReportStudentIds={effectiveClassDetailTermReport.pendingIds}
                                    onReviewPendingTermReports={student => handleReviewPendingTermReports(student, true)}
                                    termReportGenerated={effectiveClassDetailTermReport.generated}
                                    termReportProgress={effectiveClassDetailTermReport.progress}
                                    termReportStickyDismissed={effectiveClassDetailTermReport.dismissed}
                                    termReportWithinTrackingWindow={isTermReportWithinTrackingWindow}
                                    canManageTermReportReview={effectiveClassDetailTermReport.canManage}
                                    onDismissTermReportStickyBar={() => {
                                        saveTermReportStickyDismissed({
                                            spaceId: activeTeacherSpace.id,
                                            classId: selectedClassId,
                                        }, true);
                                    }}
                                    onOpenTermReportTracking={() => handleOpenTermReportTracking(selectedClassId, { source: 'class' })}
                                    // Use lifted props
                                    onStartRecord={handleStartRecord}
                                    onViewRecords={() => setCurrentView('home_log')}
                                    isSelectionMode={isMultiSelectMode}
                                    onToggleSelectionMode={handleToggleMultiSelect}
                                    selectedIds={multiSelectIds}
                                    onSelectionChange={handleMultiSelectionChange}
                                    onGroupSelectionStateChange={setClassGroupSelectionState}
                                    onBack={goBack}
                                    onInputBarHiddenChange={setIsClassInputBarHidden}
                                    scrollFooter={classDetailScrollFooter}
                                    onScrollBelowChange={setClassDetailHasOverflowBelow}
                                    performanceByStudentId={selectedClassPerformanceByStudentId}
                                    levelNetScoreByStudentId={selectedClassLevelNetScoreByStudentId}
                                    canAddStudent={selectedClassRole === 'headTeacher' || selectedClassRole === 'deputyHeadTeacher'}
                                    onAddStudent={() => navigateTo('student_add')}
                                    onUpdateStudentCardDisplaySettings={settings => handleUpdateStudentCardDisplaySettings(selectedClassId, settings)}
                                    groupCardDisplaySettings={groupCardDisplaySettings}
                                    groupPerformanceByGroupId={groupPerformanceByGroupId}
                                    onUpdateGroupCardDisplaySettings={handleUpdateGroupCardDisplaySettings}
                                    showUnreleasedStudentCardDisplay={showUnreleasedStudentCardDisplay}
                                    onStudentCardDisplayPreviewVisibilityChange={onStudentCardDisplayPreviewVisibilityChange}
                                    renderGroupDetailComposer={({ groupId, groupName, onCloseDetail }) => {
                                        const target = selectedClassInfo && getGroupRecordTargets(selectedClassInfo).find(item => item.id === groupId);
                                        if (!target) return null;
                                        return (
                                            <DraftMobileInputComposer
                                                shadow="floating"
                                                attachmentLayout="panel"
                                                mode={showKeyboard ? 'text' : 'voice'}
                                                draftResetKey={inputDraftResetKey}
                                                onHasTextChange={setHasInputDraft}
                                                placeholder={`评价${groupName}`}
                                                voice={{ ...recordVoice, start: y => {
                                                    groupDetailVoiceTarget.current = target;
                                                    try { recordVoice.start(y); } finally { groupDetailVoiceTarget.current = null; }
                                                } }}
                                                voiceState={recordVoice.state}
                                                voiceLabel={`按住说话 · ${groupName}`}
                                                attachments={recordPhotoDraft.photos}
                                                onRemoveAttachment={recordPhotoDraft.removePhoto}
                                                sendLabel="发送记录"
                                                onCameraClick={() => {
                                                    recordVoice.cancel();
                                                    groupPhotoTarget.current = target;
                                                    onCloseDetail();
                                                    recordPhotoDraft.setCameraOpen(true);
                                                }}
                                                onModeChange={mode => setShowKeyboard(mode === 'text')}
                                                onSubmit={text => {
                                                    if (!text.trim() && !recordPhotoDraft.photos.length) return;
                                                    onCloseDetail();
                                                    handleAnalysisComplete({
                                                        type: text.trim() ? 'text' : 'camera',
                                                        text,
                                                        groupTargets: [target],
                                                        candidateStudentIds: [],
                                                    });
                                                }}
                                            />
                                        );
                                    }}
                                />
                            )}

                            {currentView === 'term_report_tracking' && selectedClassInfo && effectiveTermReportTrackingData && (
                                <TermReportTrackingView
                                    classInfo={selectedClassInfo}
                                    progress={effectiveTermReportTrackingData.progress}
                                    reportGenerated={effectiveTermReportTrackingData.generated}
                                    selectedTerm={termReportTrackingTerm}
                                    termOptions={TERM_REPORT_STATS_TERM_OPTIONS}
                                    onSelectedTermChange={setTermReportTrackingTerm}
                                    readOnly={!canManageTermReportReviewForClass(selectedClassId)}
                                    accentTone={termReportTrackingSource === 'school' ? 'sky' : 'gold'}
                                    getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, activeTeacherSpace)}
                                    inviterName={teacherProfile.name}
                                    schoolName={activeTeacherSpace.name}
                                    headerAction={termReportTrackingSource === 'personal_me' ? (
                                        <button
                                            type="button"
                                            onClick={() => handleOpenTermGenModal('config')}
                                            className="inline-flex min-h-[var(--tm-size-touch)] items-center px-1 text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-text-link)] transition-opacity active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                        >
                                            修改样式
                                        </button>
                                    ) : undefined}
                                    onBack={goBack}
                                    onStartBatchReview={student => handleReviewPendingTermReports(student, true, termReportTrackingTerm)}
                                    onOpenStudentReport={(student, reviewPendingOnly) => handleReviewPendingTermReports(student, reviewPendingOnly, termReportTrackingTerm)}
                                />
                            )}

                            {currentView === 'school_term_report_overview' && schoolTermReportOverview && (
                                <SchoolTermReportOverviewView
                                    schoolId={activeTeacherSpace.id}
                                    schoolName={termReportSchoolName}
                                    edition={effectiveTermReportEdition}
                                    currentSpace={activeTeacherSpace}
                                    overview={schoolTermReportOverview}
                                    selectedTerm={selectedSchoolTermReportOption.value}
                                    termOptions={schoolTermReportTermOptions}
                                    onSelectedTermChange={setSchoolTermReportTerm}
                                    lifecycleStatus={currentTermReportPreviewStatus}
                                    initialTab={schoolTermReportInitialTab}
                                    hasStatsData={schoolTermReportHasStatsData}
                                    onActiveTabChange={setSchoolTermReportActiveTab}
                                    termName={DEFAULT_TERM}
                                    scopeSummary={termReportScopeSummary}
                                    personalEligibility={isEffectivePersonalTermReport ? personalTermReportEligibility : undefined}
                                    onGoRecord={() => setCurrentView('home_log')}
                                    appliedSectionIds={currentTermReportApplication?.appliedSectionIds}
                                    onSubmitApplication={handleSubmitTermReportApplication}
                                    onSelectClass={classId => handleOpenTermReportTracking(classId, {
                                        source: 'school',
                                        initialTerm: selectedSchoolTermReportOption.value,
                                    })}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'student_add' && selectedClassInfo && (
                                <AddStudentView
                                    existingStudents={getMergedStudentsForClass(selectedClassInfo.id)}
                                    onBack={goBack}
                                    onSave={handleAddStudents}
                                />
                            )}

                            {currentView === 'student_team_detail' && selectedStudentTeam && (
                                <StudentTeamDetailView
                                    schoolId={activeTeacherSpace.id}
                                    currentTeacherId={activeTeacherId}
                                    team={selectedStudentTeam}
                                    students={selectedStudentTeamStudents}
                                    hasLoaded={true /* 当前演示数据同步就绪；正式接入改传该团队学生请求的成功标记。 */}
                                    demoLoadDuration={LIST_DEMO_LOAD_MS}
                                    onBack={goBack}
                                    onSelectStudent={handleSelectStudent}
                                    isSelectionMode={isMultiSelectMode}
                                    onToggleSelectionMode={handleToggleMultiSelect}
                                    selectedIds={multiSelectIds}
                                    onSelectionChange={handleMultiSelectionChange}
                                    canManage={selectedStudentTeam.ownerId === activeTeacherId}
                                    getStudentLabelById={getStudentLabelById}
                                    showUnreleasedStudentCardDisplay={showUnreleasedStudentCardDisplay}
                                    onStudentCardDisplayPreviewVisibilityChange={onStudentCardDisplayPreviewVisibilityChange}
                                    performanceByStudentId={Object.fromEntries(
                                        Object.entries(evaluationRecordsByStudentId).map(([studentId, records]) => [
                                            studentId,
                                            summarizeStudentPerformance(records),
                                        ]),
                                    )}
                                />
                            )}

                            {currentView === 'student_team_info' && selectedStudentTeam && (
                                <StudentTeamInfoView
                                    team={selectedStudentTeam}
                                    classes={studentTeamEditableClasses}
                                    getStudentsForClass={getMergedStudentsForClass}
                                    searchStudentsByExactName={searchStudentsByExactName}
                                    getStudentLabelById={getStudentLabelById}
                                    currentSpace={activeTeacherSpace}
                                    canManage={selectedStudentTeam.ownerId === activeTeacherId}
                                    onBack={goBack}
                                    onUpdate={handleUpdateStudentTeam}
                                    onRemoveCollaborator={handleRemoveStudentTeamCollaborator}
                                    onTransferOwner={handleTransferStudentTeamOwner}
                                    onArchive={handleArchiveStudentTeam}
                                />
                            )}

                            {currentView === 'student_batch_edit' && selectedClassInfo && (
                                <StudentBatchEditView
                                    students={getMergedStudentsForClass(selectedClassInfo.id).filter(student => (student.status ?? 'active') === 'active')}
                                    onBack={goBack}
                                    onSave={handleSaveStudentBatch}
                                />
                            )}

                            {(currentView === 'class_report' || (currentView === 'shared_evaluation_records' && history.at(-1)?.view === 'class_report')) && (
                                <div
                                    className={currentView !== 'class_report' ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}
                                    aria-hidden={currentView !== 'class_report' || undefined}
                                >
                                    <ClassReportView
                                        onDetailPageChange={handleReportDetailPageChange}
                                        onOpenEvaluationRecordsPage={openSharedEvaluationRecordsPage}
                                        outline={classReportOutline}
                                        coverageTagPreviewMode={classReportCoverageTagPreview}
                                        classInfo={classes.find(c => c.id === selectedClassId)!}
                                        students={getMergedStudentsForClass(selectedClassId).filter(student => (student.status ?? 'active') === 'active')}
                                        currentTeacherId={activeTeacherId}
                                        currentTeacherName={teacherProfile.name}
                                        canEditOtherTeachersEvaluationRecords={canEditOtherTeachersEvaluationRecords}
                                        extraStudentRecords={liveClassReportRecords}
                                        onUpdateEvaluationRecord={handleUpdateEvaluationRecord}
                                        onDeleteEvaluationRecord={handleDeleteEvaluationRecord}
                                        onSelectStudent={handleSelectStudent}
                                    />
                                </div>
                            )}

                            {(currentView === 'student_team_report' || (currentView === 'shared_evaluation_records' && history.at(-1)?.view === 'student_team_report')) && selectedStudentTeam && (
                                <div
                                    className={currentView !== 'student_team_report' ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}
                                    aria-hidden={currentView !== 'student_team_report' || undefined}
                                >
                                    <ClassReportView
                                        onDetailPageChange={handleReportDetailPageChange}
                                        onOpenEvaluationRecordsPage={openSharedEvaluationRecordsPage}
                                        coverageTagPreviewMode={classReportCoverageTagPreview}
                                        classInfo={{
                                            id: selectedStudentTeam.id,
                                            name: selectedStudentTeam.name,
                                            classCode: '',
                                            gradeLevel: '',
                                            studentCount: selectedStudentTeamStudents.length,
                                            tags: [],
                                        }}
                                        students={selectedStudentTeamStudents}
                                        currentTeacherId={activeTeacherId}
                                        currentTeacherName={teacherProfile.name}
                                        canEditOtherTeachersEvaluationRecords={canEditOtherTeachersEvaluationRecords}
                                        extraStudentRecords={liveClassReportRecords}
                                        onUpdateEvaluationRecord={handleUpdateEvaluationRecord}
                                        onDeleteEvaluationRecord={handleDeleteEvaluationRecord}
                                        onSelectStudent={handleSelectStudent}
                                    />
                                </div>
                            )}

                            {currentView === 'shared_evaluation_records' && sharedEvaluationRecordsPage && (
                                <SharedEvaluationRecordsPageView
                                    records={sharedEvaluationRecordsPage.records}
                                    initialFilter={sharedEvaluationRecordsPage.initialFilter}
                                    filterResetKey={sharedEvaluationRecordsPage.filterResetKey}
                                    rosterStudents={sharedEvaluationRecordsPage.rosterStudents}
                                    classes={sharedEvaluationRecordsPage.classes}
                                    showClassBadge={sharedEvaluationRecordsPage.showClassBadge}
                                    currentTeacherId={activeTeacherId}
                                    currentTeacherName={teacherProfile.name}
                                    canEditRecords={sharedEvaluationRecordsPage.canEditRecords ?? true}
                                    canEditOtherTeachersRecords={sharedEvaluationRecordsPage.canEditOtherTeachersRecords ?? canEditOtherTeachersEvaluationRecords}
                                    canDeleteRecords={sharedEvaluationRecordsPage.canDeleteRecords ?? true}
                                    onUpdateRecord={updated => {
                                        sharedEvaluationRecordsPage.onUpdateRecord?.(updated);
                                        if (!sharedEvaluationRecordsPage.onUpdateRecord) {
                                            handleUpdateEvaluationRecord(updated);
                                        }
                                    }}
                                    onDeleteRecord={recordId => {
                                        sharedEvaluationRecordsPage.onDeleteRecord?.(recordId);
                                        if (!sharedEvaluationRecordsPage.onDeleteRecord) {
                                            handleDeleteEvaluationRecord(recordId);
                                        }
                                    }}
                                    onSelectStudent={sharedEvaluationRecordsPage.onSelectStudent}
                                />
                            )}

                            {currentView === 'class_leaderboard' && (
                                <ClassLeaderboardView
                                    settlementCycle={activeTeacherSpace.classLeaderboardSettlementCycle ?? 'week'}
                                    currentSpace={activeTeacherSpace}
                                    classes={activeSpaceClasses}
                                    onOpenEvaluationRecords={handleViewClassEvaluationRecords}
                                />
                            )}

                            {currentView === 'class_evaluation_records' && (
                                <EvaluationRecordsLogView
                                    classes={activeSpaceClasses}
                                    currentSpace={activeTeacherSpace}
                                    canEditRecords={canEditClassEvaluationRecords}
                                    canDeleteRecords={canDeleteClassEvaluationRecords}
                                />
                            )}

                            {currentView === 'leader_report' && (
                                <LeaderReportView
                                    currentSpace={activeTeacherSpace}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'moral_education_cockpit' && (
                                <MoralEducationCockpitView
                                    currentSpace={activeTeacherSpace}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'reward_verification' && selectedClassInfo && (
                                <RewardVerificationView
                                    classInfo={selectedClassInfo}
                                    currentSpace={activeTeacherSpace}
                                    students={getMergedStudentsForClass(selectedClassInfo.id).filter(student => (student.status ?? 'active') === 'active')}
                                    onBack={goBack}
                                    onViewExchangeRecords={() => navigateTo('class_exchange_records')}
                                    getCoinAssets={getStudentCoinAssets}
                                    onRecordCoinRedeem={(productName, shares) => handleRecordCoinTransaction(selectedClassInfo.id, 'redeem', shares, productName)}
                                    onRecordCoinClear={shares => handleRecordCoinTransaction(selectedClassInfo.id, 'clear', shares)}
                                />
                            )}

                            {currentView === 'class_exchange_records' && selectedClassInfo && (
                                <ClassExchangeRecordsDemoView
                                    key={`${activeTeacherSpace.id}-${selectedClassInfo.id}`}
                                    classInfo={selectedClassInfo}
                                    space={activeTeacherSpace}
                                    hasCabinet={classExchangePreviewHasCabinet}
                                    teacher={teacherProfile}
                                    classes={activeSpaceClasses}
                                    getStudents={getMergedStudentsForClass}
                                    students={getActiveRoster(selectedClassInfo.id)}
                                    entries={getCoinLedgerForClass(selectedClassInfo.id)}
                                    corrections={coinAccount.vendingCorrections}
                                    actions={vendingExchangeActions}
                                    onRevokeEntry={entryId => handleRevokeCoinLedgerEntry(selectedClassInfo.id, entryId)}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'medal_issuance' && (canViewMedalIssuance && selectedClassInfo ? (
                                <MedalIssuanceView
                                    key={`${activeTeacherSpace.id}:${selectedClassInfo.id}`}
                                    classInfo={selectedClassInfo}
                                    students={getMergedStudentsForClass(selectedClassInfo.id)}
                                    schoolMedals={schoolMedalSettings ? getManuallyIssuableMedals(schoolMedalSettings) : undefined}
                                    onIssueSchoolMedals={schoolMedalSettings ? handleIssueSchoolMedals : undefined}
                                    onBack={goBack}
                                />
                            ) : <p role="status" className="p-4 text-center text-[var(--tm-text-secondary)]">当前班级未开放奖章发放</p>)}

                            {currentView === 'face_update' && selectedClassInfo && (
                                <FaceUpdateView
                                    classInfo={selectedClassInfo}
                                    currentSpace={activeTeacherSpace}
                                    students={getMergedStudentsForClass(selectedClassInfo.id).filter(student => (student.status ?? 'active') === 'active')}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'bank_password' && selectedClassInfo && (
                                <BankPasswordView
                                    classInfo={selectedClassInfo}
                                    currentSpace={activeTeacherSpace}
                                    students={getMergedStudentsForClass(selectedClassInfo.id).filter(student => (student.status ?? 'active') === 'active')}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'homework_entry' && selectedClassId && (
                                <HomeworkEntryView
                                    schoolId={activeTeacherSpace.id}
                                    schoolName={activeTeacherSpace.title}
                                    classInfo={classes.find(c => c.id === selectedClassId)!}
                                    currentSpace={activeTeacherSpace}
                                    students={getMergedStudentsForClass(selectedClassId).filter(student => (student.status ?? 'active') === 'active')}
                                    subjects={Array.from(new Set(teacherProfile.teachingAssignments.filter(item => item.classId === selectedClassId).map(item => item.subject)))}
                                    teacherName={teacherProfile.name}
                                    assignments={homeworkAssignments}
                                    onSaveAssignment={handleSaveHomeworkAssignment}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'student_detail' && (
                                <DashboardView
                                    student={activeStudent}
                                    classInfo={classes.find(classInfo => classInfo.id === activeStudentClassId)}
                                    onUpdateStudentCardDisplaySettings={activeStudentClassId
                                        ? settings => handleUpdateStudentCardDisplaySettings(activeStudentClassId, settings)
                                        : undefined}
                                    currentSpace={activeTeacherSpace}
                                    scores={MOCK_SCORES}
                                    growthReports={MOCK_GROWTH_REPORTS}
                                    medals={activeStudentMedalTerms.find(({ term }) => term.isCurrent)?.medals}
                                    medalTerms={activeStudentMedalTerms}
                                    initialTerm={studentDetailTerm}
                                    onSelectedTermChange={setStudentDetailTerm}
                                    archiveCount={getCurrentStudentArchives(readArchiveWorkspace({
                                        spaceId: activeTeacherSpace.id,
                                        teacherName: teacherProfile.name,
                                        classes: activeSpaceClasses,
                                        homeroomClassIds: teacherProfile.homeroomClassIds,
                                        getStudentsForClass: getMergedStudentsForClass,
                                    }), activeStudent.id).length}
                                    onViewTermReport={() => handleViewTermReport()}
                                    onViewInitialImagingReport={() => {
                                        setStudentDetailInitialSection('report');
                                        navigateTo('student_initial_imaging_report');
                                    }}
                                    onViewGrowthReport={report => handleViewTermReport(report)}
                                    onBack={goBack}
                                    onEditBasicInfo={() => navigateTo('student_basic_edit')}
                                    onUpdateStudentStatus={handleUpdateStudentStatus}
                                    onViewCampusCoins={() => navigateTo('student_coin_detail')}
                                    onViewMedals={() => {
                                        setStudentDetailInitialSection('evaluation');
                                        navigateTo('student_medal_detail');
                                    }}
                                    campusCoinDetail={{ ...activeCampusCoinDetail, ...activeStudentCoinAssets }}
                                    evaluationRecords={activeStudentEvaluationRecords}
                                    currentTeacherId={activeTeacherId}
                                    currentTeacherName={teacherProfile.name}
                                    canEditOtherTeachersEvaluationRecords={canEditOtherTeachersEvaluationRecords}
                                    onDeleteEvaluationRecord={recordId => {
                                        const target = activeStudentEvaluationRecords.find(record => record.id === recordId);
                                        if (!target || target.source === 'parent' || !(target.teacherId === activeTeacherId || canEditOtherTeachersEvaluationRecords)) return;
                                        handleDeleteEvaluationRecord(recordId, activeStudent.id);
                                    }}
                                    onUpdateEvaluationRecord={handleUpdateEvaluationRecord}
                                    initialSection={studentDetailInitialSection}
                                    collectionHistory={getCompletedStudentCollectionHistory(
                                        readQuestionnaires(),
                                        activeStudent.studentNo ?? activeStudent.id,
                                        activeTeacherId,
                                        teacherProfile.name,
                                        activeTeacherSpace.id,
                                    )}
                                    onViewCollectionRecord={(item) => {
                                        setActiveStudentCollectionRecord(item);
                                        setStudentDetailInitialSection('collection');
                                        navigateTo('student_collection_detail');
                                    }}
                                    onOpenStudentArchive={() => navigateTo('student_archive')}
                                />
                            )}

                            {currentView === 'student_body_measurements' && (
                                <StudentBodyMeasurementsView
                                    studentId={activeStudent.id}
                                    studentName={activeStudent.name}
                                    records={growthProfile.growthDataRecords}
                                    canEdit={canEditStudentHealth}
                                    operator={`${teacherProfile.name}老师`}
                                    onBack={goBack}
                                    onSaved={() => setGrowthProfile(ensureStudentGrowthProfile(activeStudent.id))}
                                />
                            )}

                            {currentView === 'student_archive' && (
                                <StudentArchiveView
                                    onBack={goBack}
                                    student={activeStudent}
                                    classInfo={classes.find(item => item.id === selectedClassId) ?? classes.find(item => item.name === activeStudent.class) ?? classes[0]}
                                    teacherProfile={teacherProfile}
                                    spaceId={activeTeacherSpace.id}
                                    classes={activeSpaceClasses}
                                    getStudentsForClass={getMergedStudentsForClass}
                                    onOpenPendingCollection={recordId => {
                                        setQuestionnaireEntryMode('owned');
                                        setQuestionnaireInitialArchiveTemplateId('');
                                        setQuestionnaireInitialRecordId(recordId);
                                        navigateTo('questionnaire');
                                    }}
                                />
                            )}

                            {currentView === 'student_collection_detail' && activeStudentCollectionRecord && (
                                <StudentCollectionRecordDetailView item={activeStudentCollectionRecord} onBack={goBack} />
                            )}

                            {currentView === 'student_basic_edit' && (
                                <StudentBasicEditView
                                    student={activeStudent}
                                    classes={activeSpaceClasses}
                                    currentSpace={activeTeacherSpace}
                                    onBack={goBack}
                                    onChange={handleChangeStudentBasicInfo}
                                />
                            )}

                            {isStudentMedalDetailView && (
                                <StudentMedalDetailView
                                    studentName={activeStudent.name}
                                    medalTerms={activeStudentMedalTerms}
                                    onBack={goBack}
                                    initialTerm={studentDetailTerm}
                                />
                            )}

                            {currentView === 'student_coin_detail' && (
                                <StudentCoinDetailView
                                    student={activeStudent}
                                    coinDetail={activeStudentCampusCoinDetail}
                                    onBack={goBack}
                                />
                            )}


                            {(currentView === 'student_initial_imaging_report' || currentView === 'term_report') && (() => {
                                const reportClassStudents = getMergedStudentsForClass(activeStudentClassId).filter(item => (item.status ?? 'active') === 'active');
                                const isPendingReviewMode = currentView === 'term_report'
                                    && activeTermReportMeta.kind === 'term'
                                    && Boolean(activeTermReportMeta.reviewPendingOnly);
                                const switcherState = buildTermReportStudentSwitcherState({
                                    allStudents: reportClassStudents,
                                    currentStudentId: activeStudent.id,
                                    reviewPendingOnly: isPendingReviewMode,
                                    isStudentPending: studentId => isTermReportPendingConfirmation(
                                        loadStudentReportVisibility({
                                            spaceId: activeTeacherSpace.id,
                                            studentId,
                                            reportId: TERM_REPORT_ID,
                                            kind: 'term',
                                            generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
                                        }),
                                    ),
                                });
                                const reportStudentSwitcher = switcherState
                                    ? {
                                        currentIndex: switcherState.currentIndex,
                                        totalCount: switcherState.totalCount,
                                        alwaysShow: isPendingReviewMode,
                                        onPrev: switcherState.prevStudent
                                            ? () => setSelectedStudent(switcherState.prevStudent!)
                                            : undefined,
                                        onNext: switcherState.nextStudent
                                            ? () => setSelectedStudent(switcherState.nextStudent!)
                                            : undefined,
                                    }
                                    : undefined;

                                const reportExportClassStudents = reportClassStudents.map(item => ({
                                    studentId: item.id,
                                    studentName: item.name,
                                    hasReport: true,
                                }));

                                if (currentView === 'student_initial_imaging_report') {
                                    return (
                                        <StudentInitialImagingReportView
                                            key={`${activeTeacherSpace.id}:${activeStudent.id}`}
                                            spaceId={activeTeacherSpace.id}
                                            studentId={activeStudent.id}
                                            student={activeStudent}
                                            classInfo={classes.find(classInfo => classInfo.id === activeStudentClassId)}
                                            currentSpace={activeTeacherSpace}
                                            classStudents={reportExportClassStudents}
                                            studentSwitcher={reportStudentSwitcher}
                                            onBack={goBack}
                                        />
                                    );
                                }

                                return (
                                    <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
                                        <TermReportView
                                            student={activeStudent}
                                            classInfo={classes.find(classInfo => classInfo.id === activeStudentClassId)}
                                            currentSpace={activeTeacherSpace}
                                            onBack={goBack}
                                            hiddenSections={activeSchoolTermReportProfile?.hiddenSections}
                                            radarDimensions={activeStudentReportContent?.dimensions ?? activeSchoolTermReportProfile?.radarDimensions}
                                            studentReportContent={activeStudentReportContent}
                                            reportVisibilityMeta={activeTermReportMeta}
                                            canConfirmPush={
                                                (canManageTermReportReviewForClass(activeStudentClassId)
                                                    || Boolean(activeTermReportMeta.reviewPendingOnly))
                                                && activeTermReportMeta.reportId === TERM_REPORT_ID
                                            }
                                            classStudents={reportExportClassStudents}
                                            studentSwitcher={reportStudentSwitcher}
                                            onTermReportConfirmed={confirmedStudentId => {
                                                const nextReview = pickNextTermReportReviewStudent({
                                                    students: reportClassStudents,
                                                    currentStudentId: confirmedStudentId,
                                                    isStudentUnpushed: candidateId => isTermReportPendingConfirmation(
                                                        loadStudentReportVisibility({
                                                            spaceId: activeTeacherSpace.id,
                                                            studentId: candidateId,
                                                            reportId: TERM_REPORT_ID,
                                                            kind: 'term',
                                                            generatedAt: DEFAULT_TERM_REPORT_GENERATED_AT,
                                                        }),
                                                    ),
                                                });
                                                if (nextReview?.isPendingUnpushed) {
                                                    setSelectedStudent(nextReview.student);
                                                    return `已确认并推送，已切至下一位：${nextReview.student.name}`;
                                                }
                                                return '已确认并推送，全班期末报告已全部确认';
                                            }}
                                        />
                                    </div>
                                );
                            })()}

                            {currentView === 'me' && (
                                <MeView
                                    availableTools={features.meTools}
                                    showUnreleasedTools={showUnreleasedTools}
                                    coreLayoutMode={meCoreLayoutMode}
                                    rolePreviewMode={meRolePreviewMode}
                                    teacherProfile={teacherProfile}
                                    currentSpace={activeTeacherSpace}
                                    canSwitchSpace={teacherSpaceOptions.length > 1}
                                    isSpaceSheetOpen={showTeacherSpaceSheet}
                                    onNavigateToFiles={() => navigateTo('my_files')}
                                    onEditTeacherProfile={() => navigateTo('teacher_profile_edit')}
                                    onOpenTermGenerateModal={handleOpenSchoolTermReportOverview}
                                    termReportLifecycleStatus={currentTermReportPreviewStatus}
                                    termReportApplyEnabled={termReportApplyEnabled}
                                    termReportApplied={termReportApplied}
                                    onViewLeaderReport={handleViewLeaderReport}
                                    onOpenMoralEducationCockpit={() => navigateTo('moral_education_cockpit')}
                                    onOpenWeeklyDutySchedule={() => navigateTo('weekly_duty_schedule')}
                                    onOpenClassPetSettings={() => navigateTo('class_pet_settings')}
                                    onOpenMedalSettings={canAccessMedalSettings ? () => navigateTo('medal_settings') : undefined}
                                    onOpenParentRecordingSettings={() => navigateTo('parent_recording_settings')}
                                    onOpenParentEvaluationVisibility={() => navigateTo('parent_evaluation_visibility')}
                                    onOpenRecordTagManagement={RECORD_TAGS_FEATURE_ENABLED ? () => navigateTo('record_tag_management') : undefined}
                                    onOpenHomeworkBatchImport={() => navigateTo('homework_batch_import')}
                                    onOpenSettings={() => navigateTo('mine_settings')}
                                    onOpenSubjectManagement={() => navigateTo('subject_management')}
                                    onOpenDepartmentManagement={() => navigateTo('department_management')}
                                    onOpenCoinIssuance={() => navigateTo('coin_issuance')}
                                    onOpenVendingExchange={() => navigateTo('vending_exchange')}
                                    onOpenSuggestionFeedback={() => navigateTo('suggestion_feedback')}
                                    onOpenPcPortal={() => setShowPcPortalSheet(true)}
                                    onOpenBluetoothDevices={features.bluetoothDevices ? () => navigateTo('airec_devices') : undefined}
                                    onOpenQuestionnaire={() => { setQuestionnaireEntryMode('owned'); setQuestionnaireInitialArchiveTemplateId(''); setQuestionnaireInitialRecordId(''); navigateTo('questionnaire'); }}
                                    pendingCollectionCount={features.assignedCollections ? pendingCollectionCount : 0}
                                    onOpenAssignedCollections={() => { setQuestionnaireEntryMode('assigned'); setQuestionnaireInitialArchiveTemplateId(''); setQuestionnaireInitialRecordId(''); navigateTo('questionnaire'); }}
                                    onOpenArchiveDesign={() => navigateTo('archive_design')}
                                    onOpenReportManagement={() => navigateTo('report_management')}
                                    onOpenAiHeadteacherAssistant={() => navigateTo('ai_headteacher_assistant')}
                                    onOpenAiPrincipalAssistant={() => navigateTo('ai_principal_assistant')}
                                    onToggleSpaceSheet={() => setShowTeacherSpaceSheet(prev => !prev)}
                                />
                            )}

                            {currentView === 'vending_exchange'
                                && getTeacherSpaceMenuPolicy(activeTeacherSpace).moreTools.includes('vendingExchange')
                                && (!features.meTools || features.meTools.moreTools.includes('vendingExchange')) && (
                                <VendingExchangeDemoView
                                    key={activeTeacherSpace.id}
                                    space={activeTeacherSpace}
                                    teacher={teacherProfile}
                                    classes={activeSpaceClasses}
                                    getStudents={getMergedStudentsForClass}
                                    corrections={coinAccount.vendingCorrections}
                                    actions={vendingExchangeActions}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'weekly_duty_schedule' && (
                                <WeeklyDutyScheduleView onBack={goBack} />
                            )}

                            {currentView === 'class_pet_settings' && getTeacherSpaceMenuPolicy(activeTeacherSpace).moreTools.includes('classPetSettings') && (
                                <ClassPetSettingsView key={activeTeacherSpace.id} schoolId={activeTeacherSpace.id} />
                            )}

                            {currentView === 'medal_settings' && canAccessMedalSettings && schoolMedalSettings && (
                                <SchoolMedalSettingsView
                                    key={activeTeacherSpace.id}
                                    settings={schoolMedalSettings}
                                    onBack={goBack}
                                    onSaveCustomMedal={input => saveSchoolCustomMedal(activeTeacherSpace.id, input)}
                                    onDeleteCustomMedal={medalId => deleteSchoolCustomMedal(activeTeacherSpace.id, medalId)}
                                />
                            )}

                            {currentView === 'parent_recording_settings' && getTeacherSpaceMenuPolicy(activeTeacherSpace).moreTools.includes('parentRecordingSettings') && (
                                <ParentRecordingSettingsView key={activeTeacherSpace.id} schoolId={activeTeacherSpace.id} />
                            )}

                            {currentView === 'parent_evaluation_visibility' && (
                                <ParentEvaluationVisibilityManagementView
                                    initialConfig={readSchoolParentEvaluationVisibility(activeTeacherSpace.id)}
                                    onSave={(config, shouldGoBack = false) => {
                                        writeSchoolParentEvaluationVisibility(activeTeacherSpace.id, config, true);
                                        setClassOverrides(prev => {
                                            const next = { ...prev };
                                            Object.keys(next).forEach(classId => {
                                                next[classId] = {
                                                    ...next[classId],
                                                    parentEvaluationVisibility: config.settings,
                                                };
                                            });
                                            return next;
                                        });
                                        if (shouldGoBack) {
                                            goBack();
                                        }
                                    }}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'record_tag_management' && (
                                <RecordTagManagementView
                                    config={schoolRecordTagConfig}
                                    usedTagIds={usedRecordTagIds}
                                    onChangeConfig={updateSchoolRecordTagConfig}
                                    onNotify={setRecordContextToast}
                                />
                            )}

                            {currentView === 'homework_batch_import' && (
                                <HomeworkBatchImportView
                                    schoolId={activeTeacherSpace.id}
                                    schoolName={activeTeacherSpace.title}
                                    operatorName={teacherProfile.name}
                                    rosters={homeworkRosterVersions.filter(roster => roster.schoolId === activeTeacherSpace.id)}
                                    assignments={homeworkAssignments.filter(assignment => assignment.schoolId === activeTeacherSpace.id)}
                                    tasks={homeworkImportTasks}
                                    onChangeTasks={setHomeworkImportTasks}
                                    onSubmitAssignments={handleSubmitRecognizedHomework}
                                    onSyncAssignments={handleSyncRecognizedHomework}
                                    onDeleteTask={handleDeleteHomeworkImportTask}
                                    onBack={goBack}
                                    classes={activeSpaceClasses}
                                    currentSpace={activeTeacherSpace}
                                />
                            )}

                            {currentView === 'teacher_profile_edit' && (
                                <TeacherProfileEditView
                                    profile={teacherProfile}
                                    classes={activeSpaceClasses}
                                    subjects={TEACHER_PROFILE_SUBJECTS}
                                    departments={TEACHER_PROFILE_DEPARTMENTS}
                                    currentSpace={activeTeacherSpace}
                                    onBack={goBack}
                                    onChange={nextProfile => saveTeacherProfile(activeTeacherSpace.id, nextProfile)}
                                />
                            )}

                            {currentView === 'my_files' && (
                                <MyFilesView onBack={goBack} />
                            )}

                            {currentView === 'mine_settings' && (
                                <MineSettingsView
                                    onLogout={handleTeacherLogout}
                                    loginPhone={loginAccount?.phone}
                                    onSwitchDemoAccount={canSwitchDemoAccount ? handleSwitchDemoAccount : undefined}
                                    onSupportDialogOpenChange={onSupportDialogOpenChange}
                                    supportDialogPreview={supportDialogPreview}
                                    recentAccountsPreview={recentAccountsPreview}
                                    recentLogins={edition === 'full' ? availableRecentLogins.map(entry => {
                                        const { spaceId } = getRecentTeacherLoginDestination(entry);
                                        const profile = teacherProfileEdits[entry.account.phone]?.[spaceId];
                                        return profile ? { ...entry, name: profile.name } : entry;
                                    }) : undefined}
                                    onSwitchRecentAccount={handleSwitchRecentAccount}
                                    gradientPreview={gradientPreview ?? defaultTeacherGradientPreview}
                                    onGradientPreviewChange={config => onGradientPreviewChange?.(config)}
                                />
                            )}

                            {currentView === 'subject_management' && (
                                <SubjectManagementView
                                    subjects={schoolSubjects}
                                    draggingSubjectId={draggingSubjectId}
                                    onAdd={() => openSubjectEditor()}
                                    onEdit={openSubjectEditor}
                                    onDelete={(item) => setDeleteTarget({ type: 'subject', id: item.id, name: item.name })}
                                    onDragStart={setDraggingSubjectId}
                                    onDragOver={(targetId) => draggingSubjectId && moveSubjectItem(draggingSubjectId, targetId)}
                                    onDragEnd={() => setDraggingSubjectId(null)}
                                />
                            )}

                            {currentView === 'department_management' && (
                                <DepartmentManagementView
                                    departments={schoolDepartments}
                                    onAdd={() => openDepartmentEditor()}
                                    onEdit={openDepartmentEditor}
                                    onDelete={(item) => setDeleteTarget({ type: 'department', id: item.id, name: item.name })}
                                />
                            )}

                            {currentView === 'coin_issuance' && (
                                <CoinIssuanceView
                                    key={activeTeacherSpace.id}
                                    config={coinIssuanceConfig}
                                    onChange={setCoinIssuanceConfig}
                                    classStudentCount={selectedClassId ? getMergedStudentsForClass(selectedClassId).length : undefined}
                                />
                            )}

                            {currentView === 'suggestion_feedback' && (
                                <SuggestionFeedbackView
                                    text={suggestionText}
                                    images={suggestionImages}
                                    onTextChange={setSuggestionText}
                                    onAddImage={addSuggestionImage}
                                    onRemoveImage={(index) => setSuggestionImages(prev => prev.filter((_, imageIndex) => imageIndex !== index))}
                                    onSubmit={submitSuggestion}
                                />
                            )}

                            {currentView === 'questionnaire' && (
                                <QuestionnaireManagementView
                                    key={`${activeTeacherId}-${questionnaireEntryMode}-${questionnaireInitialArchiveTemplateId || 'default'}-${questionnaireInitialRecordId || 'list'}`}
                                    onBack={goBack}
                                    teacherId={activeTeacherId}
                                    teacherName={teacherProfile.name}
                                    teacherAvatar={teacherProfile.avatar}
                                    spaceId={activeTeacherSpace.id}
                                    homeroomClassIds={teacherProfile.homeroomClassIds}
                                    initialMode={questionnaireEntryMode}
                                    initialArchiveTemplateId={questionnaireInitialArchiveTemplateId || undefined}
                                    initialRecordId={questionnaireInitialRecordId || undefined}
                                    classes={questionnaireAuthorizedClasses}
                                    currentSpace={activeTeacherSpace}
                                    allScopeLabel={hasSchoolWideQuestionnaireAccess ? '全部年级' : '全部班级'}
                                    getStudentsForClass={getMergedStudentsForClass}
                                />
                            )}

                            {currentView === 'report_management' && (
                                <ReportManagementView
                                    key={activeTeacherSpace.id}
                                    currentSpace={activeTeacherSpace}
                                    dataSourcesLocked={termReportApplied}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'archive_design' && (
                                <ArchiveDesignView
                                    onBack={goBack}
                                    teacherProfile={teacherProfile}
                                    spaceId={activeTeacherSpace.id}
                                    currentSpace={activeTeacherSpace}
                                    classes={classes.filter(classInfo => (
                                        teacherProfile.homeroomClassIds.includes(classInfo.id)
                                        || teacherProfile.teachingAssignments.some(item => item.classId === classInfo.id)
                                    ))}
                                    getStudentsForClass={getMergedStudentsForClass}
                                />
                            )}

                            {(currentView === 'ai_headteacher_assistant' || currentView === 'ai_headteacher_assistant_v2') && (
                                <AiHeadteacherAssistantV2View
                                    onBack={goBack}
                                    getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, activeTeacherSpace)}
                                    homeroomClasses={homeroomClasses}
                                    activeClassId={headteacherAssistantClassId}
                                    onClassChange={setHeadteacherAssistantClassId}
                                    showStudentEvaluation={headteacherAssistantScopes.includes('student')}
                                    showClassEvaluation={headteacherAssistantScopes.includes('class')}
                                    getStudentsForClass={classId => getMergedStudentsForClass(classId).filter(student => (student.status ?? 'active') === 'active')}
                                    extraStudentRecords={liveClassReportRecords}
                                    currentTeacherName={teacherProfile.name}
                                    onOpenWeeklyActionAdvice={(classId) => {
                                        setHeadteacherAssistantClassId(classId);
                                        navigateTo('weekly_action_advice');
                                    }}
                                    onOpenEvaluationReview={(classId) => {
                                        setHeadteacherAssistantClassId(classId);
                                        navigateTo('teacher_evaluation_review');
                                    }}
                                />
                            )}

                            {currentView === 'weekly_action_advice' && (
                                <WeeklyActionAdviceView
                                    data={activeWeeklyAdvice}
                                    getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, activeTeacherSpace)}
                                    homeroomClasses={homeroomClasses}
                                    activeClassId={headteacherAssistantClassId}
                                    onClassChange={setHeadteacherAssistantClassId}
                                    onBack={goBack}
                                    onOpenHistory={() => navigateTo('weekly_action_history')}
                                />
                            )}

                            {currentView === 'weekly_action_history' && (
                                <WeeklyActionAdviceHistoryView
                                    onBack={goBack}
                                    getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, activeTeacherSpace)}
                                    classes={homeroomClasses}
                                    initialClassId={headteacherAssistantClassId}
                                    onClassChange={setHeadteacherAssistantClassId}
                                />
                            )}

                            {currentView === 'teacher_evaluation_review' && (
                                <TeacherEvaluationReviewView
                                    data={activeEvaluationReview}
                                    getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, activeTeacherSpace)}
                                    homeroomClasses={homeroomClasses}
                                    activeClassId={headteacherAssistantClassId}
                                    onClassChange={setHeadteacherAssistantClassId}
                                    onBack={goBack}
                                    onOpenHistory={() => navigateTo('teacher_evaluation_review_history')}
                                />
                            )}

                            {currentView === 'teacher_evaluation_review_history' && (
                                <TeacherEvaluationReviewHistoryView
                                    onBack={goBack}
                                    getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, activeTeacherSpace)}
                                    classes={homeroomClasses}
                                    initialClassId={headteacherAssistantClassId}
                                    onClassChange={setHeadteacherAssistantClassId}
                                />
                            )}

                            {currentView === 'ai_principal_assistant' && (
                                <AiPrincipalAssistantView
                                    onBack={goBack}
                                    termConfig={CURRENT_PRINCIPAL_TERM}
                                    hasTermReportTask={principalTermReportTask.status !== 'idle'}
                                    onOpenWeeklyReport={() => {
                                        principalWeeklyReportTask.start();
                                        navigateTo('principal_weekly_report');
                                    }}
                                    onOpenMonthlyReport={() => {
                                        principalMonthlyReportTask.start();
                                        navigateTo('principal_monthly_report');
                                    }}
                                    onOpenTermReport={() => {
                                        principalTermReportTask.start();
                                        navigateTo('principal_term_report');
                                    }}
                                />
                            )}

                            {currentView === 'principal_weekly_report' && (
                                <PrincipalPeriodicReportView
                                    kind="weekly"
                                    schoolName={teacherProfile.schoolName}
                                    status={principalWeeklyReportTask.status}
                                    visibleStepCount={principalWeeklyReportTask.visibleStepCount}
                                    onRetry={principalWeeklyReportTask.retry}
                                    onOpenHistory={() => navigateTo('principal_weekly_history')}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'principal_weekly_history' && (
                                <PrincipalReportHistoryView
                                    kind="weekly"
                                    schoolName={teacherProfile.schoolName}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'principal_monthly_report' && (
                                <PrincipalPeriodicReportView
                                    kind="monthly"
                                    schoolName={teacherProfile.schoolName}
                                    status={principalMonthlyReportTask.status}
                                    visibleStepCount={principalMonthlyReportTask.visibleStepCount}
                                    onRetry={principalMonthlyReportTask.retry}
                                    onOpenHistory={() => navigateTo('principal_monthly_history')}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'principal_monthly_history' && (
                                <PrincipalReportHistoryView
                                    kind="monthly"
                                    schoolName={teacherProfile.schoolName}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'principal_term_report' && (
                                <PrincipalTermReportView
                                    schoolName={teacherProfile.schoolName}
                                    term={CURRENT_PRINCIPAL_TERM}
                                    status={principalTermReportTask.status}
                                    visibleStepCount={principalTermReportTask.visibleStepCount}
                                    onRetry={principalTermReportTask.retry}
                                    onOpenHistory={() => navigateTo('principal_term_history')}
                                    onBack={goBack}
                                />
                            )}

                            {currentView === 'principal_term_history' && (
                                <PrincipalReportHistoryView
                                    kind="term"
                                    schoolName={teacherProfile.schoolName}
                                    onBack={goBack}
                                />
                            )}
                            </Suspense>
                        </main>

                        {showInputBar && renderGlobalInputBar()}

                        {activeNameEditor === 'subject' && (
                            <TextEditSheet
                                title={subjectDraftTarget ? '修改科目' : '新增科目'}
                                value={nameDraft}
                                placeholder="请输入科目名称"
                                onChange={setNameDraft}
                                onCancel={closeNameEditor}
                                onConfirm={saveNameEditor}
                            />
                        )}

                        {activeNameEditor === 'department' && (
                            <TextEditSheet
                                title={departmentDraftTarget ? '修改部门' : '新增部门'}
                                value={nameDraft}
                                placeholder="请输入部门名称"
                                onChange={setNameDraft}
                                onCancel={closeNameEditor}
                                onConfirm={saveNameEditor}
                            />
                        )}

                        {deleteTarget && (
                            <DeleteConfirmSheet
                                title={`删除${deleteTarget.name}`}
                                onCancel={() => setDeleteTarget(null)}
                                onConfirm={confirmDeleteMineFeatureItem}
                            />
                        )}

                        {currentView === 'record_input' && (
                            <div className="absolute inset-0 z-50 overflow-hidden">
                                <RecordInputView
                                    scope={history.at(-1)?.view === 'home_log' ? activeLogTab : 'student'}
                                    initialStudentIds={batchStudentIds}
                                    candidateStudentIds={recordCandidateStudentIds}
                                    studentNameList={getActiveStudentNames()}
                                    initialMode={recordMode}
                                    onClose={goBack}
                                    onAnalysisComplete={handleAnalysisComplete}
                                />
                            </div>
                        )}

                        {/* Teacher mobile bottom navigation - semantic line icons and brand red active state. */}
                        {showTabBar && (
                            <TeacherBottomNavigation
                                activeTab={activeBottomTab}
                                pendingCollectionCount={features.assignedCollections ? pendingCollectionCount : 0}
                                onTabChange={(tab) => switchTab(tab === 'record' ? 'home_log' : tab === 'class' ? 'class_list' : 'me')}
                            />
                        )}

                        {currentView === 'me' && showTeacherSpaceSheet && (
                            <ClassSourceSheet
                                currentSpace={activeTeacherSpace}
                                spaceOptions={teacherSpaceOptions}
                                onClose={() => setShowTeacherSpaceSheet(false)}
                                onSelectSpace={handleSelectTeacherSpace}
                            />
                        )}

                        {currentView === 'me' && (
                            <PcPortalSheet
                                open={showPcPortalSheet}
                                onClose={() => setShowPcPortalSheet(false)}
                            />
                        )}

                        <MobileToast message={recordContextToast} />

                        <MobileConfirmSheet shape="subtle"
                            open={studentTeamInvitePreview}
                            title="收到协作邀请"
                            description={`${DEMO_STUDENT_TEAM_INVITE.inviterName}邀请你成为「${DEMO_STUDENT_TEAM_INVITE.teamName}」的协作老师，共同评价团队学生。`}
                            confirmLabel="确认加入"
                            cancelLabel="暂不"
                            onClose={() => onStudentTeamInvitePreviewChange?.(false)}
                            onConfirm={() => {
                                handleJoinStudentTeam(DEMO_STUDENT_TEAM_INVITE.teamId);
                                setRecordContextToast(`已加入${DEMO_STUDENT_TEAM_INVITE.teamName}，可在社团与团队中查看`);
                                onStudentTeamInvitePreviewChange?.(false);
                            }}
                        />


                        {/* ================= MODALS & OVERLAYS (GLASS) ================= */}

                        <TermReportNotReadySheet
                            open={showTermReportNotReadySheet}
                            onViewHistoryData={!isPersonalTermReportSpace ? handleOpenSchoolTermReportHistory : undefined}
                            onClose={() => setShowTermReportNotReadySheet(false)}
                        />

                        <TermReportApplySheet
                            open={showTermReportApplySheet}
                            schoolId={activeTeacherSpace.id}
                            schoolName={termReportSchoolName}
                            edition={termReportEdition}
                            termName={DEFAULT_TERM}
                            scopeSummary={termReportScopeSummary}
                            alreadyApplied={termReportApplied}
                            lifecycleStatus={currentTermReportPreviewStatus === 'applied' ? 'applied' : 'open'}
                            initialStep={termReportApplyInitialStep}
                            appliedSectionIds={currentTermReportApplication?.appliedSectionIds}
                            personalEligibility={isPersonalTermReportSpace ? personalTermReportEligibility : undefined}
                            onGoRecord={() => {
                                setShowTermReportApplySheet(false);
                                setCurrentView('home_log');
                            }}
                            onSubmitApplication={handleSubmitTermReportApplication}
                            onClose={() => setShowTermReportApplySheet(false)}
                        />

                        {showGenModal && (
                            <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-white/40 backdrop-blur-md animate-in fade-in duration-200">
                                <div className="glass-dark w-full max-w-sm rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] p-6 relative animate-in zoom-in-95 duration-200 border border-white/50">

                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-lg font-bold text-slate-800">
                                            {genModalType === 'subject' ? '确认生成学科报告?' :
                                                '确认生成期末报告?'}
                                        </h3>
                                        <button
                                            onClick={handleCloseGenModal}
                                            className="p-1 rounded-full text-slate-400 active:bg-slate-100"
                                        >
                                            <CloseIcon className="w-5 h-5" />
                                        </button>
                                    </div>

                                    <div className="mb-5 relative">
                                        <label className="text-xs font-bold text-slate-500 mb-1.5 block ml-1">报告所属学期</label>
                                        <button
                                            onClick={handleToggleTermSelect}
                                            className="w-full flex items-center justify-between bg-white border border-slate-100 text-slate-800 text-sm font-bold px-4 py-3 rounded-xl shadow-sm active:bg-slate-50 transition-colors"
                                        >
                                            {selectedTerm}
                                            <ChevronDownIcon className={`w-4 h-4 text-slate-400 transition-transform ${showTermSelect ? 'rotate-180' : ''}`} />
                                        </button>

                                        {showTermSelect && (
                                            <div className="absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl border border-slate-100 rounded-xl shadow-lg z-20 py-1 animate-in slide-in-from-top-2 duration-100 overflow-hidden">
                                                {TERMS.map(term => (
                                                    <button
                                                        key={term}
                                                        onClick={() => {
                                                            setSelectedTerm(term);
                                                            setShowTermSelect(false);
                                                        }}
                                                        className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium active:bg-[var(--tm-bg-surface-soft)] ${term === selectedTerm ? 'bg-[var(--tm-brand-primary-soft)] text-[var(--tm-brand-primary-strong)]' : 'text-[var(--tm-text-secondary)]'}`}
                                                    >
                                                        {term}
                                                        {term === selectedTerm && <div className="h-2 w-2 rounded-full bg-[var(--tm-brand-primary)]"></div>}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {(genModalType === 'subject' || genModalType === 'term') && (
                                        <div className="mb-5 relative">
                                            <label className="text-xs font-bold text-slate-500 mb-1.5 block ml-1">生成年级范围</label>
                                            <button
                                                onClick={handleToggleGradeSelect}
                                                className="w-full flex items-center justify-between bg-white border border-slate-100 text-slate-800 text-sm font-bold px-4 py-3 rounded-xl shadow-sm active:bg-slate-50 transition-colors"
                                            >
                                                {selectedGradeScope}
                                                <ChevronDownIcon className={`w-4 h-4 text-slate-400 transition-transform ${showGradeSelect ? 'rotate-180' : ''}`} />
                                            </button>
                                        </div>
                                    )}

                                    {genModalType === 'subject' && (
                                        <div className="mb-5 relative">
                                            <label className="text-xs font-bold text-slate-500 mb-1.5 block ml-1">学科范围</label>
                                            <button
                                                onClick={handleToggleSubjectScopeSelect}
                                                className="w-full flex items-center justify-between bg-white border border-slate-100 text-slate-800 text-sm font-bold px-4 py-3 rounded-xl shadow-sm active:bg-slate-50 transition-colors"
                                            >
                                                {selectedSubjectScope}
                                                <ChevronDownIcon className={`w-4 h-4 text-slate-400 transition-transform ${showSubjectScopeSelect ? 'rotate-180' : ''}`} />
                                            </button>

                                            {showSubjectScopeSelect && (
                                                <div className="absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl border border-slate-100 rounded-xl shadow-lg z-20 py-1 animate-in slide-in-from-top-2 duration-100 overflow-hidden">
                                                    {SUBJECT_SCOPES.map(subject => (
                                                        <button
                                                            key={subject}
                                                            onClick={() => {
                                                                setSelectedSubjectScope(subject);
                                                                setShowSubjectScopeSelect(false);
                                                            }}
                                                            className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium active:bg-[var(--tm-bg-surface-soft)] ${subject === selectedSubjectScope ? 'bg-[var(--tm-brand-primary-soft)] text-[var(--tm-brand-primary-strong)]' : 'text-[var(--tm-text-secondary)]'}`}
                                                        >
                                                            {subject}
                                                            {subject === selectedSubjectScope && <div className="h-2 w-2 rounded-full bg-[var(--tm-brand-primary)]"></div>}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="bg-orange-50/80 border border-orange-100 rounded-2xl p-4 flex gap-3 mb-6">
                                        <div className="mt-0.5 shrink-0">
                                            <AlertCircleIcon className="w-5 h-5 text-orange-500" />
                                        </div>
                                        <div className="text-xs leading-relaxed text-orange-800 opacity-90">
                                            <span className="font-bold block mb-1 text-orange-900">操作提示</span>
                                            {renderModalScopeMessage()}
                                        </div>
                                    </div>

                                    <div className="flex gap-3">
                                        <button
                                            onClick={handleCloseGenModal}
                                            className="flex-1 py-3.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm active:bg-slate-50 transition-colors bg-white/50"
                                        >
                                            取消
                                        </button>
                                        <button
                                            onClick={handleConfirmGenerate}
                                            className="flex-1 rounded-xl bg-[var(--tm-brand-primary)] py-3.5 text-sm font-bold text-[var(--tm-brand-primary-foreground)] [box-shadow:var(--tm-shadow-control)] transition-all active:scale-[0.98] active:bg-[var(--tm-brand-primary-pressed)]"
                                        >
                                            立即生成
                                        </button>
                                    </div>

                                </div>
                            </div>
                        )}

                        <MobileGradePickerSheet
                            open={showGradeSelect}
                            selectionMode="single"
                            value={selectedGradeScope}
                            options={gradeScopeOptions.map(grade => ({ value: grade, label: grade }))}
                            onChange={setSelectedGradeScope}
                            onClose={() => setShowGradeSelect(false)}
                            title="选择生成年级范围"
                            ariaLabel="报告生成年级范围"
                        />

                        {airecSyncToastVersion > 0 && <MobileToast key={airecSyncToastVersion} message="同步完成" />}

                        {/* Success Toast Overlay */}
                        {showSuccessToast && (
                            <div className="absolute inset-0 z-[200] flex items-center justify-center p-4 bg-[var(--tm-mask)] backdrop-blur-[2px] animate-in fade-in duration-300">
                                <div className="bg-slate-800/95 backdrop-blur-xl text-white p-6 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] flex flex-col items-center text-center max-w-[280px] w-full animate-in zoom-in-95 duration-300 border border-white/10 relative overflow-hidden">
                                    {/* Shimmer effect */}
                                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none"></div>

                                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--tm-brand-primary)] [box-shadow:var(--tm-shadow-icon)] ring-2 ring-white/10">
                                        <svg className="animate-spin h-6 w-6 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                    </div>
                                    <h3 className="text-lg font-bold mb-2">
                                        {successToastMessage.title}
                                    </h3>
                                    <p className="text-xs text-slate-300 leading-relaxed mb-6">
                                        {successToastMessage.body}
                                    </p>
                                    <button
                                        onClick={() => setShowSuccessToast(false)}
                                        className="w-full py-2.5 rounded-xl bg-white/10 /20 border border-white/10 text-sm font-bold text-white transition-all active:scale-95 relative z-10"
                                    >
                                        知道了
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                    {showRecordCamera && (
                        <MobilePhotoCapture
                            remaining={recordPhotoDraft.remaining}
                            thumbnail={recordPhotoDraft.photos.at(-1)?.url}
                            onClose={() => {
                                if (!recordPhotoDraft.photos.length) groupPhotoTarget.current = null;
                                recordPhotoDraft.setCameraOpen(false);
                            }}
                            onSelect={recordPhotoDraft.addPhotos}
                        />
                    )}
            </PhoneMockup>
        </div>
        </GrowthCoinScope>
    );
};

export default App;
