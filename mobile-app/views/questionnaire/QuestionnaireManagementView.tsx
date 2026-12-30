import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  ClipboardCheck,
  Copy,
  Eye,
  FileText,
  Hash,
  ImageOff,
  ImagePlus,
  ListChecks,
  ListTree,
  ListPlus,
  MessageSquareText,
  Minus,
  MoreHorizontal,
  Palette,
  RotateCcw,
  Settings,
  QrCode,
  Star,
  Target,
  TextCursorInput,
  Trash2,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react';
import type { ClassInfo, Student } from '../../types';
import type { TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import { getTeacherClassDisplayName } from '../../domain/teacherSpaceAccess';
import FormBuilder, { type FormFieldTypeOption } from '../../components/form-builder/FormBuilder';
import FormOutlineSorter, { type FormOutlineValue } from '../../components/form-builder/FormOutlineSorter';
import GrowthFieldCategoryPicker from '../../components/growth/GrowthFieldCategoryPicker';
import AutoResizeTextarea from '../../components/ui/AutoResizeTextarea';
import MobileClassCascadePicker from '../../components/ui/MobileClassCascadePicker';
import CompactSegmentedControl from '../../components/ui/CompactSegmentedControl';
import TextSelectionControl from '../../components/ui/TextSelectionControl';
import MobileFloatingCreateButton from '../../components/ui/MobileFloatingCreateButton';
import MobileBottomSheet from '../../components/ui/MobileBottomSheet';
import MobileConfirmSheet from '../../components/ui/MobileConfirmSheet';
import MobileDocumentTitleInput from '../../components/ui/MobileDocumentTitleInput';
import MobileEmptyState from '../../components/ui/MobileEmptyState';
import MobileToast from '../../components/ui/MobileToast';
import MobileQrInviteSheet from '../../components/ui/MobileQrInviteSheet';
import MobileSearchInput from '../../components/ui/MobileSearchInput';
import { ASSETS } from '../../assets/images';
import AssignedQuestionnaireView from '../../../components/parent-app/AssignedQuestionnaireView';
import QuestionnaireHeaderImage from '../../../components/questionnaire/QuestionnaireHeaderImage';
import { FormImageAnswerGallery, FormImageUploadField } from '../../../components/questionnaire/FormImageUploadField';
import {
  DEFAULT_IMAGE_UPLOAD_MAX_COUNT,
  normalizeFormFieldSettings,
  createFormSectionId,
  createFormSubFieldId,
  type ConfigurableFormField,
  type FormLayoutMode,
  type FormSection,
} from '../../../shared/formDefinition';
import {
  getQuestionnaireThemeCssVariables,
  getQuestionnaireHeaderImage,
  getQuestionnaireThemeIdForArchiveTheme,
  questionnaireHeaderImageOptions,
  questionnaireThemeOptions,
  type QuestionnaireHeaderImageId,
  type QuestionnaireThemeId,
} from '../../../shared/questionnaireThemeTokens';
import {
  QUESTIONNAIRE_STORE_EVENT,
  createQuestionId,
  createQuestionnaireId,
  deleteQuestionnaireDraftsForSource,
  deleteDraftQuestionnaire,
  ensureQuestionnaireInviteCode,
  formatQuestionnaireAnswer,
  getActiveQuestionnaireTargets,
  getQuestionnaireAnswerValidationError,
  getQuestionnaireImageUrls,
  getQuestionnaireMultiFillValues,
  getCompletionRate,
  getQuestionnaireCompletedCount,
  getQuestionnaireContentType,
  getQuestionnaireCollectionMode,
  getQuestionnaireResultRecords,
  getQuestionnaireRespondentRole,
  hasGrowthCollectionFields,
  inferQuestionnaireContentType,
  isQuestionnaireChoiceAnswer,
  isBodyGrowthQuestion,
  getPendingAssignedStudentCollections,
  getQuestionnaireSelectedOptions,
  getReachableTargetCount,
  getStudentCollectionCompletedCount,
  getStudentCollectionRecordsForTeacher,
  isQuestionnaireCreatedByTeacher,
  isQuestionnaireOverdue,
  isQuestionnaireFullyCollected,
  isQuestionnaireOneQuestionPerPage,
  reconcileQuestionnaireTargets,
  readQuestionnaires,
  completeStudentCollectionRecord,
  publishQuestionnaire as publishQuestionnaireRecord,
  updateQuestionnaireStatus,
  upsertQuestionnaireDraftForSource,
  writeQuestionnaires,
  type QuestionnaireQuestion,
  type QuestionnaireQuestionType,
  type QuestionnaireCollectionMode,
  type QuestionnaireRespondentRole,
  type QuestionnaireAnswer,
  type QuestionnaireRecord,
  type QuestionnaireResultRecord,
  type QuestionnaireTarget,
  type QuestionnaireStatus,
  type StudentCollectionRecord,
  type StudentAssignmentMode,
} from '../../../shared/questionnaireStore';
import { persistGrowthCollectionAnswers } from '../../../shared/growthCollectionPersistence';
import {
  getArchiveCollectionTargetPlan,
  getArchiveCollectionPrefillAnswers,
  persistArchiveCollectionAnswers,
} from '../../../shared/archiveCollectionPersistence';
import {
  createBodyGrowthQuestions,
  getBodyGrowthFieldKeys,
  type BodyGrowthFieldKey,
} from '../../../shared/growthCollectionDefinition';
import {
  GROWTH_FIELD_CONFIG_EVENT,
  getEnabledGrowthFields,
  getGrowthFieldDefinition,
  type GrowthFieldDefinition,
} from '../../../shared/studentGrowthFieldCatalog';
import {
  formatQuestionnaireCompletionTime,
  formatQuestionnaireTimestamp,
} from '../../../shared/questionnaireTime';
import {
  ARCHIVE_STORE_EVENT,
  createArchiveTemplateSnapshot,
  getArchiveGrowthMissingPolicy,
  persistArchiveWorkspace,
  readArchiveWorkspace,
  resolveArchivePeriod,
  type ArchiveField,
  type ArchiveTemplate,
  type ArchiveTemplateSnapshot,
} from '../../../shared/studentArchiveStore';

const getTeacherQuestionnaireThemeStyle = (themeId: QuestionnaireThemeId) => (
  getQuestionnaireThemeCssVariables(themeId, { inputAppearance: 'teacher-mobile' }) as React.CSSProperties
);

interface QuestionnaireManagementViewProps {
  onBack: () => void;
  teacherId: string;
  teacherName: string;
  teacherAvatar: string;
  spaceId: string;
  homeroomClassIds: string[];
  classes: ClassInfo[];
  currentSpace: TeacherSpaceOption;
  allScopeLabel?: string;
  getStudentsForClass: (classId: string) => Student[];
  initialMode?: 'owned' | 'assigned';
  initialArchiveTemplateId?: string;
  initialRecordId?: string;
}

type ListFilter = 'active' | 'ended';
type DetailTab = 'data' | 'responses';
type PageMode = 'list' | 'assigned-list' | 'archived-list' | 'create' | 'detail' | 'response' | 'preview' | 'question-responses' | 'student-record';
type StudentRecordFilter = 'incomplete' | 'completed';
type ResponseFilter = 'completed' | 'pending' | 'unreachable';
type PreviewReturnMode = 'create' | 'list';
type RespondentSheetMode = 'entry';

const listFilterOptions: Array<{ value: ListFilter; label: string }> = [
  { value: 'active', label: '收集中' },
  { value: 'ended', label: '已结束' },
];

const detailTabOptions: Array<{ value: DetailTab; label: string }> = [
  { value: 'data', label: '数据' },
  { value: 'responses', label: '答卷' },
];

const studentRecordFilterOptions: Array<{ value: StudentRecordFilter; label: string }> = [
  { value: 'completed', label: '已完成' },
  { value: 'incomplete', label: '未完成' },
];

const responseFilterOptions: Array<{ value: ResponseFilter; label: string }> = [
  { value: 'completed', label: '已完成' },
  { value: 'pending', label: '未完成' },
  { value: 'unreachable', label: '未绑定' },
];

const statusMeta: Record<QuestionnaireStatus, { label: string }> = {
  active: { label: '收集中' },
  ended: { label: '已结束' },
  draft: { label: '草稿' },
  archived: { label: '已归档' },
};

const questionTypeMeta: Record<QuestionnaireQuestionType, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  single: { label: '单选题', icon: CircleDot },
  multiple: { label: '多选题', icon: ListChecks },
  rating: { label: '评分题', icon: Star },
  text: { label: '问答题', icon: MessageSquareText },
  multi_fill: { label: '多项填空题', icon: ListPlus },
  short_text: { label: '单行文本', icon: TextCursorInput },
  number: { label: '数字', icon: Hash },
  date: { label: '日期', icon: CalendarDays },
  image: { label: '图片上传', icon: ImagePlus },
};

const questionnaireFieldTypes: Array<FormFieldTypeOption<QuestionnaireQuestionType>> = [
  { value: 'single', label: '单选题', icon: CircleDot, choice: true },
  { value: 'multiple', label: '多选题', icon: ListChecks, choice: true },
  { value: 'rating', label: '评分题', icon: Star, rating: true },
  { value: 'multi_fill', label: '多项填空题', icon: ListPlus, subFields: true },
  { value: 'text', label: '问答题', icon: MessageSquareText },
  { value: 'date', label: '日期', icon: CalendarDays },
  { value: 'number', label: '数字', icon: Hash },
  { value: 'image', label: '图片上传', icon: ImagePlus },
];

const formatArchiveGradeScope = (gradeScopes: string[]) => {
  if (gradeScopes.length === 0) return '未设置年级';
  if (gradeScopes.length <= 2) return gradeScopes.join('、');
  return `${gradeScopes[0]}等${gradeScopes.length}个年级`;
};

const collectionModeMeta: Record<QuestionnaireCollectionMode, {
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  badgeClass: string;
  progressClass: string;
}> = {
  guardian_questionnaire: {
    label: '家长问卷',
    shortLabel: '家长问卷',
    icon: UsersRound,
    accentClass: 'bg-[var(--tm-audience-guardian-primary)]',
    badgeClass: 'border border-[var(--tm-audience-guardian-border)] bg-[var(--tm-audience-guardian-soft)] text-[var(--tm-audience-guardian-strong)]',
    progressClass: 'bg-[var(--tm-audience-guardian-primary)]',
  },
  student_information: {
    label: '学生信息采集',
    shortLabel: '学生采集',
    icon: UserRoundCheck,
    accentClass: 'bg-[var(--tm-audience-student-primary)]',
    badgeClass: 'border border-[var(--tm-audience-student-border)] bg-[var(--tm-audience-student-soft)] text-[var(--tm-audience-student-strong)]',
    progressClass: 'bg-[var(--tm-audience-student-primary)]',
  },
  teacher_questionnaire: {
    label: '教师问卷',
    shortLabel: '教师问卷',
    icon: ClipboardCheck,
    accentClass: 'bg-[var(--tm-audience-teacher-primary)]',
    badgeClass: 'border border-[var(--tm-audience-teacher-border)] bg-[var(--tm-audience-teacher-soft)] text-[var(--tm-audience-teacher-strong)]',
    progressClass: 'bg-[var(--tm-audience-teacher-primary)]',
  },
};

const getCollectionBadgeLabel = (record: QuestionnaireRecord) => {
  const role = getQuestionnaireRespondentRole(record);
  return role === 'teacher' ? '老师填写' : '家长填写';
};

const createRatingOptions = (count: number) => Array.from({ length: count }, (_, index) => String(index + 1));

const formatCompletedAt = (completedAt: string) => {
  const parts = completedAt.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/);
  if (!parts) return completedAt;
  const [, year, month, day, hour, minute] = parts;
  return `${Number(year)}年${Number(month)}月${Number(day)}日 ${String(Number(hour)).padStart(2, '0')}:${minute}`;
};
const QUESTIONNAIRE_TEXT_STOP_WORDS = new Set([
  '希望', '可以', '学校', '孩子', '一些', '进行', '增加', '提供', '方面', '能够', '建议', '需要', '比较', '定期', '班级',
]);
const getFrequentKeywords = (answers: string[]) => {
  if (answers.length < 6) return [];
  const counts = new Map<string, number>();
  const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
  answers.forEach(answer => {
    for (const item of segmenter.segment(answer)) {
      const word = item.segment.trim().toLowerCase();
      if (!item.isWordLike || word.length < 2 || QUESTIONNAIRE_TEXT_STOP_WORDS.has(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  });
  return Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3);
};
const getDefaultSuggestedDeadline = () => {
  const value = new Date();
  value.setDate(value.getDate() + 7);
  value.setHours(20, 0, 0, 0);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
};
const nowText = () => formatQuestionnaireTimestamp();
const demoLinkedStudentName = (student: Student) => {
  if (student.studentNo === '20250101') return '郑小磊';
  if (student.studentNo === '20250102') return '林小满';
  return student.name;
};

const ProgressBar: React.FC<{ value: number; tone?: 'positive' | 'neutral' }> = ({ value, tone = 'positive' }) => (
  <div className="h-2 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
    <div
      className={`h-full rounded-full transition-[width] [transition-duration:var(--tm-duration-panel)] ${tone === 'positive' ? 'bg-[var(--tm-status-positive)]' : 'bg-[var(--tm-text-disabled)]'}`}
      style={{ width: `${Math.max(0, Math.min(value, 100))}%` }}
    />
  </div>
);

const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }> = ({ label, className = '', children, ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition active:scale-[0.96] active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)] focus-visible:ring-offset-2 ${className}`}
    {...props}
  >
    {children}
  </button>
);

const PageHeader: React.FC<{
  title: string;
  onBack: () => void;
}> = ({ title, onBack }) => {
  return (
  <header className="sticky top-0 z-[45] flex h-11 shrink-0 items-center justify-between bg-[var(--tm-page-plain-header-bg)] pl-4 [padding-right:max(var(--tm-space-4),var(--mini-program-capsule-right-inset,0px))]">
    <button
      type="button"
      aria-label="返回"
      onClick={onBack}
      className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-colors active:bg-[var(--tm-bg-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)]"
    >
      <ChevronLeft className="h-5 w-5" />
    </button>
    <h1 className="pointer-events-none absolute inset-x-16 truncate text-center text-[length:var(--tm-font-size-section-title)] font-bold text-[var(--tm-text-primary)]">{title}</h1>
    <div className="h-11 w-11 shrink-0" aria-hidden="true" />
  </header>
  );
};

const BottomAction: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="absolute inset-x-0 bottom-0 z-30 border-t border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-glass)] px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 [box-shadow:var(--tm-shadow-navigation)] backdrop-blur-xl">
    {children}
  </div>
);

const BottomSheet: React.FC<{
  open: boolean;
  label: string;
  onDismiss: () => void;
  children: React.ReactNode;
}> = ({ open, label, onDismiss, children }) => {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-end bg-[var(--tm-mask)] backdrop-blur-[2px]" onClick={onDismiss}>
      <section
        className="w-full rounded-t-[var(--tm-radius-sheet)] bg-[var(--tm-bg-surface)] px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3 [box-shadow:var(--tm-shadow-sheet)]"
        onClick={event => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-[var(--tm-border-subtle)]" />
        {children}
      </section>
    </div>
  );
};

const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', children, ...props }) => (
  <button
    type="button"
    className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] px-5 text-[length:var(--tm-font-size-card-title)] font-bold text-[var(--tm-brand-primary-foreground)] [box-shadow:var(--tm-shadow-control)] transition active:scale-[0.98] active:bg-[var(--tm-brand-primary-pressed)] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)] focus-visible:ring-offset-2 ${className}`}
    {...props}
  >
    {children}
  </button>
);

const SecondaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', children, ...props }) => (
  <button
    type="button"
    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)] px-4 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-secondary)] [box-shadow:var(--tm-shadow-control)] transition active:scale-[0.98] active:bg-[var(--tm-bg-surface-soft)] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)] focus-visible:ring-offset-2 ${className}`}
    {...props}
  >
    {children}
  </button>
);

const SettingSwitchRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <div className="flex min-h-[64px] items-center justify-between gap-4">
    <span className="text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">{label}</span>
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex h-7 w-12 shrink-0 rounded-full p-0.5 transition ${checked ? 'bg-[var(--tm-brand-primary)]' : 'bg-[var(--tm-border-control)]'}`}
    >
      <span className={`h-6 w-6 rounded-full bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-control)] transition-all ${checked ? 'ml-5' : ''}`} />
    </button>
  </div>
);

const StudentAnswerRow: React.FC<{
  avatarSrc: string;
  studentName: string;
  className?: string;
  statusLabel: string;
  statusClassName: string;
  onClick?: () => void;
}> = ({ avatarSrc, studentName, className, statusLabel, statusClassName, onClick }) => (
  <button
    type="button"
    disabled={!onClick}
    onClick={onClick}
    className="flex min-h-[64px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] px-4 text-left transition-colors last:border-b-0 active:bg-[var(--tm-bg-surface-soft)] disabled:cursor-default"
  >
    <img src={avatarSrc} alt={`${studentName}头像`} className="h-9 w-9 shrink-0 rounded-full bg-[var(--tm-bg-surface-muted)] object-cover" />
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">{studentName}</span>
      {className && <span className="mt-0.5 block truncate text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">{className}</span>}
    </span>
    <span className="flex shrink-0 items-center gap-1.5">
      <span className={`rounded-full px-2.5 py-1 text-[length:var(--tm-font-size-badge)] font-semibold ${statusClassName}`}>{statusLabel}</span>
    </span>
  </button>
);

const StudentIdentityRow: React.FC<{
  avatarSrc: string;
  studentName: string;
  studentClassName: string;
  className?: string;
}> = ({ avatarSrc, studentName, studentClassName, className = '' }) => (
  <div className={`flex min-w-0 items-center gap-3 ${className}`}>
    <img src={avatarSrc} alt="" className="h-10 w-10 shrink-0 rounded-full bg-[var(--tm-bg-surface-muted)] object-cover" />
    <div className="min-w-0 flex-1">
      <div className="truncate text-[length:var(--tm-font-size-body)] font-bold text-[var(--tm-text-primary)]">{studentName}</div>
      <div className="mt-0.5 truncate text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">{studentClassName}</div>
    </div>
  </div>
);

const AnswerContextMeta: React.FC<{
  studentAvatar: string;
  studentName: string;
  studentClassName: string;
  respondentRole: QuestionnaireRespondentRole;
  respondentName: string;
  respondentAvatar?: string;
  completedAt: string;
}> = ({
  studentAvatar,
  studentName,
  studentClassName,
  respondentRole,
  respondentName,
  respondentAvatar,
  completedAt,
}) => (
  <section
    className="mt-3 space-y-1.5 text-[length:var(--tm-font-size-compact)] font-medium leading-5"
    aria-label="答卷对象与填写信息"
  >
    <div className="flex min-w-0 items-center">
      <span className="shrink-0 text-[var(--tm-text-secondary)]">采集对象：</span>
      <img src={studentAvatar} alt="" className="mr-1 h-[var(--tm-font-size-compact)] w-[var(--tm-font-size-compact)] shrink-0 rounded-full object-cover" />
      <span className="min-w-0 truncate text-[var(--tm-text-secondary)]">{studentName}（{studentClassName}）</span>
    </div>
    <div className="flex min-w-0 items-center">
      <span className="shrink-0 text-[var(--tm-text-secondary)]">填写人员：</span>
      {respondentRole === 'teacher' ? (
        <img src={respondentAvatar ?? ASSETS.AVATAR.TEACHER_DEFAULT} alt="" className="mr-1 h-[var(--tm-font-size-compact)] w-[var(--tm-font-size-compact)] shrink-0 rounded-full object-cover" />
      ) : (
        <UsersRound className="mr-1 h-[var(--tm-font-size-compact)] w-[var(--tm-font-size-compact)] shrink-0 text-[var(--tm-text-secondary)]" aria-hidden="true" />
      )}
      <span className="min-w-0 truncate text-[var(--tm-text-secondary)]">{respondentName}</span>
    </div>
    <div className="flex min-w-0 items-center">
      <span className="shrink-0 text-[var(--tm-text-secondary)]">填写日期：</span>
      <span className="min-w-0 truncate tabular-nums text-[var(--tm-text-secondary)]">{completedAt}</span>
    </div>
  </section>
);

const editorToolButton = 'flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-[var(--tm-radius-control-compact)] bg-transparent text-[length:var(--tm-font-size-badge)] font-semibold leading-none text-[var(--tm-text-secondary)] transition active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)] disabled:opacity-35';
const collectionActionTile = 'flex min-h-[52px] items-center justify-center gap-2 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-muted)] px-3 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)] transition active:scale-[0.98] active:bg-[var(--tm-bg-surface-soft)]';

const StepIndicator: React.FC<{ current: number }> = ({ current }) => (
  <div className="grid grid-cols-3 gap-2 px-5 py-4" aria-label={`创建进度，第${current}步，共3步`}>
    {['采集内容', '学生范围', '确认发布'].map((label, index) => {
      const step = index + 1;
      const active = step === current;
      const complete = step < current;
      return (
        <div key={label} className="min-w-0">
          <div className={`h-1.5 rounded-full ${complete || active ? 'bg-[var(--tm-brand-primary)]' : 'bg-[var(--tm-bg-surface-muted)]'}`} />
          <div className="mt-2 truncate text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-primary)]">
            {label}
          </div>
        </div>
      );
    })}
  </div>
);

interface StudentCollectionFormProps {
  record: QuestionnaireRecord;
  answers: Record<string, QuestionnaireAnswer>;
  editable: boolean;
  activeQuestionIndex?: number;
  onAnswerChange: (questionId: string, answer: QuestionnaireAnswer) => void;
}

interface StudentCollectionQuestionGroup {
  id: string;
  label?: string;
  sectionId?: string;
  questions: Array<{ question: QuestionnaireQuestion; index: number }>;
}

const getStudentCollectionQuestionGroups = (record: QuestionnaireRecord): StudentCollectionQuestionGroup[] => {
  if (record.layoutMode !== 'grouped') {
    return [{ id: 'flat', questions: record.questions.map((question, index) => ({ question, index })) }];
  }

  return record.questions.reduce<StudentCollectionQuestionGroup[]>((groups, question, index) => {
    const section = record.sections?.find(item => item.id === question.sectionId);
    const previousGroup = groups[groups.length - 1];
    if (!previousGroup || previousGroup.sectionId !== question.sectionId) {
      groups.push({
        id: `${question.sectionId ?? 'ungrouped'}-${groups.length}`,
        label: section?.label,
        sectionId: question.sectionId,
        questions: [{ question, index }],
      });
      return groups;
    }

    previousGroup.questions.push({ question, index });
    return groups;
  }, []);
};

const StudentCollectionForm: React.FC<StudentCollectionFormProps> = ({
  record,
  answers,
  editable,
  activeQuestionIndex,
  onAnswerChange,
}) => {
  const renderQuestion = (question: QuestionnaireQuestion, index: number) => {
    const answer = answers[question.id];
    const selectedOptions = getQuestionnaireSelectedOptions(answer);
    const customText = isQuestionnaireChoiceAnswer(answer) ? answer.customText : {};
    const settings = normalizeFormFieldSettings(question.type, question.settings, question.options);
    const inputId = `student-collection-${question.id}`;
    return (
      <div key={question.id} className="px-4 py-4">
        <label htmlFor={['short_text', 'text', 'number', 'date'].includes(question.type) ? inputId : undefined} className="block text-[length:var(--tm-font-size-question-title)] font-bold leading-[1.45] text-[var(--tm-text-primary)]">
          {index + 1}. {question.title}{question.required && <span className="ml-1 text-[var(--tm-status-negative-strong)]" aria-label="必填">*</span>}
        </label>
        {question.type === 'short_text' && <input id={inputId} disabled={!editable} value={typeof answer === 'string' ? answer : ''} onChange={event => onAnswerChange(question.id, event.target.value)} className="mt-3 h-[52px] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3 text-[length:var(--tm-font-size-control)] font-medium text-[var(--tm-input-text)] outline-none focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)] disabled:cursor-not-allowed disabled:border-[var(--tm-input-disabled-border)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] disabled:opacity-100" />}
        {question.type === 'text' && <textarea id={inputId} disabled={!editable} value={typeof answer === 'string' ? answer : ''} onChange={event => onAnswerChange(question.id, event.target.value)} rows={4} className="mt-3 min-h-[120px] w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3 py-3 text-[length:var(--tm-font-size-control)] font-medium leading-6 text-[var(--tm-input-text)] outline-none focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)] disabled:cursor-not-allowed disabled:border-[var(--tm-input-disabled-border)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] disabled:opacity-100" />}
        {question.type === 'number' && <input id={inputId} disabled={!editable} type="number" inputMode="decimal" min={settings.minValue} max={settings.maxValue} step={settings.numberFormat === 'decimal-1' ? 0.1 : settings.numberFormat === 'decimal-2' ? 0.01 : 1} value={typeof answer === 'number' || typeof answer === 'string' ? answer : ''} onChange={event => onAnswerChange(question.id, event.target.value)} className="mt-3 h-[52px] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3 text-[length:var(--tm-font-size-control)] font-medium tabular-nums text-[var(--tm-input-text)] outline-none focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)] disabled:cursor-not-allowed disabled:border-[var(--tm-input-disabled-border)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] disabled:opacity-100" />}
        {question.type === 'date' && <input id={inputId} disabled={!editable} type={settings.dateFormat === 'year' ? 'number' : settings.dateFormat === 'ym' ? 'month' : 'date'} inputMode={settings.dateFormat === 'year' ? 'numeric' : undefined} min={settings.dateFormat === 'year' ? 1900 : undefined} max={settings.dateFormat === 'year' ? 2100 : undefined} value={typeof answer === 'string' || typeof answer === 'number' ? answer : ''} onChange={event => onAnswerChange(question.id, event.target.value)} className="mt-3 h-[52px] w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3 text-[length:var(--tm-font-size-control)] font-medium text-[var(--tm-input-text)] outline-none focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)] disabled:cursor-not-allowed disabled:border-[var(--tm-input-disabled-border)] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] disabled:opacity-100" />}
        {(question.type === 'single' || question.type === 'multiple') && (
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={question.title}>
            {question.options.map(option => {
              const selected = selectedOptions.includes(option);
              const maxReached = question.type === 'multiple' && !selected && selectedOptions.length >= (settings.maxSelections ?? question.options.length);
              const showCustomInput = selected && question.customAnswerOptions?.includes(option);
              return (
                <div key={option} className={`overflow-hidden rounded-[var(--tm-radius-control-compact)] border ${selected ? 'border-[var(--tm-border-control)] bg-[var(--tm-bg-surface-soft)]' : 'border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]'}`}>
                  <button
                    type="button"
                    disabled={!editable || maxReached}
                    aria-pressed={selected}
                    onClick={() => {
                      const nextSelected = question.type === 'multiple'
                        ? selected ? selectedOptions.filter(item => item !== option) : [...selectedOptions, option]
                        : [option];
                      const nextCustomText = Object.fromEntries(Object.entries(customText).filter(([key]) => nextSelected.includes(key)));
                      onAnswerChange(question.id, question.customAnswerOptions?.length
                        ? { selectedOptions: nextSelected, customText: nextCustomText }
                        : question.type === 'multiple' ? nextSelected : nextSelected[0] ?? '');
                    }}
                    className={`flex min-h-[52px] w-full items-center gap-2.5 px-3 text-left text-[length:var(--tm-font-size-control)] font-medium transition active:scale-[0.98] disabled:active:scale-100 disabled:opacity-45 ${selected ? 'text-[var(--tm-text-primary)]' : 'text-[var(--tm-text-secondary)]'}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center border ${question.type === 'single' ? 'rounded-full' : 'rounded-[6px]'} ${selected ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]' : 'border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)]'}`}>
                      {selected && (question.type === 'single' ? <span className="h-2 w-2 rounded-full bg-[var(--tm-brand-primary-foreground)]" /> : <Check className="h-3 w-3" strokeWidth={3} />)}
                    </span>
                    <span>{option}</span>
                  </button>
                  {showCustomInput && (
                    <div className="px-3 pb-3">
                      <input
                        disabled={!editable}
                        value={customText[option] ?? ''}
                        onChange={event => onAnswerChange(question.id, { selectedOptions, customText: { ...customText, [option]: event.target.value } })}
                        placeholder="请补充填写"
                        aria-label={`${option}补充内容`}
                        className="h-11 w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3 text-[length:var(--tm-font-size-control)] font-medium text-[var(--tm-input-text)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)] disabled:cursor-not-allowed disabled:border-[var(--tm-input-disabled-border)] disabled:bg-[var(--tm-input-disabled-bg)]"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {question.type === 'rating' && <div className="mt-3 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">{formatQuestionnaireAnswer(answer)}</div>}
        {question.type === 'image' && (
          <div className="mt-3">
            <FormImageUploadField
              images={getQuestionnaireImageUrls(answer)}
              maxImages={settings.maxImages ?? DEFAULT_IMAGE_UPLOAD_MAX_COUNT}
              label={question.title}
              disabled={!editable}
              onChange={nextImages => onAnswerChange(question.id, { images: nextImages })}
            />
          </div>
        )}
      </div>
    );
  };

  if (activeQuestionIndex !== undefined) {
    const activeQuestion = record.questions[activeQuestionIndex];
    if (!activeQuestion) return null;
    const section = record.layoutMode === 'grouped'
      ? record.sections?.find(item => item.id === activeQuestion.sectionId)
      : undefined;
    return (
      <section>
        {section?.label && <h2 className="mb-2 px-1 text-[length:var(--tm-font-size-form-group-label)] font-semibold leading-5 text-[var(--tm-text-secondary)]">{section.label}</h2>}
        <section className="overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
          {renderQuestion(activeQuestion, activeQuestionIndex)}
        </section>
      </section>
    );
  }

  return (
    <section className="space-y-[var(--tm-layout-card-gap)]">
      {getStudentCollectionQuestionGroups(record).map(questionGroup => (
        <div key={questionGroup.id}>
          {questionGroup.label && <h2 className="mb-2 px-1 text-[length:var(--tm-font-size-form-group-label)] font-semibold leading-5 text-[var(--tm-text-secondary)]">{questionGroup.label}</h2>}
          <section className="divide-y divide-[var(--tm-border-subtle)] overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
            {questionGroup.questions.map(({ question, index }) => renderQuestion(question, index))}
          </section>
        </div>
      ))}
    </section>
  );
};

const emptyQuestion = (type: QuestionnaireQuestionType, sectionId?: string): QuestionnaireQuestion => ({
  id: createQuestionId(),
  type,
  title: '',
  required: true,
  options: type === 'single' || type === 'multiple' ? ['选项1', '选项2'] : type === 'rating' ? createRatingOptions(5) : [],
  customAnswerOptions: [],
  subFields: type === 'multi_fill'
    ? Array.from({ length: 2 }, () => ({ id: createFormSubFieldId(), label: '', required: true }))
    : undefined,
  sectionId,
  settings: normalizeFormFieldSettings(type, undefined, type === 'single' || type === 'multiple' ? ['选项1', '选项2'] : type === 'rating' ? createRatingOptions(5) : []),
});

const createArchiveQuestion = (
  templateId: string,
  field: ArchiveField,
  sectionId?: string,
): QuestionnaireQuestion => ({
  id: `archive-${templateId}-${field.id}`,
  type: field.type,
  title: field.label,
  required: field.required,
  options: [...field.options],
  customAnswerOptions: [...(field.customAnswerOptions ?? [])],
  subFields: field.subFields ? field.subFields.map(subField => ({ ...subField })) : undefined,
  settings: field.settings,
  sectionId,
  archiveTemplateId: templateId,
  archiveFieldId: field.id,
  archiveFieldSemanticKey: field.semanticKey,
});

const QuestionnaireManagementView: React.FC<QuestionnaireManagementViewProps> = ({
  onBack,
  teacherId,
  teacherName,
  teacherAvatar,
  spaceId,
  homeroomClassIds,
  classes,
  currentSpace,
  allScopeLabel = '全部班级',
  getStudentsForClass,
  initialMode = 'owned',
  initialArchiveTemplateId,
  initialRecordId,
}) => {
  const [records, setRecords] = useState<QuestionnaireRecord[]>(() => readQuestionnaires());
  const [pageMode, setPageMode] = useState<PageMode>(initialRecordId ? 'detail' : initialMode === 'assigned' ? 'assigned-list' : 'list');
  const [recordOrigin, setRecordOrigin] = useState<'list' | 'assigned-list'>('list');
  const [listFilter, setListFilter] = useState<ListFilter>('active');
  const [activeRecordId, setActiveRecordId] = useState(initialRecordId ?? '');
  const [detailTab, setDetailTab] = useState<DetailTab>('data');
  const [activeResultRecord, setActiveResultRecord] = useState<QuestionnaireResultRecord | null>(null);
  const [activeQuestionId, setActiveQuestionId] = useState('');
  const [activeQuestionSubFieldId, setActiveQuestionSubFieldId] = useState('');
  const [questionResponseSearch, setQuestionResponseSearch] = useState('');
  const [questionResponseClass, setQuestionResponseClass] = useState('all');
  const [visibleQuestionResponseCount, setVisibleQuestionResponseCount] = useState(20);
  const [responseFilter, setResponseFilter] = useState<ResponseFilter>('completed');
  const [createStep, setCreateStep] = useState(1);
  const [respondentRole, setRespondentRole] = useState<QuestionnaireRespondentRole>('guardian');
  const [collectionMode, setCollectionMode] = useState<QuestionnaireCollectionMode>('guardian_questionnaire');
  const [studentAssignmentMode, setStudentAssignmentMode] = useState<StudentAssignmentMode>('creator');
  const [draftId, setDraftId] = useState('');
  const [isEditingExistingDraft, setIsEditingExistingDraft] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftLayoutMode, setDraftLayoutMode] = useState<FormLayoutMode>('flat');
  const [draftSections, setDraftSections] = useState<FormSection[]>([]);
  const [draftOneQuestionPerPage, setDraftOneQuestionPerPage] = useState(true);
  const [draftQuestions, setDraftQuestions] = useState<QuestionnaireQuestion[]>([]);
  const [draftQuestionOrderIds, setDraftQuestionOrderIds] = useState<string[]>([]);
  const [draftGrowthFields, setDraftGrowthFields] = useState<BodyGrowthFieldKey[]>([]);
  const [draftGrowthRecordDate, setDraftGrowthRecordDate] = useState('');
  const [enabledGrowthFields, setEnabledGrowthFields] = useState<GrowthFieldDefinition[]>(() => getEnabledGrowthFields(spaceId));
  const [draftGrowthSectionIds, setDraftGrowthSectionIds] = useState<Record<string, string>>({});
  const [draftArchiveTemplateId, setDraftArchiveTemplateId] = useState('');
  const [draftArchiveTemplateSnapshot, setDraftArchiveTemplateSnapshot] = useState<ArchiveTemplateSnapshot | null>(null);
  const [draftArchivePeriodKey, setDraftArchivePeriodKey] = useState('');
  const [draftArchivePeriodLabel, setDraftArchivePeriodLabel] = useState('');
  const [draftThemeId, setDraftThemeId] = useState<QuestionnaireThemeId>('classic-red');
  const [draftHeaderImageId, setDraftHeaderImageId] = useState<QuestionnaireHeaderImageId>('none');
  const [previewRecord, setPreviewRecord] = useState<QuestionnaireRecord | null>(null);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, QuestionnaireAnswer>>({});
  const [previewReturnMode, setPreviewReturnMode] = useState<PreviewReturnMode>('list');
  const [studentQuestionIndex, setStudentQuestionIndex] = useState(0);
  const [showQuestionnaireIntro, setShowQuestionnaireIntro] = useState(false);
  const [selectedClassIds, setSelectedClassIds] = useState<Set<string>>(new Set());
  const [activeScopeGrade, setActiveScopeGrade] = useState(classes[0]?.gradeLevel ?? '');
  const [hasSuggestedDeadline, setHasSuggestedDeadline] = useState(false);
  const [suggestedDeadline, setSuggestedDeadline] = useState('');
  const [showAssignmentSheet, setShowAssignmentSheet] = useState(false);
  const [showGrowthDateSheet, setShowGrowthDateSheet] = useState(false);
  const [respondentSheetMode, setRespondentSheetMode] = useState<RespondentSheetMode | null>(null);
  const [showCreateSourceSheet, setShowCreateSourceSheet] = useState(false);
  const [pendingCreateRespondentRole, setPendingCreateRespondentRole] = useState<QuestionnaireRespondentRole>('guardian');
  const [createEntryArchiveTemplateId, setCreateEntryArchiveTemplateId] = useState('');
  const [showRecordMenu, setShowRecordMenu] = useState(false);
  const [activeListActionId, setActiveListActionId] = useState('');
  const [showDraftRecoverySheet, setShowDraftRecoverySheet] = useState(false);
  const [draftRecoveryRole, setDraftRecoveryRole] = useState<QuestionnaireRespondentRole>('guardian');
  const [showOutlineSheet, setShowOutlineSheet] = useState(false);
  const [showAppearanceSheet, setShowAppearanceSheet] = useState(false);
  const [showBasicSettingsSheet, setShowBasicSettingsSheet] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [closeConfirmRecordId, setCloseConfirmRecordId] = useState('');
  const [inviteRecordId, setInviteRecordId] = useState('');
  const [studentRecordFilter, setStudentRecordFilter] = useState<StudentRecordFilter>('completed');
  const [studentRecordSearch, setStudentRecordSearch] = useState('');
  const [activeStudentNo, setActiveStudentNo] = useState('');
  const [studentRecordAnswers, setStudentRecordAnswers] = useState<Record<string, QuestionnaireAnswer>>({});
  const [toast, setToast] = useState('');
  const [stepOneValidationAttempt, setStepOneValidationAttempt] = useState(0);
  const readCurrentArchiveWorkspace = () => readArchiveWorkspace({
    spaceId,
    teacherName,
    classes,
    homeroomClassIds,
    getStudentsForClass,
  });
  const [archiveWorkspace, setArchiveWorkspace] = useState(readCurrentArchiveWorkspace);

  useEffect(() => {
    const refresh = () => setRecords(readQuestionnaires());
    window.addEventListener(QUESTIONNAIRE_STORE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(QUESTIONNAIRE_STORE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    const refresh = () => setEnabledGrowthFields(getEnabledGrowthFields(spaceId));
    refresh();
    window.addEventListener(GROWTH_FIELD_CONFIG_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(GROWTH_FIELD_CONFIG_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [spaceId]);

  useEffect(() => {
    const refresh = () => setArchiveWorkspace(readCurrentArchiveWorkspace());
    window.addEventListener(ARCHIVE_STORE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ARCHIVE_STORE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [spaceId, teacherName, classes, homeroomClassIds, getStudentsForClass]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const availableClasses = useMemo(() => classes, [classes]);
  const getClassDisplayName = (classId: string, fallback: string) => {
    const classInfo = availableClasses.find(item => item.id === classId)
      ?? classes.find(item => item.name === fallback);
    return classInfo ? getTeacherClassDisplayName(classInfo, currentSpace) : fallback;
  };
  const gradeGroups = useMemo(() => {
    const groups = new Map<string, ClassInfo[]>();
    availableClasses.forEach(classInfo => {
      const gradeClasses = groups.get(classInfo.gradeLevel) ?? [];
      gradeClasses.push(classInfo);
      groups.set(classInfo.gradeLevel, gradeClasses);
    });
    return Array.from(groups, ([gradeLevel, gradeClasses]) => ({
      gradeLevel,
      classes: gradeClasses,
    }));
  }, [availableClasses]);
  const allAvailableStudents = useMemo(() => availableClasses.flatMap(classInfo => (
    getStudentsForClass(classInfo.id)
      .filter(student => (student.status ?? 'active') === 'active')
      .map(student => ({ classInfo, student }))
  )), [availableClasses, getStudentsForClass]);
  const studentRosterByNo = useMemo(() => new Map(allAvailableStudents.flatMap(({ student }) => (
    student.studentNo ? [[student.studentNo, student] as const] : []
  ))), [allAvailableStudents]);
  const getStudentAvatar = (studentNo: string) => (
    studentRosterByNo.get(studentNo)?.avatar ?? ASSETS.AVATAR.STUDENT_GIRL_DEFAULT
  );
  const activeStudentCountByClassId = useMemo(() => {
    const counts = new Map<string, number>();
    allAvailableStudents.forEach(({ classInfo }) => counts.set(classInfo.id, (counts.get(classInfo.id) ?? 0) + 1));
    return counts;
  }, [allAvailableStudents]);
  const ownedRecords = records.filter(record => (
    record.spaceId === spaceId
    && record.growthTemplate !== 'semester_goal'
    && isQuestionnaireCreatedByTeacher(record, teacherId, teacherName)
  ));
  const visibleRecords = ownedRecords;
  const filteredRecords = visibleRecords.filter(record => record.status === listFilter);
  const ownedDrafts = ownedRecords.filter(record => record.status === 'draft');
  const activeListActionRecord = visibleRecords.find(record => record.id === activeListActionId && record.status !== 'draft') ?? null;
  const archivedRecords = visibleRecords.filter(record => record.status === 'archived');
  const activeRecord = records.find(record => (
    record.id === activeRecordId
    && record.spaceId === spaceId
    && record.growthTemplate !== 'semester_goal'
    && (
      isQuestionnaireCreatedByTeacher(record, teacherId, teacherName)
      || (recordOrigin === 'assigned-list'
        && getStudentCollectionRecordsForTeacher(record, teacherId, teacherName).length > 0)
    )
  )) ?? null;
  const closeConfirmRecord = ownedRecords.find(record => record.id === closeConfirmRecordId && record.status === 'active') ?? null;
  const inviteRecord = ownedRecords.find(record => record.id === inviteRecordId) ?? null;
  const canManageActiveListActionRecord = activeListActionRecord
    ? isQuestionnaireCreatedByTeacher(activeListActionRecord, teacherId, teacherName)
    : false;
  const canManageActiveRecord = activeRecord
    ? isQuestionnaireCreatedByTeacher(activeRecord, teacherId, teacherName)
    : false;
  const assignedRecords = getPendingAssignedStudentCollections(records, teacherId, teacherName, spaceId)
    .filter(record => record.growthTemplate !== 'semester_goal');
  const availableArchiveTemplates = useMemo(() => archiveWorkspace.templates
    .filter(template => template.origin === 'school' && template.status === 'published' && !template.deletedAt)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)), [archiveWorkspace.templates]);
  const draftArchiveGrowthFields = useMemo(() => (draftArchiveTemplateSnapshot?.growthFields ?? [])
    .flatMap(field => getGrowthFieldDefinition(field.key as BodyGrowthFieldKey) ? [field.key as BodyGrowthFieldKey] : []), [draftArchiveTemplateSnapshot]);
  const effectiveGrowthFields = useMemo(() => Array.from(new Set([
    ...draftArchiveGrowthFields,
    ...draftGrowthFields,
  ])), [draftArchiveGrowthFields, draftGrowthFields]);
  const availableGrowthFieldOptions = useMemo(() => {
    const enabledKeys = new Set(enabledGrowthFields.map(item => item.key));
    const legacySelected = effectiveGrowthFields
      .filter(key => !enabledKeys.has(key))
      .map(getGrowthFieldDefinition)
      .filter((item): item is GrowthFieldDefinition => Boolean(item));
    return [...enabledGrowthFields, ...legacySelected];
  }, [effectiveGrowthFields, enabledGrowthFields]);
  const getDraftGrowthQuestions = () => {
    const fallbackSectionId = draftLayoutMode === 'grouped' ? draftSections[0]?.id : undefined;
    const archiveGrowthRequiredByKey = new Map((draftArchiveTemplateSnapshot?.growthFields ?? []).map(field => (
      [field.key, getArchiveGrowthMissingPolicy(field) === 'required'] as const
    )));
    const firstGrowthSectionId = effectiveGrowthFields
      .map(key => draftGrowthSectionIds[key])
      .find(sectionId => draftSections.some(section => section.id === sectionId));
    return createBodyGrowthQuestions(effectiveGrowthFields, false).map(question => ({
      ...question,
      required: question.growthFieldKey
        ? archiveGrowthRequiredByKey.get(question.growthFieldKey) ?? question.required
        : question.required,
      sectionId: draftLayoutMode === 'grouped'
        ? question.growthRecordedAt
          ? firstGrowthSectionId ?? fallbackSectionId
          : draftSections.some(section => section.id === draftGrowthSectionIds[question.growthFieldKey ?? ''])
            ? draftGrowthSectionIds[question.growthFieldKey ?? '']
            : fallbackSectionId
        : undefined,
    }));
  };
  const getDraftArchiveQuestions = () => (draftArchiveTemplateSnapshot?.fields ?? []).map(field => (
    createArchiveQuestion(
      draftArchiveTemplateId,
      field,
      draftLayoutMode === 'grouped' && draftSections.some(section => section.id === field.sectionId)
        ? field.sectionId
        : draftLayoutMode === 'grouped'
          ? draftSections[0]?.id
          : undefined,
    )
  ));
  const getAllDraftQuestions = () => {
    const questions = [...getDraftGrowthQuestions(), ...getDraftArchiveQuestions(), ...draftQuestions];
    const recordedAtQuestions = questions.filter(question => question.growthRecordedAt);
    const visibleQuestions = questions.filter(question => !question.growthRecordedAt);
    const orderIndex = new Map(draftQuestionOrderIds.map((id, index) => [id, index]));
    const sourceIndex = new Map(visibleQuestions.map((question, index) => [question.id, index]));
    const orderedVisibleQuestions = [...visibleQuestions].sort((left, right) => (
      (orderIndex.get(left.id) ?? draftQuestionOrderIds.length + (sourceIndex.get(left.id) ?? 0))
      - (orderIndex.get(right.id) ?? draftQuestionOrderIds.length + (sourceIndex.get(right.id) ?? 0))
    ));
    const orderedQuestions = [...recordedAtQuestions, ...orderedVisibleQuestions];
    if (draftLayoutMode !== 'grouped') return orderedQuestions;
    const assignedIds = new Set<string>();
    const grouped = draftSections.flatMap(section => orderedQuestions.filter(question => {
      if (question.sectionId !== section.id) return false;
      assignedIds.add(question.id);
      return true;
    }));
    return [...grouped, ...orderedQuestions.filter(question => !assignedIds.has(question.id))];
  };
  const validStructure = draftLayoutMode === 'flat' || (
    draftSections.length > 0
    && getAllDraftQuestions().every(question => Boolean(question.sectionId) && draftSections.some(section => section.id === question.sectionId))
  );
  const stepOneFieldErrors = useMemo(() => Object.fromEntries(draftQuestions.flatMap(question => {
    const error: { label?: string; options?: string; subFields?: string } = {};
    if (!question.title.trim()) error.label = '请输入题目名称';
    if (!['text', 'short_text', 'multi_fill', 'number', 'date', 'image'].includes(question.type) && question.options.filter(option => option.trim()).length < 2) {
      error.options = '请至少填写2个选项';
    }
    if (question.type === 'multi_fill') {
      const subFields = question.subFields ?? [];
      const labels = subFields.map(subField => subField.label.trim());
      if (subFields.length < 2) error.subFields = '请至少添加2个填空项';
      else if (subFields.length > 6) error.subFields = '最多添加6个填空项';
      else if (labels.some(label => !label)) error.subFields = '请填写所有填空项名称';
      else if (new Set(labels).size !== labels.length) error.subFields = '填空项名称不能重复';
    }
    return error.label || error.options || error.subFields ? [[question.id, error] as const] : [];
  })), [draftQuestions]);
  const stepOneTitleError = !draftTitle.trim()
    ? '请输入标题'
    : '';
  const stepOneListError = draftLayoutMode === 'grouped' && draftSections.length === 0
    ? '请先添加分组'
    : getAllDraftQuestions().length === 0
      ? '请至少添加1个题目'
      : !validStructure
        ? '请为所有题目选择分组'
        : '';
  const stepOneGrowthDateError = effectiveGrowthFields.length > 0 && !draftGrowthRecordDate
    ? '请选择记录日期'
    : '';
  const validStepOne = !stepOneTitleError && !stepOneListError && !stepOneGrowthDateError && Object.keys(stepOneFieldErrors).length === 0;

  const showToast = (message: string) => setToast(message);

  const openRecord = (record: QuestionnaireRecord, origin: 'list' | 'assigned-list' = 'list') => {
    if (record.status === 'draft') {
      startCreate(record);
      return;
    }
    setActiveRecordId(record.id);
    setRecordOrigin(origin);
    setDetailTab('data');
    setStudentRecordFilter(origin === 'assigned-list' ? 'incomplete' : 'completed');
    setStudentRecordSearch('');
    setPageMode('detail');
  };

  const openListRecordActions = (record: QuestionnaireRecord) => {
    setActiveRecordId(record.id);
    setActiveListActionId(record.id);
  };

  const viewListRecord = () => {
    if (!activeListActionRecord) return;
    setActiveListActionId('');
    openRecord(activeListActionRecord, 'list');
  };

  const previewListRecord = () => {
    if (!activeListActionRecord) return;
    setActiveListActionId('');
    openListPreview(activeListActionRecord);
  };

  const openQuestionResponses = (questionId: string, subFieldId = '') => {
    setActiveQuestionId(questionId);
    setActiveQuestionSubFieldId(subFieldId);
    setQuestionResponseSearch('');
    setQuestionResponseClass('all');
    setVisibleQuestionResponseCount(20);
    setPageMode('question-responses');
  };

  const startCreate = (
    record?: QuestionnaireRecord,
    nextRespondentRole: QuestionnaireRespondentRole = 'guardian',
    nextArchiveTemplateId = '',
  ) => {
    const resolvedRole = record ? getQuestionnaireRespondentRole(record) : nextRespondentRole;
    const resolvedMode: QuestionnaireCollectionMode = resolvedRole === 'teacher' ? 'student_information' : 'guardian_questionnaire';
    const archiveTemplateId = record?.archiveTemplateId ?? nextArchiveTemplateId;
    const archiveTemplate = archiveWorkspace.templates.find(item => item.id === archiveTemplateId && !item.deletedAt);
    const baseArchiveTemplateSnapshot = record?.archiveTemplateSnapshot
      ?? (archiveTemplate ? createArchiveTemplateSnapshot(archiveTemplate) : null);
    const recordArchiveSectionByFieldId = new Map((record?.questions ?? []).flatMap(question => (
      question.archiveFieldId && question.sectionId ? [[question.archiveFieldId, question.sectionId] as const] : []
    )));
    const recordArchiveSectionByGrowthKey = new Map((record?.questions ?? []).flatMap(question => (
      question.growthFieldKey && question.sectionId ? [[question.growthFieldKey, question.sectionId] as const] : []
    )));
    const archiveTemplateSnapshot = baseArchiveTemplateSnapshot ? {
      ...baseArchiveTemplateSnapshot,
      sections: baseArchiveTemplateSnapshot.sections.map(section => ({ ...section })),
      growthFields: baseArchiveTemplateSnapshot.growthFields.map(field => ({
        ...field,
        sectionId: recordArchiveSectionByGrowthKey.get(field.key as BodyGrowthFieldKey) ?? field.sectionId,
      })),
      growthModules: baseArchiveTemplateSnapshot.growthModules.map(module => ({ ...module })),
      fields: baseArchiveTemplateSnapshot.fields.map(field => ({
        ...field,
        sectionId: recordArchiveSectionByFieldId.get(field.id) ?? field.sectionId,
      })),
    } : null;
    const archivePeriod = archiveTemplateSnapshot
      ? resolveArchivePeriod(
          archiveTemplateSnapshot,
          record && record.status !== 'draft' ? record.createdAt.slice(0, 10) : undefined,
        )
      : null;
    setRespondentRole(resolvedRole);
    setCollectionMode(resolvedMode);
    setStudentAssignmentMode(record?.studentAssignmentMode ?? 'creator');
    setDraftId(record?.id ?? '');
    setIsEditingExistingDraft(Boolean(record));
    setDraftTitle(record?.title ?? '');
    if (!record && archiveTemplateSnapshot) setDraftTitle(`${archiveTemplateSnapshot.name}采集`);
    setDraftDescription(record?.description ?? '');
    const inheritedLayoutMode = record?.layoutMode ?? archiveTemplateSnapshot?.layoutMode ?? 'flat';
    const inheritedSections = (record?.sections ?? archiveTemplateSnapshot?.sections ?? []).map(section => ({ ...section }));
    setDraftLayoutMode(inheritedLayoutMode);
    setDraftSections(inheritedSections);
    setDraftOneQuestionPerPage(record?.oneQuestionPerPage ?? resolvedRole === 'guardian');
    const nextQuestions = record?.questions ?? [];
    const archiveGrowthKeys = new Set((archiveTemplateSnapshot?.growthFields ?? []).map(field => field.key));
    setDraftGrowthFields(getBodyGrowthFieldKeys(nextQuestions).filter(key => !archiveGrowthKeys.has(key)));
    setDraftGrowthRecordDate(record?.growthMeasurementDate ?? '');
    const nextGrowthSectionIds = Object.fromEntries(nextQuestions.flatMap(question => (
      question.growthFieldKey && question.sectionId ? [[question.growthFieldKey, question.sectionId]] : []
    )));
    if (!record && archiveTemplateSnapshot) {
      archiveTemplateSnapshot?.growthFields.forEach(field => {
        if (!getGrowthFieldDefinition(field.key as BodyGrowthFieldKey)) return;
        nextGrowthSectionIds[field.key] = inheritedLayoutMode === 'grouped'
          ? inheritedSections.some(section => section.id === field.sectionId)
            ? field.sectionId ?? ''
            : inheritedSections[0]?.id ?? ''
          : '';
      });
    }
    setDraftGrowthSectionIds(nextGrowthSectionIds);
    setDraftArchiveTemplateId(archiveTemplateId);
    setDraftArchiveTemplateSnapshot(archiveTemplateSnapshot);
    const frozenArchivePeriod = record && record.status !== 'draft'
      ? {
          key: record.archivePeriodKey ?? archivePeriod?.key ?? '',
          label: record.archivePeriodLabel ?? archivePeriod?.label ?? '',
        }
      : archivePeriod;
    setDraftArchivePeriodKey(frozenArchivePeriod?.key ?? '');
    setDraftArchivePeriodLabel(frozenArchivePeriod?.label ?? '');
    setDraftThemeId(record?.themeId ?? getQuestionnaireThemeIdForArchiveTheme(archiveTemplateSnapshot?.appearance.themeId));
    setDraftHeaderImageId(record?.headerImageId ?? archiveTemplateSnapshot?.appearance.headerImageId ?? 'none');
    setDraftQuestions(nextQuestions.filter(question => !isBodyGrowthQuestion(question) && !question.archiveFieldSemanticKey));
    const initialArchiveGrowthQuestions = createBodyGrowthQuestions(
      (archiveTemplateSnapshot?.growthFields ?? []).flatMap(field => (
        getGrowthFieldDefinition(field.key as BodyGrowthFieldKey) ? [field.key as BodyGrowthFieldKey] : []
      )),
      false,
    );
    const initialArchiveQuestionOrder = [
      ...(archiveTemplateSnapshot?.growthFields ?? []).flatMap((field, index) => {
        const question = initialArchiveGrowthQuestions.find(item => item.growthFieldKey === field.key);
        return question ? [{ id: question.id, order: field.order ?? index }] : [];
      }),
      ...(archiveTemplateSnapshot?.fields ?? []).map((field, index) => ({
        id: `archive-${archiveTemplateId}-${field.id}`,
        order: field.order ?? (archiveTemplateSnapshot?.growthFields.length ?? 0) + index,
      })),
    ].sort((left, right) => left.order - right.order).map(item => item.id);
    setDraftQuestionOrderIds(record
      ? nextQuestions.filter(question => !question.growthRecordedAt).map(question => question.id)
      : initialArchiveQuestionOrder);
    setPreviewRecord(null);
    setPreviewAnswers({});
    const nextTargetMode = record?.targetMode ?? 'classes';
    const storedClassIds = record?.targetClassIds ?? [];
    const recordClassIds = nextTargetMode === 'classes' && storedClassIds.length === 0
      ? Array.from(new Set(record?.targets.map(target => target.classId) ?? []))
      : storedClassIds;
    const nextSelectedClassIds = nextTargetMode === 'all'
      ? availableClasses.map(classInfo => classInfo.id)
      : recordClassIds;
    setSelectedClassIds(new Set(nextSelectedClassIds));
    const firstSelectedClass = availableClasses.find(classInfo => nextSelectedClassIds.includes(classInfo.id));
    setActiveScopeGrade(firstSelectedClass?.gradeLevel ?? gradeGroups[0]?.gradeLevel ?? '');
    setHasSuggestedDeadline(Boolean(record?.suggestedDeadline));
    setSuggestedDeadline((record?.suggestedDeadline ?? '').replace(' ', 'T'));
    setRespondentSheetMode(null);
    setShowCreateSourceSheet(false);
    setShowDraftRecoverySheet(false);
    setShowOutlineSheet(false);
    setShowAppearanceSheet(false);
    setShowBasicSettingsSheet(false);
    setCreateEntryArchiveTemplateId('');
    setCreateStep(1);
    setStepOneValidationAttempt(0);
    setPageMode('create');
  };

  useEffect(() => {
    if (!initialArchiveTemplateId) return;
    setCreateEntryArchiveTemplateId(initialArchiveTemplateId);
    setRespondentSheetMode('entry');
  }, [initialArchiveTemplateId]);

  const getCurrentDraftForRole = (role: QuestionnaireRespondentRole) => ownedDrafts
    .filter(record => getQuestionnaireRespondentRole(record) === role)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];

  const chooseRespondentRole = (role: QuestionnaireRespondentRole) => {
    setPendingCreateRespondentRole(role);
    setRespondentSheetMode(null);
    const existingDraft = getCurrentDraftForRole(role);
    if (existingDraft) {
      setDraftRecoveryRole(role);
      setShowDraftRecoverySheet(true);
      return;
    }
    if (createEntryArchiveTemplateId) {
      startCreate(undefined, role, createEntryArchiveTemplateId);
      return;
    }
    setShowCreateSourceSheet(true);
  };

  const continueCurrentDraft = () => {
    const existingDraft = getCurrentDraftForRole(draftRecoveryRole);
    if (!existingDraft) {
      setShowDraftRecoverySheet(false);
      setShowCreateSourceSheet(true);
      return;
    }
    startCreate(existingDraft);
  };

  const restartCurrentDraft = () => {
    deleteQuestionnaireDraftsForSource({
      spaceId,
      creatorTeacherId: teacherId,
      creatorName: teacherName,
      respondentRole: draftRecoveryRole,
      collectionMode: draftRecoveryRole === 'teacher' ? 'student_information' : 'guardian_questionnaire',
    });
    setRecords(readQuestionnaires());
    setShowDraftRecoverySheet(false);
    if (createEntryArchiveTemplateId) {
      startCreate(undefined, draftRecoveryRole, createEntryArchiveTemplateId);
      return;
    }
    setShowCreateSourceSheet(true);
  };

  const buildTargets = (useRosterName = false): QuestionnaireTarget[] => allAvailableStudents
    .filter(({ classInfo, student }) => (
      Boolean(student.studentNo)
      && selectedClassIds.has(classInfo.id)
    ))
    .map(({ classInfo, student }) => ({
      studentId: student.id,
      studentNo: student.studentNo!,
      studentName: useRosterName ? student.name : demoLinkedStudentName(student),
      classId: classInfo.id,
      className: classInfo.name,
      reachable: respondentRole === 'teacher'
        || Boolean(student.guardianContacts?.length) && !student.studentNo?.endsWith('07'),
      scopeStatus: 'active',
    }));

  const openCreatePreview = () => {
    const allQuestions = getAllDraftQuestions();
    if (allQuestions.length === 0) {
      showToast('添加题目后即可预览');
      return;
    }
    const targets = buildTargets(effectiveGrowthFields.length > 0 || Boolean(draftArchiveTemplateId));
    const existing = records.find(record => record.id === draftId);
    setPreviewRecord({
      id: draftId || 'questionnaire-preview',
      title: draftTitle.trim() || '未命名问卷',
      description: draftDescription.trim(),
      creatorName: teacherName,
      creatorTeacherId: teacherId,
      spaceId,
      createdAt: existing?.createdAt ?? nowText(),
      suggestedDeadline: hasSuggestedDeadline ? suggestedDeadline.replace('T', ' ') : '',
      status: 'draft',
      contentType: inferQuestionnaireContentType(allQuestions),
      respondentRole,
      collectionMode,
      themeId: draftThemeId,
      headerImageId: draftHeaderImageId,
      growthRecordDateMode: effectiveGrowthFields.length > 0 ? 'fixed' : undefined,
      growthMeasurementDate: effectiveGrowthFields.length > 0 ? draftGrowthRecordDate : undefined,
      archiveTemplateId: draftArchiveTemplateId || undefined,
      archiveTemplateName: draftArchiveTemplateSnapshot?.name,
      archiveTemplateVersion: draftArchiveTemplateSnapshot?.version,
      archiveTemplateSnapshot: draftArchiveTemplateSnapshot ?? undefined,
      archivePeriodKey: draftArchivePeriodKey || undefined,
      archivePeriodLabel: draftArchivePeriodLabel || undefined,
      targetMode: 'classes',
      targetClassIds: Array.from(selectedClassIds),
      targetSyncPolicy: 'follow_classes',
      layoutMode: draftLayoutMode,
      sections: draftSections,
      oneQuestionPerPage: draftOneQuestionPerPage,
      questions: allQuestions.map((question, index) => ({
        ...question,
        title: question.title.trim() || `未填写题目 ${index + 1}`,
      })),
      targets,
      submissions: existing?.submissions ?? [],
    });
    setPreviewAnswers({});
    setStudentQuestionIndex(0);
    setShowQuestionnaireIntro(draftOneQuestionPerPage && Boolean(draftDescription.trim()));
    setPreviewReturnMode('create');
    setPageMode('preview');
  };

  const openListPreview = (record: QuestionnaireRecord) => {
    setPreviewRecord(record);
    setPreviewAnswers({});
    setStudentQuestionIndex(0);
    setShowQuestionnaireIntro(isQuestionnaireOneQuestionPerPage(record) && Boolean(record.description.trim()));
    setPreviewReturnMode('list');
    setPageMode('preview');
  };

  const advanceCreateStep = () => {
    if (createStep === 1) {
      setStepOneValidationAttempt(attempt => attempt + 1);
      if (!validStepOne) {
        window.requestAnimationFrame(() => {
          const target = document.getElementById(stepOneTitleError ? 'survey-title' : stepOneGrowthDateError ? 'growth-record-date' : stepOneListError ? 'form-builder-list-error' : '');
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        return;
      }
      setStepOneValidationAttempt(0);
    }
    if (
      createStep === 2
      && buildTargets(effectiveGrowthFields.length > 0 || Boolean(draftArchiveTemplateId)).length === 0
    ) {
      showToast('请选择学生范围');
      return;
    }
    setCreateStep(step => Math.min(3, step + 1));
  };

  const getHomeroomAssignee = (classId: string) => {
    if (homeroomClassIds.includes(classId)) return { id: teacherId, name: teacherName };
    const classNumber = Number(classId.split('_').at(-1) ?? 0);
    return classNumber % 2 === 0
      ? { id: `${spaceId}:王蕾`, name: '王蕾老师' }
      : { id: `${spaceId}:陈老师`, name: '陈老师' };
  };

  useEffect(() => {
    const availableClassIds = new Set(availableClasses.map(classInfo => classInfo.id));
    const nextRecords = records.map(record => {
      if (
        record.spaceId !== spaceId
        || !isQuestionnaireCreatedByTeacher(record, teacherId, teacherName)
        || !record.targetClassIds?.every(classId => availableClassIds.has(classId))
      ) return record;
      const followedClassIds = new Set(record.targetClassIds);
      const existingTargetNos = new Set(record.targets.map(target => target.studentNo));
      const currentClassTargets = allAvailableStudents
        .filter(({ classInfo, student }) => Boolean(student.studentNo)
          && !record.archiveSkippedStudentNos?.includes(student.studentNo!)
          && (followedClassIds.has(classInfo.id) || existingTargetNos.has(student.studentNo!)))
        .map(({ classInfo, student }) => ({
          studentId: student.id,
          studentNo: student.studentNo!,
          studentName: hasGrowthCollectionFields(record) || Boolean(record.archiveTemplateId) ? student.name : demoLinkedStudentName(student),
          classId: classInfo.id,
          className: classInfo.name,
          reachable: getQuestionnaireRespondentRole(record) === 'teacher'
            || Boolean(student.guardianContacts?.length) && !student.studentNo?.endsWith('07'),
          scopeStatus: 'active' as const,
        }));
      const reconciledRecord = reconcileQuestionnaireTargets(record, currentClassTargets, {
        resolveStudentAssignee: target => getHomeroomAssignee(target.classId),
      });
      if ((!hasGrowthCollectionFields(record) && !record.archiveTemplateId) || !reconciledRecord.studentRecords) return reconciledRecord;
      const currentTargetByStudentNo = new Map(currentClassTargets.map(target => [target.studentNo, target]));
      const shouldSyncRosterName = reconciledRecord.studentRecords.some(item => {
        const target = currentTargetByStudentNo.get(item.studentNo);
        return target && (item.studentName !== target.studentName || item.className !== target.className);
      });
      if (!shouldSyncRosterName) return reconciledRecord;
      return {
        ...reconciledRecord,
        studentRecords: reconciledRecord.studentRecords.map(item => {
          const target = currentTargetByStudentNo.get(item.studentNo);
          return target ? { ...item, studentName: target.studentName, className: target.className } : item;
        }),
      };
    });
    if (nextRecords.some((record, index) => record !== records[index])) writeQuestionnaires(nextRecords);
  }, [allAvailableStudents, availableClasses, homeroomClassIds, records, spaceId, teacherId, teacherName]);

  const buildStudentRecords = (targets: QuestionnaireTarget[], existing?: QuestionnaireRecord): StudentCollectionRecord[] => {
    const existingByStudentNo = new Map((existing?.studentRecords ?? []).map(item => [item.studentNo, item]));
    return targets.map(target => {
      const existingRecord = existingByStudentNo.get(target.studentNo);
      const assignee = studentAssignmentMode === 'creator'
        ? { id: teacherId, name: teacherName }
        : getHomeroomAssignee(target.classId);
      return {
        ...(existingRecord ?? {
          id: `${existing?.id ?? (draftId || 'collection')}-${target.studentNo}`,
          studentNo: target.studentNo,
          studentName: target.studentName,
          classId: target.classId,
          className: target.className,
          status: 'pending' as const,
          updatedAt: '',
          answers: {},
        }),
        assigneeTeacherId: assignee.id,
        assigneeTeacherName: assignee.name,
      };
    });
  };

  const hasMeaningfulDraftContent = () => Boolean(
    draftTitle.trim()
    || draftDescription.trim()
    || getAllDraftQuestions().length > 0
    || draftSections.length > 0
    || draftOneQuestionPerPage !== (respondentRole === 'guardian')
    || draftArchiveTemplateId
    || selectedClassIds.size > 0
    || hasSuggestedDeadline
    || draftThemeId !== 'classic-red'
    || draftHeaderImageId !== 'none'
    || studentAssignmentMode !== 'creator'
  );

  const persistCurrentDraft = () => {
    if (!hasMeaningfulDraftContent()) {
      if (draftId) {
        deleteDraftQuestionnaire(draftId);
        setDraftId('');
        setRecords(readQuestionnaires());
      }
      return;
    }
    const existing = records.find(record => record.id === draftId);
    const questions = getAllDraftQuestions();
    const targets = buildTargets(effectiveGrowthFields.length > 0 || Boolean(draftArchiveTemplateId));
    const record: QuestionnaireRecord = {
      id: draftId || createQuestionnaireId(),
      title: draftTitle.trim() || '未命名问卷',
      description: draftDescription.trim(),
      creatorName: teacherName,
      creatorTeacherId: teacherId,
      spaceId,
      createdAt: existing?.createdAt ?? nowText(),
      suggestedDeadline: hasSuggestedDeadline ? suggestedDeadline.replace('T', ' ') : '',
      status: 'draft',
      contentType: inferQuestionnaireContentType(questions),
      respondentRole,
      collectionMode,
      themeId: draftThemeId,
      headerImageId: draftHeaderImageId,
      growthRecordDateMode: effectiveGrowthFields.length > 0 ? 'fixed' : undefined,
      growthMeasurementDate: effectiveGrowthFields.length > 0 ? draftGrowthRecordDate : undefined,
      archiveTemplateId: draftArchiveTemplateId || undefined,
      archiveTemplateName: draftArchiveTemplateSnapshot?.name,
      archiveTemplateVersion: draftArchiveTemplateSnapshot?.version,
      archiveTemplateSnapshot: draftArchiveTemplateSnapshot ?? undefined,
      archivePeriodKey: draftArchivePeriodKey || undefined,
      archivePeriodLabel: draftArchivePeriodLabel || undefined,
      studentAssignmentMode: respondentRole === 'teacher' ? studentAssignmentMode : undefined,
      targetMode: 'classes',
      targetClassIds: Array.from(selectedClassIds),
      targetSyncPolicy: 'follow_classes',
      layoutMode: draftLayoutMode,
      sections: draftSections,
      oneQuestionPerPage: draftOneQuestionPerPage,
      questions,
      targets,
      submissions: existing?.submissions ?? [],
      studentRecords: respondentRole === 'teacher' ? buildStudentRecords(targets, existing) : [],
    };
    if (draftArchiveTemplateId) persistArchiveWorkspace(archiveWorkspace);
    upsertQuestionnaireDraftForSource(record);
    if (!draftId) setDraftId(record.id);
    setRecords(readQuestionnaires());
  };

  useEffect(() => {
    if (pageMode !== 'create') return undefined;
    const timer = window.setTimeout(persistCurrentDraft, 300);
    return () => window.clearTimeout(timer);
  }, [
    pageMode,
    draftId,
    draftTitle,
    draftDescription,
    draftLayoutMode,
    draftSections,
    draftOneQuestionPerPage,
    draftQuestions,
    draftQuestionOrderIds,
    draftGrowthFields,
    draftGrowthRecordDate,
    draftGrowthSectionIds,
    draftArchiveTemplateId,
    draftArchiveTemplateSnapshot,
    draftArchivePeriodKey,
    draftArchivePeriodLabel,
    draftThemeId,
    draftHeaderImageId,
    selectedClassIds,
    hasSuggestedDeadline,
    suggestedDeadline,
    studentAssignmentMode,
  ]);

  const completePublishQuestionnaire = () => {
    const existing = records.find(record => record.id === draftId);
    const questions = getAllDraftQuestions();
    const targets = buildTargets(effectiveGrowthFields.length > 0 || Boolean(draftArchiveTemplateId));
    const candidate: QuestionnaireRecord = {
      id: draftId || createQuestionnaireId(),
      title: draftTitle.trim(),
      description: draftDescription.trim(),
      creatorName: teacherName,
      creatorTeacherId: teacherId,
      spaceId,
      createdAt: existing?.createdAt ?? nowText(),
      suggestedDeadline: hasSuggestedDeadline ? suggestedDeadline.replace('T', ' ') : '',
      status: 'active',
      contentType: inferQuestionnaireContentType(questions),
      respondentRole,
      collectionMode,
      themeId: draftThemeId,
      headerImageId: draftHeaderImageId,
      growthRecordDateMode: effectiveGrowthFields.length > 0 ? 'fixed' : undefined,
      growthMeasurementDate: effectiveGrowthFields.length > 0 ? draftGrowthRecordDate : undefined,
      archiveTemplateId: draftArchiveTemplateId || undefined,
      archiveTemplateName: draftArchiveTemplateSnapshot?.name,
      archiveTemplateVersion: draftArchiveTemplateSnapshot?.version,
      archiveTemplateSnapshot: draftArchiveTemplateSnapshot ?? undefined,
      archivePeriodKey: draftArchiveTemplateSnapshot ? 'current' : undefined,
      archivePeriodLabel: undefined,
      studentAssignmentMode: respondentRole === 'teacher' ? studentAssignmentMode : undefined,
      targetMode: 'classes',
      targetClassIds: Array.from(selectedClassIds),
      targetSyncPolicy: 'follow_classes',
      layoutMode: draftLayoutMode,
      sections: draftSections,
      oneQuestionPerPage: draftOneQuestionPerPage,
      questions,
      targets,
      submissions: existing?.submissions ?? [],
      studentRecords: respondentRole === 'teacher' ? buildStudentRecords(targets, existing) : [],
    };
    const archivePlan = getArchiveCollectionTargetPlan(candidate, records, archiveWorkspace);
    const pendingSet = new Set(archivePlan.pendingStudentNos);
    const eligibleTargets = candidate.targets.filter(target => !pendingSet.has(target.studentNo));
    if (candidate.archiveTemplateId && eligibleTargets.length === 0) {
      showToast('所选学生均已在其他任务中待填写');
      return;
    }
    const record: QuestionnaireRecord = {
      ...candidate,
      targets: eligibleTargets,
      archiveSkippedStudentNos: archivePlan.pendingStudentNos,
      studentRecords: respondentRole === 'teacher' ? buildStudentRecords(eligibleTargets, existing) : [],
    };
    if (draftArchiveTemplateId) persistArchiveWorkspace(archiveWorkspace);
    const publishedRecord = publishQuestionnaireRecord(record);
    if (!publishedRecord) {
      setShowPublishConfirm(false);
      showToast('当前问卷已发布，不能再次修改');
      return;
    }
    setRecords(readQuestionnaires());
    setActiveRecordId(publishedRecord.id);
    setDetailTab('data');
    setListFilter('active');
    setPageMode('list');
    setShowPublishConfirm(false);
    if (respondentRole === 'guardian') setInviteRecordId(publishedRecord.id);
    showToast(respondentRole === 'teacher' ? '已开始采集' : '已发布到家长端');
  };

  const toggleClass = (classId: string) => {
    setSelectedClassIds(previous => {
      const next = new Set(previous);
      if (next.has(classId)) next.delete(classId);
      else next.add(classId);
      return next;
    });
  };

  const toggleAllClasses = () => {
    const allSelected = availableClasses.length > 0 && availableClasses.every(classInfo => selectedClassIds.has(classInfo.id));
    setSelectedClassIds(allSelected ? new Set() : new Set(availableClasses.map(classInfo => classInfo.id)));
  };

  const toggleGradeClasses = (classIds: string[]) => {
    setSelectedClassIds(previous => {
      const next = new Set(previous);
      const allSelected = classIds.length > 0 && classIds.every(classId => next.has(classId));
      classIds.forEach(classId => {
        if (allSelected) next.delete(classId);
        else next.add(classId);
      });
      return next;
    });
  };

  const openQuestionnaireInvite = (record: QuestionnaireRecord) => {
    const shareableRecord = ensureQuestionnaireInviteCode(record.id);
    if (!shareableRecord) {
      showToast('仅收集中的家长问卷可以邀请填写');
      return;
    }
    setRecords(readQuestionnaires());
    setActiveListActionId('');
    setShowRecordMenu(false);
    setInviteRecordId(shareableRecord.id);
  };

  const getQuestionnaireInviteUrl = (record: QuestionnaireRecord | null) => {
    if (!record?.inviteCode || typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('app', 'parent');
    url.searchParams.set('questionnaireInvite', record.inviteCode);
    return url.toString();
  };

  const requestCloseRecord = (record: QuestionnaireRecord | null) => {
    if (!record || record.status !== 'active') return;
    setCloseConfirmRecordId(record.id);
    setShowRecordMenu(false);
    setActiveListActionId('');
  };

  const completeCloseRecord = () => {
    if (!closeConfirmRecord || !updateQuestionnaireStatus(closeConfirmRecord.id, 'ended')) return;
    setRecords(readQuestionnaires());
    setCloseConfirmRecordId('');
    setShowRecordMenu(false);
    setActiveListActionId('');
    showToast('采集已结束');
  };

  const reopenActiveRecord = () => {
    if (
      !activeRecord
      || activeRecord.status !== 'ended'
      || getQuestionnaireCollectionMode(activeRecord) === 'guardian_questionnaire' && isQuestionnaireFullyCollected(activeRecord)
    ) return;
    if (!updateQuestionnaireStatus(activeRecord.id, 'active')) return;
    setRecords(readQuestionnaires());
    setShowRecordMenu(false);
    setActiveListActionId('');
    showToast(getQuestionnaireCollectionMode(activeRecord) === 'student_information' ? '已恢复编辑' : '采集已重新开放');
  };

  const duplicateActiveRecord = () => {
    if (!activeRecord) return;
    const copyRecord: QuestionnaireRecord = {
      ...activeRecord,
      id: createQuestionnaireId(),
      title: `${activeRecord.title}（副本）`,
      createdAt: nowText(),
      status: 'draft',
      submissions: [],
      studentRecords: (activeRecord.studentRecords ?? []).map(item => ({ ...item, status: 'pending', updatedAt: '', answers: {} })),
    };
    upsertQuestionnaireDraftForSource(copyRecord);
    setRecords(readQuestionnaires());
    setShowRecordMenu(false);
    setActiveListActionId('');
    startCreate(copyRecord);
  };

  const archiveActiveRecord = () => {
    if (!activeRecord || activeRecord.status !== 'ended') return;
    if (!updateQuestionnaireStatus(activeRecord.id, 'archived')) return;
    setRecords(readQuestionnaires());
    setShowRecordMenu(false);
    setActiveListActionId('');
    setListFilter('ended');
    setPageMode('list');
    showToast('采集已归档');
  };

  const restoreActiveRecord = () => {
    if (!activeRecord || activeRecord.status !== 'archived') return;
    if (!updateQuestionnaireStatus(activeRecord.id, 'ended')) return;
    setRecords(readQuestionnaires());
    setShowRecordMenu(false);
    setListFilter('ended');
    setPageMode('list');
    showToast('采集已恢复');
  };

  const getStudentRecord = (record: QuestionnaireRecord, studentNo: string): StudentCollectionRecord | null => {
    const stored = (record.studentRecords ?? []).find(item => item.studentNo === studentNo);
    if (stored) return stored;
    const target = record.targets.find(item => item.studentNo === studentNo);
    if (!target) return null;
    return {
      id: `${record.id}-${target.studentNo}`,
      studentNo: target.studentNo,
      studentName: target.studentName,
      classId: target.classId,
      className: target.className,
      status: 'pending',
      updatedAt: '',
      answers: {},
    };
  };

  const openStudentRecord = (record: QuestionnaireRecord, studentNo: string) => {
    if (recordOrigin !== 'assigned-list') return;
    const studentRecord = getStudentRecord(record, studentNo);
    if (!studentRecord || studentRecord.status === 'completed') return;
    setActiveStudentNo(studentNo);
    setStudentRecordAnswers({
      ...getArchiveCollectionPrefillAnswers(record, studentNo),
      ...studentRecord.answers,
    });
    setStudentQuestionIndex(0);
    setShowQuestionnaireIntro(isQuestionnaireOneQuestionPerPage(record) && Boolean(record.description.trim()));
    setPageMode('student-record');
  };

  const saveActiveStudentRecord = () => {
    if (!activeRecord) return;
    const studentRecord = getStudentRecord(activeRecord, activeStudentNo);
    if (!studentRecord) return;
    const validationError = activeRecord.questions.map(question => getQuestionnaireAnswerValidationError(question, studentRecordAnswers[question.id])).find(Boolean);
    if (validationError) {
      showToast(validationError);
      return;
    }
    const completedAt = nowText();
    const saved = completeStudentCollectionRecord(activeRecord.id, {
      ...studentRecord,
      status: 'completed',
      updatedAt: completedAt,
      answers: studentRecordAnswers,
    }, teacherId, teacherName);
    if (!saved) {
      showToast('当前采集不可编辑');
      return;
    }
    const growthUpdated = hasGrowthCollectionFields(activeRecord)
      ? persistGrowthCollectionAnswers(activeRecord, studentRecord.studentNo, studentRecordAnswers, completedAt)
      : false;
    const archiveUpdated = Boolean(activeRecord.archiveTemplateId)
      ? persistArchiveCollectionAnswers(activeRecord, studentRecord.studentNo, studentRecordAnswers, completedAt, teacherName)
      : false;
    setRecords(readQuestionnaires());
    setPageMode('detail');
    showToast(activeRecord.archiveTemplateId && (archiveUpdated || growthUpdated) ? '已完成并更新档案' : growthUpdated ? '已完成并更新成长数据' : '已完成');
  };

  const renderList = () => {
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
        <PageHeader title="问卷采集" onBack={onBack} />
        <TextSelectionControl value={listFilter} items={listFilterOptions} onChange={setListFilter} ariaLabel="采集状态" variant="page" />
        <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-[calc(var(--tm-size-floating-action)+var(--tm-space-5)+var(--tm-space-5)+env(safe-area-inset-bottom))] no-scrollbar">
          {listFilter === 'ended' && archivedRecords.length > 0 && (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPageMode('archived-list')}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--tm-radius-control-compact)] px-2 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)] transition-colors active:bg-[var(--tm-bg-surface-glass)]"
              >
                <Archive className="h-4 w-4 text-[var(--tm-text-tertiary)]" />
                已归档
              </button>
            </div>
          )}

          <section className={`${listFilter === 'ended' && archivedRecords.length > 0 ? 'mt-1' : 'mt-3'} grid grid-cols-2 gap-[var(--tm-layout-card-gap)]`}>
            {filteredRecords.map(record => {
              const mode = getQuestionnaireCollectionMode(record);
              const modeMeta = collectionModeMeta[mode];
              const ModeIcon = modeMeta.icon;
              const reachable = getReachableTargetCount(record);
              const completion = getCompletionRate(record);
              const completed = mode === 'student_information' ? getStudentCollectionCompletedCount(record) : getQuestionnaireCompletedCount(record);
              const overdue = isQuestionnaireOverdue(record);
              const completionTime = getQuestionnaireRespondentRole(record) === 'guardian' && record.suggestedDeadline
                ? formatQuestionnaireCompletionTime(record.suggestedDeadline)
                : '';
              return (
                <article key={record.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openListRecordActions(record)}
                    aria-label={`打开采集操作：${record.title}`}
                    className="relative flex min-h-[156px] w-full cursor-pointer flex-col overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-3 text-left [box-shadow:var(--tm-shadow-card-on-white)] transition-[scale,background-color,box-shadow] [transition-duration:var(--tm-duration-fast)] ease-out active:scale-[0.97] active:bg-[var(--tm-bg-surface-soft)]"
                  >
                    <span className={`pointer-events-none absolute inset-x-3 top-0 h-[3px] rounded-b-full ${modeMeta.accentClass}`} aria-hidden="true" />
                    <div className="line-clamp-2 min-h-11 text-pretty pt-1 text-[length:var(--tm-font-size-card-title)] font-bold leading-[22px] text-[var(--tm-text-primary)]">{record.title}</div>
                    <div className="mt-2">
                      <span className={`inline-flex h-6 max-w-full items-center gap-1 rounded-full px-2 text-[length:var(--tm-font-size-badge)] font-semibold ${modeMeta.badgeClass}`}><ModeIcon className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{getCollectionBadgeLabel(record)}</span></span>
                    </div>
                    <div className="mt-auto flex min-w-0 items-center justify-between gap-2 pt-3 text-[length:var(--tm-font-size-meta)] font-medium">
                      {completionTime && <span className={`min-w-0 truncate ${overdue ? 'text-[var(--tm-brand-reward-strong)]' : 'text-[var(--tm-text-tertiary)]'}`}>{completionTime}</span>}
                      <span className="ml-auto shrink-0 tabular-nums font-semibold text-[var(--tm-text-secondary)]">{completed}/{reachable}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]" aria-hidden="true">
                      <div className={`h-full rounded-full ${record.status === 'ended' ? 'bg-[var(--tm-text-disabled)]' : modeMeta.progressClass}`} style={{ width: `${completion}%` }} />
                    </div>
                  </button>
                </article>
              );
            })}
            {filteredRecords.length === 0 && (
              <MobileEmptyState
                imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
                title={`暂无${statusMeta[listFilter].label}内容`}
                className="col-span-2 py-10"
              />
            )}
          </section>
        </main>
        <MobileFloatingCreateButton
          label="新建采集"
          onClick={() => {
            setCreateEntryArchiveTemplateId('');
            setRespondentSheetMode('entry');
          }}
        />
        <MobileBottomSheet open={Boolean(activeListActionRecord)} title={activeListActionRecord?.title ?? ''} onClose={() => setActiveListActionId('')}>
          {activeListActionRecord && (
            <div className="pb-2">
              {activeListActionRecord.status !== 'active' && <span className="inline-flex h-6 items-center rounded-full bg-[var(--tm-bg-surface-muted)] px-2.5 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-text-secondary)]">{statusMeta[activeListActionRecord.status].label}</span>}
              {canManageActiveListActionRecord && activeListActionRecord.status === 'active' && getQuestionnaireRespondentRole(activeListActionRecord) === 'guardian' && (
                <PrimaryButton onClick={() => openQuestionnaireInvite(activeListActionRecord)} className="mt-3 w-full"><QrCode className="h-5 w-5" />邀请家长填写</PrimaryButton>
              )}
              {canManageActiveListActionRecord && activeListActionRecord.status === 'ended' && !isQuestionnaireFullyCollected(activeListActionRecord) && (
                <PrimaryButton onClick={reopenActiveRecord} className="mt-3 w-full"><RotateCcw className="h-5 w-5" />重新开放</PrimaryButton>
              )}
              <section className={activeListActionRecord.status !== 'active' || (canManageActiveListActionRecord && getQuestionnaireRespondentRole(activeListActionRecord) === 'guardian') ? 'mt-5' : ''}>
                <h4 className="px-0.5 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">查看采集</h4>
                <div className="mt-2 grid grid-cols-2 gap-[var(--tm-space-2)]">
                  <button type="button" onClick={viewListRecord} className={collectionActionTile}><FileText className="h-5 w-5 text-[var(--tm-text-tertiary)]" />查看详情</button>
                  <button type="button" onClick={previewListRecord} className={collectionActionTile}><Eye className="h-5 w-5 text-[var(--tm-text-tertiary)]" />预览</button>
                </div>
              </section>
              {canManageActiveListActionRecord && <section className="mt-5">
                <h4 className="px-0.5 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">任务管理</h4>
                <div className="mt-2 grid grid-cols-2 gap-[var(--tm-space-2)]">
                  <button type="button" onClick={duplicateActiveRecord} className={collectionActionTile}><Copy className="h-5 w-5 text-[var(--tm-text-tertiary)]" />复制采集</button>
                  {activeListActionRecord.status === 'active' && <button type="button" onClick={() => requestCloseRecord(activeListActionRecord)} className={`${collectionActionTile} text-[var(--tm-status-negative-strong)]`}><CheckCircle2 className="h-5 w-5" />结束收集</button>}
                  {activeListActionRecord.status === 'ended' && <button type="button" onClick={archiveActiveRecord} className={collectionActionTile}><Archive className="h-5 w-5 text-[var(--tm-text-tertiary)]" />归档</button>}
                </div>
              </section>}
            </div>
          )}
        </MobileBottomSheet>
      </div>
    );
  };

  const renderAssignedList = () => (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden pb-8">
      <PageHeader title="待我填写" onBack={initialMode === 'assigned' ? onBack : () => setPageMode('list')} />
      <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 pt-4 no-scrollbar">
        <section className="space-y-[var(--tm-layout-card-gap)]">
          {assignedRecords.map(record => {
            const myRecords = getStudentCollectionRecordsForTeacher(record, teacherId, teacherName);
            const completed = myRecords.filter(item => item.status === 'completed').length;
            const completion = myRecords.length === 0 ? 0 : Math.round((completed / myRecords.length) * 100);
            return (
              <button
                key={record.id}
                type="button"
                onClick={() => openRecord(record, 'assigned-list')}
                className="relative min-h-[96px] w-full overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-4 py-4 text-left [box-shadow:var(--tm-shadow-card)] transition-[scale,background-color] [transition-duration:var(--tm-duration-fast)] active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)]"
              >
                <span className="pointer-events-none absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-[var(--tm-audience-student-primary)]" aria-hidden="true" />
                <div className="line-clamp-2 text-pretty text-[length:var(--tm-font-size-card-title)] font-bold leading-[22px] text-[var(--tm-text-primary)]">{record.title}</div>
                <div className="mt-3.5 flex min-w-0 items-center justify-between gap-3 text-[length:var(--tm-font-size-meta)]">
                  <span className="min-w-0 truncate font-medium text-[var(--tm-text-tertiary)]">{record.creatorName}</span>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]" aria-hidden="true"><div className="h-full rounded-full bg-[var(--tm-audience-student-primary)]" style={{ width: `${completion}%` }} /></div>
                    <span className="tabular-nums font-semibold text-[var(--tm-text-secondary)]">{completed}/{myRecords.length}</span>
                  </div>
                </div>
              </button>
            );
          })}
          {assignedRecords.length === 0 && (
            <MobileEmptyState
              imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
              title="暂无待填写采集"
              className="py-10"
            />
          )}
        </section>
      </main>
    </div>
  );

  const renderArchivedList = () => (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden pb-8">
      <PageHeader title="已归档" onBack={() => { setListFilter('ended'); setPageMode('list'); }} />
      <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 pt-4 no-scrollbar">
        <section className="space-y-[var(--tm-layout-card-gap)]">
          {archivedRecords.map(record => {
            const mode = getQuestionnaireCollectionMode(record);
            const modeMeta = collectionModeMeta[mode];
            const ModeIcon = modeMeta.icon;
            const reachable = getReachableTargetCount(record);
            const completion = getCompletionRate(record);
            const completed = mode === 'student_information' ? getStudentCollectionCompletedCount(record) : getQuestionnaireCompletedCount(record);
            const completionTime = getQuestionnaireRespondentRole(record) === 'guardian' && record.suggestedDeadline
              ? formatQuestionnaireCompletionTime(record.suggestedDeadline)
              : '';
            return (
              <button
                key={record.id}
                type="button"
                onClick={() => openRecord(record)}
                className="relative min-h-[92px] w-full cursor-pointer overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-4 py-4 text-left [box-shadow:var(--tm-shadow-card)] transition-[scale,background-color,box-shadow] [transition-duration:var(--tm-duration-fast)] ease-out active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)]"
              >
                <span className={`pointer-events-none absolute inset-y-3 left-0 w-[3px] rounded-r-full ${modeMeta.accentClass}`} aria-hidden="true" />
                <div className="line-clamp-2 text-pretty text-[length:var(--tm-font-size-card-title)] font-bold leading-[22px] text-[var(--tm-text-primary)]">{record.title}</div>
                <div className="mt-3.5 flex min-w-0 items-center justify-between gap-3 text-[length:var(--tm-font-size-meta)]">
                  <div className="flex min-w-0 items-center gap-2 font-medium text-[var(--tm-text-tertiary)]">
                    <span className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-[length:var(--tm-font-size-badge)] font-semibold ${modeMeta.badgeClass}`}><ModeIcon className="h-3.5 w-3.5" />{getCollectionBadgeLabel(record)}</span>
                    {completionTime && <span className="truncate">{completionTime}</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--tm-bg-surface-muted)]" aria-hidden="true">
                      <div className="h-full rounded-full bg-[var(--tm-text-disabled)]" style={{ width: `${completion}%` }} />
                    </div>
                    <span className="tabular-nums font-semibold text-[var(--tm-text-secondary)]">{completed}/{reachable}</span>
                  </div>
                </div>
              </button>
            );
          })}
          {archivedRecords.length === 0 && (
            <MobileEmptyState
              imageSrc={ASSETS.DEFAULT_STATE.WORRIED_CLIPBOARD}
              title="暂无已归档采集"
              className="py-10"
            />
          )}
        </section>
      </main>
    </div>
  );

  const renderCreate = () => {
    const isTeacherRespondent = respondentRole === 'teacher';
    const isArchiveCollection = Boolean(draftArchiveTemplateSnapshot);
    const titlePlaceholder = '请输入采集名称';
    const descriptionPlaceholder = '请输入采集说明(非必填)';
    const targets = buildTargets(effectiveGrowthFields.length > 0 || Boolean(draftArchiveTemplateId));
    const allQuestions = getAllDraftQuestions();
    const reachableCount = targets.filter(target => target.reachable).length;
    const archiveTargetPlan = isArchiveCollection ? getArchiveCollectionTargetPlan({
      id: draftId || 'archive-target-plan',
      title: draftTitle,
      description: draftDescription,
      creatorName: teacherName,
      creatorTeacherId: teacherId,
      spaceId,
      createdAt: nowText(),
      suggestedDeadline: '',
      status: 'draft',
      respondentRole,
      collectionMode,
      archiveTemplateId: draftArchiveTemplateId,
      archiveTemplateSnapshot: draftArchiveTemplateSnapshot ?? undefined,
      questions: allQuestions,
      targets,
      submissions: [],
    }, records, archiveWorkspace) : null;
    const unreachableCount = targets.length - reachableCount;
    const allClassesSelected = availableClasses.length > 0 && availableClasses.every(classInfo => selectedClassIds.has(classInfo.id));
    const hasSelectedClasses = selectedClassIds.size > 0;
    const builderQuestions = allQuestions.filter(question => !question.growthRecordedAt);
    const builderQuestionById = new Map(builderQuestions.map(question => [question.id, question]));
    const builderFields: Array<ConfigurableFormField<QuestionnaireQuestionType>> = builderQuestions.map(question => ({
      id: question.id,
      label: question.growthFieldKey ? getGrowthFieldDefinition(question.growthFieldKey)?.label ?? question.title : question.title,
      type: question.type,
      required: question.required,
      options: question.options,
      customAnswerOptions: question.customAnswerOptions,
      sectionId: question.sectionId,
      settings: question.settings,
      subFields: question.subFields,
    }));
    const lockedFieldIds = new Set(builderQuestions
      .filter(question => Boolean(question.growthFieldKey || question.archiveFieldSemanticKey))
      .map(question => question.id));
    const updateDraftBuilderValue = (value: FormOutlineValue<QuestionnaireQuestionType>) => {
      if (isArchiveCollection) return;
      setDraftLayoutMode(value.layoutMode);
      setDraftSections(value.sections);
      setDraftQuestionOrderIds(value.fields.map(field => field.id));
      const nextGrowthKeys = new Set<BodyGrowthFieldKey>();
      const nextGrowthSections: Record<string, string> = {};
      value.fields.forEach(field => {
        const question = builderQuestionById.get(field.id);
        if (!question?.growthFieldKey) return;
        nextGrowthKeys.add(question.growthFieldKey);
        nextGrowthSections[question.growthFieldKey] = field.sectionId ?? '';
      });
      setDraftGrowthSectionIds(nextGrowthSections);
      setDraftGrowthFields(fields => fields.filter(key => nextGrowthKeys.has(key)));
      setDraftQuestions(value.fields.filter(field => !lockedFieldIds.has(field.id)).map(field => ({
        id: field.id,
        type: field.type,
        title: field.label,
        required: field.required,
        options: field.options,
        customAnswerOptions: field.customAnswerOptions,
        sectionId: field.sectionId,
        settings: field.settings,
        subFields: field.subFields,
      })));
    };
    const setDraftGroupingEnabled = (enabled: boolean) => {
      if (isArchiveCollection || (draftLayoutMode === 'grouped') === enabled) return;
      if (!enabled) {
        updateDraftBuilderValue({ layoutMode: 'flat', sections: draftSections, fields: builderFields });
        return;
      }
      const nextSections = draftSections.length > 0
        ? draftSections
        : [{ id: createFormSectionId(), label: '默认分组' }];
      const fallbackSectionId = nextSections[0]?.id;
      updateDraftBuilderValue({
        layoutMode: 'grouped',
        sections: nextSections,
        fields: builderFields.map(field => nextSections.some(section => section.id === field.sectionId)
          ? field
          : { ...field, sectionId: fallbackSectionId }),
      });
    };
    const editorThemeStyle = getTeacherQuestionnaireThemeStyle(draftThemeId);
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-bg-page)] pb-24" style={editorThemeStyle}>
        <PageHeader
          title={isEditingExistingDraft ? '编辑采集' : '新建采集'}
          onBack={() => {
            if (createStep > 1) {
              setCreateStep(step => step - 1);
              return;
            }
            persistCurrentDraft();
            setPageMode('list');
          }}
        />
        <QuestionnaireHeaderImage headerImageId={draftHeaderImageId} />
        <StepIndicator current={createStep} />
        <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-28 no-scrollbar">
          {createStep === 1 && (
            <div className="space-y-[var(--tm-layout-card-gap)]">
              <section className="-mx-5 bg-[var(--tm-bg-surface)] px-5 py-4">
                <MobileDocumentTitleInput id="survey-title" ariaLabel="采集标题" value={draftTitle} maxLength={40} onChange={setDraftTitle} placeholder={titlePlaceholder} error={stepOneValidationAttempt > 0 ? stepOneTitleError : undefined} />
                <div className="mt-[var(--tm-space-4)]">
                  <AutoResizeTextarea id="survey-description" aria-label="采集说明" value={draftDescription} maxLength={500} maxHeight={Number.POSITIVE_INFINITY} onChange={event => setDraftDescription(event.target.value)} placeholder={descriptionPlaceholder} className="min-h-[var(--tm-size-touch)] w-full resize-none border-0 border-b border-[var(--tm-input-border)] bg-transparent px-0 py-2 text-[length:var(--tm-font-size-body)] font-medium leading-5 text-[var(--tm-text-primary)] outline-none placeholder:text-[var(--tm-text-tertiary)] focus:border-[var(--tm-input-focus-border)] focus:ring-0" />
                  <div className="mt-1 text-right text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-tertiary)]" aria-live="polite">{draftDescription.length}/500</div>
                </div>
              </section>
              {effectiveGrowthFields.length > 0 && (
                <section className="overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]" aria-label="记录日期">
                  <button
                    id="growth-record-date"
                    type="button"
                    onClick={() => setShowGrowthDateSheet(true)}
                    aria-invalid={Boolean(stepOneValidationAttempt && stepOneGrowthDateError)}
                    className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-brand-primary)]"
                  >
                    <CalendarDays className="h-4.5 w-4.5 shrink-0 text-[var(--tm-status-positive-strong)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">记录日期</span>
                      <span className={`mt-0.5 block text-[length:var(--tm-font-size-badge)] font-medium ${stepOneValidationAttempt && stepOneGrowthDateError ? 'text-[var(--tm-status-negative-strong)]' : 'text-[var(--tm-text-tertiary)]'}`}>
                        {draftGrowthRecordDate || '请选择'}
                      </span>
                    </span>
                    <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[var(--tm-text-disabled)]" />
                  </button>
                </section>
              )}
              <FormBuilder
                shape="subtle"
                layoutMode={draftLayoutMode}
                sections={draftSections}
                fields={builderFields}
                itemLabel="题目"
                showItemLabel={false}
                showLayoutControl={false}
                sortingMode="external"
                readOnly={isArchiveCollection}
                addButtonLabel="内容"
                typePickerTitle="添加内容"
                typePickerPrimaryLabel="普通题型"
                typePickerSecondaryTab={{
                  label: '成长数据',
                  description: '成长数据用于持续记录身高、视力等学生信息，可在多个成长场景复用；字段名称和选项由系统统一定义，不能修改。',
                  render: (close, sectionId) => (
                    <div>
                      <GrowthFieldCategoryPicker
                        shape="subtle"
                        fields={availableGrowthFieldOptions}
                        isSelected={field => effectiveGrowthFields.includes(field.key)}
                        getFieldHint={field => field.unit}
                        onToggle={field => {
                          const selected = effectiveGrowthFields.includes(field.key);
                          setDraftGrowthSectionIds(sectionIds => selected
                            ? Object.fromEntries(Object.entries(sectionIds).filter(([key]) => key !== field.key))
                            : { ...sectionIds, [field.key]: sectionId ?? '' });
                          setDraftGrowthFields(fields => selected
                            ? fields.filter(key => key !== field.key)
                            : [...fields, field.key]);
                        }}
                      />
                      <PrimaryButton onClick={close} className="mt-[var(--tm-layout-card-gap)] w-full">完成</PrimaryButton>
                    </div>
                  ),
                }}
                fixedContentFieldIds={lockedFieldIds}
                smartDefaultContent
                fieldTypes={questionnaireFieldTypes}
                allowCustomAnswer
                fieldErrors={stepOneValidationAttempt ? stepOneFieldErrors : undefined}
                listError={stepOneValidationAttempt ? stepOneListError : ''}
                validationAttempt={stepOneValidationAttempt}
                focusInvalidField={Boolean(!stepOneTitleError && !stepOneListError)}
                createField={(type, sectionId) => {
                  const question = emptyQuestion(type, sectionId);
                  return { ...question, label: question.title };
                }}
                onChange={updateDraftBuilderValue}
              />
            </div>
          )}

          {createStep === 2 && (
            <section aria-label="学生范围" className="-mx-5 bg-[var(--tm-bg-surface)] px-5 pb-5">
              {availableClasses.length > 0 ? (
                <>
                  <button type="button" role="checkbox" onClick={toggleAllClasses} aria-checked={allClassesSelected ? true : hasSelectedClasses ? 'mixed' : false} className="flex min-h-[60px] w-full items-center gap-3 text-left active:bg-[var(--tm-bg-surface-soft)]">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border ${allClassesSelected || hasSelectedClasses ? 'border-[var(--tm-brand-primary)] bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]' : 'border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)]'}`}>
                      {allClassesSelected ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : hasSelectedClasses ? <Minus className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                    </span>
                    <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-body)] font-bold text-[var(--tm-text-primary)]">{allScopeLabel}</span>
                    <span className="shrink-0 text-[length:var(--tm-font-size-meta)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{targets.length}名学生</span>
                  </button>
                  <div className="h-[420px] overflow-hidden rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)]">
                    <MobileClassCascadePicker
                      groups={gradeGroups.map(group => ({ gradeLabel: group.gradeLevel, classes: group.classes }))}
                      selectedClassIds={selectedClassIds}
                      activeGrade={activeScopeGrade}
                      onActiveGradeChange={setActiveScopeGrade}
                      onToggleClass={toggleClass}
                      onToggleGrade={toggleGradeClasses}
                      getClassMeta={classInfo => `${activeStudentCountByClassId.get(classInfo.id) ?? 0}人`}
                      getClassLabel={classInfo => getTeacherClassDisplayName(classInfo, currentSpace)}
                      ariaLabel="采集范围班级级联选择"
                    />
                  </div>
                </>
              ) : (
                <div className="py-16 text-center text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-tertiary)]">暂无可发送班级</div>
              )}
            </section>
          )}

          {createStep === 3 && (
            <div className="space-y-[var(--tm-layout-card-gap)]">
              <section className="rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
                <h2 className="text-[length:var(--tm-font-size-card-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{draftTitle}</h2>
                {draftDescription && <p className="mt-2 text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{draftDescription}</p>}
                <div className="mt-3 inline-flex min-h-7 items-center gap-1.5 rounded-full bg-[var(--tm-bg-surface-muted)] px-2.5 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-text-secondary)]">
                  {isTeacherRespondent ? <UserRoundCheck className="h-3.5 w-3.5" /> : <UsersRound className="h-3.5 w-3.5" />}
                  {isTeacherRespondent ? '老师填写' : '家长填写'}
                </div>
                {draftArchiveTemplateSnapshot && (
                  <div className="mt-3 border-t border-[var(--tm-border-subtle)] pt-3">
                    <div className="flex min-h-11 items-center gap-2">
                      <Archive className="h-4 w-4 shrink-0 text-[var(--tm-text-secondary)]" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">按档案采集</span>
                        <span className="mt-0.5 block truncate text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">{draftArchiveTemplateSnapshot.name}</span>
                      </span>
                    </div>
                    {archiveTargetPlan && (
                      <div className={`mt-3 grid gap-2 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5 text-center ${archiveTargetPlan.pendingStudentNos.length > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                        <div><div className="text-[length:var(--tm-font-size-card-title)] font-bold tabular-nums text-[var(--tm-text-primary)]">{archiveTargetPlan.createStudentNos.length}</div><div className="mt-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">建立档案</div></div>
                        <div><div className="text-[length:var(--tm-font-size-card-title)] font-bold tabular-nums text-[var(--tm-text-primary)]">{archiveTargetPlan.updateStudentNos.length}</div><div className="mt-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">更新档案</div></div>
                        {archiveTargetPlan.pendingStudentNos.length > 0 && <div><div className="text-[length:var(--tm-font-size-card-title)] font-bold tabular-nums text-[var(--tm-brand-reward-strong)]">{archiveTargetPlan.pendingStudentNos.length}</div><div className="mt-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">已有待填写</div></div>}
                      </div>
                    )}
                  </div>
                )}
                <div className={`mt-4 grid gap-2 border-t border-[var(--tm-border-subtle)] pt-4 text-center ${isTeacherRespondent ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {(isTeacherRespondent
                    ? [['内容', allQuestions.length], ['学生', targets.length]]
                    : [['内容', allQuestions.length], ['目标学生', targets.length], ['可送达', reachableCount]]).map(([label, value]) => (
                    <div key={String(label)}><div className="text-[length:var(--tm-font-size-page-title)] font-bold tabular-nums text-[var(--tm-text-primary)]">{value}</div><div className="mt-1 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">{label}</div></div>
                  ))}
                </div>
              </section>
              {isTeacherRespondent && (
                <section className="overflow-hidden rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
                  <button type="button" onClick={() => setShowAssignmentSheet(true)} className="flex min-h-[58px] w-full items-center justify-between gap-4 px-4 text-left transition-colors active:bg-[var(--tm-bg-surface-soft)]">
                    <span className="text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">填写分工</span>
                    <span className="flex min-w-0 items-center gap-1.5 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">
                      <span className="truncate">{studentAssignmentMode === 'creator' ? '我来填写' : '各班班主任'}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--tm-text-disabled)]" />
                    </span>
                  </button>
                </section>
              )}
              {!isTeacherRespondent && <section className="rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
                <div className="flex min-h-11 items-center justify-between gap-4">
                  <div><div className="text-[length:var(--tm-font-size-compact)] font-bold text-[var(--tm-text-primary)]">完成时间</div><div className="mt-0.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">选填</div></div>
                  <button
                    type="button"
                    aria-label="设置完成时间"
                    aria-pressed={hasSuggestedDeadline}
                    onClick={() => {
                      const next = !hasSuggestedDeadline;
                      setHasSuggestedDeadline(next);
                      if (next && !suggestedDeadline) setSuggestedDeadline(getDefaultSuggestedDeadline());
                    }}
                    className="flex h-11 w-14 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)]"
                  >
                    <span className={`flex h-7 w-12 rounded-full p-0.5 transition-colors ${hasSuggestedDeadline ? 'bg-[var(--tm-brand-primary)]' : 'bg-[var(--tm-border-subtle)]'}`}><span className={`h-6 w-6 rounded-full bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-control)] transition-transform ${hasSuggestedDeadline ? 'translate-x-5' : ''}`} /></span>
                  </button>
                </div>
                {hasSuggestedDeadline && (
                  <input aria-label="完成时间" type="datetime-local" value={suggestedDeadline} onChange={event => setSuggestedDeadline(event.target.value)} className="mt-3 h-12 w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-input-text)] outline-none focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)]" />
                )}
              </section>}
              {!isTeacherRespondent && unreachableCount > 0 && (
                <section className="flex min-h-11 items-center gap-3 rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-brand-reward)]/20 bg-[var(--tm-brand-reward-soft)] px-4 py-3">
                  <UsersRound className="h-5 w-5 shrink-0 text-[var(--tm-brand-reward-strong)]" />
                  <div className="text-[length:var(--tm-font-size-compact)] font-bold text-[var(--tm-brand-reward-strong)]">{unreachableCount}名学生未绑定家长</div>
                </section>
              )}
            </div>
          )}
        </main>

        <BottomAction>
          <div className="grid grid-cols-[var(--tm-size-touch)_var(--tm-size-touch)_var(--tm-size-touch)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-[var(--tm-space-2)]">
            <button type="button" disabled={isArchiveCollection || builderFields.length === 0 && draftSections.length === 0} onClick={() => setShowOutlineSheet(true)} className={editorToolButton} aria-label="大纲"><ListTree className="h-4.5 w-4.5" /><span>大纲</span></button>
            <button type="button" onClick={() => setShowAppearanceSheet(true)} className={editorToolButton} aria-label="风格"><Palette className="h-4.5 w-4.5" /><span>风格</span></button>
            <button type="button" disabled={isArchiveCollection} onClick={() => setShowBasicSettingsSheet(true)} className={editorToolButton} aria-label="设置"><Settings className="h-4.5 w-4.5" /><span>设置</span></button>
            <button type="button" onClick={openCreatePreview} className="inline-flex h-11 w-full items-center justify-center rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] px-2 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)] [box-shadow:var(--tm-shadow-control)] transition active:scale-[0.98] active:bg-[var(--tm-bg-surface-soft)]">预览</button>
            <button
              type="button"
              onClick={createStep === 3 ? () => setShowPublishConfirm(true) : advanceCreateStep}
              className="inline-flex h-11 w-full items-center justify-center whitespace-nowrap rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-primary)] px-2 text-[length:var(--tm-font-size-compact)] font-bold text-[var(--tm-brand-primary-foreground)] transition active:scale-[0.98] active:bg-[var(--tm-brand-primary-pressed)]"
            >
              {createStep === 3 ? '完成' : '下一步'}
            </button>
          </div>
        </BottomAction>

        <MobileBottomSheet open={showOutlineSheet} title="大纲" onClose={() => setShowOutlineSheet(false)}>
          <div style={editorThemeStyle}>
            <FormOutlineSorter
              shape="subtle"
              layoutMode={draftLayoutMode}
              sections={draftSections}
              fields={builderFields}
              itemLabel="题目"
              onChange={updateDraftBuilderValue}
            />
          </div>
        </MobileBottomSheet>

        <MobileBottomSheet open={showAppearanceSheet} title="风格" onClose={() => setShowAppearanceSheet(false)}>
          <div className="pb-2" style={editorThemeStyle}>
            <section>
              <h3 className="text-[length:var(--tm-font-size-card-title)] font-bold text-[var(--tm-text-primary)]">主题风格</h3>
              <div className="mt-3 grid grid-cols-2 gap-[var(--tm-layout-card-gap)]">
                {questionnaireThemeOptions.map(theme => {
                  const selected = draftThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDraftThemeId(theme.id)}
                      className={`flex min-h-[56px] items-center gap-3 rounded-[var(--tm-radius-card-compact)] px-3 text-left transition ${selected ? 'bg-[var(--tm-brand-primary-soft)] ring-2 ring-[var(--tm-brand-primary)]' : 'bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card-on-white)]'}`}
                    >
                      <span className="h-8 w-8 shrink-0 rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-border-subtle)]" style={{ backgroundColor: theme.swatch }} />
                      <span className="min-w-0 flex-1 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">{theme.label}</span>
                      {selected && <Check className="h-4 w-4 shrink-0 text-[var(--tm-text-primary)]" />}
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="mt-[var(--tm-layout-card-gap)]">
              <h3 className="text-[length:var(--tm-font-size-card-title)] font-bold text-[var(--tm-text-primary)]">采集头图</h3>
              <div className="mt-3 grid grid-cols-2 gap-[var(--tm-layout-card-gap)]">
                {questionnaireHeaderImageOptions.map(option => {
                  const selected = draftHeaderImageId === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-label={`选择采集头图：${option.label}`}
                      aria-pressed={selected}
                      onClick={() => setDraftHeaderImageId(option.id)}
                      className={`relative overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] text-left transition ${selected ? 'ring-2 ring-[var(--tm-brand-primary)]' : '[box-shadow:var(--tm-shadow-card-on-white)]'}`}
                    >
                      {option.image
                        ? <img src={option.image} alt="" className="aspect-[16/7] w-full object-cover" />
                        : <span className="flex aspect-[16/7] w-full items-center justify-center bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-tertiary)]"><ImageOff className="h-5 w-5" /></span>}
                      {selected && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--tm-bg-surface)] text-[var(--tm-text-primary)] [box-shadow:var(--tm-shadow-control)]"><Check className="h-4 w-4" /></span>}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </MobileBottomSheet>

        <MobileBottomSheet open={showBasicSettingsSheet} title="设置" onClose={() => setShowBasicSettingsSheet(false)}>
          <section className="space-y-1 pb-2">
            <SettingSwitchRow label="展示分组" checked={draftLayoutMode === 'grouped'} onChange={setDraftGroupingEnabled} />
            <SettingSwitchRow label="一页一题" checked={draftOneQuestionPerPage} onChange={setDraftOneQuestionPerPage} />
          </section>
        </MobileBottomSheet>

        <BottomSheet open={showAssignmentSheet} label="填写分工" onDismiss={() => setShowAssignmentSheet(false)}>
          <h2 className="text-[length:var(--tm-font-size-section-title)] font-bold text-[var(--tm-text-primary)]">填写分工</h2>
          <div className="mt-[var(--tm-layout-card-gap)] overflow-hidden rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]">
            {([['creator', '我来填写'], ['homeroom', '各班班主任']] as const).map(([value, label]) => {
              const selected = studentAssignmentMode === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => { setStudentAssignmentMode(value); setShowAssignmentSheet(false); }}
                  className="flex min-h-[58px] w-full items-center justify-between border-b border-[var(--tm-border-subtle)] px-4 text-left last:border-b-0 active:bg-[var(--tm-bg-surface-soft)]"
                  aria-pressed={selected}
                >
                  <span className="text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">{label}</span>
                  {selected && <Check className="h-5 w-5 text-[var(--tm-text-primary)]" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </BottomSheet>
        <BottomSheet open={showGrowthDateSheet} label="记录日期" onDismiss={() => setShowGrowthDateSheet(false)}>
          <h2 className="text-center text-[length:var(--tm-font-size-section-title)] font-bold text-[var(--tm-text-primary)]">记录日期</h2>
          <input
            type="date"
            aria-label="记录日期"
            value={draftGrowthRecordDate}
            onChange={event => setDraftGrowthRecordDate(event.target.value)}
            className="mt-4 h-12 w-full rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-input-text)] outline-none focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)]"
          />
          <PrimaryButton disabled={!draftGrowthRecordDate} onClick={() => setShowGrowthDateSheet(false)} className="mt-4 w-full">完成</PrimaryButton>
        </BottomSheet>
      </div>
    );
  };

  const renderStudentCollectionDetail = (record: QuestionnaireRecord) => {
    const assignedContext = recordOrigin === 'assigned-list';
    const studentRecords = assignedContext
      ? getStudentCollectionRecordsForTeacher(record, teacherId, teacherName)
      : getActiveQuestionnaireTargets(record).map(target => getStudentRecord(record, target.studentNo)).filter(Boolean) as StudentCollectionRecord[];
    const completed = studentRecords.filter(item => item.status === 'completed').length;
    const completion = studentRecords.length === 0 ? 0 : Math.round((completed / studentRecords.length) * 100);
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden pb-8">
        <PageHeader
          title="采集详情"
          onBack={() => setPageMode(assignedContext ? 'assigned-list' : record.status === 'archived' ? 'archived-list' : 'list')}
        />
        <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 no-scrollbar">
          <section className="mt-4 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="text-balance text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{record.title}</h2>
                {record.description && <p className="mt-1 whitespace-pre-wrap break-words text-pretty text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{record.description}</p>}
              </div>
              {!assignedContext && <div className="-mr-2 -mt-2 flex shrink-0 items-center">
                <IconButton label="更多操作" onClick={() => setShowRecordMenu(true)}><MoreHorizontal className="h-5 w-5" /></IconButton>
              </div>}
            </div>
            <div className="mt-4 flex items-end justify-between gap-4">
              <div className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">完成进度</div>
              <div className="text-[length:var(--tm-font-size-page-title)] font-bold tabular-nums text-[var(--tm-text-primary)]">{completed}<span className="ml-1 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-tertiary)]">/{studentRecords.length}</span></div>
            </div>
            <div className="mt-2"><ProgressBar value={completion} tone={record.status === 'ended' || record.status === 'archived' ? 'neutral' : 'positive'} /></div>
          </section>

          <div className="mt-[var(--tm-layout-card-gap)]">{renderStudentRecords(record, assignedContext)}</div>
        </main>

        <BottomSheet open={!assignedContext && showRecordMenu} label="采集操作" onDismiss={() => setShowRecordMenu(false)}>
          {record.status === 'archived' && <button type="button" onClick={restoreActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><ArchiveRestore className="h-5 w-5 text-[var(--tm-text-tertiary)]" />恢复到已结束</button>}
          <button type="button" onClick={duplicateActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><Copy className="h-5 w-5 text-[var(--tm-text-tertiary)]" />复制为新采集表</button>
          {record.status === 'active' && <button type="button" onClick={() => requestCloseRecord(record)} className="flex min-h-[56px] w-full items-center gap-3 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-status-negative-strong)]"><ClipboardCheck className="h-5 w-5" />结束采集</button>}
          {record.status === 'ended' && (
            <>
              <button type="button" onClick={reopenActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><RotateCcw className="h-5 w-5 text-[var(--tm-text-tertiary)]" />恢复编辑</button>
              <button type="button" onClick={archiveActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-secondary)]"><Archive className="h-5 w-5 text-[var(--tm-text-tertiary)]" />归档</button>
            </>
          )}
          <SecondaryButton className="mt-3 w-full" onClick={() => setShowRecordMenu(false)}>取消</SecondaryButton>
        </BottomSheet>
      </div>
    );
  };

  const renderStudentRecords = (record: QuestionnaireRecord, assignedContext = false) => {
    const normalizedSearch = studentRecordSearch.trim().toLowerCase();
    const studentRecords = assignedContext
      ? getStudentCollectionRecordsForTeacher(record, teacherId, teacherName)
      : getActiveQuestionnaireTargets(record).map(target => getStudentRecord(record, target.studentNo)).filter(Boolean) as StudentCollectionRecord[];
    const visibleRecords = studentRecords.filter(item => {
      const matchesStatus = studentRecordFilter === 'incomplete' ? item.status !== 'completed' : item.status === 'completed';
      const displayClassName = getClassDisplayName(item.classId, item.className);
      return matchesStatus && (!normalizedSearch
        || item.studentName.toLowerCase().includes(normalizedSearch)
        || item.studentNo.toLowerCase().includes(normalizedSearch)
        || displayClassName.toLowerCase().includes(normalizedSearch));
    });
    const studentStatusMeta = {
      pending: { label: '未完成', className: 'bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-secondary)]' },
      completed: { label: '已完成', className: 'bg-[var(--tm-status-positive-soft)] text-[var(--tm-status-positive-strong)]' },
    };
    return (
      <div>
        <div className={assignedContext ? 'sticky top-0 z-20 -mx-1 bg-[var(--tm-bg-page-glass)] px-1 pb-3 backdrop-blur-md' : ''}>
          <MobileSearchInput shape="subtle" value={studentRecordSearch} onChange={event => setStudentRecordSearch(event.target.value)} placeholder="搜索学生" aria-label="搜索学生" className="text-[length:var(--tm-font-size-compact)]" />
          <CompactSegmentedControl
            shape="subtle"
            value={studentRecordFilter}
            motion="sliding"
            items={studentRecordFilterOptions}
            onChange={setStudentRecordFilter}
            ariaLabel="填写进度"
            fullWidth
            className="mt-2"
          />
        </div>
        <section className="mt-[var(--tm-layout-card-gap)] overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
          {visibleRecords.map(item => {
            const resultRecord = item.status === 'completed'
              ? getQuestionnaireResultRecords(record).find(result => result.studentNo === item.studentNo)
              : undefined;
            const displayClassName = getClassDisplayName(item.classId, item.className);
            return (
              <StudentAnswerRow
                key={item.id}
                avatarSrc={getStudentAvatar(item.studentNo)}
                studentName={item.studentName}
                className={displayClassName}
                statusLabel={studentStatusMeta[item.status].label}
                statusClassName={studentStatusMeta[item.status].className}
                onClick={item.status === 'completed' && resultRecord
                  ? () => { setActiveResultRecord(resultRecord); setPageMode('response'); }
                  : assignedContext ? () => openStudentRecord(record, item.studentNo) : undefined}
              />
            );
          })}
          {visibleRecords.length === 0 && (
            <MobileEmptyState
              imageSrc={ASSETS.DEFAULT_STATE.MAGNIFIER}
              title="暂无匹配学生"
              className="min-h-64 py-4"
            />
          )}
        </section>
      </div>
    );
  };

  const renderStudentRecordPage = () => {
    if (!activeRecord) return renderList();
    const studentRecord = getStudentRecord(activeRecord, activeStudentNo);
    if (!studentRecord) return renderStudentCollectionDetail(activeRecord);
    const editable = recordOrigin === 'assigned-list'
      && activeRecord.status === 'active'
      && studentRecord.status === 'pending'
      && getStudentCollectionRecordsForTeacher(activeRecord, teacherId, teacherName)
        .some(item => item.studentNo === studentRecord.studentNo);
    const oneQuestionPerPage = isQuestionnaireOneQuestionPerPage(activeRecord);
    const hasIntroPage = oneQuestionPerPage && Boolean(activeRecord.description.trim());
    const activeQuestion = activeRecord.questions[studentQuestionIndex];
    const isLastQuestion = studentQuestionIndex === activeRecord.questions.length - 1;
    const questionProgress = Math.round(((studentQuestionIndex + 1) / Math.max(1, activeRecord.questions.length)) * 100);
    const updateAnswer = (questionId: string, answer: QuestionnaireAnswer) => setStudentRecordAnswers(previous => ({ ...previous, [questionId]: answer }));
    const advanceStudentQuestion = () => {
      if (!activeQuestion) return;
      const validationError = getQuestionnaireAnswerValidationError(activeQuestion, studentRecordAnswers[activeQuestion.id]);
      if (validationError) {
        showToast(validationError);
        return;
      }
      setStudentQuestionIndex(index => Math.min(activeRecord.questions.length - 1, index + 1));
    };
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--tm-bg-page)] pb-24" style={getTeacherQuestionnaireThemeStyle(activeRecord.themeId)}>
        <PageHeader title="采集录入" onBack={() => setPageMode('detail')} />
        <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-28 no-scrollbar">
          {(!oneQuestionPerPage || showQuestionnaireIntro) && <QuestionnaireHeaderImage headerImageId={activeRecord.headerImageId} className="-mx-5" />}
          {showQuestionnaireIntro ? (
            <section className="pb-5 pt-6">
              <h1 className="text-pretty text-[length:var(--tm-font-size-document-title)] font-bold leading-8 text-[var(--tm-text-primary)]">{activeRecord.title}</h1>
              <p className="mt-3 whitespace-pre-wrap break-words text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">{activeRecord.description}</p>
              <StudentIdentityRow
                avatarSrc={getStudentAvatar(studentRecord.studentNo)}
                studentName={studentRecord.studentName}
                studentClassName={getClassDisplayName(studentRecord.classId, studentRecord.className)}
                className="mt-5"
              />
            </section>
          ) : (
            <>
              <div className="pb-3 pt-4">
                <div className="truncate text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">{activeRecord.title}</div>
                <StudentIdentityRow
                  avatarSrc={getStudentAvatar(studentRecord.studentNo)}
                  studentName={studentRecord.studentName}
                  studentClassName={getClassDisplayName(studentRecord.classId, studentRecord.className)}
                  className="mt-2"
                />
              </div>
            </>
          )}
          {oneQuestionPerPage && !showQuestionnaireIntro && (
            <div className="mb-4">
              <div className="mb-2 flex justify-end text-[length:var(--tm-font-size-compact)] font-bold tabular-nums text-[var(--tm-text-secondary)]">{studentQuestionIndex + 1}/{activeRecord.questions.length}</div>
              <ProgressBar value={questionProgress} />
            </div>
          )}
          {!showQuestionnaireIntro && (
            <StudentCollectionForm
              record={activeRecord}
              answers={studentRecordAnswers}
              editable={editable}
              activeQuestionIndex={oneQuestionPerPage ? studentQuestionIndex : undefined}
              onAnswerChange={updateAnswer}
            />
          )}
        </main>
        {editable && (
          <BottomAction>
            {showQuestionnaireIntro ? (
              <PrimaryButton onClick={() => setShowQuestionnaireIntro(false)} className="w-full">开始填写</PrimaryButton>
            ) : oneQuestionPerPage ? (
              <div className="grid grid-cols-[0.8fr_1.2fr] gap-3">
                <SecondaryButton
                  onClick={() => studentQuestionIndex === 0 && hasIntroPage
                    ? setShowQuestionnaireIntro(true)
                    : setStudentQuestionIndex(index => Math.max(0, index - 1))}
                  disabled={studentQuestionIndex === 0 && !hasIntroPage}
                >上一题</SecondaryButton>
                <PrimaryButton onClick={isLastQuestion ? saveActiveStudentRecord : advanceStudentQuestion}>
                  {isLastQuestion ? <><CheckCircle2 className="h-4 w-4" />完成</> : '下一题'}
                </PrimaryButton>
              </div>
            ) : (
              <PrimaryButton onClick={saveActiveStudentRecord} className="w-full"><CheckCircle2 className="h-4 w-4" />完成</PrimaryButton>
            )}
          </BottomAction>
        )}
      </div>
    );
  };

  const renderDataSummary = (record: QuestionnaireRecord) => {
    const respondentRole = getQuestionnaireRespondentRole(record);
    const reachable = respondentRole === 'teacher' ? getActiveQuestionnaireTargets(record).length : getReachableTargetCount(record);
    const completed = getQuestionnaireResultRecords(record).length;
    const completion = getCompletionRate(record);
    const activeTargets = getActiveQuestionnaireTargets(record);
    const pending = Math.max(0, reachable - completed);
    const unreachable = activeTargets.length - reachable;
    return (
      <div className="space-y-[var(--tm-layout-card-gap)]">
        <section className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">完成情况</div>
              <div className="mt-1 text-[length:var(--tm-font-size-metric)] font-bold tabular-nums text-[var(--tm-text-primary)]">{completed}<span className="ml-1 text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-tertiary)]">/{reachable}</span></div>
            </div>
            <div className="space-y-1 text-right text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
              <div>{respondentRole === 'teacher' ? '未完成' : '待提交'} <span className="ml-1 font-semibold tabular-nums text-[var(--tm-brand-reward-strong)]">{pending}</span></div>
              {respondentRole === 'guardian' && <div>未绑定 <span className="ml-1 font-semibold tabular-nums text-[var(--tm-text-secondary)]">{unreachable}</span></div>}
            </div>
          </div>
          <div className="mt-3"><ProgressBar value={completion} tone={record.status === 'ended' ? 'neutral' : 'positive'} /></div>
        </section>
        {record.status === 'active' && isQuestionnaireOverdue(record) && (
          <button type="button" onClick={() => requestCloseRecord(record)} className="flex min-h-12 w-full items-center gap-3 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-brand-reward-soft)] px-4 text-left active:bg-[var(--tm-brand-reward-soft)]">
            <CalendarDays className="h-4 w-4 shrink-0 text-[var(--tm-brand-reward-strong)]" />
            <span className="min-w-0 flex-1 truncate text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-brand-reward-strong)]">已到完成时间</span>
            <span className="shrink-0 text-[length:var(--tm-font-size-compact)] font-bold text-[var(--tm-brand-reward-strong)]">结束收集</span>
          </button>
        )}
      </div>
    );
  };

  const renderResponses = (record: QuestionnaireRecord) => {
    if (getQuestionnaireRespondentRole(record) === 'teacher') return renderStudentRecords(record);
    const resultRecords = getQuestionnaireResultRecords(record);
    const submittedNos = new Set(resultRecords.map(item => item.studentNo));
    const activeTargets = getActiveQuestionnaireTargets(record);
    const rows = responseFilter === 'completed'
      ? resultRecords
      : responseFilter === 'pending'
        ? activeTargets.filter(target => target.reachable && !submittedNos.has(target.studentNo))
        : activeTargets.filter(target => !target.reachable);
    return (
      <div>
        <CompactSegmentedControl
          shape="subtle"
          value={responseFilter}
          motion="sliding"
          items={responseFilterOptions}
          onChange={setResponseFilter}
          ariaLabel="答卷状态"
          fullWidth
        />
        <section className="mt-[var(--tm-layout-card-gap)] overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
          {rows.map(row => {
            const isCompleted = 'completedAt' in row;
            const displayClassName = getClassDisplayName(row.classId, row.className);
            const statusMeta = isCompleted
              ? { label: '已完成', className: 'bg-[var(--tm-status-positive-soft)] text-[var(--tm-status-positive-strong)]' }
              : responseFilter === 'unreachable'
                ? { label: '未绑定', className: 'bg-[var(--tm-brand-reward-soft)] text-[var(--tm-brand-reward-strong)]' }
                : { label: '未完成', className: 'bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-secondary)]' };
            return (
              <StudentAnswerRow
                key={isCompleted ? row.id : row.studentNo}
                avatarSrc={getStudentAvatar(row.studentNo)}
                studentName={row.studentName}
                className={displayClassName}
                statusLabel={statusMeta.label}
                statusClassName={statusMeta.className}
                onClick={isCompleted ? () => { setActiveResultRecord(row); setPageMode('response'); } : undefined}
              />
            );
          })}
          {rows.length === 0 && <div className="px-4 py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">暂无数据</div>}
        </section>
      </div>
    );
  };

  const renderAnalysis = (record: QuestionnaireRecord) => {
    const resultRecords = getQuestionnaireResultRecords(record);
    return (
      <div className="space-y-[var(--tm-layout-card-gap)]">
        {record.questions.map((question, questionIndex) => {
        const answers = resultRecords.map(item => item.answers[question.id]).filter(answer => answer !== undefined && answer !== '');
        if (question.type === 'multi_fill') {
          return (
            <section key={question.id} className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
              <div className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-tertiary)]">{questionIndex + 1} · {questionTypeMeta[question.type].label}</div>
              <h3 className="mt-2 text-balance text-[length:var(--tm-font-size-body)] font-bold leading-5 text-[var(--tm-text-primary)]">{question.title}</h3>
              <div className="mt-3 divide-y divide-[var(--tm-border-subtle)]">
                {(question.subFields ?? []).map(subField => {
                  const subFieldAnswers = resultRecords
                    .map(result => getQuestionnaireMultiFillValues(result.answers[question.id])[subField.id]?.trim() ?? '')
                    .filter(Boolean);
                  const showAllInline = subFieldAnswers.length <= 5;
                  const visibleAnswers = showAllInline ? subFieldAnswers : subFieldAnswers.slice(-2).reverse();
                  const showEffectiveCount = subFieldAnswers.length !== resultRecords.length;
                  return (
                    <div key={subField.id} className="py-3 first:pt-1 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 truncate text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-primary)]">{subField.label}</div>
                        {showEffectiveCount && <div className="shrink-0 text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">有效回答 {subFieldAnswers.length}</div>}
                      </div>
                      {visibleAnswers.length > 0
                        ? <div className="mt-2 space-y-2">{visibleAnswers.map((answer, index) => <div key={`${subField.id}-${index}`} className={`rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5 text-pretty text-[length:var(--tm-font-size-meta)] font-medium leading-5 text-[var(--tm-text-secondary)] ${showAllInline ? '' : 'line-clamp-3'}`}>{answer}</div>)}</div>
                        : <div className="mt-2 py-2 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">暂无回答</div>}
                      {!showAllInline && (
                        <button type="button" onClick={() => openQuestionResponses(question.id, subField.id)} className="mt-2 flex min-h-11 w-full items-center justify-between rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-link)] transition-[transform,background-color] active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)]">
                          查看全部回答<ChevronRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }
        if (question.type === 'image') {
          const imageEntries = resultRecords
            .map(result => ({
              result,
              images: getQuestionnaireImageUrls(result.answers[question.id]),
            }))
            .filter(entry => entry.images.length > 0)
            .reverse();
          const allImages = imageEntries.flatMap(entry => entry.images);
          const showEffectiveCount = imageEntries.length !== resultRecords.length;
          return (
            <section key={question.id} className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
              <div className="flex items-center justify-between gap-3">
                <div className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-tertiary)]">{questionIndex + 1} · {questionTypeMeta[question.type].label}</div>
                {showEffectiveCount && <div className="shrink-0 text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">有效回答 {imageEntries.length}</div>}
              </div>
              <h3 className="mt-2 text-balance text-[length:var(--tm-font-size-body)] font-bold leading-5 text-[var(--tm-text-primary)]">{question.title}</h3>
              <div className="mt-3 flex items-center gap-3 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">
                <span>已上传 <strong className="font-bold tabular-nums text-[var(--tm-text-primary)]">{imageEntries.length}</strong> 人</span>
                <span aria-hidden="true">·</span>
                <span>共 <strong className="font-bold tabular-nums text-[var(--tm-text-primary)]">{allImages.length}</strong> 张图片</span>
              </div>
              {allImages.length > 0 ? (
                <div className="mt-3">
                  <FormImageAnswerGallery images={allImages} maxVisible={6} label={question.title} />
                </div>
              ) : (
                <div className="mt-3 py-3 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">暂无上传图片</div>
              )}
              {imageEntries.length > 0 && (
                <button type="button" onClick={() => openQuestionResponses(question.id)} className="mt-3 flex min-h-11 w-full items-center justify-between rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-link)] transition-[transform,background-color] active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)]">
                  查看全部图片<ChevronRight className="h-4 w-4" />
                </button>
              )}
            </section>
          );
        }
        if (question.type === 'text') {
          const textAnswers = answers.map(answer => String(answer).trim()).filter(Boolean);
          const keywords = getFrequentKeywords(textAnswers);
          const showAllInline = textAnswers.length <= 5;
          const visibleAnswers = showAllInline ? textAnswers : textAnswers.slice(-2).reverse();
          const showEffectiveCount = textAnswers.length !== resultRecords.length;
          return (
            <section key={question.id} className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
              <div className="flex items-center justify-between gap-3">
                <div className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-tertiary)]">{questionIndex + 1} · {questionTypeMeta[question.type].label}</div>
                {showEffectiveCount && <div className="shrink-0 text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">有效回答 {textAnswers.length}</div>}
              </div>
              <h3 className="mt-2 text-balance text-[length:var(--tm-font-size-body)] font-bold leading-5 text-[var(--tm-text-primary)]">{question.title}</h3>
              {keywords.length > 0 && (
                <div className="mt-3">
                  <div className="text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">高频词</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {keywords.map(([word, count]) => <span key={word} className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--tm-brand-primary-soft)] px-2.5 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)]">{word}<span className="tabular-nums text-[var(--tm-brand-primary-strong)]">{count}</span></span>)}
                  </div>
                </div>
              )}
              {visibleAnswers.length > 0
                ? <div className="mt-3"><div className="mb-2 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">{showAllInline ? '回答' : '最近回答'}</div><div className="space-y-2">{visibleAnswers.map((answer, index) => <div key={`${question.id}-${index}`} className={`rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5 text-pretty text-[length:var(--tm-font-size-meta)] font-medium leading-5 text-[var(--tm-text-secondary)] ${showAllInline ? '' : 'line-clamp-3'}`}>{answer}</div>)}</div></div>
                : <div className="mt-3 py-3 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">暂无回答</div>}
              {!showAllInline && (
                <button type="button" onClick={() => openQuestionResponses(question.id)} className="mt-3 flex min-h-11 w-full items-center justify-between rounded-[var(--tm-radius-control-compact)] px-1 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-link)] transition-[transform,background-color] active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)]">
                  查看全部回答<ChevronRight className="h-4 w-4" />
                </button>
              )}
            </section>
          );
        }
        const options = question.options;
        const counts = options.map(option => answers.filter(answer => (
          question.type === 'rating'
            ? String(answer) === option
            : getQuestionnaireSelectedOptions(answer).includes(option)
        )).length);
        const ratingAverage = question.type === 'rating' && answers.length > 0 ? (answers.reduce<number>((sum, answer) => sum + Number(answer), 0) / answers.length).toFixed(1) : null;
        return (
          <section key={question.id} className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
            <div className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-tertiary)]">{questionIndex + 1} · {questionTypeMeta[question.type].label}</div>
            <h3 className="mt-2 text-balance text-[length:var(--tm-font-size-body)] font-bold leading-5 text-[var(--tm-text-primary)]">{question.title}</h3>
            {ratingAverage && <div className="mt-3 flex items-baseline gap-2"><span className="text-[length:var(--tm-font-size-metric)] font-bold tabular-nums text-[var(--tm-text-primary)]">{ratingAverage}</span><span className="text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-tertiary)]">平均分 / {options.length}</span></div>}
            <div className="mt-4 space-y-3">
              {options.map((option, index) => {
                const percent = answers.length === 0 ? 0 : Math.round((counts[index] / answers.length) * 100);
                return <div key={option}><div className="mb-1.5 flex items-center justify-between gap-3 text-[length:var(--tm-font-size-meta)]"><span className="truncate font-medium text-[var(--tm-text-secondary)]">{option}</span><span className="shrink-0 tabular-nums font-semibold text-[var(--tm-text-secondary)]">{counts[index]}人&nbsp;&nbsp;{percent}%</span></div><div className="h-1.5 rounded-full bg-[var(--tm-bg-surface-muted)]"><div className="h-1.5 rounded-full bg-[var(--tm-brand-primary)] transition-[width] [transition-duration:var(--tm-duration-panel)]" style={{ width: `${percent}%` }} /></div></div>;
              })}
            </div>
          </section>
        );
        })}
      </div>
    );
  };

  const renderData = (record: QuestionnaireRecord) => {
    return (
      <div className="space-y-[var(--tm-layout-card-gap)]">
        {renderDataSummary(record)}
        <section>
          <h3 className="mb-3 text-[length:var(--tm-font-size-card-title)] font-bold text-[var(--tm-text-primary)]">题目数据</h3>
          {renderAnalysis(record)}
        </section>
      </div>
    );
  };

  const renderDetail = () => {
    if (!activeRecord) return renderList();
    if (getQuestionnaireRespondentRole(activeRecord) === 'teacher' && recordOrigin === 'assigned-list') return renderStudentCollectionDetail(activeRecord);
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden pb-8">
        <PageHeader title="采集详情" onBack={() => setPageMode(activeRecord.status === 'archived' ? 'archived-list' : 'list')} />
        <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 no-scrollbar">
          <section className="mt-4 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-balance text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{activeRecord.title}</h2>
                {activeRecord.description && <p className="mt-1 whitespace-pre-wrap break-words text-pretty text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{activeRecord.description}</p>}
              </div>
              {canManageActiveRecord && <div className="-mr-2 -mt-2 flex shrink-0 items-center">
                <IconButton label="更多操作" onClick={() => setShowRecordMenu(true)}><MoreHorizontal className="h-5 w-5" /></IconButton>
              </div>}
            </div>
            {activeRecord.suggestedDeadline && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">
                <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--tm-text-tertiary)]" />
                {formatQuestionnaireCompletionTime(activeRecord.suggestedDeadline)}
              </div>
            )}
          </section>
          <CompactSegmentedControl
            shape="subtle"
            value={detailTab}
            motion="sliding"
            items={detailTabOptions}
            onChange={setDetailTab}
            ariaLabel="采集详情视图"
            fullWidth
            className="sticky top-0 z-20 -mx-1 mt-[var(--tm-layout-card-gap)] backdrop-blur"
          />
          <div className="mt-[var(--tm-layout-card-gap)]">{detailTab === 'data' ? renderData(activeRecord) : renderResponses(activeRecord)}</div>
        </main>
        <BottomSheet open={canManageActiveRecord && showRecordMenu} label="采集操作" onDismiss={() => setShowRecordMenu(false)}>
          {activeRecord.status === 'archived' && <button type="button" onClick={restoreActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><ArchiveRestore className="h-5 w-5 text-[var(--tm-text-tertiary)]" />恢复到已结束</button>}
          {activeRecord.status === 'active' && getQuestionnaireRespondentRole(activeRecord) === 'guardian' && <button type="button" onClick={() => openQuestionnaireInvite(activeRecord)} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><QrCode className="h-5 w-5 text-[var(--tm-text-tertiary)]" />邀请家长填写</button>}
          <button type="button" onClick={duplicateActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><Copy className="h-5 w-5 text-[var(--tm-text-tertiary)]" />复制为新采集</button>
          {activeRecord.status === 'active' && <button type="button" onClick={() => requestCloseRecord(activeRecord)} className="flex min-h-[56px] w-full items-center gap-3 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-status-negative-strong)]"><ClipboardCheck className="h-5 w-5" />结束采集</button>}
          {activeRecord.status === 'ended' && (
            <>
              {!isQuestionnaireFullyCollected(activeRecord) && <button type="button" onClick={reopenActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]"><RotateCcw className="h-5 w-5 text-[var(--tm-text-tertiary)]" />{getQuestionnaireRespondentRole(activeRecord) === 'teacher' ? '恢复编辑' : '重新开放'}</button>}
              <button type="button" onClick={archiveActiveRecord} className="flex min-h-[56px] w-full items-center gap-3 text-left text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-secondary)]"><Archive className="h-5 w-5 text-[var(--tm-text-tertiary)]" />归档</button>
            </>
          )}
          <SecondaryButton className="mt-3 w-full" onClick={() => setShowRecordMenu(false)}>取消</SecondaryButton>
        </BottomSheet>
      </div>
    );
  };

  const renderResponseDetail = () => {
    if (!activeRecord || !activeResultRecord) return renderDetail();
    const respondentName = activeResultRecord.respondentRole === 'teacher'
      ? `${activeResultRecord.respondentLabel.replace(/老师$/, '')}老师`
      : activeResultRecord.respondentLabel;
    const respondentAvatar = activeResultRecord.respondentRole === 'teacher'
      && (activeResultRecord.respondentId === teacherId
        || (!activeResultRecord.respondentId && activeResultRecord.respondentLabel.replace(/老师$/, '') === teacherName))
      ? teacherAvatar
      : undefined;
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
        <PageHeader title="答卷详情" onBack={() => setPageMode('detail')} />
        <main className="min-h-0 flex-1 touch-pan-y space-y-[var(--tm-layout-card-gap)] overflow-y-auto overscroll-contain px-5 py-4 no-scrollbar">
          <header className="pb-2">
            <h1 className="text-pretty text-[length:var(--tm-font-size-document-title)] font-bold leading-8 text-[var(--tm-text-primary)]">{activeRecord.title}</h1>
            {activeRecord.description && <p className="mt-2 whitespace-pre-wrap break-words text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-[22px] text-[var(--tm-text-secondary)]">{activeRecord.description}</p>}
            <AnswerContextMeta
              studentAvatar={getStudentAvatar(activeResultRecord.studentNo)}
              studentName={activeResultRecord.studentName}
              studentClassName={getClassDisplayName(activeResultRecord.classId, activeResultRecord.className)}
              respondentRole={activeResultRecord.respondentRole}
              respondentName={respondentName}
              respondentAvatar={respondentAvatar}
              completedAt={formatCompletedAt(activeResultRecord.completedAt)}
            />
          </header>
          {activeRecord.questions.map((question, index) => {
            const answer = activeResultRecord.answers[question.id];
            return (
              <section key={question.id} className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
                <div className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-tertiary)]">第{index + 1}题 · {questionTypeMeta[question.type].label}</div>
                <h3 className="mt-2 text-balance text-[length:var(--tm-font-size-body)] font-bold leading-5 text-[var(--tm-text-primary)]">{question.title}</h3>
                {question.type === 'image' ? (
                  <div className="mt-3">
                    <FormImageAnswerGallery images={getQuestionnaireImageUrls(answer)} label={question.title} emptyText="未上传" />
                  </div>
                ) : (
                  <div className="mt-3 rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-3 py-2.5 text-pretty text-[length:var(--tm-font-size-compact)] font-semibold leading-5 text-[var(--tm-text-secondary)]">{formatQuestionnaireAnswer(answer, question)}</div>
                )}
              </section>
            );
          })}
        </main>
      </div>
    );
  };

  const renderQuestionResponses = () => {
    if (!activeRecord) return renderList();
    const question = activeRecord.questions.find(item => item.id === activeQuestionId);
    const activeSubField = question?.type === 'multi_fill'
      ? question.subFields?.find(subField => subField.id === activeQuestionSubFieldId)
      : undefined;
    if (!question || (question.type !== 'text' && question.type !== 'image' && !activeSubField)) return renderDetail();
    const isImageQuestion = question.type === 'image';
    const questionIndex = activeRecord.questions.findIndex(item => item.id === question.id);
    const rows = getQuestionnaireResultRecords(activeRecord).map(result => {
      const answer = result.answers[question.id];
      const images = isImageQuestion ? getQuestionnaireImageUrls(answer) : [];
      return {
        id: result.id,
        studentNo: result.studentNo,
        studentName: result.studentName,
        className: getClassDisplayName(result.classId, result.className || '未分班级'),
        submittedAt: result.completedAt,
        answer: question.type === 'text'
          ? typeof answer === 'string' ? answer.trim() : ''
          : activeSubField ? getQuestionnaireMultiFillValues(answer)[activeSubField.id]?.trim() ?? '' : '',
        images,
      };
    }).filter(row => isImageQuestion ? row.images.length > 0 : Boolean(row.answer)).reverse();
    const classOptions = Array.from(new Set(rows.map(row => row.className)));
    const normalizedSearch = questionResponseSearch.trim().toLowerCase();
    const filteredRows = rows.filter(row => (
      (questionResponseClass === 'all' || row.className === questionResponseClass)
      && (!normalizedSearch
        || (!isImageQuestion && row.answer.toLowerCase().includes(normalizedSearch))
        || row.studentName.toLowerCase().includes(normalizedSearch)
        || row.studentNo.toLowerCase().includes(normalizedSearch))
    ));
    const visibleRows = filteredRows.slice(0, visibleQuestionResponseCount);
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
        <PageHeader title={isImageQuestion ? '全部图片' : '全部回答'} onBack={() => setPageMode('detail')} />
        <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 no-scrollbar">
          <section className="pt-4">
            <div className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-tertiary)]">第{questionIndex + 1}题 · {questionTypeMeta[question.type].label}</div>
            <h2 className="mt-2 text-balance text-[length:var(--tm-font-size-section-title)] font-bold leading-6 text-[var(--tm-text-primary)]">{question.title}</h2>
            {activeSubField && <div className="mt-1 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">{activeSubField.label}</div>}
          </section>
          <div className="sticky top-0 z-20 -mx-1 mt-4 bg-[var(--tm-bg-page-glass)] px-1 py-3 backdrop-blur-md">
            <div className={`grid gap-2 ${classOptions.length > 1 ? 'grid-cols-[minmax(0,1fr)_120px]' : 'grid-cols-1'}`}>
              <MobileSearchInput shape="subtle" value={questionResponseSearch} onChange={event => { setQuestionResponseSearch(event.target.value); setVisibleQuestionResponseCount(20); }} placeholder={isImageQuestion ? '搜索学生' : '搜索回答或学生'} aria-label={isImageQuestion ? '搜索学生' : '搜索回答或学生'} className="text-[length:var(--tm-font-size-compact)]" />
              {classOptions.length > 1 && (
                <label className="relative block">
                  <select value={questionResponseClass} onChange={event => { setQuestionResponseClass(event.target.value); setVisibleQuestionResponseCount(20); }} aria-label="按班级筛选回答" className="h-11 w-full appearance-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-filter-border)] bg-[var(--tm-filter-bg)] pl-3 pr-8 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-input-text)] [box-shadow:var(--tm-filter-shadow)] [outline:var(--tm-filter-focus-outline)] focus-visible:bg-[var(--tm-filter-focus-bg)]">
                    <option value="all">全部班级</option>
                    {classOptions.map(className => <option key={className} value={className}>{className}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tm-text-tertiary)]" />
                </label>
              )}
            </div>
          </div>
          <div className="space-y-[var(--tm-layout-card-gap)]">
            {visibleRows.map(row => (
              <article key={row.id} className="rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-4 [box-shadow:var(--tm-shadow-card)]">
                {isImageQuestion ? (
                  <FormImageAnswerGallery images={row.images} label={`${row.studentName}的${question.title}`} />
                ) : (
                  <p className="text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">{row.answer}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                  <span>{row.studentName}</span><span aria-hidden="true">·</span><span>{row.className}</span><span aria-hidden="true">·</span><span>{row.submittedAt}</span>
                </div>
              </article>
            ))}
            {visibleRows.length === 0 && (
              <MobileEmptyState
                imageSrc={ASSETS.DEFAULT_STATE.MAGNIFIER}
                title="暂无匹配回答"
                className="min-h-64 py-4"
              />
            )}
          </div>
          {filteredRows.length > visibleRows.length && (
            <button type="button" onClick={() => setVisibleQuestionResponseCount(count => count + 20)} className="mt-4 min-h-11 w-full rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-link)] [box-shadow:var(--tm-shadow-card)] active:scale-[0.96]">加载更多</button>
          )}
        </main>
      </div>
    );
  };

  const renderPreview = () => {
    if (!previewRecord) return renderList();
    const previewTarget = getActiveQuestionnaireTargets(previewRecord)[0];
    if (getQuestionnaireCollectionMode(previewRecord) === 'student_information') {
      const oneQuestionPerPage = isQuestionnaireOneQuestionPerPage(previewRecord);
      const hasIntroPage = oneQuestionPerPage && Boolean(previewRecord.description.trim());
      const isLastQuestion = studentQuestionIndex === previewRecord.questions.length - 1;
      const questionProgress = Math.round(((studentQuestionIndex + 1) / Math.max(1, previewRecord.questions.length)) * 100);
      return (
        <div className="relative flex h-full min-h-0 flex-col overflow-hidden pb-24" style={getTeacherQuestionnaireThemeStyle(previewRecord.themeId)}>
          <PageHeader title="预览问卷" onBack={() => setPageMode(previewReturnMode)} />
          <main className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain bg-[var(--tm-bg-page)] px-5 pb-28 no-scrollbar">
            {(!oneQuestionPerPage || showQuestionnaireIntro) && <QuestionnaireHeaderImage headerImageId={previewRecord.headerImageId} className="-mx-5" />}
            {showQuestionnaireIntro ? (
              <section className="pb-5 pt-6">
                <h1 className="text-pretty text-[length:var(--tm-font-size-document-title)] font-bold leading-8 text-[var(--tm-text-primary)]">{previewRecord.title}</h1>
                <p className="mt-3 whitespace-pre-wrap break-words text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">{previewRecord.description}</p>
              </section>
            ) : !oneQuestionPerPage ? (
              <div className="pb-5 pt-5">
                <h1 className="text-pretty text-[length:var(--tm-font-size-document-title)] font-bold leading-8 text-[var(--tm-text-primary)]">{previewRecord.title}</h1>
                {previewRecord.description && <p className="mt-2 whitespace-pre-wrap break-words text-pretty text-[length:var(--tm-font-size-body)] font-medium leading-[22px] text-[var(--tm-text-secondary)]">{previewRecord.description}</p>}
              </div>
            ) : (
              <div className="mb-4 pt-4">
                <div className="mb-2 flex items-center gap-3 text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">
                  <div className="min-w-0 flex-1 truncate">{previewRecord.title}</div>
                  <span className="shrink-0 font-bold tabular-nums">{studentQuestionIndex + 1}/{previewRecord.questions.length}</span>
                </div>
                <ProgressBar value={questionProgress} />
              </div>
            )}
            {!showQuestionnaireIntro && (
              <StudentCollectionForm
                record={previewRecord}
                answers={previewAnswers}
                editable
                activeQuestionIndex={oneQuestionPerPage ? studentQuestionIndex : undefined}
                onAnswerChange={(questionId, answer) => setPreviewAnswers(previous => ({ ...previous, [questionId]: answer }))}
              />
            )}
          </main>
          <BottomAction>
            {showQuestionnaireIntro ? (
              <PrimaryButton onClick={() => setShowQuestionnaireIntro(false)} className="w-full">开始预览</PrimaryButton>
            ) : oneQuestionPerPage ? (
              <div className="grid grid-cols-[0.8fr_1.2fr] gap-3">
                <SecondaryButton
                  onClick={() => studentQuestionIndex === 0 && hasIntroPage
                    ? setShowQuestionnaireIntro(true)
                    : setStudentQuestionIndex(index => Math.max(0, index - 1))}
                  disabled={studentQuestionIndex === 0 && !hasIntroPage}
                >上一题</SecondaryButton>
                <PrimaryButton onClick={() => isLastQuestion
                  ? setPageMode(previewReturnMode)
                  : setStudentQuestionIndex(index => Math.min(previewRecord.questions.length - 1, index + 1))}>
                  {isLastQuestion ? '结束预览' : '下一题'}
                </PrimaryButton>
              </div>
            ) : (
              <PrimaryButton onClick={() => setPageMode(previewReturnMode)} className="w-full">结束预览</PrimaryButton>
            )}
          </BottomAction>
        </div>
      );
    }
    return (
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
        <AssignedQuestionnaireView
          questionnaire={previewRecord}
          child={{
            name: previewTarget?.studentName ?? '学生',
            studentNo: previewTarget?.studentNo ?? 'questionnaire-preview',
          }}
          guardianRelation="家长"
          onBack={() => setPageMode(previewReturnMode)}
          onSubmitted={() => undefined}
          preview
          inputAppearance="teacher-mobile"
        />
      </div>
    );
  };

  const renderPage = () => {
    if (pageMode === 'list') return renderList();
    if (pageMode === 'assigned-list') return renderAssignedList();
    if (pageMode === 'archived-list') return renderArchivedList();
    if (pageMode === 'create') return renderCreate();
    if (pageMode === 'detail') return renderDetail();
    if (pageMode === 'preview') return renderPreview();
    if (pageMode === 'question-responses') return renderQuestionResponses();
    if (pageMode === 'student-record') return renderStudentRecordPage();
    return renderResponseDetail();
  };

  return (
    <div className="relative h-full min-h-0 overflow-hidden font-sans text-[var(--tm-text-primary)]">
      {renderPage()}
      <MobileBottomSheet
        open={Boolean(respondentSheetMode)}
        title="谁来填写"
        onClose={() => {
          const shouldReturn = respondentSheetMode === 'entry' && Boolean(createEntryArchiveTemplateId);
          setRespondentSheetMode(null);
          setCreateEntryArchiveTemplateId('');
          if (shouldReturn) onBack();
        }}
      >
        <div className="overflow-hidden rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)]">
          {([['teacher', '老师填写', '由老师逐个学生填写'], ['guardian', '家长填写', '发送给家长填写']] as const).map(([role, label, description]) => {
            const RoleIcon = role === 'teacher' ? UserRoundCheck : UsersRound;
            return (
              <button
                key={role}
                type="button"
                onClick={() => chooseRespondentRole(role)}
                className="flex min-h-[72px] w-full items-center gap-3 border-b border-[var(--tm-border-subtle)] px-4 text-left last:border-b-0 active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-secondary)]">
                  <RoleIcon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">{label}</span>
                  <span className="mt-0.5 block text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">{description}</span>
                </span>
                <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[var(--tm-text-disabled)]" />
              </button>
            );
          })}
        </div>
      </MobileBottomSheet>
      <MobileBottomSheet open={showDraftRecoverySheet} title="继续编辑" onClose={() => setShowDraftRecoverySheet(false)}>
        <h3 className="text-[length:var(--tm-font-size-card-title)] font-bold text-[var(--tm-text-primary)]">发现一份未完成的采集</h3>
        <div className="mt-5 grid grid-cols-2 gap-[var(--tm-layout-card-gap)]">
          <SecondaryButton onClick={restartCurrentDraft}>重新创建</SecondaryButton>
          <PrimaryButton onClick={continueCurrentDraft}>继续编辑</PrimaryButton>
        </div>
      </MobileBottomSheet>
      <MobileBottomSheet open={showCreateSourceSheet} title="选择采集内容" onClose={() => setShowCreateSourceSheet(false)}>
        <h3 className="mb-2 px-1 text-[length:var(--tm-font-size-compact)] font-bold text-[var(--tm-text-primary)]">自定义采集</h3>
        <button
          type="button"
          onClick={() => startCreate(undefined, pendingCreateRespondentRole)}
          className="flex min-h-[72px] w-full items-center gap-3 rounded-[var(--tm-radius-card-compact)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] px-4 text-left active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-muted)] text-[var(--tm-text-secondary)]"><FileText className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-primary)]">从空白创建</span>
            <span className="mt-0.5 block text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">自由添加普通题目和成长数据</span>
          </span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[var(--tm-text-disabled)]" />
        </button>
        <div className="mb-2 mt-5 flex items-center justify-between gap-3 px-1">
          <h3 className="text-[length:var(--tm-font-size-compact)] font-bold text-[var(--tm-text-primary)]">按档案采集</h3>
          {availableArchiveTemplates.length > 0 && <span className="text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{availableArchiveTemplates.length}份</span>}
        </div>
        {availableArchiveTemplates.length > 0 ? (
          <div className="grid grid-cols-2 gap-[var(--tm-layout-card-gap)]">
            {availableArchiveTemplates.map(template => {
              const inputCount = template.growthFields.length + template.fields.length;
              const headerImage = getQuestionnaireHeaderImage(template.appearance.headerImageId);
              const inheritedThemeId = getQuestionnaireThemeIdForArchiveTheme(template.appearance.themeId);
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => startCreate(undefined, pendingCreateRespondentRole, template.id)}
                  className="min-w-0 overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] text-left [box-shadow:var(--tm-shadow-card-on-white)] transition-[transform,box-shadow] [transition-duration:var(--tm-duration-fast)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-brand-primary)]"
                >
                  {headerImage
                    ? <img src={headerImage} alt="" className="block aspect-[16/7] w-full object-cover" />
                    : <span className="flex aspect-[16/7] w-full items-center justify-center bg-[var(--tm-bg-page)] text-[var(--tm-text-tertiary)]" style={getQuestionnaireThemeCssVariables(inheritedThemeId) as React.CSSProperties}><ImageOff className="h-5 w-5" /></span>}
                  <span className="block p-3">
                    <span className="line-clamp-2 min-h-11 text-[length:var(--tm-font-size-card-title)] font-bold leading-[22px] text-[var(--tm-text-primary)]">{template.name}</span>
                    <span className="mt-2 block truncate text-[length:var(--tm-font-size-meta)] font-medium text-[var(--tm-text-secondary)]">{formatArchiveGradeScope(template.gradeScopes)}</span>
                    <span className="mt-1 block text-[length:var(--tm-font-size-badge)] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{inputCount}项内容</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : <div className="flex min-h-[60px] items-center rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] px-4 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)] [box-shadow:var(--tm-shadow-card-on-white)]">暂无已启用档案</div>}
      </MobileBottomSheet>
      <MobileConfirmSheet shape="subtle"
        open={showPublishConfirm}
        title="确认发布问卷？"
        description="发布后，问卷内容和学生范围将不能编辑。请确认无误后再发布。"
        cancelLabel="返回检查"
        confirmLabel="确认发布"
        onClose={() => setShowPublishConfirm(false)}
        onConfirm={completePublishQuestionnaire}
      />
      <MobileConfirmSheet shape="subtle"
        open={Boolean(closeConfirmRecord)}
        title="确认结束收集？"
        description="结束后将停止继续填写；若仍有未完成内容，可以重新开放。"
        cancelLabel="继续收集"
        confirmLabel="结束收集"
        tone="danger"
        onClose={() => setCloseConfirmRecordId('')}
        onConfirm={completeCloseRecord}
      />
      <MobileQrInviteSheet
        shape="subtle"
        open={Boolean(inviteRecord)}
        title="邀请家长填写"
        itemTitle={inviteRecord?.title ?? ''}
        value={getQuestionnaireInviteUrl(inviteRecord)}
        downloadName={`${inviteRecord?.title ?? '问卷'}-家长填写二维码`}
        onClose={() => setInviteRecordId('')}
      />
      <MobileToast message={toast} />
    </div>
  );
};

export default QuestionnaireManagementView;
