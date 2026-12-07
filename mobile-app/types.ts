import type { GrowthCoinConfig } from '../shared/growthCoinRules';
import type {
  ParentEvaluationVisibility,
  ParentEvaluationVisibilitySettings,
  SchoolParentEvaluationVisibilityConfig,
} from '../shared/parentEvaluationVisibility';

export type {
  ParentEvaluationVisibility,
  ParentEvaluationVisibilitySettings,
  SchoolParentEvaluationVisibilityConfig,
} from '../shared/parentEvaluationVisibility';

export type GuardianRelation = '家长' | '爸爸' | '妈妈' | '爷爷' | '奶奶' | '外公' | '外婆' | '其他';

export interface GuardianContact {
  phone: string;
  relation: GuardianRelation;
  relationOther?: string;
}

export interface Student {
  /** 当前学期学校计分配置提供的基础分。 */
  baseScore?: number;
  id: string;
  name: string;
  gender: 'male' | 'female';
  grade: string;
  class: string;
  avatar?: string;
  avatarCustomized?: boolean;
  studentNo?: string;
  birthDate?: string;
  status?: 'active' | 'left';
  reservedPhones?: string[];
  guardianContacts?: GuardianContact[];
}


export interface StudentGroup {
  id: string;
  name: string;
  memberIds: string[];
  avatarKey?: StudentGroupAvatarKey;
}

export type StudentGroupAvatarKey =
  | 'windmill'
  | 'hot-air-balloon'
  | 'rocket'
  | 'sailboat'
  | 'blocks'
  | 'puzzle'
  | 'telescope'
  | 'bridge'
  | 'paper-plane'
  | 'kite'
  | 'compass'
  | 'gears'
  | 'lightbulb'
  | 'magnet'
  | 'folded-map'
  | 'backpack';

export interface SchoolStudentTeam {
  id: string;
  spaceId: string;
  name: string;
  ownerId: string;
  ownerName: string;
  collaboratorIds: string[];
  collaboratorNames: string[];
  visibility: 'collaborators' | 'management';
  memberIds: string[];
  avatarKey?: StudentTeamAvatarKey;
  avatarColorKey?: StudentTeamAvatarColorKey;
  status: 'active' | 'archived';
}

export type StudentTeamAvatarKey =
  | 'sports-basketball'
  | 'sports-volleyball'
  | 'sports-table-tennis'
  | 'dance-shoe'
  | 'dance-music-note'
  | 'dance-microphone'
  | 'technology-rocket'
  | 'technology-robot'
  | 'technology-code'
  | 'reading-open-book'
  | 'reading-speech-bubble'
  | 'reading-storybook'
  | 'craft-paintbrush'
  | 'craft-knitting'
  | 'craft-palette'
  | 'growth-heart'
  | 'growth-handshake'
  | 'growth-sprout';

export type StudentTeamAvatarColorKey = 'blue' | 'jade' | 'orange' | 'violet';

export interface StudentTeamLabel {
  name: string;
  classLabel: string;
  avatar: string;
  studentNo: string;
}

export interface GroupPlan {
  id: string;
  name: string;
  subject: string;
  ownerName: string;
  groups: StudentGroup[];
}

export type { GrowthCoinIncomeCategory as CampusCoinIncomeCategory, GrowthCoinAwardPeriod as CampusCoinGrowthAwardPeriod, GrowthCoinIssueRecord as CampusCoinIssueRecord } from '../shared/growthCoinFlow';
import type { GrowthCoinIssueRecord as CampusCoinIssueRecord } from '../shared/growthCoinFlow';

// manual_clear = 老师手动清空成长币（一次清空计一条，可用与已存的金额合并展示），计入支出流水，便于学生和家长追溯。
export type { GrowthCoinExpenseCategory as CampusCoinExpenseCategory, GrowthCoinConsumeRecord as CampusCoinConsumeRecord } from '../shared/growthCoinFlow';
import type { GrowthCoinConsumeRecord as CampusCoinConsumeRecord } from '../shared/growthCoinFlow';

export type CampusCoinSettlementPeriod = 'weekly' | 'monthly';
export type CampusCoinBudgetMode = 'per_class' | 'per_student';

export interface CoinIssuanceConfig extends GrowthCoinConfig {}

export interface CampusCoinSettlementEstimate {
  /** 加分就发时用一句话规则替代定期结算预估。 */
  scoreRuleSummary?: string;
  enabled: boolean;
  eligible: boolean;
  period: CampusCoinSettlementPeriod;
  periodEvaluationCount: number;
  minimumEvaluationCount: number;
  classBudgetTotal: number;
  sunshineReward: number;
  rankingReward: number;
  estimatedTotal: number;
  estimatedAt: string;
  ruleVersion: string;
}

export interface CampusCoinDetail {
  balance: number;
  bankDeposit: number;
  issueRecords: CampusCoinIssueRecord[];
  consumeRecords: CampusCoinConsumeRecord[];
  settlementEstimate: CampusCoinSettlementEstimate;
}

export type StudentLevelDisplayMode = 'term' | 'cumulative';

export type StudentLevelForm = 'icon' | 'score' | 'scoreWithBase';

export interface EvaluationCardDisplaySettings {
  showEvaluation: boolean;
  showPraise: boolean;
  showCriticism: boolean;
}

export interface StudentCardDisplaySettings extends EvaluationCardDisplaySettings {
  showLevel: boolean;
  levelForm: StudentLevelForm;
  showFullStudentNo: boolean;
  showGender: boolean;
}

export interface GroupCardDisplaySettings extends EvaluationCardDisplaySettings {
  showLevel: boolean;
  levelForm: StudentLevelForm;
  showNetScore?: boolean;
}

export interface ClassInfo {
  id: string;
  name: string;
  classCode: string;
  gradeLevel: string;
  studentCount: number;
  tags: string[]; // e.g. "班主任", "数学"
  educationStage?: EducationStage;
  admissionYear?: number;
  classNumber?: number;
  studentCardDisplaySettings?: StudentCardDisplaySettings;
  groupCardDisplaySettings?: GroupCardDisplaySettings;
  parentEvaluationVisibility?: ParentEvaluationVisibilitySettings;
}

export type EducationStage = 'kindergarten' | 'primary' | 'middle' | 'high';

export interface TeacherTeachingAssignment {
  classId: string;
  subject: string;
}

export interface TeacherDepartment {
  id: string;
  name: string;
}

export interface TeacherProfile {
  id: string;
  name: string;
  avatar: string;
  schoolName: string;
  departmentId: string;
  departmentName: string;
  // 多部门选择；旧资料未提供时沿用 departmentId，以上两个字段保留首个部门。
  departmentIds?: string[];
  teachingAssignments: TeacherTeachingAssignment[];
  homeroomClassIds: string[];
  deputyHomeroomClassIds?: string[];
  gradeLeaderGrades: string[];
}

export interface ScoreItem {
  label: string;
  score: number; // Base 60, range 0-100
  category: string;
  change?: number; // Recent change
}

export interface SubjectGrade {
  subject: string;
  grade: string;
  hasReport: boolean;
}

export interface GrowthReportItem {
  id: string;
  title: string;
  date: string;
  generatedAt?: string;
}

export interface DetailedReportSection {
  title: string;
  content: string;
}

// Indicator Structure (Tree)
export interface IndicatorNode {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  children?: IndicatorNode[];
  scoreValue?: number; // Default score change for leaf nodes
  description?: string; // For teacher help
}

// Record/Event Data
export interface BehaviorRecord {
  id: string;
  timestamp: string;
  studentIds: string[];
  studentNames: string[]; // Cache for display
  type: 'behavior' | 'certificate' | 'subject'; // Routine behavior, Award, or Subject Score

  // AI Analyzed Fields
  indicatorPath: string[]; // e.g., ["德育", "品格修养", "尊师孝亲"]
  scoreChange: number;
  description: string; // The user's input or AI summary
  aiComment: string; // AI generated encouraging comment
  images?: string[]; // Evidence

  // Certificate Specific
  certificateInfo?: {
    eventName: string;
    project?: string;
    type: string;
    level: string;
    awardDate: string;
    awardName: string;
  };
}

export type TabType = 'five-education' | 'subject';
export type SubTabType = 'evaluation' | 'growth';

// --- AI Document Analysis Types ---
export interface EducationDocumentMeta {
  doc_type: string;
  data_role: string;
  primary_subject: string;
  education_stage: string;
  school_year: string;
  semester: string;
  grade_scope: string;
  class_scope: string;
  student_scope: string;
  time_scope: string;
  core_purpose: string;
  can_be_used_in_report: boolean;
  confidence: number;
}

export interface EducationDocumentScoreExtension {
  exam_type: string;
  score_nature: string;
  class_count: string;
  student_count: string;
  score_dimensions: string[];
  scoring_method: string;
  is_primary_data_source: boolean;
  missing_info: string[];
}

export interface EducationDocumentEvaluationExtension {
  applicable_subject: string;
  applicable_grades: string[];
  evaluation_dimensions: string[];
  weight_info: string;
  can_be_used_as_rule_reference: boolean;
}

export interface EducationDocumentTeachingPlanExtension {
  applicable_subject: string;
  applicable_grades: string[];
  core_goals: string[];
  teaching_period: string;
  can_support_report_narrative: boolean;
}

export interface EducationDocumentCustomExtension {
  key_points: string[];
  possible_usage: string;
}

export interface EducationDocumentExtensions {
  score: EducationDocumentScoreExtension | null;
  evaluation_standard: EducationDocumentEvaluationExtension | null;
  teaching_plan: EducationDocumentTeachingPlanExtension | null;
  custom: EducationDocumentCustomExtension | null;
}

export interface EducationDocumentSummary {
  one_sentence: string;
  detailed: string;
}

export interface EducationDocumentAnalysis {
  doc_meta: EducationDocumentMeta;
  extensions: EducationDocumentExtensions;
  summary: EducationDocumentSummary;
  semantic_tags: string[];
}
