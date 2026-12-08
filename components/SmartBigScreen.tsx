import { CLASSROOM_DEMO_CLASSES, getClassroomDemoClassId, getClassroomDemoStudents } from './classroom/classroomDemoRoster';
import { readSchoolClassPetSettings } from '../shared/classPetSettings';
import { CLASS_PET_ROSTER_EVENT, readClassPetRoster, saveClassPetRoster, claimClassPetEggs, getClaimedPetGrowth, updateClassPetEvaluation } from '../shared/classPetRoster';
import { getPetGrowth } from './pets/petGrowth';
import './classroom/classroomControls.css';
import PreviewSegmentTrack from './PreviewSegmentTrack';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button, Drawer, Input, Modal, Select, Switch } from '@arco-design/web-react';
import {
  Users,
  ChevronDown,
  CircleHelp,
  Check,
  Dices,
  X,
  ArrowLeft,
  ArrowRightLeft,
  LayoutGrid,
  Monitor,
  User,
  Mars,
  Venus,
  Search,
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Settings,
  Pencil,
  History,
  RotateCcw,
  CheckSquare,
  MoreHorizontal,
  Eye,
  UserPlus,
  Trophy,
  Maximize,
  Minimize,
} from 'lucide-react';
import { getSystemStudentAvatar } from '../mobile-app/assets/studentAvatarCatalog';
import MobileEmptyState from '../mobile-app/components/ui/MobileEmptyState';
import { ASSETS } from '../mobile-app/assets/images';
import {
  getAvailableStudentGroupAvatarKey,
  getStudentGroupAvatarOption,
  studentGroupAvatarOptions,
} from '../mobile-app/assets/groupAvatarCatalog';
import {
  applyStudentPerformanceEvent,
  createDemoStudentLevelEvaluationRecords,
  createDemoStudentPerformanceSummary,
  getStudentLevelNetScore,
  revertStudentPerformanceEvent,
  type StudentPerformanceSummary,
} from '../mobile-app/domain/studentPerformance';
import { getStudentCardDisplaySettings, getVisibleStudentCardDisplaySettings, STUDENT_PREVIEW_DISPLAY_OPTIONS, STUDENT_SCORE_DISPLAY_OPTIONS } from '../mobile-app/domain/studentCardDisplay';
import {
  HIDDEN_GROUP_CARD_DISPLAY_STATE,
  getMobileGroupCardDisplayState,
  updateMobileGroupCardDisplaySettings,
  type MobileGroupCardDisplayState,
} from '../mobile-app/domain/groupCardDisplay';
import {
  countsTowardsGroupScore,
  createDemoGroupPerformanceSummary,
  getCurrentGroupTerm,
  GROUP_SCORING_RULES,
  summarizeGroupPerformance,
  type GroupPerformanceSummary,
} from '../mobile-app/domain/groupPerformance';
import type {
  GroupCardDisplaySettings,
  StudentCardDisplaySettings,
  StudentGroupAvatarKey,
} from '../mobile-app/types';
import { ClassroomStudentAvatar } from './student-performance/ClassroomStudentPerformance';
import ClassroomPerformanceValues, { formatScore } from './classroom/ClassroomPerformanceValues';
import ClassroomQuickActionDock from './classroom/ClassroomQuickActionDock';
import ClassroomRosterBadge, { ClassroomFullStudentNumber } from './classroom/ClassroomRosterBadge';
import ClassroomStudentCard from './classroom/ClassroomStudentCard';
import ClassroomPetCard from './classroom/ClassroomPetCard';
import StudentPetEvaluationDialog from './classroom/StudentPetEvaluationDialog';
import ClassroomEvaluationOptions from './classroom/ClassroomEvaluationOptions';
import ClassroomHonorDialog from './classroom/ClassroomHonorDialog';
import { createHonorClassBoard, createHonorGroupBoard } from './student-honor-screen/studentHonorModel';
import { getClassroomPetCardLayout } from './classroom/classroomPetCardLayout';
import { getClassroomStudentCardLayout } from './classroom/classroomStudentCardLayout';
import ClassroomStudentSelectCard from './classroom/ClassroomStudentSelectCard';
import { resolveStudentsBySpokenNumbers } from './classroom/classroomVoiceTargets.mjs';
import { GROUP_SORT_OPTIONS, useGroupListSort } from '../shared/groupListSort';
import { resolveGroupMemberSubset } from '../shared/groupEvaluationTargets';
import { getSchoolDate } from '../mobile-app/domain/studentTerms';
import { clearClassGroupScores, getClassGroupingStorageKey, useClassGrouping } from '../shared/classGroupingStore';
import {
  CLASSROOM_DISPLAY_MODE_OPTIONS,
  CLASSROOM_PAGE_CONTROLS,
  getClassroomDisplayConfig,
  type ClassroomDisplayMode,
  type ClassroomDisplayConfig,
} from '../shared/classroomDisplay';

declare global { interface Window { confetti?: (options: Record<string, unknown>) => void; } }

interface StudentData {
  id: string;
  name: string;
  studentNo: string;
  gender: 'male' | 'female';
  avatar: string;
  initial: string;
  surname: string;
}

interface EvaluationOption {
  id: string;
  label: string;
  type: 'positive' | 'negative';
  category: string;
}

interface EvalRecord {
  id: string;
  studentIds: string[];
  studentNames: string[];
  optionLabel: string;
  type: 'positive' | 'negative';
  time: string;
  source: 'manual' | 'voice';
  originalInput: string;
  aiScorePath: string;
  aiScoreValue: string;
  scoreChange: number;
  recordedAt?: string;
  groupIds?: string[];
}

interface GroupData {
  id: string;
  name: string;
  memberCount: number;
  memberIds: string[];
  planId: string;
  planName: string;
  subject: string;
  teacherName: string;
  avatarKey: StudentGroupAvatarKey;
}

interface GroupPlan {
  id: string;
  className: string;
  subject: string;
  teacherName: string;
  planName: string;
  groupPrefix: string;
  groups: GroupData[];
}

type GroupDrawerMode = 'view' | 'adjust' | 'settings' | 'create-name' | 'create-members';

interface GroupEditorDraft {
  mode: 'new-plan' | 'add-group';
  planId: string;
  planName: string;
  groupId: string;
  groupName: string;
  avatarKey: StudentGroupAvatarKey;
  memberIds: Set<string>;
}

interface GroupEditorStudentSection {
  id: string;
  label?: string;
  students: StudentData[];
}

interface SmartBigScreenProps {
  onBack: () => void;
  backLabel?: string;
  embedded?: boolean;
  schoolId?: string;
  classNames?: readonly string[];
  showUnreleasedStudentCardDisplay?: boolean;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const CLASSROOM_ASSISTANT_ICON = '/assets/classroom/quick-action-giraffe.png';
const CLASSROOM_SECONDARY_ICON = '/assets/classroom/open-app-icon.png';
const CURRENT_TEACHER_NAME = '郭老师';
const CURRENT_CLASSROOM_TERM = {
  startDate: '2026-09-01',
  endDate: '2027-01-31',
};

const INITIALS_MAP: Record<string, string> = {
  '林': 'L', '王': 'W', '陈': 'C', '蔡': 'C', '周': 'Z', '赵': 'Z', '孙': 'S', '李': 'L',
  '吴': 'W', '郑': 'Z', '何': 'H', '谢': 'X', '陶': 'T', '唐': 'T', '张': 'Z', '刘': 'L',
  '杨': 'Y', '黄': 'H', '高': 'G', '马': 'M', '那': 'N', '晓': 'X', '建': 'J', '丽': 'L', '郭': 'G', '丁': 'D', '徐': 'X'
};

const DEFAULT_OPTIONS: EvaluationOption[] = [
  // 表扬选项 (15个)
  { id: 'p1', label: '积极举手', category: '发言表达', type: 'positive' },
  { id: 'p2', label: '大胆发言', category: '发言表达', type: 'positive' },
  { id: 'p3', label: '声音响亮', category: '发言表达', type: 'positive' },
  { id: 'p4', label: '表达清晰', category: '发言表达', type: 'positive' },
  { id: 'p10', label: '主动参与', category: '发言表达', type: 'positive' },

  { id: 'p5', label: '认真倾听', category: '听课状态', type: 'positive' },
  { id: 'p6', label: '专注听讲', category: '听课状态', type: 'positive' },
  { id: 'p9', label: '勤于思考', category: '听课状态', type: 'positive' },

  { id: 'p7', label: '坐姿端正', category: '行为纪律', type: 'positive' },
  { id: 'p11', label: '合作积极', category: '行为纪律', type: 'positive' },
  { id: 'p12', label: '准备充分', category: '行为纪律', type: 'positive' },
  { id: 'p13', label: '知错就改', category: '行为纪律', type: 'positive' },
  { id: 'p14', label: '遵守纪律', category: '行为纪律', type: 'positive' },

  { id: 'p8', label: '书写工整', category: '学习态度', type: 'positive' },
  { id: 'p15', label: '作业认真', category: '学习态度', type: 'positive' },

  // 待改进选项 (12个)
  { id: 'n4', label: '随意插话', category: '发言表达', type: 'negative' },
  { id: 'n11', label: '消极旁观', category: '发言表达', type: 'negative' },
  { id: 'n12', label: '声音微弱', category: '发言表达', type: 'negative' },

  { id: 'n1', label: '注意力涣散', category: '听课状态', type: 'negative' },
  { id: 'n5', label: '不倾听他人', category: '听课状态', type: 'negative' },
  { id: 'n8', label: '小动作多', category: '听课状态', type: 'negative' },

  { id: 'n2', label: '交头耳语', category: '行为纪律', type: 'negative' },
  { id: 'n3', label: '坐姿松散', category: '行为纪律', type: 'negative' },
  { id: 'n9', label: '准备拖沓', category: '行为纪律', type: 'negative' },

  { id: 'n6', label: '书写潦草', category: '学习态度', type: 'negative' },
  { id: 'n7', label: '做事拖拉', category: '学习态度', type: 'negative' },
  { id: 'n10', label: '作业敷衍', category: '学习态度', type: 'negative' },
];

const GENERATE_MOCK_DATA = (className: string): StudentData[] => {
  return getClassroomDemoStudents(className).filter(student => student.status !== 'left').map(student => ({
    id: student.id, name: student.name, studentNo: student.studentNo, gender: student.gender,
    avatar: student.avatar || getSystemStudentAvatar(student.gender, 0),
    initial: INITIALS_MAP[student.name[0]] || '#', surname: student.name[0],
  }));
};

const shuffleItems = <T,>(items: T[]): T[] => {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
};

const pickRandomUniqueItems = <T extends { id: string }>(
  items: T[],
  count: number,
  excludeIds: string[] = []
): T[] => {
  const excludeSet = new Set(excludeIds);
  return shuffleItems(items.filter(item => !excludeSet.has(item.id))).slice(0, count);
};

const buildRollingResults = <T extends { id: string }>(
  prev: T[],
  pool: T[],
  safeCount: number,
  step: number,
  baseSteps: number,
  stagger: number
) => {
  const next = [...prev];
  const currentRollingIndices: number[] = [];
  const lockedIds: string[] = [];

  for (let i = 0; i < safeCount; i++) {
    const stopAt = baseSteps + i * stagger;
    if (step < stopAt) {
      currentRollingIndices.push(i);
    } else if (next[i]) {
      lockedIds.push(next[i].id);
    }
  }

  const replacements = pickRandomUniqueItems(pool, currentRollingIndices.length, lockedIds);
  currentRollingIndices.forEach((slotIndex, replacementIndex) => {
    if (replacements[replacementIndex]) {
      next[slotIndex] = replacements[replacementIndex];
    }
  });

  return { next, currentRollingIndices };
};

const getDeckWidth = (containerWidth: number, cardWidth: number, gap: number) => {
  if (containerWidth <= 0) return 0;
  const columns = Math.max(1, Math.floor((containerWidth + gap) / (cardWidth + gap)));
  return columns * cardWidth + Math.max(0, columns - 1) * gap;
};

const GENERATE_MOCK_GROUP_PLANS = (className: string, students: StudentData[]): GroupPlan[] => {
  const templates = [
    { subject: '语文', teacherName: CURRENT_TEACHER_NAME, planName: '朗读方案', groupPrefix: '朗读', groupCount: 20, membersPerGroup: 2, rotateOffset: 0 },
    { subject: '语文', teacherName: CURRENT_TEACHER_NAME, planName: '背诵方案', groupPrefix: '背诵', groupCount: 3, membersPerGroup: 4, rotateOffset: 7 },
    { subject: '数学', teacherName: '周老师', planName: '口算方案', groupPrefix: '口算', groupCount: 4, membersPerGroup: 4, rotateOffset: 11 },
    { subject: '英语', teacherName: '陈老师', planName: '对话方案', groupPrefix: '对话', groupCount: 4, membersPerGroup: 4, rotateOffset: 17 }
  ];

  if (students.length === 0) return [];

  return templates.map((template, templateIndex) => {
    const planId = `${className}-plan-${templateIndex + 1}`;
    const groups: GroupData[] = Array.from({ length: template.groupCount }, (_, groupIndex) => {
      const memberIds = Array.from({ length: template.membersPerGroup }, (_, memberIndex) => {
        const studentIndex = (template.rotateOffset + groupIndex * template.membersPerGroup + memberIndex) % students.length;
        return students[studentIndex].id;
      });

      return {
        id: `${planId}-group-${groupIndex + 1}`,
        name: `${template.groupPrefix} ${groupIndex + 1} 组`,
        memberCount: memberIds.length,
        memberIds,
        planId,
        planName: template.planName,
        subject: template.subject,
        teacherName: template.teacherName,
        avatarKey: studentGroupAvatarOptions[groupIndex % studentGroupAvatarOptions.length].key,
      };
    });

    return {
      id: planId,
      className,
      subject: template.subject,
      teacherName: template.teacherName,
      planName: template.planName,
      groupPrefix: template.groupPrefix,
      groups
    };
  });
};

const GroupCard: React.FC<{
  group: GroupData;
  memberNames?: string[];
  performance: GroupPerformanceSummary;
  displaySettings: MobileGroupCardDisplayState;
  layout: ClassroomDisplayConfig['groupCard'];
  selected?: boolean;
  isSelectable?: boolean;
  disabled?: boolean;
  isRolling?: boolean;
  onClick: () => void;
  className?: string;
  compact?: boolean;
}> = ({
  group,
  memberNames = [],
  performance,
  displaySettings,
  selected = false,
  isSelectable = false,
  disabled = false,
  isRolling = false,
  onClick,
  className = '',
  compact = false,
  layout,
}) => {
  const visibleNameCount = 4;
  const visibleNames = memberNames.slice(0, visibleNameCount);
  const avatar = getStudentGroupAvatarOption(group.avatarKey);
  const hasMoreMembers = memberNames.length > visibleNames.length;
  const memberCountLabel = `${hasMoreMembers ? '等' : '共'}${group.memberCount}名学生`;
  const { showNetScore, showPraise, showCriticism } = displaySettings;
  const hasScores = showNetScore || showPraise || showCriticism;
  const totalScoreFontSize = Math.round(layout.titleFontSize * 1.15);
  const totalScoreUnitFontSize = Math.max(12, Math.round(layout.countFontSize * 0.85));

  const baseClassName = compact
    ? 'h-auto w-full rounded-xl px-4 gap-3'
    : 'h-auto w-full rounded-xl px-4 gap-3.5';

  const checkClassName = compact ? 'top-3 right-3' : 'top-3.5 right-3.5';
  const checkSize = Math.max(22, Math.round(layout.countItemHeight * 1.05));

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={isSelectable ? selected : undefined}
      onClick={disabled ? undefined : onClick}
      className={`relative flex items-center border bg-white text-left shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${baseClassName} ${disabled ? 'cursor-not-allowed border-slate-200/70 opacity-55' : selected ? 'cursor-pointer border-blue-500 bg-blue-50/35 ring-2 ring-blue-500/15 shadow-[0_6px_20px_rgba(37,99,235,0.10)] z-10 active:scale-[0.99]' : 'cursor-pointer border-slate-200/80 hover:border-blue-300 hover:shadow-[0_6px_18px_rgba(15,23,42,0.07)] active:scale-[0.99]'} ${isRolling ? 'animate-random-card-shuffle' : ''} ${className}`}
      style={{ height: compact ? layout.compactHeight : layout.fullHeight, gap: layout.gap }}
    >
      <img src={avatar.src} alt="" className="shrink-0 rounded-xl object-cover ring-1 ring-slate-900/5" style={{ width: layout.avatarSize, height: layout.avatarSize }} decoding="async" />
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 overflow-hidden pr-1">
        <span className="min-w-0 truncate font-semibold leading-tight text-slate-800" style={{ fontSize: layout.titleFontSize }}>
          {group.name}
        </span>
        <span className="line-clamp-2 min-w-0 font-semibold leading-snug text-slate-600 opacity-70" style={{ fontSize: layout.memberFontSize }} title={memberNames.join('、')}>
          {visibleNames.length ? (
            <>{visibleNames.join('、')}{!hasMoreMembers && '，'}<span className="whitespace-nowrap">{memberCountLabel}</span></>
          ) : '暂无学生'}
        </span>
      </span>
      {hasScores && (
        <span className="flex shrink-0 flex-col items-end justify-center gap-1">
          {showNetScore && (
            <span className={`whitespace-nowrap font-bold leading-none tabular-nums ${performance.netScore < 0 ? 'text-rose-600' : 'text-slate-800'}`} style={{ fontSize: totalScoreFontSize }}>
              <span className="sr-only">小组总分</span>{formatScore(performance.netScore)}<span className="ml-0.5 font-medium text-slate-400" style={{ fontSize: totalScoreUnitFontSize }}>分</span>
            </span>
          )}
          <ClassroomPerformanceValues
            summary={performance}
            ariaLabelPrefix="小组"
            showPraise={showPraise}
            showCriticism={showCriticism}
            fontSize={layout.countFontSize}
            itemHeight={layout.countItemHeight}
            itemMinWidth={layout.countItemMinWidth}
            gap={layout.countGap}
            orientation={showNetScore ? 'horizontal' : 'vertical'}
          />
        </span>
      )}
      {isSelectable && (
        <span aria-hidden="true" className={`flex items-center justify-center rounded-full border transition-all ${hasScores ? 'shrink-0' : `absolute ${checkClassName}`} ${selected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white text-transparent'}`} style={{ width: checkSize, height: checkSize }}>
          <Check size={Math.round(checkSize * 0.58)} strokeWidth={3.2} />
        </span>
      )}
    </button>
  );
};

const GroupDrawerBody: React.FC<{ children: React.ReactNode; layout?: ClassroomDisplayConfig }> = ({ children, layout }) => (
  <div className="min-h-full bg-white" style={{ padding: layout ? `${Math.round(layout.modal.bodyFontSize * 1.5)}px` : undefined }}>{children}</div>
);


const SmartBigScreen: React.FC<SmartBigScreenProps> = ({
  onBack, backLabel = '返回管理后台', embedded = false, schoolId = 'school-star', classNames = CLASSROOM_DEMO_CLASSES,
  showUnreleasedStudentCardDisplay = false, fullscreen = false, onToggleFullscreen,
}) => {
  const [currentClass, setCurrentClass] = useState(classNames[0]);
  const [viewMode, setViewMode] = useState<'student' | 'group'>('student');
  const classId = getClassroomDemoClassId(currentClass);
  const [petSyncVersion, setPetSyncVersion] = useState(0);
  const petSettings = useMemo(() => readSchoolClassPetSettings(schoolId), [schoolId, petSyncVersion]);
  const petRoster = useMemo(() => readClassPetRoster(schoolId, classId), [schoolId, classId, petSyncVersion]);
  const canPreviewPets = showUnreleasedStudentCardDisplay && petSettings.enabled;
  const studentCardView = canPreviewPets && petRoster?.view === 'pet' ? 'pet' : 'student-info';
  const [petClaimOpen, setPetClaimOpen] = useState(false);
  const [petClaimError, setPetClaimError] = useState('');
  useEffect(() => {
    const refresh = () => setPetSyncVersion(version => version + 1);
    window.addEventListener(CLASS_PET_ROSTER_EVENT, refresh);
    window.addEventListener('school-class-pet-settings-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(CLASS_PET_ROSTER_EVENT, refresh);
      window.removeEventListener('school-class-pet-settings-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  useEffect(() => { setPetClaimOpen(false); setPetClaimError(''); }, [schoolId, classId, canPreviewPets, petSettings.claimMethod]);
  const setStudentCardView = (view: 'pet' | 'student-info') => {
    if (!canPreviewPets) return;
    if (view === 'pet' && !petRoster) {
      if (petSettings.claimMethod !== 'teacher') { setToastMsg('请学生先领取宠物'); return; }
      setIsMoreActionsOpen(false);
      setPetClaimError('');
      setPetClaimOpen(true);
      return;
    }
    if (petRoster) {
      try { saveClassPetRoster(schoolId, classId, { ...petRoster, view }); }
      catch { setToastMsg('保存失败，请重试'); }
    }
  };
  const confirmClassPetClaim = () => {
    try {
      claimClassPetEggs(schoolId, classId, getClassroomDemoStudents(currentClass).map(student => student.id));
      setPetClaimOpen(false);
      setToastMsg('已为全班学生领取初始蛋');
    } catch (error) { setPetClaimError(error instanceof Error ? error.message : '领取失败，请重试'); }
  };
  const StudentDisplayCard = studentCardView === 'pet' ? ClassroomPetCard : ClassroomStudentCard;
  const [isClassMenuOpen, setIsClassMenuOpen] = useState(false);
  const [isMultiSelect, setIsMultiSelect] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [classroomDisplayMode, setClassroomDisplayMode] = useState<ClassroomDisplayMode>('auto');
  const [savedStudentCardDisplaySettings, setStudentCardDisplaySettings] = useState<StudentCardDisplaySettings>(() => getStudentCardDisplaySettings({ showLevel: false, levelForm: 'score', showEvaluation: false }));
  const studentCardDisplaySettings = getVisibleStudentCardDisplaySettings(savedStudentCardDisplaySettings, showUnreleasedStudentCardDisplay);
  const studentScoreOptions = showUnreleasedStudentCardDisplay ? STUDENT_PREVIEW_DISPLAY_OPTIONS : STUDENT_SCORE_DISPLAY_OPTIONS;
  const selectedStudentLevelForm = !showUnreleasedStudentCardDisplay && savedStudentCardDisplaySettings.levelForm === 'icon'
    ? 'score'
    : savedStudentCardDisplaySettings.levelForm;
  const [groupCardSettingsByClass, setGroupCardSettingsByClass] = useState<Record<string, GroupCardDisplaySettings>>({});
  const groupCardDisplaySettings = getMobileGroupCardDisplayState(groupCardSettingsByClass[classId]);
  const updateGroupCardDisplaySettings = (patch: Partial<MobileGroupCardDisplayState>) => {
    setGroupCardSettingsByClass(current => ({
      ...current,
      [classId]: updateMobileGroupCardDisplaySettings(current[classId], patch),
    }));
  };
  const studentCardContentMode = studentCardDisplaySettings.showPraise && studentCardDisplaySettings.showCriticism
    ? 'all'
    : studentCardDisplaySettings.showPraise
      ? 'praise'
      : 'criticism';
  const updateStudentCardDisplaySettings = (updates: Partial<StudentCardDisplaySettings>) => {
    setStudentCardDisplaySettings(current => ({ ...current, ...updates }));
  };
  const [filterType, setFilterType] = useState<'none' | 'initial' | 'surname'>('none');
  const [filterValue, setFilterValue] = useState<string | null>(null);
  const [filterGender, setFilterGender] = useState<'all' | 'male' | 'female'>('all');
  const [isGroupPlanMenuOpen, setIsGroupPlanMenuOpen] = useState(false);
  const [groupPlanActionTargetId, setGroupPlanActionTargetId] = useState<string | null>(null);
  const [createPlanModalOpen, setCreatePlanModalOpen] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanFirstGroupName, setNewPlanFirstGroupName] = useState('');
  const [renamePlanTargetId, setRenamePlanTargetId] = useState<string | null>(null);
  const [renamePlanName, setRenamePlanName] = useState('');
  const [deletePlanTargetId, setDeletePlanTargetId] = useState<string | null>(null);
  const [groupDrawerMode, setGroupDrawerMode] = useState<GroupDrawerMode | null>(null);
  const [groupDrawerTargetId, setGroupDrawerTargetId] = useState<string | null>(null);
  const [groupEditorDraft, setGroupEditorDraft] = useState<GroupEditorDraft | null>(null);
  const [groupDraftName, setGroupDraftName] = useState('');
  const [groupDraftAvatarKey, setGroupDraftAvatarKey] = useState<StudentGroupAvatarKey>(studentGroupAvatarOptions[0].key);
  const [groupDraftMemberIds, setGroupDraftMemberIds] = useState<Set<string>>(new Set());
  const [groupMemberSearch, setGroupMemberSearch] = useState('');
  const [showOnlyUngrouped, setShowOnlyUngrouped] = useState(true);
  const [dissolveGroupTargetId, setDissolveGroupTargetId] = useState<string | null>(null);

  const [evaluationModalOpen, setEvaluationModalOpen] = useState(false);
  const [evalStudent, setEvalStudent] = useState<StudentData | null>(null);
  const [evalGroup, setEvalGroup] = useState<GroupData | null>(null);
  const [showGroupScoringRules, setShowGroupScoringRules] = useState(false);
  const [isClearingGroupScores, setIsClearingGroupScores] = useState(false);
  const [showClearScoreConfirm, setShowClearScoreConfirm] = useState(false);
  const [clearGroupIds, setClearGroupIds] = useState<string[]>([]);
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<string[]>([]);
  const [evalTab, setEvalTab] = useState<'positive' | 'negative'>('positive');
  const [isManagerMode, setIsManagerMode] = useState(false);
  const [managerSelectedCategory, setManagerSelectedCategory] = useState('发言表达');
  const [categories, setCategories] = useState(['发言表达', '听课状态', '行为纪律', '学习态度']);
  const [options, setOptions] = useState<EvaluationOption[]>(DEFAULT_OPTIONS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempLabel, setTempLabel] = useState('');
  const [tempCategory, setTempCategory] = useState('');
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null);
  const [tempCategoryName, setTempCategoryName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isAddingOption, setIsAddingOption] = useState(false);
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const [feedbackEffect, setFeedbackEffect] = useState<{ id: string, type: 'positive' | 'negative', time: number } | null>(null);
  const [isGlobalRaining, setIsGlobalRaining] = useState(false);
  const [randomModalOpen, setRandomModalOpen] = useState(false);
  const [classHonorOpen, setClassHonorOpen] = useState(false);
  const classHonorTrigger = useRef<HTMLButtonElement>(null);
  const [randomStudents, setRandomStudents] = useState<StudentData[]>([]);
  const [randomGroups, setRandomGroups] = useState<GroupData[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [randomCount, setRandomCount] = useState(1);
  const [isRandomPickerOpen, setIsRandomPickerOpen] = useState(false);
  const [randomTick, setRandomTick] = useState(0);
  const [rollingIndices, setRollingIndices] = useState<number[]>([]);
  const [evalRecords, setEvalRecords] = useState<EvalRecord[]>([]);
  const [performanceByStudentId, setPerformanceByStudentId] = useState<Record<string, StudentPerformanceSummary>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceLevel, setVoiceLevel] = useState(0);
  const randomRollTimerRef = useRef<number | null>(null);
  const audioRefs = useRef<{ [key: string]: HTMLAudioElement }>({});
  const speechRecognitionRef = useRef<any | null>(null);
  const voiceFinalizedRef = useRef(false);
  const voiceTranscriptRef = useRef('');
  const voiceListeningRef = useRef(false);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceAudioContextRef = useRef<AudioContext | null>(null);
  const voiceLevelFrameRef = useRef<number | null>(null);
  const demoRecordClassRef = useRef<string | null>(null);
  const deckContainerRef = useRef<HTMLDivElement | null>(null);
  const [deckContainerWidth, setDeckContainerWidth] = useState(0);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });

  const classroomDisplay = useMemo(
    () => getClassroomDisplayConfig(classroomDisplayMode, viewportSize.width, viewportSize.height),
    [classroomDisplayMode, viewportSize.height, viewportSize.width],
  );

  const students = useMemo(() => GENERATE_MOCK_DATA(currentClass), [currentClass]);
  const studentById = useMemo(() => new Map(students.map(student => [student.id, student])), [students]);
  const singleEvaluationStudent = isMultiSelect
    ? (selectedIds.length === 1 ? studentById.get(selectedIds[0]) ?? null : null)
    : evalStudent;
  const showStudentPetEvaluation = Boolean(singleEvaluationStudent) && !isManagerMode && studentCardView === 'pet' && Boolean(singleEvaluationStudent && petRoster?.students[singleEvaluationStudent.id]);
  const studentNameById = useMemo(() => new Map(students.map(student => [student.id, student.name])), [students]);
  const demoGroupPlans = useMemo(() => GENERATE_MOCK_GROUP_PLANS(currentClass, students), [currentClass, students]);
  const {
    plans: groupPlans, activePlanId: selectedGroupPlanId, setActivePlanId: setSelectedGroupPlanId,
    performanceByGroupId, performanceTerm, scoreResetAtByGroupId, setGroupPlans, updateGrouping,
  } = useClassGrouping(getClassGroupingStorageKey('classroom', schoolId, classId), demoGroupPlans);
  const activeGroupPlan = useMemo(
    () => groupPlans.find(plan => plan.id === selectedGroupPlanId) || groupPlans[0] || null,
    [groupPlans, selectedGroupPlanId]
  );
  const groups = useMemo(() => activeGroupPlan?.groups || [], [activeGroupPlan]);
  const stopClearingGroupScores = () => {
    setShowClearScoreConfirm(false);
    setIsClearingGroupScores(false);
    setClearGroupIds([]);
  };
  const handleToggleClearGroup = (groupId: string) => {
    setClearGroupIds(current => current.includes(groupId) ? current.filter(id => id !== groupId) : [...current, groupId]);
  };

  useEffect(() => {
    stopClearingGroupScores();
  }, [schoolId, classId, activeGroupPlan?.id]);
  const currentGroupTerm = getCurrentGroupTerm().value;
  const isFirstGroupPlan = groupPlans.length === 0;
  const isActiveGroupPlanOwnedByCurrentTeacher = activeGroupPlan?.teacherName === CURRENT_TEACHER_NAME;
  const groupDrawerTarget = groups.find(group => group.id === groupDrawerTargetId) || null;
  const allGroupMembersSelected = Boolean(groupDrawerTarget?.memberIds.length
    && groupDrawerTarget.memberIds.every(id => selectedGroupMemberIds.includes(id)));
  const activeGroupMembershipByStudentId = useMemo(() => {
    const membership = new Map<string, GroupData>();
    groups.forEach(group => group.memberIds.forEach(studentId => membership.set(studentId, group)));
    return membership;
  }, [groups]);
  const getGroupMemberNames = (group: GroupData) => group.memberIds
    .map(id => studentNameById.get(id))
    .filter((name): name is string => Boolean(name));

  const getBaseStudentPerformance = (student: StudentData) => performanceByStudentId[student.id]
    ?? createDemoStudentPerformanceSummary(student);

  const getStudentPetGrowth = (student: StudentData) => {
    const pet = petRoster?.students[student.id];
    const growth = getClaimedPetGrowth(pet?.evaluations ?? [], petSettings, pet?.highestStage ?? 0);
    return getPetGrowth(growth.experience, petSettings.levelPoints, growth.stage);
  };
  const getStudentPetGrowthScore = (student: StudentData) => getStudentPetGrowth(student).earned;
  const syncPetEvaluation = (record: { id: string; studentIds: string[]; scoreChange: number; recordedAt?: string }, remove = false) => {
    if (!record.recordedAt) return;
    try {
      updateClassPetEvaluation(schoolId, classId, record.studentIds, { id: record.id, score: record.scoreChange, recordedAt: record.recordedAt }, remove);
    } catch { setToastMsg('宠物成长记录保存失败，请重试'); }
  };

  const getStudentPerformance = (student: StudentData) => getBaseStudentPerformance(student);

  const getStudentLevelScore = (
    student: StudentData,
    performance: StudentPerformanceSummary,
  ) => {
    const demoRecords = createDemoStudentLevelEvaluationRecords(student, CURRENT_CLASSROOM_TERM);
    const initialTermScore = createDemoStudentPerformanceSummary(student).netScore;
    const liveTermDelta = performance.netScore - initialTermScore;

    return getStudentLevelNetScore(demoRecords, 'term', CURRENT_CLASSROOM_TERM) + liveTermDelta;
  };

  const classHonorBoard = classHonorOpen ? createHonorClassBoard(classId, currentClass, students.map(student => ({
    id: student.id, name: student.name, avatar: student.avatar,
    score: getStudentLevelScore(student, getBaseStudentPerformance(student)),
  }))) : null;

  const getGroupPerformance = (groupId: string) => (performanceTerm === currentGroupTerm ? performanceByGroupId[groupId] : undefined)
    ?? (scoreResetAtByGroupId?.[groupId] ? summarizeGroupPerformance([], groupId) : createDemoGroupPerformanceSummary(groupId));
  const classHonorGroupBoards = classHonorOpen ? groupPlans.map(plan => createHonorGroupBoard(
    plan.id,
    plan.planName,
    plan.groups.map(group => ({
      id: group.id,
      name: group.name,
      avatar: getStudentGroupAvatarOption(group.avatarKey).src,
      memberCount: group.memberIds.length,
      score: getGroupPerformance(group.id).netScore,
    })),
  )) : [];
  const clearableGroupIds = useMemo(() => (
    groups
      .filter(group => {
        const summary = getGroupPerformance(group.id);
        return summary.netScore !== 0 || summary.praiseCount > 0 || summary.criticismCount > 0;
      })
      .map(group => group.id)
  ), [groups, performanceByGroupId, performanceTerm, currentGroupTerm, scoreResetAtByGroupId]);
  const allGroupsSelectedForClearing = clearableGroupIds.length > 0
    && clearableGroupIds.every(groupId => clearGroupIds.includes(groupId));
  const { sort: groupSort, setSort: setGroupSort, displayedGroups } = useGroupListSort(
    groups,
    JSON.stringify([schoolId, classId, activeGroupPlan?.id]),
    viewMode === 'group' && (isMultiSelect || isClearingGroupScores),
    groupId => getGroupPerformance(groupId).netScore,
  );

  const updateStudentPerformance = (
    studentIds: string[],
    scoreChange: number,
    mode: 'apply' | 'revert' = 'apply',
  ) => {
    const uniqueStudentIds = [...new Set(studentIds)].filter(id => studentById.has(id));
    if (uniqueStudentIds.length === 0) return;

    setPerformanceByStudentId(previous => {
      const next = { ...previous };
      uniqueStudentIds.forEach(studentId => {
        const student = studentById.get(studentId);
        if (!student) return;
        const currentSummary = next[studentId] ?? createDemoStudentPerformanceSummary(student);
        next[studentId] = mode === 'apply'
          ? applyStudentPerformanceEvent(currentSummary, scoreChange)
          : revertStudentPerformanceEvent(currentSummary, scoreChange);
      });
      return next;
    });
  };

  const updateGroupPerformance = (
    groupIds: string[],
    scoreChange: number,
    recordedAt: string | undefined,
    mode: 'apply' | 'revert' = 'apply',
  ) => {
    if (!groupIds.length || !recordedAt) return;
    const now = new Date();
    const term = getCurrentGroupTerm(now);
    const occurredDate = getSchoolDate(new Date(recordedAt));
    updateGrouping(current => {
      const validGroupIds = [...new Set(groupIds)].filter(id =>
        current.plans.some(plan => plan.groups.some(group => group.id === id))
        && countsTowardsGroupScore(occurredDate, recordedAt, current.scoreResetAtByGroupId?.[id], now)
      );
      if (!validGroupIds.length || (mode === 'revert' && current.performanceTerm !== term.value)) return current;

      const next = current.performanceTerm === term.value ? { ...current.performanceByGroupId } : {};
      const direction = mode === 'apply' ? 1 : -1;
      validGroupIds.forEach(groupId => {
        const previous = next[groupId] ?? summarizeGroupPerformance([], groupId);
        const praiseScore = Math.max(0, previous.praiseScore + Math.max(0, scoreChange) * direction);
        const criticismScore = Math.max(0, previous.criticismScore + Math.max(0, -scoreChange) * direction);
        next[groupId] = {
          netScore: praiseScore - criticismScore,
          praiseCount: Math.max(0, previous.praiseCount + (scoreChange > 0 ? direction : 0)),
          criticismCount: Math.max(0, previous.criticismCount + (scoreChange < 0 ? direction : 0)),
          praiseScore,
          criticismScore,
        };
      });
      return { ...current, performanceTerm: term.value, performanceByGroupId: next };
    });
  };

  useEffect(() => {
    if (demoRecordClassRef.current === currentClass || students.length < 3) return;
    demoRecordClassRef.current = currentClass;
    const now = new Date();
    const formatDemoTime = (offsetMinutes: number) => {
      const time = new Date(now.getTime() - offsetMinutes * 60 * 1000);
      return `${time.getFullYear()}年${(time.getMonth() + 1).toString().padStart(2, '0')}月${time.getDate().toString().padStart(2, '0')}日 ${time.getHours().toString().padStart(2, '0')}:${time.getMinutes().toString().padStart(2, '0')}`;
    };
    const [firstStudent, secondStudent, thirdStudent] = students;
    setEvalRecords([
      {
        id: `demo-voice-${currentClass}`,
        studentIds: [firstStudent.id, secondStudent.id],
        studentNames: [firstStudent.name, secondStudent.name],
        optionLabel: '积极举手',
        type: 'positive',
        time: formatDemoTime(2),
        source: 'voice',
        originalInput: `${firstStudent.name}和${secondStudent.name}这节课主动举手发言，表达也很清楚`,
        aiScorePath: '智育-课堂表现-积极参与',
        aiScoreValue: '+1',
        scoreChange: 1
      },
      {
        id: `demo-manual-${currentClass}`,
        studentIds: [thirdStudent.id],
        studentNames: [thirdStudent.name],
        optionLabel: '专注听讲',
        type: 'positive',
        time: formatDemoTime(6),
        source: 'manual',
        originalInput: `${thirdStudent.name}｜专注听讲`,
        aiScorePath: '智育-课堂表现-积极参与',
        aiScoreValue: '+1',
        scoreChange: 1
      }
    ]);
  }, [currentClass, students]);

  useEffect(() => {
    if (!window.confetti) {
      const script = document.createElement('script');
      script.src = "https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js";
      script.async = true;
      document.body.appendChild(script);
    }
    
    // Preload audio and set initial volumes
    const sounds = {
      praise: `${import.meta.env.BASE_URL}assets/audio/classroom/positive.mp3`,
      rain: `${import.meta.env.BASE_URL}assets/audio/classroom/negative.mp3`,
      finish: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
      click: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3'
    };
    
    Object.entries(sounds).forEach(([key, url]) => {
      const audio = new Audio(url);
      audio.load();
      if (key === 'finish') audio.volume = 0.25; 
      else if (key === 'praise') audio.volume = 0.4;
      else if (key === 'rain') audio.volume = 0.3;
      else if (key === 'click') audio.volume = 0.2;
      audioRefs.current[key] = audio;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (randomRollTimerRef.current !== null) {
        window.clearTimeout(randomRollTimerRef.current);
      }
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
      }
      if (voiceLevelFrameRef.current !== null) {
        window.cancelAnimationFrame(voiceLevelFrameRef.current);
      }
      voiceStreamRef.current?.getTracks().forEach(track => track.stop());
      voiceAudioContextRef.current?.close().catch(() => { });
    };
  }, []);

  useEffect(() => {
    const updateViewportSize = () => setViewportSize({ width: window.innerWidth, height: window.innerHeight });
    updateViewportSize();
    window.addEventListener('resize', updateViewportSize);
    return () => window.removeEventListener('resize', updateViewportSize);
  }, []);

  useEffect(() => {
    const node = deckContainerRef.current;
    if (!node) return;
    let frameId: number | null = null;

    const updateWidth = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }

      frameId = window.requestAnimationFrame(() => {
        const nextWidth = node.clientWidth;
        setDeckContainerWidth(prev => (prev === nextWidth ? prev : nextWidth));
        frameId = null;
      });
    };

    updateWidth();

    const observer = new ResizeObserver(() => {
      updateWidth();
    });

    observer.observe(node);

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    setGroupDrawerMode(null);
    setGroupDrawerTargetId(null);
    setGroupEditorDraft(null);
  }, [schoolId, classId]);

  useEffect(() => {
    setSelectedIds([]);
    setIsMultiSelect(false);
    setEvalGroup(null);
    setSelectedGroupMemberIds([]);
    setIsGroupPlanMenuOpen(false);
    setGroupPlanActionTargetId(null);
    setGroupDrawerMode(null);
    setGroupDrawerTargetId(null);
    setGroupEditorDraft(null);
  }, [schoolId, classId, activeGroupPlan?.id]);

  const filteredStudents = useMemo(() => {
    let result = students;
    if (filterType === 'initial') result = result.filter(s => s.initial === filterValue);
    if (filterType === 'surname') result = result.filter(s => s.surname === filterValue);
    if (filterGender !== 'all') result = result.filter(s => s.gender === filterGender);
    return result;
  }, [students, filterType, filterValue, filterGender]);

  const visibleGroupEditorStudents = useMemo(() => {
    const query = groupMemberSearch.trim().replace(/\s+/g, '').toLowerCase();
    return students.filter(student => {
      const assignedGroup = activeGroupMembershipByStudentId.get(student.id);
      const selected = groupDraftMemberIds.has(student.id);
      if (showOnlyUngrouped && assignedGroup && assignedGroup.id !== groupDrawerTargetId && !selected) return false;
      return !query
        || student.name.includes(query)
        || student.studentNo.toLowerCase().includes(query)
        || student.id.toLowerCase().includes(query);
    });
  }, [activeGroupMembershipByStudentId, groupDraftMemberIds, groupDrawerTargetId, groupMemberSearch, showOnlyUngrouped, students]);

  const ungroupedStudentCount = useMemo(
    () => students.filter(student => !activeGroupMembershipByStudentId.has(student.id)).length,
    [activeGroupMembershipByStudentId, students]
  );

  const groupEditorStudentSections = useMemo<GroupEditorStudentSection[]>(() => {
    const shouldGroupStudents = !showOnlyUngrouped
      && (groupDrawerMode === 'adjust' || groupEditorDraft?.mode === 'add-group');
    if (!shouldGroupStudents) return [{ id: 'visible-students', students: visibleGroupEditorStudents }];

    const sections: GroupEditorStudentSection[] = [];
    const ungroupedStudents = visibleGroupEditorStudents.filter(student => !activeGroupMembershipByStudentId.has(student.id));
    if (ungroupedStudents.length > 0) {
      sections.push({ id: 'ungrouped', label: '未分组', students: ungroupedStudents });
    }
    groups.forEach(group => {
      const groupStudents = visibleGroupEditorStudents.filter(student => activeGroupMembershipByStudentId.get(student.id)?.id === group.id);
      if (groupStudents.length > 0) {
        sections.push({ id: group.id, label: group.name, students: groupStudents });
      }
    });
    return sections;
  }, [activeGroupMembershipByStudentId, groupDrawerMode, groupEditorDraft?.mode, groups, showOnlyUngrouped, visibleGroupEditorStudents]);

  const groupMoveNotice = useMemo(() => {
    if (groupEditorDraft?.mode === 'new-plan') return null;
    const movedStudents = students.filter(student => {
      if (!groupDraftMemberIds.has(student.id)) return false;
      const assignedGroup = activeGroupMembershipByStudentId.get(student.id);
      return Boolean(assignedGroup && assignedGroup.id !== groupDrawerTargetId);
    });
    if (movedStudents.length === 0) return null;

    const sourceGroupNames = Array.from(new Set(
      movedStudents
        .map(student => activeGroupMembershipByStudentId.get(student.id)?.name)
        .filter((name): name is string => Boolean(name)),
    ));
    const targetName = groupDrawerTarget?.name || groupDraftName.trim() || '当前小组';
    const sourceLabel = sourceGroupNames.length === 1 ? sourceGroupNames[0] : '其他小组';
    const visibleNames = movedStudents.slice(0, 3).map(student => student.name);
    const nameSummary = movedStudents.length > visibleNames.length
      ? `${visibleNames.join('、')}等${movedStudents.length}人`
      : visibleNames.join('、');

    return {
      headline: `${movedStudents.length}名学生将从${sourceLabel}移入${targetName}`,
      detail: `已选：${nameSummary}`,
      count: movedStudents.length,
    };
  }, [activeGroupMembershipByStudentId, groupDraftMemberIds, groupDraftName, groupDrawerTarget, groupDrawerTargetId, groupEditorDraft?.mode, students]);

  const randomPool = useMemo(
    () => viewMode === 'student' ? (filteredStudents.length > 0 ? filteredStudents : students) : groups,
    [viewMode, filteredStudents, students, groups]
  );

  const petCardLayout = getClassroomPetCardLayout(classroomDisplay.studentCard, studentCardDisplaySettings);
  const { cardHeight: studentCardHeight } = getClassroomStudentCardLayout(classroomDisplay.studentCard, studentCardDisplaySettings);
  const studentDeckWidth = studentCardView === 'pet' ? petCardLayout.width : classroomDisplay.studentCard.width;
  const deckGap = viewMode === 'student' ? classroomDisplay.studentCard.gap : classroomDisplay.groupCard.gap;
  const fixedStudentDeckWidth = getDeckWidth(deckContainerWidth, studentDeckWidth, deckGap);
  const deckColumns = viewMode === 'group'
    ? `repeat(auto-fill, minmax(min(100%, ${classroomDisplay.groupCard.width}px), 1fr))`
    : `repeat(auto-fill, ${studentDeckWidth}px)`;

  const groupDrawerWidth = `min(${classroomDisplay.groupDrawerWidth}px, calc(100vw - 32px))`;
  const formModalWidth = `min(${classroomDisplay.formModalWidth}px, calc(100vw - 32px))`;
  const classroomDisplayInputStyle = {
    height: classroomDisplay.modal.inputHeight,
    '--classroom-display-input-font-size': `${classroomDisplay.modal.bodyFontSize}px`,
  } as React.CSSProperties;

  // 宠物卡与列表共用尺寸；槽位容纳卡片，按弹窗可用宽度减少列数。
  const isRandomPetView = viewMode === 'student' && studentCardView === 'pet';
  const randomStudentSlotWidth = isRandomPetView
    ? Math.max(classroomDisplay.randomPicker.studentSlotWidth, petCardLayout.width + classroomDisplay.randomPicker.slotPadding * 2)
    : classroomDisplay.randomPicker.studentSlotWidth;
  const randomStudentSlotHeight = Math.max(
    classroomDisplay.randomPicker.studentSlotHeight,
    (isRandomPetView ? petCardLayout.cardHeight : studentCardHeight) + classroomDisplay.randomPicker.slotPadding * 2,
  );
  const randomPreferredColumns = randomCount === 1 ? 1 : viewMode === 'group' || randomCount <= 4 ? 2 : 3;
  const randomContentWidth = Math.min(classroomDisplay.randomPicker.modalWidth, Math.max(0, viewportSize.width - 32))
    - classroomDisplay.randomPicker.contentPadding * 2 - 8;
  const randomColumns = isRandomPetView
    ? Math.min(randomPreferredColumns, Math.max(1, Math.floor((randomContentWidth + classroomDisplay.randomPicker.gap)
      / (randomStudentSlotWidth + classroomDisplay.randomPicker.gap))))
    : randomPreferredColumns;

  const maxRandomSelectableCount = useMemo(() => {
    if (randomPool.length === 0) return 0;
    if (randomPool.length === 1) return 1;
    return Math.min(7, randomPool.length - 1);
  }, [randomPool.length]);

  const randomQuickCounts = useMemo(
    () => Array.from({ length: maxRandomSelectableCount }, (_, index) => index + 1),
    [maxRandomSelectableCount]
  );

  useEffect(() => {
    if (maxRandomSelectableCount === 0) {
      setRandomCount(1);
      return;
    }
    setRandomCount(prev => Math.min(prev, maxRandomSelectableCount));
  }, [maxRandomSelectableCount]);

  const groupedSurnameIndexes = useMemo(() => {
    const groups: Record<string, string[]> = {};
    students.forEach(s => {
      if (!groups[s.initial]) groups[s.initial] = [];
      if (!groups[s.initial].includes(s.surname)) groups[s.initial].push(s.surname);
    });
    return Object.keys(groups).sort().map(initial => ({ initial, surnames: groups[initial].sort() }));
  }, [students]);

  const resetFilters = () => {
    setFilterType('none');
    setFilterValue(null);
    setFilterGender('all');
  };

  const closeGroupDrawer = () => {
    setGroupDrawerMode(null);
    setGroupDrawerTargetId(null);
    setGroupEditorDraft(null);
    setGroupDraftName('');
    setGroupDraftMemberIds(new Set());
    setGroupMemberSearch('');
    setShowOnlyUngrouped(true);
  };

  const openGroupDetail = (group: GroupData) => {
    setGroupDrawerTargetId(group.id);
    setGroupDrawerMode('view');
    setSelectedGroupMemberIds([...group.memberIds]);
  };

  const startAdjustGroupMembers = () => {
    if (!groupDrawerTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
    setGroupDraftMemberIds(new Set(groupDrawerTarget.memberIds));
    setGroupMemberSearch('');
    setShowOnlyUngrouped(true);
    setGroupDrawerMode('adjust');
  };

  const startEditGroupSettings = () => {
    if (!groupDrawerTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
    setGroupDraftName(groupDrawerTarget.name);
    setGroupDraftAvatarKey(groupDrawerTarget.avatarKey);
    setGroupDrawerMode('settings');
  };

  const toggleGroupDraftMember = (studentId: string) => {
    setGroupDraftMemberIds(previous => {
      const next = new Set(previous);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const saveAdjustedGroupMembers = () => {
    if (!activeGroupPlan || !groupDrawerTarget || !isActiveGroupPlanOwnedByCurrentTeacher) return;
    const selectedMemberIds = new Set(groupDraftMemberIds);
    setGroupPlans(previous => previous.map(plan => plan.id === activeGroupPlan.id
      ? {
          ...plan,
          groups: plan.groups.map(group => group.id === groupDrawerTarget.id
            ? { ...group, memberIds: [...selectedMemberIds], memberCount: selectedMemberIds.size }
            : {
                ...group,
                memberIds: group.memberIds.filter(id => !selectedMemberIds.has(id)),
                memberCount: group.memberIds.filter(id => !selectedMemberIds.has(id)).length,
              }),
        }
      : plan));
    setSelectedGroupMemberIds([...selectedMemberIds]);
    setGroupDrawerMode('view');
  };

  const saveGroupSettings = () => {
    const name = groupDraftName.trim();
    if (!activeGroupPlan || !groupDrawerTarget || !name || !isActiveGroupPlanOwnedByCurrentTeacher) return;
    setGroupPlans(previous => previous.map(plan => plan.id === activeGroupPlan.id
      ? {
          ...plan,
          groups: plan.groups.map(group => group.id === groupDrawerTarget.id
            ? { ...group, name, avatarKey: groupDraftAvatarKey }
            : group),
        }
      : plan));
    setGroupDrawerMode('view');
  };

  const startAddGroup = () => {
    if (!activeGroupPlan || !isActiveGroupPlanOwnedByCurrentTeacher) return;
    const groupId = `${activeGroupPlan.id}-group-${Date.now()}`;
    setGroupEditorDraft({
      mode: 'add-group',
      planId: activeGroupPlan.id,
      planName: activeGroupPlan.planName,
      groupId,
      groupName: '',
      avatarKey: getAvailableStudentGroupAvatarKey(activeGroupPlan.groups.map(group => group.avatarKey)),
      memberIds: new Set(),
    });
    setGroupDraftName('');
    setGroupDraftMemberIds(new Set());
    setGroupMemberSearch('');
    setShowOnlyUngrouped(true);
    setGroupDrawerTargetId(null);
    setGroupDrawerMode('create-name');
  };

  const openCreateGroupPlan = () => {
    setNewPlanName('');
    setNewPlanFirstGroupName('');
    setCreatePlanModalOpen(true);
    setIsGroupPlanMenuOpen(false);
  };

  const startCreatePlanMembers = () => {
    const planName = isFirstGroupPlan ? `${CURRENT_TEACHER_NAME}的分组方案` : newPlanName.trim();
    const groupName = newPlanFirstGroupName.trim();
    if (!planName || !groupName) return;
    const planId = `${currentClass}-plan-${Date.now()}`;
    setGroupEditorDraft({
      mode: 'new-plan',
      planId,
      planName,
      groupId: `${planId}-group-1`,
      groupName,
      avatarKey: getAvailableStudentGroupAvatarKey([]),
      memberIds: new Set(),
    });
    setGroupDraftName(groupName);
    setGroupDraftMemberIds(new Set());
    setGroupMemberSearch('');
    setShowOnlyUngrouped(false);
    setCreatePlanModalOpen(false);
    setGroupDrawerMode('create-members');
  };

  const finishGroupEditor = () => {
    if (!groupEditorDraft || groupDraftMemberIds.size === 0) return;
    const groupName = (groupDraftName || groupEditorDraft.groupName).trim();
    if (!groupName) return;
    const memberIds = [...groupDraftMemberIds];
    const nextGroup: GroupData = {
      id: groupEditorDraft.groupId,
      name: groupName,
      memberCount: memberIds.length,
      memberIds,
      planId: groupEditorDraft.planId,
      planName: groupEditorDraft.planName,
      subject: activeGroupPlan?.subject || '语文',
      teacherName: CURRENT_TEACHER_NAME,
      avatarKey: groupEditorDraft.avatarKey,
    };
    const nextPerformance = {
      [nextGroup.id]: { netScore: 0, praiseCount: 0, criticismCount: 0, praiseScore: 0, criticismScore: 0 },
    };

    if (groupEditorDraft.mode === 'new-plan') {
      const nextPlan: GroupPlan = {
        id: groupEditorDraft.planId,
        className: currentClass,
        subject: '语文',
        teacherName: CURRENT_TEACHER_NAME,
        planName: groupEditorDraft.planName,
        groupPrefix: groupName.replace(/\d+组?$/, '').trim() || '小组',
        groups: [nextGroup],
      };
      updateGrouping(current => ({
        ...current,
        plans: [nextPlan, ...current.plans],
        activePlanId: nextPlan.id,
        performanceByGroupId: { ...current.performanceByGroupId, ...nextPerformance },
      }));
    } else {
      const selectedIdsSet = new Set(memberIds);
      updateGrouping(current => ({
        ...current,
        plans: current.plans.map(plan => plan.id === groupEditorDraft.planId
          ? {
              ...plan,
              groups: [
                ...plan.groups.map(group => {
                  const remainingMemberIds = group.memberIds.filter(id => !selectedIdsSet.has(id));
                  return { ...group, memberIds: remainingMemberIds, memberCount: remainingMemberIds.length };
                }),
                nextGroup,
              ],
            }
          : plan),
        performanceByGroupId: { ...current.performanceByGroupId, ...nextPerformance },
      }));
    }
    closeGroupDrawer();
    setToastMsg(`${groupName}已保存`);
    window.setTimeout(() => setToastMsg(null), 2200);
  };

  const confirmRenamePlan = () => {
    const name = renamePlanName.trim();
    if (!renamePlanTargetId || !name) return;
    setGroupPlans(previous => previous.map(plan => plan.id === renamePlanTargetId
      ? {
          ...plan,
          planName: name,
          groups: plan.groups.map(group => ({ ...group, planName: name })),
        }
      : plan));
    setRenamePlanTargetId(null);
    setRenamePlanName('');
  };

  const confirmDeletePlan = () => {
    if (!deletePlanTargetId) return;
    const target = groupPlans.find(plan => plan.id === deletePlanTargetId);
    if (!target || target.teacherName !== CURRENT_TEACHER_NAME) return;
    updateGrouping(current => {
      const plans = current.plans.filter(plan => plan.id !== deletePlanTargetId);
      return {
        ...current,
        plans,
        activePlanId: activeGroupPlan?.id === deletePlanTargetId ? plans[0]?.id ?? null : current.activePlanId,
      };
    });
    setDeletePlanTargetId(null);
    setGroupPlanActionTargetId(null);
  };

  const confirmDissolveGroup = () => {
    if (!dissolveGroupTargetId || !activeGroupPlan || !isActiveGroupPlanOwnedByCurrentTeacher) return;
    setGroupPlans(previous => previous.map(plan => plan.id === activeGroupPlan.id
      ? { ...plan, groups: plan.groups.filter(group => group.id !== dissolveGroupTargetId) }
      : plan));
    setDissolveGroupTargetId(null);
    closeGroupDrawer();
  };

  const fireCelebration = () => {
    const audio = audioRefs.current['praise'];
    if (audio) { audio.currentTime = 0; audio.play().catch(() => { }); }

    if (window.confetti) {
      const duration = 3000;
      const animationEnd = Date.now() + duration;
      const defaults = { zIndex: 9999, spread: 40, ticks: 100, gravity: 0.9, scalar: 1.2, startVelocity: 60 };
      const interval: any = setInterval(function () {
        if (Date.now() > animationEnd) return clearInterval(interval);
        const pc = 40 * ((animationEnd - Date.now()) / duration);
        window.confetti?.({ ...defaults, particleCount: pc, angle: 50, origin: { x: 0, y: 1 } });
        window.confetti?.({ ...defaults, particleCount: pc, angle: 130, origin: { x: 1, y: 1 } });
      }, 200);
    }
  };

  const fireRaindropHint = (studentId: string) => {
    setFeedbackEffect({ id: studentId, type: 'negative', time: Date.now() });
    setIsGlobalRaining(true);
    const audio = audioRefs.current['rain'];
    if (audio) { audio.currentTime = 0; audio.play().catch(() => { }); }
    setTimeout(() => { setFeedbackEffect(null); setIsGlobalRaining(false); }, 1800);
  };

  const handleEvaluationSelect = (option: EvaluationOption) => {
    const now = new Date();
    const selectedStudents = isMultiSelect ? students.filter(student => selectedIds.includes(student.id)) : [];
    const selectedGroups = isMultiSelect ? groups.filter(group => selectedIds.includes(group.id)) : [];
    const targetStudentIds = selectedStudents.length > 0
      ? selectedStudents.map(student => student.id)
      : selectedGroups.length > 0
        ? [...new Set(selectedGroups.flatMap(group => group.memberIds))]
        : evalStudent
          ? [evalStudent.id]
          : evalGroup?.memberIds ?? [];
    const studentNames = selectedStudents.length > 0
      ? selectedStudents.map(student => student.name)
      : selectedGroups.length > 0
        ? selectedGroups.map(group => group.name)
        : evalStudent
          ? [evalStudent.name]
          : evalGroup
            ? [evalGroup.name]
            : [];
    const scoreChange = option.type === 'positive' ? 1 : -1;
    const targetGroupIds = !isMultiSelect && evalGroup ? [evalGroup.id] : selectedGroups.map(group => group.id);

    const newRecord = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `classroom-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      studentIds: targetStudentIds,
      studentNames,
      optionLabel: option.label,
      type: option.type,
      time: `${now.getFullYear()}年${(now.getMonth() + 1).toString().padStart(2, '0')}月${now.getDate().toString().padStart(2, '0')}日 ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`,
      source: 'manual' as const,
      recordedAt: now.toISOString(),
      originalInput: `${studentNames.join('、')}｜${option.label}`,
      aiScorePath: '智育-课堂表现-积极参与',
      aiScoreValue: scoreChange > 0 ? `+${scoreChange}` : String(scoreChange),
      scoreChange,
      groupIds: targetGroupIds,
    };
    syncPetEvaluation(newRecord);
    setEvalRecords(prev => [newRecord, ...prev].slice(0, 15));
    updateStudentPerformance(targetStudentIds, scoreChange);
    updateGroupPerformance(targetGroupIds, scoreChange, newRecord.recordedAt);

    if (option.type === 'positive') {
      fireCelebration();
    } else {
      if (isMultiSelect && selectedIds.length > 1) {
        setIsGlobalRaining(true);
        const audio = audioRefs.current['rain'];
        if (audio) { audio.currentTime = 0; audio.play().catch(() => { }); }
        setTimeout(() => setIsGlobalRaining(false), 1800);
      } else if (viewMode === 'student' && evalStudent) {
        fireRaindropHint(evalStudent.id);
      } else if (viewMode === 'group' && evalGroup) {
        setIsGlobalRaining(true);
        const audio = audioRefs.current['rain'];
        if (audio) { audio.currentTime = 0; audio.play().catch(() => { }); }
        setTimeout(() => setIsGlobalRaining(false), 1800);
      }
    }

    handleCloseEvaluation();
  };

  const getSpeechRecognitionCtor = () => {
    const speechWindow = window as any;
    return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
  };

  const getMicrophoneErrorMessage = (error: unknown) => {
    const errorName = error instanceof DOMException ? error.name : '';
    if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') return '麦克风权限被浏览器或系统拒绝';
    if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') return '未检测到可用麦克风设备';
    if (errorName === 'NotReadableError' || errorName === 'TrackStartError') return '麦克风可能被其他应用占用';
    if (errorName === 'OverconstrainedError') return '当前麦克风设备不满足采集条件';
    if (errorName === 'SecurityError') return '当前页面不允许使用麦克风';
    return '语音采集未成功，请检查浏览器和系统麦克风权限';
  };

  const formatRecordTime = () => {
    const now = new Date();
    return `${now.getFullYear()}年${(now.getMonth() + 1).toString().padStart(2, '0')}月${now.getDate().toString().padStart(2, '0')}日 ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  };

  const splitSpokenNames = (value: string) => value
    .split(/[、和与及,，]/)
    .map(name => name.trim())
    .filter(Boolean);

  const inferVoiceOption = (text: string) => {
    const normalized = text.replace(/\s/g, '');
    const matchedOption = options.find(option => normalized.includes(option.label.replace(/\s/g, '')));
    if (matchedOption) return { label: matchedOption.label, type: matchedOption.type };

    const negativeRules = [
      { keywords: ['吵架', '争吵', '冲突'], label: '上课吵架', type: 'negative' as const },
      { keywords: ['说话', '讲话', '聊天', '交头接耳'], label: '交头耳语', type: 'negative' as const },
      { keywords: ['不认真', '走神', '注意力不集中'], label: '注意力涣散', type: 'negative' as const },
      { keywords: ['插话', '抢话'], label: '随意插话', type: 'negative' as const }
    ];
    const positiveRules = [
      { keywords: ['积极举手', '举手发言', '主动发言'], label: '积极举手', type: 'positive' as const },
      { keywords: ['表现优异', '表现优秀', '表现很好', '表现很棒'], label: '表现优异', type: 'positive' as const },
      { keywords: ['合作', '协作'], label: '合作积极', type: 'positive' as const },
      { keywords: ['声音响亮'], label: '声音响亮', type: 'positive' as const },
      { keywords: ['表达清楚', '表达清晰'], label: '表达清晰', type: 'positive' as const },
      { keywords: ['认真听讲', '专注'], label: '专注听讲', type: 'positive' as const }
    ];
    const rule = [...negativeRules, ...positiveRules].find(item => item.keywords.some(keyword => normalized.includes(keyword)));
    return rule ? { label: rule.label, type: rule.type } : { label: text.trim(), type: evalTab };
  };

  const inferVoiceTargets = (text: string) => {
    const normalized = text.replace(/\s/g, '');
    const matchedGroup = groups.find(group => {
      const groupName = group.name.replace(/\s/g, '');
      if (!groupName) return false;
      const compactGroupName = groupName.replace(/(\D+?)0?(\d+)组/, '$1$2组');
      return normalized.includes(groupName) || normalized.includes(compactGroupName);
    });
    if (matchedGroup) {
      const groupName = matchedGroup.name.replace(/\s/g, '');
      const compactName = groupName.replace(/(\D+?)0?(\d+)组/, '$1$2组');
      const description = normalized.replaceAll(normalized.includes(groupName) ? groupName : compactName, '，');
      const members = students.filter(student => matchedGroup.memberIds.includes(student.id));
      if (!members.length) return { names: [], studentIds: [], groupIds: [] };
      const numberedMembers = resolveStudentsBySpokenNumbers(description, members);
      const subset = resolveGroupMemberSubset(
        description,
        members,
        numberedMembers.numbers.length ? numberedMembers.students.map((student: StudentData) => student.id) : undefined,
      );
      if (subset !== null) {
        return { names: subset.map(student => student.name), studentIds: subset.map(student => student.id), groupIds: [] };
      }
      return {
        names: [matchedGroup.name],
        studentIds: members.map(student => student.id),
        groupIds: [matchedGroup.id],
      };
    }

    const numberTargets = resolveStudentsBySpokenNumbers(normalized, students) as {
      numbers: number[];
      students: StudentData[];
    };
    if (numberTargets.numbers.length > 0) {
      return {
        names: numberTargets.students.map(student => student.name),
        studentIds: numberTargets.students.map(student => student.id),
        groupIds: [],
      };
    }

    const matchedStudents = students.filter(student => normalized.includes(student.name));
    const excludeMatch = normalized.match(/(?:除了|除)(.+?)(?:以外|外)/);
    const excludeNames = excludeMatch ? splitSpokenNames(excludeMatch[1]) : [];
    const excludedIds = students
      .filter(student => excludeNames.some(name => student.name.includes(name) || student.surname === name))
      .map(student => student.id);
    const isClassWide = normalized.includes(currentClass) || normalized.includes('全班') || normalized.includes('其余学生') || normalized.includes('其他学生') || normalized.includes('全体学生');

    if (matchedStudents.length && !excludeMatch) {
      return { names: matchedStudents.map(student => student.name), studentIds: matchedStudents.map(student => student.id), groupIds: [] };
    }

    if (isClassWide) {
      const targets = students.filter(student => !excludedIds.includes(student.id));
      return { names: targets.map(student => student.name), studentIds: targets.map(student => student.id), groupIds: [] };
    }

    if (matchedStudents.length > 0) {
      return { names: matchedStudents.map(student => student.name), studentIds: matchedStudents.map(student => student.id), groupIds: [] };
    }

    const spokenNameMatch = normalized.match(/^(.+?)(?:上课|课堂|表现|积极|都|均|一起|的时候)/);
    const spokenNames = spokenNameMatch ? splitSpokenNames(spokenNameMatch[1]) : [];
    if (spokenNames.length > 0 && spokenNames.length <= 6) return { names: spokenNames, studentIds: [], groupIds: [] };

    return { names: [], studentIds: [], groupIds: [] };
  };

  const handleVoiceEvaluation = (text: string) => {
    const label = text.trim().replace(/[，。,.\s]+$/g, '');
    if (!label) {
      setToastMsg('没有识别到有效点评内容，请再试一次');
      setTimeout(() => setToastMsg(null), 3000);
      return;
    }

    const targets = inferVoiceTargets(label);
    if (targets.names.length === 0) {
      setToastMsg('AI 未识别到明确评价对象，请说出学生姓名、学号、小组名或班级范围');
      setTimeout(() => setToastMsg(null), 3000);
      return;
    }

    const option = inferVoiceOption(label);
    const scoreChange = option.type === 'positive' ? 1 : -1;
    const voiceRecord = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `voice-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      studentIds: targets.studentIds,
      studentNames: targets.names,
      optionLabel: option.label,
      type: option.type,
      time: formatRecordTime(),
      source: 'voice' as const,
      recordedAt: new Date().toISOString(),
      originalInput: label,
      aiScorePath: '智育-课堂表现-积极参与',
      aiScoreValue: scoreChange > 0 ? `+${scoreChange}` : String(scoreChange),
      scoreChange,
      groupIds: targets.groupIds,
    };
    syncPetEvaluation(voiceRecord);
    setEvalRecords(prev => [voiceRecord, ...prev].slice(0, 15));
    updateStudentPerformance(targets.studentIds, scoreChange);
    updateGroupPerformance(targets.groupIds ?? [], scoreChange, voiceRecord.recordedAt);

    if (option.type === 'positive') {
      fireCelebration();
    } else if (targets.studentIds.length === 1) {
      fireRaindropHint(targets.studentIds[0]);
    } else {
      setIsGlobalRaining(true);
      const audio = audioRefs.current['rain'];
      if (audio) { audio.currentTime = 0; audio.play().catch(() => { }); }
      setTimeout(() => setIsGlobalRaining(false), 1800);
    }

    const targetText = targets.names.length > 3 ? `${targets.names.slice(0, 3).join('、')}等${targets.names.length}人` : targets.names.join('、');
    setToastMsg(`AI 已识别：${targetText}｜${option.label}`);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const stopVoiceLevelMeter = () => {
    if (voiceLevelFrameRef.current !== null) {
      window.cancelAnimationFrame(voiceLevelFrameRef.current);
      voiceLevelFrameRef.current = null;
    }
    voiceStreamRef.current?.getTracks().forEach(track => track.stop());
    voiceStreamRef.current = null;
    voiceAudioContextRef.current?.close().catch(() => { });
    voiceAudioContextRef.current = null;
    setVoiceLevel(0);
  };

  const startVoiceLevelMeter = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    voiceStreamRef.current = stream;
    const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextCtor) return;

    const audioContext = new AudioContextCtor();
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    const source = audioContext.createMediaStreamSource(stream);
    const data = new Uint8Array(analyser.fftSize);
    source.connect(analyser);
    voiceAudioContextRef.current = audioContext;

    const updateLevel = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let index = 0; index < data.length; index += 1) {
        const normalized = (data[index] - 128) / 128;
        sum += normalized * normalized;
      }
      const rms = Math.sqrt(sum / data.length);
      setVoiceLevel(Math.min(1, rms * 5));
      voiceLevelFrameRef.current = window.requestAnimationFrame(updateLevel);
    };

    updateLevel();
  };

  const stopVoiceCapture = (submitCurrent = false) => {
    if (submitCurrent && voiceTranscriptRef.current.trim() && !voiceFinalizedRef.current) {
      voiceFinalizedRef.current = true;
      handleVoiceEvaluation(voiceTranscriptRef.current);
    }
    if (speechRecognitionRef.current) {
      speechRecognitionRef.current.stop();
    }
    voiceListeningRef.current = false;
    stopVoiceLevelMeter();
    setIsVoiceListening(false);
  };

  const startVoiceCapture = async () => {
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      setToastMsg('当前浏览器不支持语音识别，请使用最新版 Chrome 浏览器访问本地地址');
      setTimeout(() => setToastMsg(null), 3000);
      return;
    }

    voiceFinalizedRef.current = false;
    voiceTranscriptRef.current = '';
    setVoiceTranscript('');

    try {
      await startVoiceLevelMeter();
    } catch (error) {
      stopVoiceLevelMeter();
      console.warn('麦克风权限获取失败', error);
      setToastMsg(getMicrophoneErrorMessage(error));
      setTimeout(() => setToastMsg(null), 3000);
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = 'zh-CN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      voiceListeningRef.current = true;
      setIsVoiceListening(true);
    };
    recognition.onresult = (event: any) => {
      let nextTranscript = '';
      for (let index = 0; index < event.results.length; index += 1) {
        nextTranscript += event.results[index][0]?.transcript || '';
      }
      voiceTranscriptRef.current = nextTranscript.trim();
      setVoiceTranscript(nextTranscript.trim());
    };
    recognition.onerror = (event: any) => {
      voiceListeningRef.current = false;
      stopVoiceLevelMeter();
      setIsVoiceListening(false);
      console.warn('语音识别失败', event);
      setToastMsg('语音识别未成功，请检查浏览器麦克风权限后重试');
      setTimeout(() => setToastMsg(null), 3000);
    };
    recognition.onend = () => {
      if (voiceListeningRef.current) {
        try {
          recognition.start();
          return;
        } catch {
          voiceListeningRef.current = false;
        }
      }
      stopVoiceLevelMeter();
      setIsVoiceListening(false);
    };

    speechRecognitionRef.current = recognition;
    recognition.start();
  };

  const toggleVoiceCapture = () => {
    if (isVoiceListening) stopVoiceCapture(true);
    else startVoiceCapture();
  };

  useEffect(() => {
    if ((evaluationModalOpen || groupDrawerMode || randomModalOpen || classHonorOpen) && isVoiceListening) {
      stopVoiceCapture(false);
    }
  }, [evaluationModalOpen, groupDrawerMode, randomModalOpen, classHonorOpen, isVoiceListening]);

  const handleCloseEvaluation = () => {
    stopVoiceCapture(false);
    setVoiceTranscript('');
    setEvaluationModalOpen(false);
    setIsManagerMode(false);
    setEvalStudent(null);
    setEvalGroup(null);
    setNewCategoryName(null);
    setEditingId(null);
    if (isMultiSelect) {
      setIsMultiSelect(false);
      setSelectedIds([]);
    }
  };

  const handleCardClick = (student: StudentData) => {
    if (isMultiSelect) setSelectedIds(p => p.includes(student.id) ? p.filter(i => i !== student.id) : [...p, student.id]);
    else { setEvalGroup(null); setEvalStudent(student); setEvaluationModalOpen(true); setEvalTab('positive'); setIsManagerMode(false); }
  };

  const handleGroupCardClick = (group: GroupData) => {
    if (isMultiSelect) setSelectedIds(p => p.includes(group.id) ? p.filter(i => i !== group.id) : [...p, group.id]);
    else openGroupDetail(group);
  };

  const evaluateGroup = (group: GroupData) => {
    closeGroupDrawer();
    setEvalStudent(null);
    setEvalGroup(group);
    setEvaluationModalOpen(true);
    setEvalTab('positive');
    setIsManagerMode(false);
  };

  const handleSidebarClose = () => {
    setIsSidebarOpen(false);
    resetFilters();
  };

  const clearRandomRollTimer = () => {
    if (randomRollTimerRef.current !== null) {
      window.clearTimeout(randomRollTimerRef.current);
      randomRollTimerRef.current = null;
    }
  };

  const closeRandomModal = ({ preserveSelection = false }: { preserveSelection?: boolean } = {}) => {
    clearRandomRollTimer();
    setIsRolling(false);
    setRandomModalOpen(false);
    setRandomCount(1);
    setIsRandomPickerOpen(false);
    if (!preserveSelection) {
      setIsMultiSelect(false);
      setSelectedIds([]);
    }
  };

  const handleRandomCall = (count = 1) => {
    const pool = randomPool;
    const safeCount = Math.min(count, maxRandomSelectableCount);

    if (safeCount === 0) {
      setToastMsg(`当前没有可点名的${viewMode === 'student' ? '学生' : '小组'}。`);
      setTimeout(() => setToastMsg(null), 3000);
      return;
    }

    clearRandomRollTimer();
    setRandomModalOpen(true);
    setIsRolling(true);
    setRollingIndices([...Array(safeCount).keys()]);
    setRandomCount(safeCount);
    setIsRandomPickerOpen(false);
    
    const initialShuffled = shuffleItems(pool).slice(0, safeCount);
    if (viewMode === 'student') setRandomStudents(initialShuffled as StudentData[]);
    else setRandomGroups(initialShuffled as GroupData[]);
    
    setRandomTick(0);

    let step = 0;
    const baseSteps = 12; 
    const stagger = 6;    
    const totalSteps = baseSteps + (safeCount - 1) * stagger;

    const roll = () => {
      step++;
      setRandomTick(prev => prev + 1);

      if (viewMode === 'student') {
        setRandomStudents(prev => {
          const { next, currentRollingIndices } = buildRollingResults(
            prev,
            pool as StudentData[],
            safeCount,
            step,
            baseSteps,
            stagger
          );
          setRollingIndices(currentRollingIndices);
          return next;
        });
      } else {
        setRandomGroups(prev => {
          const { next, currentRollingIndices } = buildRollingResults(
            prev,
            pool as GroupData[],
            safeCount,
            step,
            baseSteps,
            stagger
          );
          setRollingIndices(currentRollingIndices);
          return next;
        });
      }

      if (step >= totalSteps) {
        clearRandomRollTimer();
        setIsRolling(false);
        setRollingIndices([]);
        const audio = audioRefs.current['finish'];
        if (audio) { audio.currentTime = 0; audio.play().catch(() => { }); }
        
        // 确保使用最新的随机结果进行多选
        setIsMultiSelect(true);
        if (viewMode === 'student') {
          setRandomStudents(final => {
            setSelectedIds(final.map(s => s.id));
            return final;
          });
        } else {
          setRandomGroups(final => {
            setSelectedIds(final.map(g => g.id));
            return final;
          });
        }
        return;
      }

      const delay = 60 + Math.min(step * 4, 150);
      randomRollTimerRef.current = window.setTimeout(roll, delay);
    };
    
    randomRollTimerRef.current = window.setTimeout(roll, 100);
  };

  const currentRandomIds = viewMode === 'student' ? randomStudents.map(student => student.id) : randomGroups.map(group => group.id);
  const hasRandomResults = currentRandomIds.length > 0;
  const allRandomSelected = hasRandomResults && currentRandomIds.every(id => selectedIds.includes(id));
  const selectedRandomCount = currentRandomIds.filter(id => selectedIds.includes(id)).length;
  const shell = classroomDisplay.shell;
  // 主页面筛选与底部操作始终采用“小”档，内容和弹窗继续跟随展示档位。
  const pageControls = CLASSROOM_PAGE_CONTROLS;
  const deckWidth = viewMode === 'student' && fixedStudentDeckWidth > 0 ? fixedStudentDeckWidth : '100%';
  const sidebarTiming = { transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)' } as const;

  const classSwitcher = (
    <div className="relative">
      <button
        onClick={() => setIsClassMenuOpen(!isClassMenuOpen)}
        className={`classroom-control flex items-center justify-between gap-3 border border-slate-200 bg-white px-4 text-slate-700 shadow-sm transition-all active:scale-95 ${
          isClassMenuOpen ? 'border-blue-300 bg-blue-50 text-blue-700' : 'hover:border-blue-300 hover:text-blue-600'
        }`}
        style={{ height: pageControls.shell.classSwitcherHeight, minWidth: pageControls.shell.classSwitcherMinWidth, maxWidth: pageControls.shell.classSwitcherMinWidth + 40 }}
      >
        <span className="truncate font-black tracking-tight" style={{ fontSize: pageControls.shell.classSwitcherFontSize }}>{currentClass}</span>
        <ChevronDown size={pageControls.shell.viewSwitcherIconSize} className={`shrink-0 text-slate-300 transition-transform ${isClassMenuOpen ? 'rotate-180' : ''}`} />
      </button>
      {isClassMenuOpen && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setIsClassMenuOpen(false)} />
          <div className="classroom-control-panel absolute left-0 z-[70] border border-slate-100 bg-white p-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.15)] animate-in slide-in-from-top-2 duration-200" style={{ top: 'calc(100% + 8px)', width: pageControls.shell.classMenuWidth }}>
            {classNames.map(cls => (
              <button
                key={cls}
                onClick={() => {
                  setCurrentClass(cls);
                  setIsClassMenuOpen(false);
                  setSelectedIds([]);
                  setIsGroupPlanMenuOpen(false);
                  resetFilters();
                }}
                className={`classroom-control flex w-full items-center justify-between px-4 transition-all active:scale-95 ${
                  currentClass === cls ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-50 font-bold'
                }`}
                style={{ minHeight: pageControls.shell.classMenuItemHeight, fontSize: pageControls.shell.classMenuFontSize }}
              >
                <span>{cls}</span>
                {currentClass === cls && <Check size={pageControls.shell.classMenuIconSize} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );

  const fullscreenActionLabel = fullscreen ? '退出全屏' : '全屏';

  const viewModeSwitcher = isClearingGroupScores ? (
    <div aria-hidden="true" style={{ height: pageControls.shell.viewSwitcherHeight + 10 }} />
  ) : (
      <PreviewSegmentTrack
        index={viewMode === 'student' ? 0 : 1}
        count={2}
        indicatorClassName="!bg-blue-600 !shadow-sm"
        role="group"
        aria-label="学生或小组视图"
        className="classroom-segment-track inline-flex border border-slate-200/90 bg-white/90 p-1 shadow-sm backdrop-blur-md">
      <button
        onClick={() => { stopClearingGroupScores(); setViewMode('student'); setSelectedIds([]); setIsMultiSelect(false); setIsGroupPlanMenuOpen(false); }}
        aria-pressed={viewMode === 'student'}
        className={`classroom-segment-option flex items-center gap-2 px-7 font-semibold transition-all ${viewMode === 'student' ? 'text-white' : 'text-slate-500 hover:text-slate-700'}`}
        style={{ height: pageControls.shell.viewSwitcherHeight, fontSize: pageControls.shell.viewSwitcherFontSize }}
      >
        <User size={pageControls.shell.viewSwitcherIconSize} strokeWidth={2.2} />学生
      </button>
      <button
        onClick={() => { stopClearingGroupScores(); setViewMode('group'); setSelectedIds([]); setIsMultiSelect(false); setIsSidebarOpen(false); resetFilters(); }}
        aria-pressed={viewMode === 'group'}
        className={`classroom-segment-option flex items-center gap-2 px-7 font-semibold transition-all ${viewMode === 'group' ? 'text-white' : 'text-slate-500 hover:text-slate-700'}`}
        style={{ height: pageControls.shell.viewSwitcherHeight, fontSize: pageControls.shell.viewSwitcherFontSize }}
      >
        <Users size={pageControls.shell.viewSwitcherIconSize} strokeWidth={2.2} />小组
      </button>
    </PreviewSegmentTrack>
  );

  const modeUtilityControl = (
    isClearingGroupScores ? (
      <div aria-hidden="true" style={{ height: pageControls.toolbar.height }} />
    ) : (
    <div className="flex items-center gap-2">
      {!isSidebarOpen && viewMode === 'student' && (
        <button onClick={() => setIsSidebarOpen(true)} className="classroom-control flex items-center justify-center gap-2 border border-slate-200 bg-white px-5 text-slate-600 shadow-sm hover:text-blue-600 hover:border-blue-300 transition-all active:scale-95" style={{ minWidth: pageControls.toolbar.utilityMinWidth, height: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}>
          <Search size={pageControls.toolbar.iconSize} /><span className="font-semibold tracking-tight">快速定位学生</span>
        </button>
      )}
      {viewMode === 'group' && !isFirstGroupPlan && (
        <div className="relative">
          {isGroupPlanMenuOpen && <div className="fixed inset-0 z-[60]" onClick={() => setIsGroupPlanMenuOpen(false)} />}
          <button
            onClick={() => setIsGroupPlanMenuOpen(open => !open)}
            className="classroom-control px-4 bg-white border border-slate-200 shadow-sm text-slate-700 hover:text-blue-600 hover:border-blue-300 transition-all active:scale-95 flex items-center justify-between gap-3 relative z-[70]"
            style={{ height: pageControls.toolbar.height, minWidth: pageControls.toolbar.groupPlanMinWidth, maxWidth: pageControls.toolbar.groupPlanMinWidth + 120 }}
          >
            <span className="truncate font-semibold" style={{ fontSize: pageControls.toolbar.fontSize }}>{activeGroupPlan?.planName || '选择方案'}</span>
            <ChevronDown size={pageControls.toolbar.iconSize} className={`shrink-0 text-slate-400 transition-transform ${isGroupPlanMenuOpen ? 'rotate-180' : ''}`} />
          </button>
          <div
            className="classroom-control-panel absolute right-0 bg-white shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-slate-100 p-2 z-[70] transition-all duration-300"
            style={{ top: pageControls.toolbar.height + 8, width: pageControls.toolbar.groupPlanMenuWidth, opacity: isGroupPlanMenuOpen ? 1 : 0, transform: isGroupPlanMenuOpen ? 'translateY(0)' : 'translateY(-8px)', pointerEvents: isGroupPlanMenuOpen ? 'auto' : 'none', ...sidebarTiming }}
          >
            {groupPlans.map(plan => {
              const memberCount = new Set(plan.groups.flatMap(group => group.memberIds)).size;
              const isOwned = plan.teacherName === CURRENT_TEACHER_NAME;
              const isCurrent = plan.id === activeGroupPlan?.id;
              return (
                <div key={plan.id} className="classroom-control relative mb-1 last:mb-0">
                  <div className={`classroom-control flex items-center ${isCurrent ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGroupPlanId(plan.id);
                        setIsGroupPlanMenuOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left"
                      style={{ minHeight: pageControls.toolbar.menuButtonSize }}
                    >
                      <span className={`flex shrink-0 items-center justify-center rounded-full border ${isCurrent ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-transparent'}`} style={{ width: Math.max(20, pageControls.toolbar.iconSize + 2), height: Math.max(20, pageControls.toolbar.iconSize + 2) }}>
                        <Check size={pageControls.toolbar.countFontSize} strokeWidth={3} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-slate-700" style={{ fontSize: pageControls.toolbar.fontSize }}>{plan.planName}</span>
                        <span className="mt-1 block truncate font-normal text-slate-400" style={{ fontSize: pageControls.toolbar.groupPlanMetaFontSize }}>{plan.teacherName}创建 · {plan.groups.length}个小组 · {memberCount}人</span>
                      </span>
                    </button>
                    {isOwned && (
                      <button
                        type="button"
                        aria-label={`管理${plan.planName}`}
                        onClick={() => setGroupPlanActionTargetId(current => current === plan.id ? null : plan.id)}
                        className="classroom-control mr-1 flex shrink-0 items-center justify-center text-slate-400 hover:bg-white hover:text-slate-700"
                        style={{ width: pageControls.toolbar.menuButtonSize, height: pageControls.toolbar.menuButtonSize }}
                      >
                        <MoreHorizontal size={Math.max(16, pageControls.toolbar.iconSize - 2)} />
                      </button>
                    )}
                  </div>
                  {groupPlanActionTargetId === plan.id && (
                    <div className="absolute right-2 z-[80] rounded-lg border border-slate-200 bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.16)]" style={{ top: `calc(100% + 4px)`, width: Math.max(pageControls.toolbar.groupPlanActionMenuWidth, pageControls.toolbar.groupPlanActionFontSize * 10 + pageControls.toolbar.groupPlanActionIconSize) }}>
                      <Button
                        type="text"
                        long
                        className="classroom-control classroom-display-action-button !font-medium !text-slate-700 hover:!bg-slate-100"
                        style={{ minHeight: pageControls.toolbar.groupPlanActionItemHeight, fontSize: pageControls.toolbar.groupPlanActionFontSize }}
                        onClick={() => {
                          setRenamePlanTargetId(plan.id);
                          setRenamePlanName(plan.planName);
                          setIsGroupPlanMenuOpen(false);
                        }}
                      >
                        <span className="inline-flex items-center gap-2"><Pencil size={pageControls.toolbar.groupPlanActionIconSize} />重命名</span>
                      </Button>
                      <Button
                        type="text"
                        status="danger"
                        long
                        className="classroom-control classroom-display-action-button !font-medium"
                        style={{ minHeight: pageControls.toolbar.groupPlanActionItemHeight, fontSize: pageControls.toolbar.groupPlanActionFontSize }}
                        onClick={() => {
                          setDeletePlanTargetId(plan.id);
                          setIsGroupPlanMenuOpen(false);
                        }}
                      >
                        <span className="inline-flex items-center gap-2"><Trash2 size={pageControls.toolbar.groupPlanActionIconSize} />删除这套分组方案</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
            <div className="mt-2 border-t border-slate-100 pt-2">
              <Button className="classroom-control !font-medium"
                type="text"
                long
                onClick={openCreateGroupPlan}
              >
                <span className="inline-flex items-center gap-2" style={{ fontSize: pageControls.toolbar.groupPlanActionFontSize }}><Plus size={pageControls.toolbar.groupPlanCreateIconSize} />新建另一套分组</span>
              </Button>
            </div>
          </div>
        </div>
      )}
      {((isSidebarOpen && viewMode === 'student') || (!isSidebarOpen && viewMode !== 'student' && viewMode !== 'group')) && (
        <div className="shrink-0" style={{ minWidth: viewMode === 'group' ? pageControls.toolbar.groupPlanMinWidth : pageControls.toolbar.utilityMinWidth, height: pageControls.toolbar.height }} />
      )}
      <button
        type="button"
        onClick={() => setIsMoreActionsOpen(true)}
        aria-label="更多操作"
        aria-expanded={isMoreActionsOpen}
        title="更多操作"
        className={`classroom-control flex shrink-0 items-center justify-center border bg-white shadow-sm transition-all active:scale-95 ${isMoreActionsOpen ? 'border-blue-300 text-blue-600' : 'border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-600'}`}
        style={{ width: pageControls.toolbar.height, height: pageControls.toolbar.height }}
      >
        <MoreHorizontal size={pageControls.toolbar.iconSize} strokeWidth={2.5} />
      </button>
      {onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={fullscreenActionLabel}
          title={fullscreenActionLabel}
          className="classroom-control flex shrink-0 items-center justify-center border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:border-blue-300 hover:text-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
          style={{ width: pageControls.toolbar.height, height: pageControls.toolbar.height }}
        >
          {fullscreen ? <Minimize aria-hidden="true" size={pageControls.toolbar.iconSize} /> : <Maximize aria-hidden="true" size={pageControls.toolbar.iconSize} />}
        </button>
      )}
    </div>
    )
  );

  const displayModeControl = (
    <div className="flex min-w-0 items-center gap-2 text-slate-500" style={{ fontSize: pageControls.toolbar.fontSize }}>
      <Monitor size={pageControls.toolbar.iconSize} className="shrink-0 text-blue-500" aria-hidden="true" />
      <PreviewSegmentTrack
        index={CLASSROOM_DISPLAY_MODE_OPTIONS.findIndex(option => option.value === classroomDisplayMode)}
        count={CLASSROOM_DISPLAY_MODE_OPTIONS.length}
        gap={4}
        className="classroom-segment-track flex min-w-0 flex-1 items-center gap-1 border border-slate-200 bg-slate-100 p-1"
        style={{ height: pageControls.toolbar.height }}
        role="group"
        aria-label="显示大小"
      >
        {CLASSROOM_DISPLAY_MODE_OPTIONS.map(option => (
          <button
            key={option.value}
            type="button"
            aria-pressed={classroomDisplayMode === option.value}
            onClick={() => setClassroomDisplayMode(option.value)}
            className={`classroom-segment-option min-w-0 flex-1 whitespace-nowrap px-1 font-bold transition-colors ${classroomDisplayMode === option.value ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
            style={{ height: pageControls.toolbar.height - 8, fontSize: pageControls.toolbar.fontSize }}
          >
            {option.label}
          </button>
        ))}
      </PreviewSegmentTrack>
    </div>
  );

  const showPageVoiceButton = !evaluationModalOpen && !groupDrawerMode && !randomModalOpen && !historyOpen && !classHonorOpen;
  return (
    <div className={`${embedded ? 'w-full h-full' : 'fixed inset-0'} classroom-screen-root relative bg-[#f0f3f6] text-slate-800 overflow-hidden flex flex-col`}>
      {isGlobalRaining && (
        <div className="fixed inset-0 z-[110] pointer-events-none overflow-hidden animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-blue-600/5 backdrop-blur-[0.2px]" />
          {[...Array(6)].map((_, i) => (<div key={`b-${i}`} className="absolute w-[1px] bg-blue-300/20 rounded-full animate-raindrop-layered will-change-transform" style={{ left: `${Math.random() * 100}%`, top: '-100px', height: '100px', animationDuration: '0.9s', animationDelay: `${Math.random()}s` }} />))}
          {[...Array(5)].map((_, i) => (<div key={`m-${i}`} className="absolute w-[2px] bg-gradient-to-b from-blue-400/10 via-blue-400/50 to-blue-500/60 rounded-full animate-raindrop-layered shadow-[0_0_6px_rgba(59,130,246,0.2)] will-change-transform" style={{ left: `${Math.random() * 100}%`, top: '-100px', height: '60px', animationDuration: '0.6s', animationDelay: `${Math.random()}s` }} />))}
          {[...Array(4)].map((_, i) => (<div key={`f-${i}`} className="absolute w-[3px] bg-gradient-to-b from-blue-300/40 via-blue-500 to-blue-600 rounded-full animate-raindrop-layered shadow-[0_0_10px_rgba(59,130,246,0.3)] will-change-transform" style={{ left: `${Math.random() * 100}%`, top: '-100px', height: '50px', animationDuration: '0.4s', animationDelay: `${Math.random()}s` }} />))}
        </div>
      )}

      {!embedded && (
        <header className="bg-white border-b border-slate-200 flex items-center justify-between shrink-0 z-50" style={{ height: shell.headerHeight, paddingLeft: shell.horizontalPadding, paddingRight: shell.horizontalPadding }}>
          <div className="flex items-center gap-4 relative">
            <div className="bg-blue-600/5 p-1.5 rounded-lg text-blue-600"><Monitor size={shell.headerIconSize} /></div>
            {classSwitcher}
          </div>
          <div className="flex items-center gap-4" style={{ fontSize: shell.headerFontSize }}>
            <button onClick={onBack} className="classroom-control flex items-center gap-2 bg-[#2563eb] px-4 font-bold text-white shadow-sm hover:bg-[#1d4ed8] active:scale-95 transition-all" style={{ height: shell.classSwitcherHeight, fontSize: shell.headerFontSize }}><ArrowLeft size={shell.headerIconSize} /><span>{backLabel}</span></button>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <span className="text-slate-600 font-medium whitespace-nowrap overflow-hidden text-ellipsis max-w-[280px]">管理员 [成都七中初中附属小学]</span>
            <div className="bg-[#4c8bf5] rounded-full flex items-center justify-center text-white shrink-0" style={{ width: shell.classSwitcherHeight - 8, height: shell.classSwitcherHeight - 8 }}><User size={shell.headerIconSize} strokeWidth={3} /></div>
          </div>
        </header>
      )}

      <div className="flex-1 flex overflow-hidden relative">
        <section className="flex-1 overflow-y-auto px-10 custom-scrollbar flex flex-col items-center scroll-stable" style={{ paddingTop: pageControls.layout.contentTopPadding, paddingBottom: pageControls.layout.contentBottomPadding }}>
          <div className="w-full flex flex-col items-center">
            <div ref={deckContainerRef} className="w-full relative">
              <div className="mx-auto flex max-w-full flex-col" style={{ width: deckWidth }}>
                {embedded && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4" style={{ marginBottom: pageControls.layout.filterBottomGap }}>
                    <div className="flex min-w-0 justify-start">
                      {classSwitcher}
                    </div>
                    <div className="flex justify-center">
                      {viewModeSwitcher}
                    </div>
                    <div className="flex min-w-0 justify-end">
                      {modeUtilityControl}
                    </div>
                  </div>
                )}
                <div
                  className={`${viewMode === 'group' ? 'grid justify-start' : 'grid justify-center'} gap-3 relative`}
                  style={{
                    paddingBottom: viewMode === 'group' && groups.length > 0
                      ? Math.max(pageControls.layout.gridBottomPadding, classroomDisplay.quickActions.dockSize + deckGap)
                      : pageControls.layout.gridBottomPadding,
                    gridTemplateColumns: deckColumns,
                    gap: `${deckGap}px`,
                  } as React.CSSProperties}
                >
                  {!embedded && (
                    <div className="col-span-full relative mb-0" style={{ height: pageControls.layout.standaloneFilterHeight }}>
                      <div className="absolute inset-x-0 top-0 h-full">
                        <div className="absolute left-1/2 top-0 -translate-x-1/2 z-10">
                          {viewModeSwitcher}
                        </div>

                        <div className="absolute right-0 bottom-0 flex justify-end relative">
                          {modeUtilityControl}
                        </div>
                      </div>
                    </div>
                  )}

                  {viewMode === 'student' ? filteredStudents.map(student => {
                    const isFocused = feedbackEffect?.id === student.id && feedbackEffect.type === 'negative';
                    const performance = getStudentPerformance(student);
                    return (
                      <StudentDisplayCard
                        key={student.id}
                        student={student}
                        performance={performance}
                        {...(studentCardView === 'pet' ? { growthScore: getStudentPetGrowthScore(student), petGrowth: getStudentPetGrowth(student), claimed: Boolean(petRoster?.students[student.id]), eggVariant: 'default' as const } : {})}
                        levelNetScore={getStudentLevelScore(student, performance)}
                        displaySettings={studentCardDisplaySettings}
                        layout={classroomDisplay.studentCard}
                        selected={selectedIds.includes(student.id)}
                        isSelectable={isMultiSelect}
                        isFocused={isFocused}
                        onClick={() => handleCardClick(student)}
                      />
                    );
                  }) : groups.length > 0 ? (
                    <>
                      <div className="col-span-full flex items-center justify-between gap-3">
                        {isClearingGroupScores ? (
                          <div style={{ height: Math.max(36, classroomDisplay.toolbar.height - 12) }} aria-hidden="true" />
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <span className="font-semibold" style={{ fontSize: classroomDisplay.toolbar.fontSize }}>共{groups.length}个小组</span>
                            <button
                              type="button"
                              aria-label="分组计分和清零规则"
                              aria-haspopup="dialog"
                              onClick={() => setShowGroupScoringRules(true)}
                              className="inline-flex shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-600 active:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                              style={{ width: Math.max(30, classroomDisplay.toolbar.iconSize + 12), height: Math.max(30, classroomDisplay.toolbar.iconSize + 12) }}
                            >
                              <CircleHelp size={Math.max(16, classroomDisplay.toolbar.iconSize - 2)} strokeWidth={2} />
                            </button>
                          </div>
                        )}
                        <Select
                          aria-label="小组排序"
                          value={groupSort}
                          options={GROUP_SORT_OPTIONS}
                          onChange={setGroupSort}
                          disabled={isMultiSelect || isClearingGroupScores}
                          showSearch={false}
                          autoWidth
                          bordered={false}
                          renderFormat={option => (
                            <span
                              className={`font-semibold ${isMultiSelect || isClearingGroupScores ? 'text-slate-400' : 'text-slate-700'}`}
                              style={{ fontSize: classroomDisplay.toolbar.fontSize }}
                            >
                              {option?.children}
                            </span>
                          )}
                          triggerProps={{
                            autoAlignPopupWidth: false,
                            position: 'br',
                            className: 'classroom-sort-select-popup',
                            style: { '--classroom-sort-font-size': `${classroomDisplay.toolbar.fontSize}px` } as React.CSSProperties,
                          }}
                          style={{
                            '--classroom-sort-font-size': `${classroomDisplay.toolbar.fontSize}px`,
                            '--classroom-sort-height': `${Math.max(36, classroomDisplay.toolbar.height - 12)}px`,
                          } as React.CSSProperties}
                          className="classroom-control classroom-sort-select focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                        />
                      </div>
                      {displayedGroups.map(group => {
                        const groupPerformance = getGroupPerformance(group.id);
                        const hasClearableScore = groupPerformance.netScore !== 0
                          || groupPerformance.praiseCount > 0
                          || groupPerformance.criticismCount > 0;
                        const isClearDisabled = isClearingGroupScores && !hasClearableScore;
                        return (
                          <div key={group.id} className="min-w-0">
                            <GroupCard
                              group={group}
                              memberNames={getGroupMemberNames(group)}
                              performance={groupPerformance}
                              displaySettings={isMultiSelect ? HIDDEN_GROUP_CARD_DISPLAY_STATE : groupCardDisplaySettings}
                              layout={classroomDisplay.groupCard}
                              disabled={isClearDisabled}
                              selected={isClearingGroupScores ? clearGroupIds.includes(group.id) : selectedIds.includes(group.id)}
                              isSelectable={(isClearingGroupScores && hasClearableScore) || isMultiSelect}
                              onClick={() => isClearingGroupScores ? handleToggleClearGroup(group.id) : handleGroupCardClick(group)}
                            />
                          </div>
                        );
                      })}
                      {isActiveGroupPlanOwnedByCurrentTeacher && !isMultiSelect && !isClearingGroupScores && (
                        <div>
                          <button
                            type="button"
                            onClick={startAddGroup}
                            className="classroom-control flex h-auto w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/70 font-semibold text-blue-600 transition hover:border-blue-400 hover:bg-blue-50"
                            style={{ height: classroomDisplay.groupCard.fullHeight, fontSize: classroomDisplay.groupCard.titleFontSize - 3 }}
                          >
                            <UserPlus size={classroomDisplay.groupCard.titleFontSize + 1} />添加小组
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="col-span-full flex justify-center py-24">
                      <div className="w-full max-w-[680px] rounded-lg border border-dashed border-slate-200 bg-white/70 text-center" style={{ padding: `${classroomDisplay.modal.iconSize + 24}px ${classroomDisplay.modal.iconSize + 16}px` }}>
                        <div className="mx-auto flex items-center justify-center rounded-[1.5rem] bg-slate-100 text-slate-300" style={{ width: classroomDisplay.modal.iconSize + 40, height: classroomDisplay.modal.iconSize + 40 }}>
                          <Users size={classroomDisplay.modal.iconSize + 4} strokeWidth={2.2} />
                        </div>
                        <h3 className="mt-5 font-bold text-slate-700" style={{ fontSize: classroomDisplay.modal.titleFontSize }}>还没有分组</h3>
                        {(isFirstGroupPlan || isActiveGroupPlanOwnedByCurrentTeacher) && (
                          <Button type="primary" className="classroom-control mt-5" icon={<Plus size={classroomDisplay.modal.buttonFontSize + 1} />} onClick={isFirstGroupPlan ? openCreateGroupPlan : startAddGroup} style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }}>开始分组</Button>
                        )}
                      </div>
                    </div>
                  )}
                  </div>
                </div>
              </div>
            </div>
          </section>

        <button
          onClick={handleSidebarClose}
          className={`classroom-control-tab absolute top-1/2 z-[90] h-24 w-8 -translate-y-1/2 border border-r-0 border-slate-100 bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.05)] flex items-center justify-center text-slate-200 transition-[transform,opacity,color] duration-500 hover:text-blue-500 ${isSidebarOpen ? 'translate-x-0 opacity-100 pointer-events-auto' : 'translate-x-full opacity-0 pointer-events-none'}`}
          style={{ ...sidebarTiming, right: `${classroomDisplay.filterSidebar.width}px`, willChange: 'transform' }}
        >
          <ChevronRight size={20} />
        </button>

        <div
          className={`relative shrink-0 overflow-hidden transition-[width] duration-500 ${isSidebarOpen ? 'opacity-100' : 'opacity-100'}`}
          style={{ ...sidebarTiming, width: isSidebarOpen ? `${classroomDisplay.filterSidebar.width}px` : '0px' }}
        >
          <aside
            className={`absolute inset-y-0 right-0 bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.01)] flex flex-col overflow-hidden border-l border-slate-100 transition-[transform,opacity] duration-500 ${isSidebarOpen ? 'translate-x-0 opacity-100 pointer-events-auto' : 'translate-x-full opacity-0 pointer-events-none'}`}
            style={{ ...sidebarTiming, width: classroomDisplay.filterSidebar.width, willChange: 'transform' }}
          >
            <div className="flex-1 overflow-y-auto pt-10 pb-10 custom-scrollbar shrink-0" style={{ width: classroomDisplay.filterSidebar.width, paddingLeft: classroomDisplay.filterSidebar.gap, paddingRight: classroomDisplay.filterSidebar.gap }}>
              <div className="flex flex-col items-center" style={{ gap: classroomDisplay.filterSidebar.gap }}>
                <div className="flex gap-4">
                  <button onClick={() => setFilterGender('all')} className={`classroom-control flex items-center justify-center font-bold transition-all ${filterGender === 'all' ? 'bg-[#4c8bf5] text-white shadow-lg' : 'bg-slate-50 text-slate-400 border border-slate-100 hover:border-blue-400'}`} style={{ width: classroomDisplay.filterSidebar.controlHeight + 40, height: classroomDisplay.filterSidebar.controlHeight, fontSize: classroomDisplay.filterSidebar.titleFontSize }}>全部</button>
                  <button onClick={() => setFilterGender(filterGender === 'male' ? 'all' : 'male')} className={`rounded-full flex items-center justify-center transition-all ${filterGender === 'male' ? 'bg-blue-600 text-white shadow-lg' : 'bg-white text-blue-500 border border-blue-50 hover:border-blue-200'}`} style={{ width: classroomDisplay.filterSidebar.controlHeight, height: classroomDisplay.filterSidebar.controlHeight }}><Mars size={classroomDisplay.filterSidebar.iconSize} strokeWidth={3} /></button>
                  <button onClick={() => setFilterGender(filterGender === 'female' ? 'all' : 'female')} className={`rounded-full flex items-center justify-center transition-all ${filterGender === 'female' ? 'bg-pink-600 text-white shadow-lg' : 'bg-white text-pink-500 border border-pink-50 hover:border-pink-200'}`} style={{ width: classroomDisplay.filterSidebar.controlHeight, height: classroomDisplay.filterSidebar.controlHeight }}><Venus size={classroomDisplay.filterSidebar.iconSize} strokeWidth={3} /></button>
                </div>
                <div className="w-full h-px bg-slate-100" />
                <div className="flex flex-col w-full px-2" style={{ gap: classroomDisplay.filterSidebar.gap }}>
                  {groupedSurnameIndexes.map(item => (
                    <div key={item.initial} className="flex items-start gap-4">
                      <button onClick={() => { if (filterType === 'initial' && filterValue === item.initial) { setFilterType('none'); setFilterValue(null); } else { setFilterType('initial'); setFilterValue(item.initial); } }} className={`classroom-control flex items-center justify-center font-bold border transition-all shrink-0 ${filterType === 'initial' && filterValue === item.initial ? 'bg-[#4c8bf5] border-blue-500 text-white' : 'bg-[#eef8ff] text-blue-600 border-transparent hover:border-blue-500'}`} style={{ width: classroomDisplay.filterSidebar.controlHeight, height: classroomDisplay.filterSidebar.controlHeight, fontSize: classroomDisplay.filterSidebar.titleFontSize }}>{item.initial}</button>
                      <div className="flex flex-wrap gap-3">{item.surnames.map(sur => (
                        <button key={sur} onClick={() => { if (filterType === 'surname' && filterValue === sur) { setFilterType('none'); setFilterValue(null); } else { setFilterType('surname'); setFilterValue(sur); } }} className={`classroom-control flex items-center justify-center font-bold border transition-all ${filterType === 'surname' && filterValue === sur ? 'bg-blue-600 border-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-500'}`} style={{ width: classroomDisplay.filterSidebar.controlHeight, height: classroomDisplay.filterSidebar.controlHeight, fontSize: classroomDisplay.filterSidebar.titleFontSize }}>{sur}</button>
                      ))}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>

        <div className={`fixed inset-0 z-[100] bg-slate-900/10 backdrop-blur-sm transition-opacity duration-300 ${historyOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} onClick={() => setHistoryOpen(false)} />
        <aside
          className={`fixed right-0 top-0 bottom-0 bg-white shadow-[-20px_0_50px_rgba(0,0,0,0.1)] z-[101] flex flex-col border-l border-slate-100 transition-transform duration-500 ${historyOpen ? 'translate-x-0' : 'translate-x-full'}`}
          style={{ ...sidebarTiming, width: classroomDisplay.historySidebar.width }}
        >
          <div className="px-6 py-6 flex flex-col gap-1 border-b border-slate-50 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="bg-blue-600/5 rounded-xl flex items-center justify-center text-blue-600" style={{ width: classroomDisplay.historySidebar.controlHeight, height: classroomDisplay.historySidebar.controlHeight }}><History size={classroomDisplay.historySidebar.iconSize} strokeWidth={2.5} /></div>
                <h3 className="font-black text-slate-900 tracking-normal" style={{ fontSize: classroomDisplay.historySidebar.titleFontSize }}>点评记录</h3>
              </div>
              <button onClick={() => setHistoryOpen(false)} className="classroom-control flex items-center justify-center hover:bg-slate-50 text-slate-400 transition-all" style={{ width: classroomDisplay.historySidebar.controlHeight, height: classroomDisplay.historySidebar.controlHeight }}><X size={classroomDisplay.historySidebar.iconSize + 2} /></button>
            </div>
            <p className="mt-1 px-0.5 font-semibold leading-relaxed text-slate-600" style={{ fontSize: classroomDisplay.historySidebar.metaFontSize }}>最近 15 条，展示原始录入与 AI 分析结果。</p>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3 bg-slate-50/40" style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>
            {evalRecords.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-slate-500">
                <div className="rounded-3xl bg-slate-50 flex items-center justify-center" style={{ width: classroomDisplay.historySidebar.controlHeight + 28, height: classroomDisplay.historySidebar.controlHeight + 28 }}><History size={classroomDisplay.historySidebar.iconSize + 14} strokeWidth={1.5} /></div>
                <span className="font-bold" style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>暂无点评记录</span>
              </div>
            ) : (
              evalRecords.map((record, idx) => {
                const visibleNames = record.studentNames.slice(0, 4);
                const hiddenNameCount = Math.max(0, record.studentNames.length - visibleNames.length);
                return (
                  <div key={record.id} className="group animate-in rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_4px_12px_rgba(0,0,0,0.02)] transition-all duration-300 fade-in slide-in-from-bottom-1 hover:border-blue-400" style={{ animationDelay: `${idx * 32}ms` }}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`shrink-0 rounded-lg px-2 py-1 font-bold ${record.source === 'voice' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}`} style={{ fontSize: classroomDisplay.historySidebar.metaFontSize }}>{record.source === 'voice' ? '语音录入' : '点选录入'}</span>
                        <span className="truncate font-mono font-semibold tracking-normal text-slate-500" style={{ fontSize: classroomDisplay.historySidebar.metaFontSize }}>{record.time}</span>
                      </div>
                        <button
                        onClick={() => {
                          setEvalRecords(prev => prev.filter(r => r.id !== record.id));
                          syncPetEvaluation(record, true);
                          updateStudentPerformance(record.studentIds, record.scoreChange, 'revert');
                          updateGroupPerformance(record.groupIds ?? [], record.scoreChange, record.recordedAt, 'revert');
                          setToastMsg(`已撤销点评「${record.optionLabel}」`);
                          setTimeout(() => setToastMsg(null), 3000);
                        }}
                        className="classroom-control shrink-0 border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-600 transition-all hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-95"
                        style={{ minHeight: classroomDisplay.historySidebar.controlHeight, fontSize: classroomDisplay.historySidebar.metaFontSize }}
                      >
                        撤销
                      </button>
                    </div>

                      <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2">
                        <div className="font-bold tracking-normal text-slate-600" style={{ fontSize: classroomDisplay.historySidebar.metaFontSize - 1 }}>原始录入</div>
                        <p className="mt-1 line-clamp-2 font-bold leading-snug text-slate-900" style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>{record.originalInput}</p>
                      </div>

                      <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold tracking-normal text-blue-700" style={{ fontSize: classroomDisplay.historySidebar.metaFontSize - 1 }}>AI 分析</div>
                          <span className={`rounded-md px-1.5 py-0.5 font-bold ${record.type === 'positive' ? 'bg-green-100 text-green-700' : 'bg-rose-100 text-rose-700'}`} style={{ fontSize: classroomDisplay.historySidebar.metaFontSize - 1 }}>{record.type === 'positive' ? '表扬' : '待改进'}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="mr-0.5 font-bold text-slate-600" style={{ fontSize: classroomDisplay.historySidebar.metaFontSize }}>对象</span>
                        {visibleNames.map(name => (
                          <span key={name} className="rounded-full border border-blue-200 bg-white px-2 py-0.5 font-bold text-blue-700" style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>{name}</span>
                        ))}
                        {hiddenNameCount > 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 font-bold text-blue-700" style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>等{record.studentNames.length}人</span>}
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-white px-2.5 py-1.5 border border-blue-100">
                        <span className="truncate font-bold text-slate-900" style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>详细分数：{record.aiScorePath}</span>
                        <span className={`shrink-0 rounded-md px-2 py-0.5 font-black ${record.aiScoreValue.startsWith('+') ? 'bg-green-100 text-green-700' : 'bg-rose-100 text-rose-700'}`} style={{ fontSize: classroomDisplay.historySidebar.bodyFontSize }}>{record.aiScoreValue}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <Drawer
        className="classroom-drawer"
        width={groupDrawerWidth}
        zIndex={10010}
        bodyStyle={{ padding: 0 }}
        visible={isMoreActionsOpen}
        title="更多操作"
        onCancel={() => setIsMoreActionsOpen(false)}
        footer={null}
        unmountOnExit
      >
        <GroupDrawerBody layout={classroomDisplay}>
          <div aria-label="课堂大屏更多操作">
            <section>
              <div className="mb-3 flex items-center gap-2 font-semibold text-slate-500" style={{ fontSize: classroomDisplay.moreActions.sectionTitleFontSize }}>
                <Eye size={classroomDisplay.moreActions.iconSize} /> {viewMode === 'group' ? '小组卡片展示' : '学生卡片展示'}
              </div>
              {viewMode === 'student' && canPreviewPets && (
                <div className="mb-5 border-x border-transparent px-4">
                  <PreviewSegmentTrack count={2} index={studentCardView === 'student-info' ? 0 : 1} className="classroom-segment-track grid grid-cols-2 bg-slate-200/70 p-1" role="group" aria-label="学生卡片展示内容">
                    {[
                      { value: 'student-info' as const, label: '学生' },
                      { value: 'pet' as const, label: '宠物' },
                    ].map(item => (
                      <button
                        key={item.value}
                        type="button"
                        aria-pressed={studentCardView === item.value}
                        onClick={() => setStudentCardView(item.value)}
                        className={`classroom-segment-option whitespace-nowrap px-3 font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${studentCardView === item.value ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                        style={{ height: classroomDisplay.modal.buttonHeight - 8, fontSize: classroomDisplay.moreActions.bodyFontSize }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </PreviewSegmentTrack>
                </div>
              )}
              {viewMode === 'group' ? (
                <div className="divide-y divide-slate-200/60 rounded-xl border border-slate-200/70 bg-slate-50/50 px-4" role="group" aria-label="小组卡片展示设置">
                  {([
                    ['showNetScore', '显示总分'],
                    ['showPraise', '显示表扬'],
                    ['showCriticism', '显示待改进'],
                  ] as const).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-4" style={{ minHeight: classroomDisplay.moreActions.rowHeight }}>
                      <span className="font-medium text-slate-700" style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }}>{label}</span>
                      <Switch aria-label={label} checked={groupCardDisplaySettings[key]} onChange={checked => updateGroupCardDisplaySettings({ [key]: checked })} />
                    </div>
                  ))}
                </div>
              ) : studentCardView === 'student-info' && <div className="space-y-5">
                <div className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50/60 px-4">
                  <div className="flex items-center justify-between gap-4" style={{ minHeight: classroomDisplay.moreActions.rowHeight }}>
                    <span className="font-bold text-slate-700" style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }}>显示总分</span>
                    <Switch
                      checked={studentCardDisplaySettings.showLevel}
                      onChange={showLevel => updateStudentCardDisplaySettings({
                        showLevel,
                        levelForm: showLevel ? selectedStudentLevelForm : savedStudentCardDisplaySettings.levelForm,
                      })}
                      aria-label="显示学生总分"
                    />
                  </div>
                  {studentCardDisplaySettings.showLevel && (
                    <div className="border-t border-slate-200/70 pb-4 pt-3">
                      <div className="mb-2 font-bold text-slate-500" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}>显示方式</div>
                      <PreviewSegmentTrack count={studentScoreOptions.length} index={studentScoreOptions.findIndex(item => item.value === selectedStudentLevelForm)} className={`classroom-segment-track grid bg-slate-200/70 p-1 ${showUnreleasedStudentCardDisplay ? 'grid-cols-3' : 'grid-cols-2'}`} role="group" aria-label="显示方式">
                        {studentScoreOptions.map(item => (
                          <button
                            key={item.value}
                            type="button"
                            aria-pressed={selectedStudentLevelForm === item.value}
                            onClick={() => updateStudentCardDisplaySettings({ levelForm: item.value })}
                            className={`classroom-segment-option whitespace-nowrap px-2 font-bold transition-colors ${selectedStudentLevelForm === item.value ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                            style={{ height: classroomDisplay.modal.buttonHeight - 8, fontSize: classroomDisplay.moreActions.bodyFontSize }}
                          >
                            {item.label}
                          </button>
                        ))}
                      </PreviewSegmentTrack>
                    </div>
                  )}
                </div>
                <div className="divide-y divide-slate-200/70 rounded-lg border border-slate-100 bg-slate-50/60 px-4">
                  {([
                    ['showFullStudentNo', '显示完整学号'],
                    ['showGender', '显示性别'],
                  ] as const).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between gap-4" style={{ minHeight: classroomDisplay.moreActions.rowHeight }}>
                      <span className="font-bold text-slate-700" style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }}>{label}</span>
                      <Switch aria-label={label} checked={studentCardDisplaySettings[key]} onChange={checked => updateStudentCardDisplaySettings({ [key]: checked })} />
                    </div>
                  ))}
                </div>
                {showUnreleasedStudentCardDisplay && <div className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50/60 px-4">
                  <div className="flex items-center justify-between gap-4" style={{ minHeight: classroomDisplay.moreActions.rowHeight }}>
                    <span className="font-bold text-slate-700" style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }}>显示表扬/待改进</span>
                    <Switch
                      checked={studentCardDisplaySettings.showEvaluation}
                      onChange={showEvaluation => updateStudentCardDisplaySettings({ showEvaluation })}
                      aria-label="显示学生表扬/待改进"
                    />
                  </div>
                  {studentCardDisplaySettings.showEvaluation && (
                    <div className="border-t border-slate-200/70 pb-4 pt-3">
                      <div className="mb-2 font-bold text-slate-500" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}>显示内容</div>
                      <PreviewSegmentTrack count={3} index={studentCardContentMode === 'all' ? 0 : studentCardContentMode === 'praise' ? 1 : 2} className="classroom-segment-track grid grid-cols-3 bg-slate-200/70 p-1" role="group" aria-label="表扬/待改进显示内容">
                        {[
                          { value: 'all' as const, label: '全部' },
                          { value: 'praise' as const, label: '表扬' },
                          { value: 'criticism' as const, label: '待改进' },
                        ].map(item => (
                          <button
                            key={item.value}
                            type="button"
                            aria-pressed={studentCardContentMode === item.value}
                            onClick={() => updateStudentCardDisplaySettings({
                              showPraise: item.value === 'all' || item.value === 'praise',
                              showCriticism: item.value === 'all' || item.value === 'criticism',
                            })}
                            className={`classroom-segment-option px-3 font-bold transition-colors ${studentCardContentMode === item.value ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                            style={{ height: classroomDisplay.modal.buttonHeight - 8, fontSize: classroomDisplay.moreActions.bodyFontSize }}
                          >
                            {item.label}
                          </button>
                        ))}
                      </PreviewSegmentTrack>
                    </div>
                  )}
                </div>}
              </div>}
              {viewMode === 'group' && groups.length > 0 && (
                <div className="mt-5">
                  <button
                    type="button"
                    className="classroom-control flex w-full items-center gap-3 rounded-xl border border-slate-200/70 bg-white px-4 text-left font-medium text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50/70 active:bg-rose-100/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                    style={{ minHeight: classroomDisplay.moreActions.rowHeight, fontSize: classroomDisplay.moreActions.bodyFontSize }}
                    onClick={() => {
                      setIsMoreActionsOpen(false);
                      setClearGroupIds([]);
                      setIsMultiSelect(false);
                      setSelectedIds([]);
                      if (!clearableGroupIds.length) {
                        setToastMsg('当前分组暂无可清空的小组积分');
                        setTimeout(() => setToastMsg(null), 3000);
                        return;
                      }
                      setIsClearingGroupScores(true);
                    }}
                  >
                    <Trash2 size={classroomDisplay.moreActions.iconSize} className="shrink-0" />
                    <span>清空小组积分</span>
                  </button>
                </div>
              )}
            </section>
          </div>
        </GroupDrawerBody>
      </Drawer>

      <Modal className="classroom-modal" visible={showGroupScoringRules} title="分组计分和清零规则" wrapStyle={{ zIndex: 10020 }} maskStyle={{ zIndex: 10020 }} footer={null} onCancel={() => setShowGroupScoringRules(false)} style={{ width: formModalWidth }} unmountOnExit>
        <ol className="list-inside list-decimal space-y-2.5 leading-6 text-slate-600" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}>
          {GROUP_SCORING_RULES.map(rule => <li key={rule}>{rule}</li>)}
        </ol>
      </Modal>

      <Modal
        className="classroom-modal"
        visible={showClearScoreConfirm}
        wrapStyle={{ zIndex: 10020 }}
        maskStyle={{ zIndex: 10020 }}
        title="清空所选小组积分？"
        okText="确认清空"
        cancelText="取消"
        okButtonProps={{ disabled: !clearGroupIds.length, status: 'danger', className: 'classroom-control', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        cancelButtonProps={{ className: 'classroom-control', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        onCancel={() => setShowClearScoreConfirm(false)}
        onOk={() => {
          updateGrouping(current => clearClassGroupScores(current, clearGroupIds));
          stopClearingGroupScores();
          setToastMsg('已清空所选小组积分');
          setTimeout(() => setToastMsg(null), 3000);
        }}
        style={{ width: formModalWidth }}
        unmountOnExit
      >
        <p className="leading-6 text-slate-600" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}>将所选 {clearGroupIds.length} 个小组的积分清零，学生个人积分保持原值。</p>
      </Modal>

      <Modal visible={petClaimOpen && canPreviewPets && petSettings.claimMethod === 'teacher'} title="在本班开启AI宠物" okText="领取初始蛋" cancelText="暂不使用" onCancel={() => setPetClaimOpen(false)} onOk={confirmClassPetClaim} style={{ width: formModalWidth }} unmountOnExit>
        <p className="leading-relaxed text-slate-600" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}>学校已开启AI宠物。AI将结合每位学生的画像、评价记录等信息，生成专属宠物。领取后，本班所有学生将获得初始蛋；从领取时起，新增评价将影响宠物的成长与进化。是否在本班使用？</p>
        {petClaimError && <p role="alert" className="mt-3 text-rose-700">{petClaimError}</p>}
      </Modal>
      <Modal
        className="classroom-modal"
        title={<span style={{ fontSize: classroomDisplay.modal.titleFontSize }}>{isFirstGroupPlan ? '开始分组' : '新建另一套分组'}</span>}
        visible={createPlanModalOpen}
        onCancel={() => setCreatePlanModalOpen(false)}
        onOk={startCreatePlanMembers}
        okText="选择学生"
        cancelText="取消"
        okButtonProps={{ className: 'classroom-control', disabled: (!isFirstGroupPlan && !newPlanName.trim()) || !newPlanFirstGroupName.trim(), style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        cancelButtonProps={{ className: 'classroom-control', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        style={{ width: formModalWidth }}
        unmountOnExit
      >
        <div className="space-y-4 py-1">
          {!isFirstGroupPlan && (
            <label className="block">
              <span className="mb-2 block font-medium text-slate-600" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>分组方案名称</span>
              <Input value={newPlanName} onChange={setNewPlanName} maxLength={20} placeholder="例如：数学分组" className="classroom-display-input" style={classroomDisplayInputStyle} />
            </label>
          )}
          <label className="block">
            <span className="mb-2 block font-medium text-slate-600" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>{isFirstGroupPlan ? '小组名称' : '第一个小组名称'}</span>
            <Input value={newPlanFirstGroupName} onChange={setNewPlanFirstGroupName} maxLength={20} placeholder={isFirstGroupPlan ? '例如：语文1组' : '例如：数学1组'} className="classroom-display-input" style={classroomDisplayInputStyle} />
          </label>
        </div>
      </Modal>

      <Modal
        className="classroom-modal"
        title={<span style={{ fontSize: classroomDisplay.modal.titleFontSize }}>重命名分组方案</span>}
        visible={Boolean(renamePlanTargetId)}
        onCancel={() => setRenamePlanTargetId(null)}
        onOk={confirmRenamePlan}
        okText="保存"
        cancelText="取消"
        okButtonProps={{ className: 'classroom-control', disabled: !renamePlanName.trim(), style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        cancelButtonProps={{ className: 'classroom-control', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        style={{ width: formModalWidth }}
        unmountOnExit
      >
        <label className="block py-1">
          <span className="mb-2 block font-medium text-slate-600" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>方案名称</span>
          <Input value={renamePlanName} onChange={setRenamePlanName} maxLength={20} className="classroom-display-input" style={classroomDisplayInputStyle} />
        </label>
      </Modal>

      <Modal
        className="classroom-modal"
        title={<span style={{ fontSize: classroomDisplay.modal.titleFontSize }}>{`删除“${groupPlans.find(plan => plan.id === deletePlanTargetId)?.planName || ''}”？`}</span>}
        visible={Boolean(deletePlanTargetId)}
        onCancel={() => setDeletePlanTargetId(null)}
        onOk={confirmDeletePlan}
        okText="确认删除"
        cancelText="取消"
        okButtonProps={{ className: 'classroom-control', status: 'danger', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        cancelButtonProps={{ className: 'classroom-control', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        style={{ width: formModalWidth }}
        unmountOnExit
      >
        <p className="leading-6 text-slate-600" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}>其中的小组将一起删除，学生信息和评价记录不会受到影响。</p>
      </Modal>

      <Modal
        className="classroom-modal"
        title={<span style={{ fontSize: classroomDisplay.modal.titleFontSize }}>{`解散“${groups.find(group => group.id === dissolveGroupTargetId)?.name || ''}”？`}</span>}
        visible={Boolean(dissolveGroupTargetId)}
        wrapStyle={{ zIndex: 10020 }}
        maskStyle={{ zIndex: 10020 }}
        onCancel={() => setDissolveGroupTargetId(null)}
        onOk={confirmDissolveGroup}
        okText="确认解散"
        cancelText="取消"
        okButtonProps={{ className: 'classroom-control', status: 'danger', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        cancelButtonProps={{ className: 'classroom-control', style: { height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize } }}
        style={{ width: formModalWidth }}
        unmountOnExit
      >
        <p className="leading-6 text-slate-600" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}>组内学生将变为未分组，学生信息和评价记录不会删除。</p>
      </Modal>

      <Drawer
        className="classroom-drawer"
        width={groupDrawerWidth}
        zIndex={10010}
        bodyStyle={{ padding: 0 }}
        visible={Boolean(groupDrawerMode)}
        title={groupDrawerMode === 'view' && groupDrawerTarget ? (
          <span className="flex min-w-0 items-center gap-3" style={{ fontSize: classroomDisplay.moreActions.titleFontSize }}>
            <img src={getStudentGroupAvatarOption(groupDrawerTarget.avatarKey).src} alt="" className="shrink-0 rounded-lg object-cover ring-1 ring-slate-900/5" style={{ width: classroomDisplay.modal.iconSize + 8, height: classroomDisplay.modal.iconSize + 8 }} />
            <span className="truncate font-semibold text-slate-800">{groupDrawerTarget.name}</span>
          </span>
        ) : <span className="font-semibold text-slate-800" style={{ fontSize: classroomDisplay.moreActions.titleFontSize }}>{groupDrawerMode === 'adjust'
          ? '调整学生'
          : groupDrawerMode === 'settings'
            ? '小组设置'
            : groupDrawerMode === 'create-name'
              ? (groups.length === 0 ? '开始分组' : '添加小组')
              : '选择学生'}</span>}
        onCancel={closeGroupDrawer}
        unmountOnExit
        footer={groupDrawerMode === 'view' ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <span className="text-slate-500" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}>
              {selectedGroupMemberIds.length === 0
                ? '请选择要评价的学生'
                : allGroupMembersSelected
                  ? `已选全组 ${selectedGroupMemberIds.length} 人，将同时计入小组分`
                  : `已选 ${selectedGroupMemberIds.length} 人，仅给学生计分`}
            </span>
            <Button className="classroom-control" type="primary"
              disabled={selectedGroupMemberIds.length === 0}
              style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }}
              onClick={() => {
                if (allGroupMembersSelected && groupDrawerTarget) {
                  evaluateGroup(groupDrawerTarget);
                  return;
                }
                const firstStudent = students.find(student => student.id === selectedGroupMemberIds[0]) || null;
                closeGroupDrawer();
                setIsMultiSelect(true);
                setSelectedIds([...selectedGroupMemberIds]);
                setEvalStudent(firstStudent);
                setEvalGroup(null);
                setEvaluationModalOpen(true);
                setEvalTab('positive');
                setIsManagerMode(false);
              }}
            >{allGroupMembersSelected ? '评价本组' : '只评价所选学生'}</Button>
          </div>
        ) : groupDrawerMode === 'adjust' ? (
          <div className="flex w-full justify-end gap-3">
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} onClick={() => setGroupDrawerMode('view')}>取消</Button>
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} type="primary" onClick={saveAdjustedGroupMembers}>保存（{groupDraftMemberIds.size}人{groupMoveNotice && `，含移动${groupMoveNotice.count}人`}）</Button>
          </div>
        ) : groupDrawerMode === 'settings' ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-3">
            {groupDrawerTarget && isActiveGroupPlanOwnedByCurrentTeacher && (
              <Button className="classroom-control mr-auto" type="text" status="danger" onClick={() => setDissolveGroupTargetId(groupDrawerTarget.id)} style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }}>解散小组</Button>
            )}
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} onClick={() => setGroupDrawerMode('view')}>取消</Button>
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} type="primary" disabled={!groupDraftName.trim()} onClick={saveGroupSettings}>保存</Button>
          </div>
        ) : groupDrawerMode === 'create-name' ? (
          <div className="flex w-full justify-end gap-3">
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} onClick={closeGroupDrawer}>取消</Button>
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} type="primary" disabled={!groupDraftName.trim()} onClick={() => setGroupDrawerMode('create-members')}>选择学生</Button>
          </div>
        ) : (
          <div className="flex w-full justify-end gap-3">
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} onClick={groupEditorDraft?.mode === 'add-group' ? () => setGroupDrawerMode('create-name') : closeGroupDrawer}>
              {groupEditorDraft?.mode === 'add-group' ? '上一步' : '取消'}
            </Button>
            <Button className="classroom-control" style={{ height: classroomDisplay.modal.buttonHeight, fontSize: classroomDisplay.modal.buttonFontSize }} type="primary" disabled={!groupDraftName.trim() || groupDraftMemberIds.size === 0} onClick={finishGroupEditor}>完成（{groupDraftMemberIds.size}人{groupMoveNotice && `，含移动${groupMoveNotice.count}人`}）</Button>
          </div>
        )}
      >
        {groupDrawerMode === 'view' && groupDrawerTarget && (
          <GroupDrawerBody layout={classroomDisplay}>
          {toastMsg && (
            <div className="mb-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800 shadow-sm" style={{ fontSize: classroomDisplay.modal.bodyFontSize }} role="status" aria-live="polite">
              <span className="flex shrink-0 items-center justify-center rounded-full bg-amber-400 font-bold text-white" style={{ width: classroomDisplay.modal.iconSize, height: classroomDisplay.modal.iconSize, fontSize: classroomDisplay.modal.iconSize - 10 }}>!</span>
              <span className="min-w-0 truncate">{toastMsg}</span>
            </div>
          )}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-slate-700" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>组内学生（{groupDrawerTarget.memberIds.length}人）</h4>
              <div className="flex flex-wrap items-center gap-2">
                {groupDrawerTarget.memberIds.length > 0 && (
                  <button
                    type="button"
                    className="classroom-control inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                    style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}
                    onClick={() => setSelectedGroupMemberIds(current => current.length === groupDrawerTarget.memberIds.length ? [] : [...groupDrawerTarget.memberIds])}
                  >
                    {selectedGroupMemberIds.length === groupDrawerTarget.memberIds.length ? '取消全选' : '全选成员'}
                  </button>
                )}
                {isActiveGroupPlanOwnedByCurrentTeacher && (
                  <>
                    <button
                      type="button"
                      className="classroom-control inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 active:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                      style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}
                      onClick={startAdjustGroupMembers}
                    >
                      调整成员
                    </button>
                    <button
                      type="button"
                      className="classroom-control inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 active:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                      style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}
                      onClick={startEditGroupSettings}
                    >
                      编辑小组
                    </button>
                  </>
                )}
              </div>
            </div>
            {groupDrawerTarget.memberIds.length === 0 && <p className="py-8 text-center text-slate-500" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}>暂无学生</p>}
            <div
              className="grid justify-start gap-4"
              style={{
                gridTemplateColumns: `repeat(auto-fill, ${classroomDisplay.studentCard.width}px)`,
                gap: `${classroomDisplay.studentCard.gap}px`,
              }}
            >
              {groupDrawerTarget.memberIds.map(id => {
                const student = studentById.get(id);
                if (!student) return null;
                const performance = getStudentPerformance(student);
                return (
                  <ClassroomStudentCard
                    key={id}
                    student={student}
                    performance={performance}
                    levelNetScore={getStudentLevelScore(student, performance)}
                    displaySettings={studentCardDisplaySettings}
                    layout={classroomDisplay.studentCard}
                    selected={selectedGroupMemberIds.includes(id)}
                    isSelectable
                    onClick={() => setSelectedGroupMemberIds(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id])}
                  />
                );
              })}
            </div>
          </div>
          </GroupDrawerBody>
        )}

        {groupDrawerMode === 'create-name' && (
          <GroupDrawerBody layout={classroomDisplay}>
            <label className="block">
              <span className="mb-3 block font-bold text-slate-700" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>小组名称</span>
              <Input value={groupDraftName} onChange={setGroupDraftName} maxLength={20} placeholder="例如：语文1组" className="classroom-display-input" style={classroomDisplayInputStyle} />
            </label>
          </GroupDrawerBody>
        )}

        {(groupDrawerMode === 'adjust' || groupDrawerMode === 'create-members') && (
          <GroupDrawerBody layout={classroomDisplay}>
          {groupMoveNotice && (
            <div className="sticky top-0 z-20 mb-4 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-blue-800 shadow-sm" style={{ fontSize: classroomDisplay.modal.bodyFontSize }} role="status" aria-live="polite">
              <span className="mt-0.5 flex shrink-0 items-center justify-center rounded-full bg-blue-600 text-white" style={{ width: classroomDisplay.modal.iconSize, height: classroomDisplay.modal.iconSize }} aria-hidden="true"><ArrowRightLeft size={classroomDisplay.modal.iconSize - 8} strokeWidth={2.5} /></span>
              <div className="min-w-0">
                <p className="font-semibold leading-5">{groupMoveNotice.headline}</p>
                <p className="mt-1 truncate font-medium text-blue-600" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }} title={groupMoveNotice.detail}>{groupMoveNotice.detail}</p>
              </div>
            </div>
          )}
          {toastMsg && (
            <div className="mb-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800 shadow-sm" style={{ fontSize: classroomDisplay.modal.bodyFontSize }} role="status" aria-live="polite">
              <span className="flex shrink-0 items-center justify-center rounded-full bg-amber-400 font-black text-white" style={{ width: classroomDisplay.modal.iconSize, height: classroomDisplay.modal.iconSize, fontSize: classroomDisplay.modal.iconSize - 10 }}>!</span>
              <span className="min-w-0 truncate">{toastMsg}</span>
            </div>
          )}
          <div>
            <section>
              <Input.Search value={groupMemberSearch} onChange={setGroupMemberSearch} allowClear placeholder="搜索姓名、学号" className="classroom-display-input w-full" style={classroomDisplayInputStyle} />
              {groupEditorDraft?.mode !== 'new-plan' && (
                <div className="mt-3 flex items-center justify-between border-b border-slate-100 pb-3 font-medium text-slate-600" style={{ minHeight: classroomDisplay.modal.buttonHeight - 4, fontSize: classroomDisplay.modal.bodyFontSize }}>
                  <span>仅看未分组</span>
                  <span className="flex items-center gap-3">
                    {showOnlyUngrouped && <span className="tabular-nums text-slate-400" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}>{ungroupedStudentCount}人</span>}
                    <span className="flex min-h-11 min-w-11 items-center justify-end">
                      <Switch aria-label="仅看未分组" checked={showOnlyUngrouped} onChange={setShowOnlyUngrouped} size={classroomDisplay.mode === 'standard' ? 'small' : 'default'} className="classroom-display-switch" style={{ '--classroom-display-switch-scale': classroomDisplay.mode === 'distant' ? 1.15 : 1 } as React.CSSProperties} />
                    </span>
                  </span>
                </div>
              )}
              <div className="mt-3 space-y-4">
                {groupEditorStudentSections.map(section => (
                  <section key={section.id} aria-labelledby={section.label ? `group-student-section-${section.id}` : undefined}>
                    {section.label && (
                      <div className="mb-2 flex items-center font-bold text-slate-600" style={{ minHeight: classroomDisplay.modal.buttonHeight - 8, fontSize: classroomDisplay.modal.labelFontSize }}>
                        <h4 id={`group-student-section-${section.id}`} className="truncate">{section.label}</h4>
                        <span className="ml-auto shrink-0 font-medium tabular-nums text-slate-400" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}>{section.students.length}人</span>
                      </div>
                    )}
                    <div
                      className="grid gap-2"
                      style={{
                        gridTemplateColumns: `repeat(auto-fill, minmax(${classroomDisplay.memberSelect.columnMinWidth}px, 1fr))`,
                        gap: `${classroomDisplay.memberSelect.gap}px`,
                      }}
                    >
                      {section.students.map(student => (
                        <ClassroomStudentSelectCard
                          key={student.id}
                          student={student}
                          selected={groupDraftMemberIds.has(student.id)}
                          layout={classroomDisplay.memberSelect}
                          onClick={() => toggleGroupDraftMember(student.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              {visibleGroupEditorStudents.length === 0 && (
                <MobileEmptyState
                  imageSrc={groupMemberSearch.trim() ? ASSETS.DEFAULT_STATE.MAGNIFIER : ASSETS.DEFAULT_STATE.CHAIR}
                  title="没有符合条件的学生"
                  className="min-h-[320px] py-4"
                  imageClassName="w-[52%] min-w-[140px] max-w-[176px]"
                />
              )}
            </section>
          </div>
          </GroupDrawerBody>
        )}

        {groupDrawerMode === 'settings' && (
          <GroupDrawerBody layout={classroomDisplay}>
          {toastMsg && (
            <div className="mb-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800 shadow-sm" style={{ fontSize: classroomDisplay.modal.bodyFontSize }} role="status" aria-live="polite">
              <span className="flex shrink-0 items-center justify-center rounded-full bg-amber-400 font-black text-white" style={{ width: classroomDisplay.modal.iconSize, height: classroomDisplay.modal.iconSize, fontSize: classroomDisplay.modal.iconSize - 10 }}>!</span>
              <span className="min-w-0 truncate">{toastMsg}</span>
            </div>
          )}
          <div className="space-y-6">
            <label className="block">
              <span className="mb-2 block font-bold text-slate-600" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>小组名称</span>
              <Input value={groupDraftName} onChange={setGroupDraftName} maxLength={20} className="classroom-display-input" style={classroomDisplayInputStyle} />
            </label>
            <section>
              <h3 className="mb-3 font-bold text-slate-600" style={{ fontSize: classroomDisplay.modal.labelFontSize }}>小组头像</h3>
              <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${classroomDisplay.modal.avatarOptionMinWidth}px, 1fr))` }}>
                {studentGroupAvatarOptions.map(option => {
                  const selected = option.key === groupDraftAvatarKey;
                  return (
                    <button
                      type="button"
                      key={option.key}
                      aria-pressed={selected}
                      aria-label={`选择${option.label}头像`}
                      onClick={() => setGroupDraftAvatarKey(option.key)}
                      className={`classroom-control relative aspect-square overflow-hidden border-2 ${selected ? 'border-blue-500 ring-2 ring-blue-100' : 'border-transparent'}`}
                    >
                      <img src={option.src} alt="" className="h-full w-full object-cover" />
                      {selected && <span className="absolute bottom-1 right-1 flex items-center justify-center rounded-full bg-blue-600 text-white" style={{ width: classroomDisplay.modal.iconSize, height: classroomDisplay.modal.iconSize }}><Check size={classroomDisplay.modal.iconSize - 8} /></span>}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
          </GroupDrawerBody>
        )}
      </Drawer>

      {singleEvaluationStudent && (
        <StudentPetEvaluationDialog
          visible={evaluationModalOpen && showStudentPetEvaluation}
          student={singleEvaluationStudent}
          praiseScore={getStudentPetGrowthScore(singleEvaluationStudent)}
          petGrowth={getStudentPetGrowth(singleEvaluationStudent)}
          eggVariant="default"
          categories={categories}
          options={options}
          tab={evalTab}
          layout={classroomDisplay.evaluation}
          onTabChange={setEvalTab}
          onSelect={handleEvaluationSelect}
          onManage={() => { setIsManagerMode(true); setManagerSelectedCategory(categories[0]); }}
          onClose={handleCloseEvaluation}
        />
      )}

      {!showStudentPetEvaluation && (
      <div className={`fixed inset-0 z-[120] flex items-center justify-center ${evaluationModalOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
        <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-md" onClick={handleCloseEvaluation} />
        <div
          className={`relative flex flex-col overflow-hidden rounded-[2.5rem] border border-white bg-white shadow-[0_60px_120px_-20px_rgba(0,0,0,0.25)] transition-all duration-500 ${evaluationModalOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
          style={{ ...sidebarTiming, width: `min(${classroomDisplay.evaluation.modalWidth}px, calc(100vw - 32px))`, maxHeight: 'calc(100vh - 32px)' }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-y-2 border-b border-slate-100 bg-white py-3 md:flex-nowrap md:gap-y-0 md:py-0" style={{ minHeight: classroomDisplay.evaluation.headerHeight, paddingLeft: classroomDisplay.evaluation.headerPadding, paddingRight: classroomDisplay.evaluation.headerPadding }}>
            <div className="order-1 flex min-w-0 flex-[1_1_0%] items-center gap-3">
              {isManagerMode ? (
                <div className="bg-slate-50 p-2 rounded-xl text-slate-400 border border-slate-100 flex items-center justify-center" style={{ width: classroomDisplay.evaluation.avatarSize, height: classroomDisplay.evaluation.avatarSize }}><Settings size={classroomDisplay.evaluation.avatarIconSize} strokeWidth={1.5} /></div>
              ) : (isMultiSelect && selectedIds.length > 1) ? (
                <div className="rounded-xl flex items-center justify-center text-white font-black shadow-sm bg-gradient-to-br from-blue-500 to-blue-700" style={{ width: classroomDisplay.evaluation.avatarSize, height: classroomDisplay.evaluation.avatarSize, fontSize: classroomDisplay.evaluation.titleFontSize }}>
                  <Users size={classroomDisplay.evaluation.avatarIconSize} strokeWidth={2.5} />
                </div>
              ) : (viewMode === 'student' || evalStudent) && evalStudent ? (
                <img
                  src={evalStudent.avatar}
                  alt={`${evalStudent.name}头像`}
                  className="shrink-0 rounded-xl object-cover shadow-sm"
                  style={{ width: classroomDisplay.evaluation.avatarSize, height: classroomDisplay.evaluation.avatarSize }}
                />
              ) : (
                <div className="rounded-xl flex items-center justify-center text-white font-black shadow-sm bg-gradient-to-br from-indigo-500 to-purple-600" style={{ width: classroomDisplay.evaluation.avatarSize, height: classroomDisplay.evaluation.avatarSize, fontSize: classroomDisplay.evaluation.titleFontSize }}>
                  <Users size={classroomDisplay.evaluation.avatarIconSize} strokeWidth={2.5} />
                </div>
              )}
              <div className="flex flex-col justify-center">
                <div className="flex items-center gap-1.5 translate-y-0.5">
                  <h2 className="whitespace-nowrap font-black leading-none tracking-tight text-slate-700" style={{ fontSize: classroomDisplay.evaluation.titleFontSize }}>
                    {isManagerMode ? '管理选项' : (isMultiSelect && selectedIds.length > 1 ? `批量点评 (${(viewMode === 'student' || (selectedIds.length > 0 && students.some(s => s.id === selectedIds[0]))) ? '学生' : '小组'})` : (evalStudent ? evalStudent.name : evalGroup?.name))}
                  </h2>
                  {!isManagerMode && evalStudent && (!isMultiSelect || selectedIds.length <= 1) && (evalStudent?.gender === 'male' ? <Mars size={classroomDisplay.evaluation.managerMetaFontSize + 4} className="text-blue-500" strokeWidth={3} /> : <Venus size={classroomDisplay.evaluation.managerMetaFontSize + 4} className="text-pink-500" strokeWidth={3} />)}
                </div>
                {!isManagerMode && evalStudent && (!isMultiSelect || selectedIds.length <= 1) && (
                  <ClassroomFullStudentNumber
                    studentNo={evalStudent.studentNo}
                    fontSize={classroomDisplay.evaluation.studentNoFontSize}
                  />
                )}
                {!isManagerMode && isMultiSelect && selectedIds.length > 1 && (<span className="font-bold text-blue-500 mt-1" style={{ fontSize: classroomDisplay.evaluation.selectionHintFontSize }}>已选择 {selectedIds.length} 位{(viewMode === 'student' || (selectedIds.length > 0 && students.some(s => s.id === selectedIds[0]))) ? '学生' : '小组'}</span>)}
              </div>
            </div>
            <div className="order-3 flex basis-full justify-center md:order-2 md:basis-auto md:flex-1"><div className="classroom-segment-track flex bg-slate-100 p-1 gap-0.5" style={{ width: classroomDisplay.evaluation.avatarSize * 5, height: classroomDisplay.evaluation.optionHeight - 8 }}><button onClick={() => setEvalTab('positive')} className={`classroom-segment-option flex-1 px-2 font-black transition-all ${evalTab === 'positive' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-500'}`} style={{ height: classroomDisplay.evaluation.optionHeight - 16, fontSize: classroomDisplay.evaluation.tabFontSize }}>表扬</button><button onClick={() => setEvalTab('negative')} className={`classroom-segment-option flex-1 px-2 font-black transition-all ${evalTab === 'negative' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-500'}`} style={{ height: classroomDisplay.evaluation.optionHeight - 16, fontSize: classroomDisplay.evaluation.tabFontSize }}>待改进</button></div></div>
            <div className="order-2 flex flex-none items-center justify-end gap-2 text-slate-400 md:order-3 md:flex-1">{isManagerMode ? (<button onClick={() => { setIsManagerMode(false); setNewCategoryName(null); setEditingCategoryName(null); }} className="classroom-control flex items-center justify-center hover:text-slate-600 hover:bg-slate-100 transition-all active:scale-90" style={{ width: classroomDisplay.evaluation.closeButtonSize, height: classroomDisplay.evaluation.closeButtonSize }}><ArrowLeft size={classroomDisplay.evaluation.closeIconSize} strokeWidth={2} /></button>) : (<button onClick={() => { setIsManagerMode(true); setManagerSelectedCategory(categories[0]); }} className="classroom-control flex items-center justify-center hover:text-slate-600 hover:bg-slate-100 transition-all active:scale-90" style={{ width: classroomDisplay.evaluation.closeButtonSize, height: classroomDisplay.evaluation.closeButtonSize }}><Settings size={classroomDisplay.evaluation.closeIconSize} strokeWidth={2} /></button>)}<button onClick={handleCloseEvaluation} className="classroom-control flex items-center justify-center hover:text-slate-600 hover:bg-slate-100 transition-all active:scale-90" style={{ width: classroomDisplay.evaluation.closeButtonSize, height: classroomDisplay.evaluation.closeButtonSize }}><X size={classroomDisplay.evaluation.closeIconSize} strokeWidth={2} /></button></div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#f8fafc] custom-scrollbar">
            {!isManagerMode ? (
              <ClassroomEvaluationOptions
                categories={categories}
                options={options}
                tab={evalTab}
                layout={classroomDisplay.evaluation}
                onSelect={handleEvaluationSelect}
              />
            ) : (
              <div className="flex" style={{ height: classroomDisplay.evaluation.managerHeight }}>
                <div className="border-r border-slate-100 bg-white flex flex-col shrink-0 overflow-x-hidden" style={{ width: classroomDisplay.evaluation.managerSidebarWidth }}>
                  <div className="flex items-center justify-between px-5 py-4 border-b border-slate-50"><span className="font-black text-slate-400 uppercase tracking-widest" style={{ fontSize: classroomDisplay.evaluation.managerHeaderFontSize }}>评价维度</span><button onClick={() => { if (newCategoryName === null) setNewCategoryName(''); }} className="classroom-control flex items-center justify-center text-blue-500 hover:bg-blue-50 transition-all active:scale-90" style={{ width: classroomDisplay.evaluation.managerControlSize, height: classroomDisplay.evaluation.managerControlSize }}><Plus size={classroomDisplay.evaluation.managerControlSize - 10} strokeWidth={3} /></button></div>
                  <div className="flex-1 overflow-y-auto custom-scrollbar py-2">
                    {categories.map((cat, idx) => {
                      const isActive = managerSelectedCategory === cat;
                      const tabCount = options.filter(o => o.type === evalTab && o.category === cat).length;
                      const indicatorColors = ['bg-blue-500', 'bg-violet-500', 'bg-orange-500', 'bg-pink-500', 'bg-emerald-500'];
                      return (
                        <div key={cat} onClick={() => setManagerSelectedCategory(cat)} className={`group flex items-center gap-3 px-5 cursor-pointer transition-all relative ${isActive ? 'bg-blue-50/80' : 'hover:bg-slate-50'}`} style={{ minHeight: classroomDisplay.evaluation.managerRowHeight }}>{isActive && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] bg-blue-500 rounded-r-full" style={{ height: classroomDisplay.evaluation.managerControlSize }} />}<div className={`w-1.5 h-1.5 rounded-full shrink-0 ${indicatorColors[idx % indicatorColors.length]}`} /><span className={`font-bold flex-1 truncate transition-colors ${isActive ? 'text-blue-600' : 'text-slate-600'}`} style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }}>{cat}</span><span className={`font-bold px-1.5 py-0.5 rounded-md shrink-0 ${isActive ? 'text-blue-500 bg-blue-100' : 'text-slate-300 bg-slate-100'}`} style={{ fontSize: classroomDisplay.evaluation.managerMetaFontSize }}>{tabCount}</span><button onClick={(e) => { e.stopPropagation(); if (categories.length <= 1) return; const catCount = options.filter(o => o.type === evalTab && o.category === cat).length; const tabLabel = evalTab === 'positive' ? '表扬' : '待改进'; if (catCount > 0) { setToastMsg(`「${cat}」的${tabLabel}下还有 ${catCount} 个评价项，请先清空后再删除。`); setTimeout(() => setToastMsg(null), 3000); return; } const otherTab = evalTab === 'positive' ? 'negative' : 'positive'; const otherCount = options.filter(o => o.type === otherTab && o.category === cat).length; const otherLabel = otherTab === 'positive' ? '表扬' : '待改进'; if (otherCount > 0) { setToastMsg(`「${cat}」的${otherLabel}下还有 ${otherCount} 个评价项，请先清空后再删除。`); setTimeout(() => setToastMsg(null), 3000); return; } const newCats = categories.filter(c => c !== cat); setCategories(newCats); if (isActive) setManagerSelectedCategory(newCats[0]); }} className="classroom-control flex items-center justify-center text-slate-200 hover:text-rose-500 rounded transition-all opacity-0 group-hover:opacity-100 shrink-0" style={{ width: classroomDisplay.evaluation.managerControlSize, height: classroomDisplay.evaluation.managerControlSize }}><X size={classroomDisplay.evaluation.managerMetaFontSize + 2} strokeWidth={2} /></button></div>
                      );
                    })}
                    {newCategoryName !== null && (<div className="flex items-center gap-3 px-5 py-3.5 bg-blue-50/50 overflow-hidden"><div className="w-1.5 h-1.5 rounded-full shrink-0 bg-blue-400" /><input autoFocus value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} onBlur={() => { const name = newCategoryName.trim(); if (name && !categories.includes(name)) { setCategories([...categories, name]); setManagerSelectedCategory(name); } setNewCategoryName(null); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setNewCategoryName(null); }} placeholder="输入维度名称" className="min-w-0 w-full font-bold text-blue-600 bg-transparent border-b border-blue-400 outline-none py-0.5 placeholder:text-blue-300" style={{ fontSize: classroomDisplay.evaluation.optionFontSize }} /></div>)}
                  </div>
                </div>
                <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="flex items-center justify-between px-8 border-b border-slate-50 bg-white" style={{ minHeight: classroomDisplay.evaluation.managerRowHeight }}><div className="flex items-center gap-2">{editingCategoryName === managerSelectedCategory ? (<input autoFocus value={tempCategoryName} onChange={(e) => setTempCategoryName(e.target.value)} onBlur={() => { if (tempCategoryName.trim() && tempCategoryName !== managerSelectedCategory) { const newName = tempCategoryName.trim(); setCategories(categories.map(c => c === managerSelectedCategory ? newName : c)); setOptions(options.map(o => o.category === managerSelectedCategory ? { ...o, category: newName } : o)); setManagerSelectedCategory(newName); } setEditingCategoryName(null); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} className="font-black text-slate-700 bg-transparent border-b-2 border-blue-500 outline-none py-0.5 w-[160px]" style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }} />) : (<><span className="font-black text-slate-700" style={{ fontSize: classroomDisplay.moreActions.bodyFontSize }}>{managerSelectedCategory}</span><button onClick={() => { setEditingCategoryName(managerSelectedCategory); setTempCategoryName(managerSelectedCategory); }} className="flex items-center justify-center text-slate-300 hover:text-blue-500 transition-all" style={{ width: classroomDisplay.evaluation.managerControlSize, height: classroomDisplay.evaluation.managerControlSize }}><Pencil size={classroomDisplay.evaluation.managerMetaFontSize + 2} /></button></>)}</div><button onClick={() => { setIsAddingOption(true); setNewOptionLabel(''); }} className="font-black text-blue-600 hover:scale-105 transition-transform flex items-center gap-1 active:scale-95" style={{ fontSize: classroomDisplay.moreActions.descriptionFontSize }}><Plus size={classroomDisplay.evaluation.managerMetaFontSize + 4} strokeWidth={3} />新增</button></div>
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                    {(options.filter(o => o.type === evalTab && o.category === managerSelectedCategory).length > 0 || isAddingOption) ? (
                      <div
                        className="grid"
                        style={{ gridTemplateColumns: `repeat(${classroomDisplay.evaluation.managerColumns}, minmax(0, 1fr))`, gap: `${classroomDisplay.evaluation.optionGap}px` }}
                      >
                        {options.filter(o => o.type === evalTab && o.category === managerSelectedCategory).map(opt => (
                          <div key={opt.id} className="group relative">
                            <div className={`classroom-control bg-white border-2 ${editingId === opt.id ? 'border-blue-500 shadow-sm' : 'border-white hover:border-slate-200'} flex items-center justify-center px-4 text-center shadow-[0_4px_12px_rgba(0,0,0,0.02)] transition-all relative`} style={{ height: classroomDisplay.evaluation.managerOptionHeight }}>{editingId === opt.id ? (<input autoFocus value={tempLabel} onChange={(e) => setTempLabel(e.target.value)} onBlur={() => { if (tempLabel.trim()) setOptions(options.map(o => o.id === editingId ? { ...o, label: tempLabel } : o)); setEditingId(null); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} className="w-full h-full text-center font-bold text-blue-600 bg-transparent outline-none" style={{ fontSize: classroomDisplay.evaluation.optionFontSize }} />) : (<span className="font-bold text-slate-700" style={{ fontSize: classroomDisplay.evaluation.optionFontSize }}>{opt.label}</span>)}{editingId !== opt.id && (<div className="absolute -top-2 -right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all"><button onClick={() => { setEditingId(opt.id); setTempLabel(opt.label); }} className="classroom-control bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-blue-600 hover:border-blue-300 transition-all shadow-sm" style={{ width: classroomDisplay.evaluation.managerControlSize, height: classroomDisplay.evaluation.managerControlSize }}><Pencil size={classroomDisplay.evaluation.managerMetaFontSize + 2} /></button><button onClick={() => setOptions(options.filter(o => o.id !== opt.id))} className="classroom-control bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:border-rose-300 transition-all shadow-sm" style={{ width: classroomDisplay.evaluation.managerControlSize, height: classroomDisplay.evaluation.managerControlSize }}><Trash2 size={classroomDisplay.evaluation.managerMetaFontSize + 2} /></button></div>)}</div>
                          </div>
                        ))}
                        {isAddingOption && (<div className="group relative"><div className="classroom-control bg-white border-2 border-blue-500 shadow-sm flex items-center justify-center px-4 text-center" style={{ height: classroomDisplay.evaluation.managerOptionHeight }}><input autoFocus value={newOptionLabel} onChange={(e) => setNewOptionLabel(e.target.value)} onBlur={() => { const label = newOptionLabel.trim(); if (label) { setOptions([...options, { id: Date.now().toString(), label, category: managerSelectedCategory, type: evalTab }]); } setIsAddingOption(false); setNewOptionLabel(''); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setIsAddingOption(false); setNewOptionLabel(''); } }} placeholder="输入评价名称" className="w-full h-full text-center font-bold text-blue-600 bg-transparent outline-none placeholder:text-blue-300" style={{ fontSize: classroomDisplay.evaluation.optionFontSize }} /></div></div>)}
                      </div>
                    ) : (<div className="flex h-full flex-col items-center justify-center gap-3 text-slate-300" style={{ padding: `${classroomDisplay.evaluation.contentPadding / 2}px 0` }}><div className="flex items-center justify-center rounded-2xl bg-slate-100" style={{ width: classroomDisplay.evaluation.managerControlSize + 24, height: classroomDisplay.evaluation.managerControlSize + 24 }}><Plus size={classroomDisplay.evaluation.managerControlSize - 4} strokeWidth={1.5} /></div><span className="font-bold" style={{ fontSize: classroomDisplay.evaluation.managerMetaFontSize + 2 }}>暂无评价项，点击上方新增</span></div>)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      )}

      {showPageVoiceButton && (
        <ClassroomQuickActionDock
          assistantIconSrc={CLASSROOM_ASSISTANT_ICON}
          secondaryIconSrc={CLASSROOM_SECONDARY_ICON}
          isVoiceListening={isVoiceListening}
          voiceLevel={voiceLevel}
          onToggleVoice={toggleVoiceCapture}
          layout={classroomDisplay.quickActions}
        />
      )}

      <div className={`fixed inset-0 z-[150] flex items-center justify-center ${randomModalOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
        <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xl" onClick={() => { if (!isRolling) closeRandomModal(); }} />
        <div
          className={`bg-white rounded-[2.5rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.4)] border border-white relative overflow-hidden flex flex-col transition-all duration-500 ${randomModalOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
          style={{ ...sidebarTiming, width: `min(${classroomDisplay.randomPicker.modalWidth}px, calc(100vw - 32px))`, height: `min(${classroomDisplay.randomPicker.modalHeight}px, calc(100vh - 32px))` }}
        >
          <button onClick={() => { if (!isRolling) closeRandomModal(); }} disabled={isRolling} className={`classroom-control absolute z-50 flex items-center justify-center transition-all border ${isRolling ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed' : 'bg-white text-slate-400 border-slate-100 hover:text-blue-600 hover:border-blue-200 active:scale-95'}`} style={{ top: (classroomDisplay.randomPicker.headerHeight - classroomDisplay.randomPicker.closeButtonSize) / 2, right: classroomDisplay.randomPicker.headerPadding - 12, width: classroomDisplay.randomPicker.closeButtonSize, height: classroomDisplay.randomPicker.closeButtonSize }}><X size={classroomDisplay.randomPicker.closeIconSize} strokeWidth={3} /></button>
          
          <div className="shrink-0 flex items-center justify-center" style={{ height: classroomDisplay.randomPicker.headerHeight, padding: `0 ${classroomDisplay.randomPicker.headerPadding}px` }}>
            <h2 className="font-black text-slate-800 tracking-tight" style={{ fontSize: classroomDisplay.randomPicker.titleFontSize }}>随机点名</h2>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar flex flex-col" style={{ padding: classroomDisplay.randomPicker.contentPadding }}>
            <div
              className="grid justify-items-center my-auto"
              style={{
                gap: `${classroomDisplay.randomPicker.gap}px`,
                gridTemplateColumns: `repeat(${randomColumns}, minmax(0, 1fr))`,
              }}
            >
                {[...Array(randomCount)].map((_, idx) => {
                  const student = viewMode === 'student' ? randomStudents[idx] : null;
                  const group = viewMode === 'group' ? randomGroups[idx] : null;
                  const isSingle = randomCount === 1;
                  const isItemRolling = rollingIndices.includes(idx);
                  const isFinished = !!(viewMode === 'student' ? student : group) && !isItemRolling;
                  
                  return (
                    <div
                      key={idx}
                      className={`relative group transition-all duration-300 ${isSingle ? 'scale-[1.1]' : ''}`}
                    >
                      {/* 槽位标签：直接定位在槽位正上方 */}
                      <div className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap z-30 pointer-events-none" style={{ top: -Math.round(classroomDisplay.randomPicker.slotLabelFontSize / 2) }}>
                        <span className={`font-black uppercase tracking-[0.2em] px-3 py-0.5 rounded-full border shadow-sm transition-all duration-500 ${isFinished ? 'bg-amber-100 text-amber-700 border-amber-300' : 'bg-slate-50 text-slate-400 border-slate-200'}`} style={{ fontSize: classroomDisplay.randomPicker.slotLabelFontSize }}>第 {idx + 1} {viewMode === 'student' ? '位' : '组'}</span>
                      </div>

                      {/* 槽位容器 (可见虚线框 -> 金色完成框) */}
                      <div
                        className="flex flex-col items-center justify-center transition-all duration-500 relative"
                        style={{ width: viewMode === 'student' ? randomStudentSlotWidth : classroomDisplay.randomPicker.groupSlotWidth, height: viewMode === 'student' ? randomStudentSlotHeight : classroomDisplay.randomPicker.groupSlotHeight, borderRadius: classroomDisplay.randomPicker.slotRadius }}
                      >
                        <div className={`absolute inset-0 transition-all duration-500 ${isFinished ? 'border-2 border-amber-400 bg-amber-50/20 animate-gold-finish-burst' : 'border-2 border-dashed border-slate-200 bg-white'}`} style={{ borderRadius: classroomDisplay.randomPicker.slotRadius }} />
                        {(!student && !group || isItemRolling) && (
                          <div className="relative z-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-200" style={{ width: classroomDisplay.randomPicker.emptyIconContainerSize, height: classroomDisplay.randomPicker.emptyIconContainerSize }}>
                            {viewMode === 'student' ? <User size={classroomDisplay.randomPicker.emptyIconSize} /> : <Users size={classroomDisplay.randomPicker.emptyIconSize} />}
                          </div>
                        )}
                        
                        {(viewMode === 'student' ? student : group) && (
                          <div className="absolute inset-0 flex items-center justify-center animate-in fade-in duration-300 z-10" style={{ padding: classroomDisplay.randomPicker.slotPadding }}>
                            {viewMode === 'student' ? (
                              <StudentDisplayCard
                                student={student!} 
                                performance={getStudentPerformance(student!)}
                                {...(studentCardView === 'pet' ? { growthScore: getStudentPetGrowthScore(student!), petGrowth: getStudentPetGrowth(student!), claimed: Boolean(petRoster?.students[student!.id]), eggVariant: 'default' as const } : {})}
                                levelNetScore={getStudentLevelScore(student!, getStudentPerformance(student!))}
                                displaySettings={studentCardDisplaySettings}
                                layout={classroomDisplay.studentCard}
                                isRolling={false} 
                                isSelectable={!isRolling}
                                selected={selectedIds.includes(student!.id)}
                                onClick={() => {
                                  if (!isRolling && !isItemRolling) {
                                    setSelectedIds(prev => prev.includes(student!.id) ? prev.filter(id => id !== student!.id) : [...prev, student!.id]);
                                  }
                                }}
                              />
                            ) : (
                              <GroupCard
                                group={group!}
                                memberNames={getGroupMemberNames(group!)}
                                performance={getGroupPerformance(group!.id)}
                                displaySettings={groupCardDisplaySettings}
                                layout={classroomDisplay.groupCard}
                                isRolling={false}
                                isSelectable={!isRolling}
                                compact={true}
                                selected={selectedIds.includes(group!.id)}
                                onClick={() => {
                                  if (!isRolling && !isItemRolling) {
                                    const gId = group!.id;
                                    setSelectedIds(prev => prev.includes(gId) ? prev.filter(id => id !== gId) : [...prev, gId]);
                                  }
                                }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="flex items-center justify-center shrink-0 border-t border-slate-100/50 bg-white/50 backdrop-blur-sm" style={{ minHeight: classroomDisplay.randomPicker.footerHeight, padding: `12px ${classroomDisplay.randomPicker.contentPadding}px` }}>
            {!isRolling && hasRandomResults ? (
              <div className="flex flex-col items-center gap-4 w-full animate-in slide-in-from-bottom-4 duration-500">
                <div className="classroom-control-panel flex items-center bg-slate-100/80 p-1 gap-1.5 shadow-inner">
                  {/* 全选 / 取消全选 */}
                  <button 
                    onClick={() => {
                      if (allRandomSelected) {
                        setSelectedIds(prev => prev.filter(id => !currentRandomIds.includes(id)));
                      } else {
                        const otherSelected = selectedIds.filter(id => !currentRandomIds.includes(id));
                        setSelectedIds([...otherSelected, ...currentRandomIds]);
                      }
                    }} 
                    className={`classroom-control flex items-center gap-2 px-5 py-2.5 font-black transition-all focus:outline-none ${allRandomSelected ? 'bg-blue-600 text-white shadow-lg' : 'bg-white text-slate-600 border border-slate-100 shadow-sm hover:text-blue-600'}`}
                    style={{ minHeight: classroomDisplay.toolbar.height - 8, fontSize: classroomDisplay.toolbar.fontSize }}
                  >
                    <Check size={classroomDisplay.toolbar.iconSize} strokeWidth={3} />
                    {allRandomSelected ? '取消' : '全选'}
                  </button>
                  
                  <div className="mx-0.5 w-px bg-slate-200" style={{ height: Math.max(20, classroomDisplay.toolbar.iconSize + 4) }} />
                  
                  {/* 批量点评 */}
                  <button 
                    onClick={() => {
                      const batchSelectedIds = currentRandomIds.filter(id => selectedIds.includes(id));
                      if (batchSelectedIds.length > 0) {
                        const firstSelectedId = batchSelectedIds[0];
                        const firstItem = viewMode === 'student' 
                          ? (students.find(s => s.id === firstSelectedId) || randomStudents[0])
                          : (groups.find(g => g.id === firstSelectedId) || randomGroups[0]);
                        
                        closeRandomModal({ preserveSelection: true });
                        setTimeout(() => {
                          setIsMultiSelect(true);
                          setSelectedIds(batchSelectedIds);
                          if (viewMode === 'student') {
                            setEvalStudent(firstItem as StudentData);
                            setEvalGroup(null);
                          } else {
                            setEvalGroup(firstItem as GroupData);
                            setEvalStudent(null);
                          }
                          setEvaluationModalOpen(true); 
                          setEvalTab('positive'); 
                          setIsManagerMode(false);
                        }, 400);
                      }
                    }} 
                    disabled={selectedRandomCount === 0}
                    className={`classroom-control flex items-center gap-2 px-7 py-2.5 font-black transition-all focus:outline-none ${selectedRandomCount > 0 ? 'bg-blue-600 text-white shadow-lg hover:bg-blue-700 active:scale-95' : 'bg-slate-50 text-slate-300 cursor-not-allowed'}`}
                    style={{ minHeight: classroomDisplay.toolbar.height - 8, fontSize: classroomDisplay.toolbar.fontSize }}
                  >
                    批量点评
                    {selectedRandomCount > 0 && viewMode === 'student' && (
                      <span className="bg-white/20 px-2 py-0.5 rounded-lg ml-0.5" style={{ fontSize: classroomDisplay.toolbar.countFontSize }}>
                        {selectedRandomCount}人
                      </span>
                    )}
                    {selectedRandomCount > 0 && viewMode === 'group' && (
                      <span className="bg-white/20 px-2 py-0.5 rounded-lg ml-0.5" style={{ fontSize: classroomDisplay.toolbar.countFontSize }}>
                        {selectedRandomCount}组
                      </span>
                    )}
                  </button>
                  
                  <div className="mx-0.5 w-px bg-slate-200" style={{ height: Math.max(20, classroomDisplay.toolbar.iconSize + 4) }} />
                  
                  {/* 重抽一次 */}
                  <button 
                    onClick={() => handleRandomCall(viewMode === 'student' ? randomStudents.length : randomGroups.length)} 
                    className="classroom-control flex items-center gap-2 px-5 py-2.5 bg-white text-slate-500 font-black border border-slate-100 shadow-sm hover:text-amber-500 active:scale-95 transition-all focus:outline-none"
                    style={{ minHeight: classroomDisplay.toolbar.height - 8, fontSize: classroomDisplay.toolbar.fontSize }}
                  >
                    <RotateCcw size={classroomDisplay.toolbar.iconSize} strokeWidth={3} />
                    重抽
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center">
                <div className="flex gap-2 text-slate-300 animate-pulse font-black tracking-[0.18em]" style={{ fontSize: classroomDisplay.randomPicker.statusFontSize }}>正在挑选...</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className={`fixed left-1/2 z-[10030] toast-slide-down ${groupDrawerMode ? 'pointer-events-none opacity-0' : 'top-8'}`} style={{ transform: 'translateX(-50%)' }}>
          <div className="px-5 py-3 bg-white rounded-xl shadow-[0_6px_24px_rgba(0,0,0,0.12)] border border-slate-100 flex items-center gap-3" style={{ fontSize: classroomDisplay.modal.bodyFontSize }}><div className="bg-amber-400 rounded-full flex items-center justify-center shrink-0" style={{ width: classroomDisplay.modal.iconSize, height: classroomDisplay.modal.iconSize }}><span className="font-black text-white" style={{ fontSize: classroomDisplay.modal.iconSize - 10 }}>!</span></div><span className="font-medium text-slate-700 whitespace-nowrap">{toastMsg}</span></div>
        </div>
      )}

      <ClassroomHonorDialog
        board={classHonorBoard}
        groupBoards={classHonorGroupBoards}
        activeGroupPlanId={activeGroupPlan?.id}
        defaultTab={viewMode}
        onClose={() => setClassHonorOpen(false)}
        afterClose={() => classHonorTrigger.current?.focus()}
      />

      <footer className="classroom-footer z-50 grid shrink-0 items-center gap-x-4 gap-y-2 border-t border-slate-100 bg-white px-3 sm:px-6 lg:px-10" data-multiselect={isMultiSelect || isClearingGroupScores} style={{ paddingTop: pageControls.layout.footerPadding, paddingBottom: pageControls.layout.footerPadding }}>
        {!isClearingGroupScores && !isMultiSelect && <div className="classroom-footer-display min-w-0">{displayModeControl}</div>}
        {isClearingGroupScores ? (
          <div className="classroom-footer-actions flex flex-wrap items-center justify-center gap-3">
            <Button className="classroom-control" disabled={!clearableGroupIds.length} aria-pressed={allGroupsSelectedForClearing} onClick={() => setClearGroupIds(allGroupsSelectedForClearing ? [] : clearableGroupIds)} style={{ height: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}>
              {allGroupsSelectedForClearing ? '取消全选' : '全选'}
            </Button>
            <Button className="classroom-control" onClick={stopClearingGroupScores} style={{ height: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}>取消</Button>
            <Button className="classroom-control" type="primary" disabled={!clearGroupIds.length} onClick={() => setShowClearScoreConfirm(true)} style={{ height: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}>
              清空积分{clearGroupIds.length > 0 && `（${clearGroupIds.length}组）`}
            </Button>
          </div>
        ) : isMultiSelect ? (
          <div className="classroom-footer-actions flex min-w-0 items-center justify-self-center">
            <div className="classroom-control-panel flex flex-wrap items-center justify-center gap-2 bg-slate-100 p-1 shadow-inner">
              <button
                onClick={() => { 
                  const pool = viewMode === 'student' ? filteredStudents : groups;
                  if (selectedIds.length === pool.length) setSelectedIds([]); 
                  else setSelectedIds(pool.map(item => item.id)); 
                }} 
                className={`classroom-control flex items-center gap-2 px-6 py-2 font-semibold transition-all focus:outline-none ${((viewMode === 'student' && selectedIds.length === filteredStudents.length && filteredStudents.length > 0) || (viewMode === 'group' && selectedIds.length === groups.length && groups.length > 0)) ? 'bg-blue-600 text-white shadow-lg' : 'bg-white text-slate-600 border border-slate-100 shadow-sm hover:text-blue-600'}`}
                style={{ minHeight: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}
              >
                <Check size={pageControls.toolbar.iconSize} strokeWidth={3} />全选
              </button>
              <div className="w-px bg-slate-200" style={{ height: Math.max(24, pageControls.toolbar.iconSize + 6) }} />
              <button 
                onClick={() => { 
                  if (selectedIds.length > 0) { 
                    const isStudentSelection = students.some(s => s.id === selectedIds[0]);
                    const firstItem = isStudentSelection
                      ? students.find(s => s.id === selectedIds[0])
                      : groups.find(g => g.id === selectedIds[0]);
                    if (firstItem) { 
                      if (isStudentSelection) { setEvalStudent(firstItem as StudentData); setEvalGroup(null); }
                      else { setEvalGroup(firstItem as GroupData); setEvalStudent(null); }
                      setEvaluationModalOpen(true); 
                      setEvalTab('positive'); 
                      setIsManagerMode(false); 
                    } 
                  } 
                }} 
                disabled={selectedIds.length === 0} 
                className={`classroom-control flex items-center gap-2 px-8 py-2 font-semibold transition-all focus:outline-none ${selectedIds.length > 0 ? 'bg-blue-600 text-white shadow-lg hover:bg-blue-700 active:scale-95' : 'bg-slate-50 text-slate-300 cursor-not-allowed'}`}
                style={{ minHeight: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}
              >
                点评{selectedIds.length > 0 && <span className="ml-1 rounded-lg bg-white/20 px-2 py-0.5" style={{ fontSize: pageControls.toolbar.countFontSize }}>{selectedIds.length}{(viewMode === 'student' || students.some(s => s.id === selectedIds[0])) ? '人' : '组'}</span>}
              </button>
              <div className="w-px bg-slate-200" style={{ height: Math.max(24, pageControls.toolbar.iconSize + 6) }} />
              <button onClick={() => { setIsMultiSelect(false); setSelectedIds([]); }} className="classroom-control flex items-center gap-2 px-6 py-2 bg-white text-slate-500 font-semibold border border-slate-100 shadow-sm hover:text-rose-500 active:scale-95 transition-all focus:outline-none" style={{ minHeight: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}><X size={pageControls.toolbar.iconSize} strokeWidth={2.5} />取消</button>
            </div>
          </div>
        ) : (
          <div className="classroom-footer-actions flex min-w-0 flex-wrap items-center justify-center justify-self-center gap-2 xl:gap-4">
              <button
                onClick={() => { setIsMultiSelect(true); setSelectedIds([]); }}
                className="classroom-control flex items-center gap-2.5 px-3 lg:px-5 xl:px-8 py-2 bg-white border border-slate-200 text-slate-700 font-semibold whitespace-nowrap hover:text-blue-600 hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5 transition-all active:scale-95"
                style={{ minHeight: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}
              >
                <CheckSquare size={pageControls.toolbar.iconSize} />
              批量评价
            </button>

            <div
              className="relative"
              onMouseEnter={() => setIsRandomPickerOpen(true)}
              onMouseLeave={() => setIsRandomPickerOpen(false)}
            >
              <div className="absolute bottom-full right-0 mb-0 h-4" style={{ width: pageControls.toolbar.groupPlanMenuWidth }} />
              <div
                className={`classroom-control-panel absolute bottom-full right-0 mb-3 inline-flex justify-center border border-amber-100 bg-white/95 backdrop-blur-md px-3 py-3 shadow-[0_18px_40px_rgba(15,23,42,0.12)] transition-all duration-300 ease-out ${isRandomPickerOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-2 pointer-events-none'}`}
                style={{ width: pageControls.toolbar.groupPlanMenuWidth }}
              >
                <div className="flex items-center gap-2">
                  {randomQuickCounts.map(num => {
                    const isAvailable = num <= maxRandomSelectableCount;
                    const isActive = randomCount === num;

                    return (
                      <button
                        key={num}
                        onClick={() => {
                          setRandomCount(num);
                          handleRandomCall(num);
                        }}
                        disabled={!isAvailable}
                        aria-pressed={isActive}
                        className={`classroom-control flex items-center justify-center font-black transition-all border active:scale-95 ${isAvailable ? (isActive ? 'bg-amber-500 text-white border-amber-500 shadow-lg shadow-amber-200/70' : 'bg-white text-slate-500 border-slate-200 hover:text-amber-600 hover:border-amber-300 hover:-translate-y-0.5') : 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'}`}
                        style={{ width: pageControls.toolbar.height - 8, height: pageControls.toolbar.height - 8, fontSize: pageControls.toolbar.countFontSize }}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={() => handleRandomCall(randomCount)}
                onFocus={() => setIsRandomPickerOpen(true)}
                disabled={maxRandomSelectableCount === 0}
                className={`classroom-control flex items-center gap-2.5 px-3 lg:px-5 xl:px-8 py-2 font-semibold whitespace-nowrap border transition-all focus:outline-none ${isRandomPickerOpen ? 'bg-amber-50 border-amber-300 text-amber-600 shadow-lg -translate-y-0.5' : maxRandomSelectableCount > 0 ? 'bg-white border-slate-200 text-slate-700 hover:text-amber-500 hover:border-amber-200 hover:shadow-md hover:-translate-y-0.5 active:scale-95' : 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed'}`}
                style={{ minHeight: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}
              >
                <Dices size={pageControls.toolbar.iconSize} />
                随机点{viewMode === 'student' ? '名' : '组'}
                <span className={`px-2.5 py-0.5 rounded-xl font-semibold leading-none ${maxRandomSelectableCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'}`} style={{ fontSize: pageControls.toolbar.countFontSize }}>
                  {randomCount}{viewMode === 'student' ? '人' : '组'}
                </span>
              </button>
            </div>
            <button
              ref={classHonorTrigger}
              type="button"
              aria-haspopup="dialog"
              onClick={() => { setIsRandomPickerOpen(false); setClassHonorOpen(true); }}
              className="classroom-control flex items-center gap-2.5 px-3 lg:px-5 xl:px-8 py-2 bg-white border-2 border-slate-100 text-slate-600 font-black whitespace-nowrap hover:text-blue-600 hover:border-blue-300 hover:shadow-lg hover:-translate-y-0.5 transition-all active:scale-95"
              style={{ minHeight: pageControls.toolbar.height, fontSize: pageControls.toolbar.fontSize }}
            >
              <Trophy size={pageControls.toolbar.iconSize} aria-hidden="true" />
              成长荣誉榜
            </button>
          </div>
        )}

        {!isMultiSelect && !isClearingGroupScores && (
          <div className="classroom-footer-history justify-self-end">
            <button
              onClick={() => setHistoryOpen(true)}
              className="group flex flex-col items-center justify-center gap-1 text-slate-600 transition-all hover:text-blue-700 active:scale-95"
              style={{ minHeight: pageControls.toolbar.height }}
            >
              <div className="flex items-center justify-center rounded-full bg-slate-100 transition-colors group-hover:bg-blue-50" style={{ width: pageControls.layout.historyIconContainerSize, height: pageControls.layout.historyIconContainerSize }}>
                <History size={pageControls.toolbar.iconSize} strokeWidth={2.5} />
              </div>
              <span className="font-bold" style={{ fontSize: pageControls.toolbar.countFontSize }}>点评记录</span>
            </button>
          </div>
        )}
      </footer>

      <style>{`
        .classroom-display-input .arco-input,
        .classroom-display-input.arco-input {
          font-size: var(--classroom-display-input-font-size) !important;
        }
        .classroom-display-input .arco-input-search-icon,
        .classroom-display-input .arco-input-clear-icon {
          font-size: var(--classroom-display-input-font-size) !important;
        }
        .classroom-display-switch {
          transform: scale(var(--classroom-display-switch-scale, 1));
          transform-origin: right center;
        }
        .classroom-display-action-button.arco-btn {
          justify-content: flex-start;
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 20px; }
        .scroll-stable { scrollbar-gutter: stable; }
        @keyframes raindrop-layered { 0% { transform: translateY(0); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 0.8; } 100% { transform: translateY(120vh); opacity: 0; } }
        .animate-raindrop-layered { animation: raindrop-layered linear infinite; }
        @keyframes toast-slide-down { 0% { opacity: 0; margin-top: -16px; } 100% { opacity: 1; margin-top: 0; } }
        .toast-slide-down { animation: toast-slide-down 0.3s ease-out; }
        @keyframes random-card-shuffle { 0% { transform: translateY(0) scale(1); filter: blur(0px); } 35% { transform: translateY(-8px) scale(1.02); filter: blur(0.4px); } 70% { transform: translateY(6px) scale(0.99); filter: blur(0.6px); } 100% { transform: translateY(0) scale(1); filter: blur(0px); } }
        .animate-random-card-shuffle { animation: random-card-shuffle 0.38s ease-in-out infinite; }
        @keyframes random-scan { 0% { transform: translateX(-50%) translateY(-24px); opacity: 0; } 15% { opacity: 1; } 50% { transform: translateX(-50%) translateY(140px); opacity: 0.9; } 85% { opacity: 1; } 100% { transform: translateX(-50%) translateY(300px); opacity: 0; } }
        .animate-random-scan { animation: random-scan 1.2s ease-in-out infinite; }
        @keyframes gold-finish-burst { 0% { box-shadow: 0 0 0 0 rgba(251,191,36,0); } 30% { box-shadow: 0 0 0 20px rgba(251,191,36,0.4); } 60% { box-shadow: 0 0 0 40px rgba(251,191,36,0); } 100% { box-shadow: 0 0 0 0 rgba(251,191,36,0); } }
        .animate-gold-finish-burst { animation: gold-finish-burst 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards; }
        .will-change-transform { will-change: transform; }
      `}</style>
    </div>
  );
};

export default SmartBigScreen;
