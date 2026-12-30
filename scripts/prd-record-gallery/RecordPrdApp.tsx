import React, { useEffect, useState } from 'react';
import {
  recordHomePageVariables,
  teacherBrandCssVariables,
} from '../../mobile-app/styles/teacherMobileTokens';
import type { ClassInfo } from '../../mobile-app/types';
import type {
  RecordScoreItem,
  RecordTarget,
  TeacherRecordEvent,
  TeacherRecordLog,
} from '../../mobile-app/domain/teacherRecordLogModel';
import RecordSubmissionCard from '../../mobile-app/components/record/RecordSubmissionCard';
import RecordExceptionCard from '../../mobile-app/components/record/RecordExceptionCard';
import RecordEventCard from '../../mobile-app/components/record/RecordEventCard';
import {
  RecordCommentEditSheet,
  RecordEventActionSheet,
  RecordEventPhotosSheet,
  RecordParentActionSheet,
  RecordRawContentEditSheet,
  RecordScoreEditSheet,
} from '../../mobile-app/components/record/RecordActionSheets';
import RecordStudentSwapSheet from '../../mobile-app/components/record/RecordStudentSwapSheet';
import RecordStudentListSheet from '../../mobile-app/components/record/RecordStudentListSheet';
import RecordStudentAddSheet from '../../mobile-app/components/record/RecordStudentAddSheet';
import RecordGroupSwapSheet from '../../mobile-app/components/record/RecordGroupSwapSheet';
import RecordGroupListSheet from '../../mobile-app/components/record/RecordGroupListSheet';
import RecordGroupAddSheet from '../../mobile-app/components/record/RecordGroupAddSheet';
import RecordGroupMemberSyncSheet from '../../mobile-app/components/record/RecordGroupMemberSyncSheet';
import RecordClassSwapSheet from '../../mobile-app/components/record/RecordClassSwapSheet';
import RecordClassListSheet from '../../mobile-app/components/record/RecordClassListSheet';
import RecordClassAddSheet from '../../mobile-app/components/record/RecordClassAddSheet';
import MobileSunlitDatePickerSheet from '../../mobile-app/components/ui/MobileSunlitDatePickerSheet';
import MobileSunlitSheetHeader from '../../mobile-app/components/ui/MobileSunlitSheetHeader';
import MobileConfirmSheet from '../../mobile-app/components/ui/MobileConfirmSheet';
import MobileToast from '../../mobile-app/components/ui/MobileToast';

const phoneTokenScope: React.CSSProperties = {
  ...(teacherBrandCssVariables as React.CSSProperties),
  ...(recordHomePageVariables as React.CSSProperties),
};

const noop = () => undefined;

const makePhotoSvg = (label: string, bg: string, fg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">`
    + `<rect width="160" height="160" rx="16" fill="${bg}"/>`
    + `<circle cx="56" cy="54" r="14" fill="${fg}" opacity="0.22"/>`
    + `<path d="M22 126l34-38 26 26 22-20 34 32v14H22z" fill="${fg}" opacity="0.22"/>`
    + `<text x="80" y="92" text-anchor="middle" font-family="PingFang SC, sans-serif" font-size="18" font-weight="600" fill="${fg}">${label}</text>`
    + `</svg>`,
  )}`;

const DEMO_CLASSES: ClassInfo[] = [
  { id: 'c_2026_1', name: '2026级1班', classCode: '202601', gradeLevel: '一年级', studentCount: 38, tags: [] },
  { id: 'c_2026_2', name: '2026级2班', classCode: '202602', gradeLevel: '一年级', studentCount: 39, tags: [] },
  { id: 'c_2026_3', name: '2026级3班', classCode: '202603', gradeLevel: '一年级', studentCount: 37, tags: [] },
  { id: 'c_2025_1', name: '2025级1班', classCode: '202501', gradeLevel: '二年级', studentCount: 42, tags: [] },
  { id: 'c_2025_2', name: '2025级2班', classCode: '202502', gradeLevel: '二年级', studentCount: 41, tags: [] },
  { id: 'c_2025_3', name: '2025级3班', classCode: '202503', gradeLevel: '二年级', studentCount: 40, tags: [] },
  { id: 'c_2024_1', name: '2024级1班', classCode: '202401', gradeLevel: '三年级', studentCount: 43, tags: [] },
  { id: 'c_2024_2', name: '2024级2班', classCode: '202402', gradeLevel: '三年级', studentCount: 42, tags: [] },
];

const DEMO_STUDENTS: RecordTarget[] = [
  { id: 's_yzy_25_2', name: '袁致远', className: '2025级2班' },
  { id: 's_yzy_26_1', name: '袁致远', className: '2026级1班' },
  { id: 's_yzy_26_2', name: '袁致远', className: '2026级2班' },
  { id: 's_yzy_25_1', name: '袁志远', className: '2025级1班' },
  { id: 's_yzy_25_3', name: '元知远', className: '2025级3班' },
  { id: 's_fzm', name: '冯子墨', className: '2025级2班' },
  { id: 's_ysh', name: '于思涵', className: '2025级2班' },
  { id: 's_dhy', name: '董浩宇', className: '2025级2班' },
  { id: 's_xx', name: '萧萧', className: '2025级2班' },
  { id: 's_czr', name: '程子睿', className: '2025级2班' },
  { id: 's_cmy', name: '曹梦瑶', className: '2025级2班' },
  { id: 's_dsq', name: '邓诗琪', className: '2025级2班' },
  { id: 's_zzx', name: '张子轩', className: '2025级1班' },
  { id: 's_grx', name: '高若曦', className: '2025级1班' },
  { id: 's_xyn', name: '谢一诺', className: '2025级1班' },
  { id: 's_lsh', name: '罗诗涵', className: '2025级1班' },
  { id: 's_ljh', name: '林嘉禾', className: '2025级1班' },
  { id: 's_zyt', name: '周语桐', className: '2025级1班' },
  { id: 's_ssy', name: '沈书瑶', className: '2025级1班' },
  { id: 's_csy', name: '陈思远', className: '2025级1班' },
  { id: 's_ljx', name: '陆景行', className: '2026级1班' },
  { id: 's_hzy', name: '韩知遥', className: '2024级1班' },
];

const DEMO_CLASS_TARGETS: RecordTarget[] = DEMO_CLASSES.map(cls => ({
  id: cls.id,
  name: cls.name,
  className: cls.gradeLevel,
}));

const GROUP_MEMBERS_1: RecordTarget[] = [
  { id: 's_lsh', name: '罗诗涵', className: '2025级1班' },
  { id: 's_zzx', name: '张子轩', className: '2025级1班' },
  { id: 's_grx', name: '高若曦', className: '2025级1班' },
  { id: 's_xyn', name: '谢一诺', className: '2025级1班' },
];

const GROUP_MEMBERS_2: RecordTarget[] = [
  { id: 's_ljh', name: '林嘉禾', className: '2025级1班' },
  { id: 's_zyt', name: '周语桐', className: '2025级1班' },
  { id: 's_ssy', name: '沈书瑶', className: '2025级1班' },
  { id: 's_csy', name: '陈思远', className: '2025级1班' },
];

const GROUP_MEMBERS_3: RecordTarget[] = [
  { id: 's_fzm', name: '冯子墨', className: '2025级2班' },
  { id: 's_ysh', name: '于思涵', className: '2025级2班' },
  { id: 's_dhy', name: '董浩宇', className: '2025级2班' },
  { id: 's_xx', name: '萧萧', className: '2025级2班' },
  { id: 's_czr', name: '程子睿', className: '2025级2班' },
  { id: 's_cmy', name: '曹梦瑶', className: '2025级2班' },
];

const DEMO_GROUPS: RecordTarget[] = [
  {
    id: 'grp_star',
    name: '星光朗诵组',
    className: '2025级1班',
    group: {
      classId: 'c_2025_1',
      planId: 'plan_cn',
      planName: '语文晨读朗诵分组方案',
      memberIds: GROUP_MEMBERS_1.map(m => m.id),
      members: GROUP_MEMBERS_1,
    },
  },
  {
    id: 'grp_breeze',
    name: '清风诵读组',
    className: '2025级1班',
    group: {
      classId: 'c_2025_1',
      planId: 'plan_cn',
      planName: '语文晨读朗诵分组方案',
      memberIds: GROUP_MEMBERS_2.map(m => m.id),
      members: GROUP_MEMBERS_2,
    },
  },
  {
    id: 'grp_morning',
    name: '朝阳晨读组',
    className: '2025级1班',
    group: {
      classId: 'c_2025_1',
      planId: 'plan_cn',
      planName: '语文晨读朗诵分组方案',
      memberIds: ['s_ljh', 's_csy', 's_lsh', 's_grx'],
      members: [GROUP_MEMBERS_2[0], GROUP_MEMBERS_2[3], GROUP_MEMBERS_1[0], GROUP_MEMBERS_1[2]],
    },
  },
  {
    id: 'grp_math_1',
    name: '1组',
    className: '2025级1班',
    group: {
      classId: 'c_2025_1',
      planId: 'plan_math',
      planName: '数学探究分组',
      memberIds: ['s_zzx', 's_ljh', 's_csy'],
      members: [GROUP_MEMBERS_1[1], GROUP_MEMBERS_2[0], GROUP_MEMBERS_2[3]],
    },
  },
  {
    id: 'grp_math_2',
    name: '2组',
    className: '2025级1班',
    group: {
      classId: 'c_2025_1',
      planId: 'plan_math',
      planName: '数学探究分组',
      memberIds: ['s_lsh', 's_zyt', 's_ssy'],
      members: [GROUP_MEMBERS_1[0], GROUP_MEMBERS_2[1], GROUP_MEMBERS_2[2]],
    },
  },
  {
    id: 'grp_duty_3',
    name: '第三值日小组',
    className: '2025级2班',
    group: {
      classId: 'c_2025_2',
      planId: 'plan_duty',
      planName: '班级日常卫生值日分组',
      memberIds: GROUP_MEMBERS_3.map(m => m.id),
      members: GROUP_MEMBERS_3,
    },
  },
];

const EMPTY_PHOTOS: never[] = [];
const SWAP_EXISTING_STUDENTS: RecordTarget[] = [DEMO_STUDENTS[0]];
const LIST_DEMO_STUDENTS: RecordTarget[] = DEMO_STUDENTS.slice(5, 12);
const ADD_EXISTING_STUDENTS: RecordTarget[] = [DEMO_STUDENTS[0], DEMO_STUDENTS[5]];
const SWAP_EXISTING_GROUPS: RecordTarget[] = [DEMO_GROUPS[0]];
const LIST_DEMO_GROUPS: RecordTarget[] = DEMO_GROUPS.slice(0, 5);
const MEMBER_SYNC_GROUPS: RecordTarget[] = [DEMO_GROUPS[0], DEMO_GROUPS[1]];
const INITIAL_SYNC_STUDENTS: RecordTarget[] = GROUP_MEMBERS_1.slice(0, 3);
const SWAP_EXISTING_CLASSES: RecordTarget[] = [DEMO_CLASS_TARGETS[3]];
const LIST_DEMO_CLASSES: RecordTarget[] = [
  DEMO_CLASS_TARGETS[3],
  DEMO_CLASS_TARGETS[4],
  DEMO_CLASS_TARGETS[5],
  DEMO_CLASS_TARGETS[6],
  DEMO_CLASS_TARGETS[7],
];
const ADD_EXISTING_CLASSES: RecordTarget[] = [DEMO_CLASS_TARGETS[3], DEMO_CLASS_TARGETS[4]];

const TOC_ITEMS = [
  { id: 'g-mother', label: '一、母卡样式', range: '01-02' },
  { id: 'g-event', label: '二、子卡样式', range: '03-06' },
  { id: 'g-target', label: '三、评价对象样式', range: '07-09' },
  { id: 'g-sheet-menu', label: '四、母卡/子卡更多操作', range: '10-12' },
  { id: 'g-sheet-field', label: '五、字段编辑弹窗', range: '13-16' },
  { id: 'g-sheet-target', label: '六、对象选择弹窗', range: '17-26' },
  { id: 'g-sheet-confirm', label: '七、确认弹窗与轻提示', range: '27-28' },
] as const;

const MOTHER_SINGLE_LOG: TeacherRecordLog = {
  id: 'log_single',
  scope: 'student',
  type: 'text',
  status: 'done',
  time: '2026-11-27 08:25',
  content: '早读课张子轩主动带领全班朗读古诗，声音洪亮节奏稳，还提醒后排两位同学坐姿端正并翻开课本跟读，带动了整个晨读氛围，表现特别值得表扬。',
  events: [
    {
      id: 'evt_single_1',
      occurredDate: '2026-11-27',
      targets: [{ id: 's_zzx', name: '张子轩', className: '2025级1班' }],
      scores: [{ id: 'sc_s1', label: '求知-学习习惯-课前诵读', value: 2 }],
      aiSummary: '早读课主动领读古诗，声音洪亮，带动了班级晨读氛围。',
      theme: 'positive',
    },
  ],
};

const MOTHER_MULTI_VOICE_LOG: TeacherRecordLog = {
  id: 'log_voice_multi',
  scope: 'student',
  type: 'voice',
  status: 'done',
  time: '2026-11-27 08:18',
  audioDuration: '11"',
  content: '早读课张子轩领读很积极加2分，王晨曦翻看课外书扣1分。',
  events: [
    {
      id: 'evt_m1',
      occurredDate: '2026-11-27',
      targets: [{ id: 's_zzx', name: '张子轩', className: '2025级1班' }],
      scores: [{ id: 'sc_m1', label: '求知-学习习惯-课前诵读', value: 2 }],
      aiSummary: '主动带领全班朗读古诗，声音洪亮。',
      theme: 'positive',
    },
    {
      id: 'evt_m2',
      occurredDate: '2026-11-27',
      targets: [{ id: 's_wcx', name: '王晨曦', className: '2025级1班' }],
      scores: [{ id: 'sc_m2', label: '崇德-课堂纪律-专心听讲', value: -1 }],
      aiSummary: '早读翻看课外读物，提醒后及时收起。',
      theme: 'negative',
    },
  ],
};

const EVT_TONE_POS: TeacherRecordEvent = {
  id: 'evt_tone_pos',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_zzx', name: '张子轩', className: '2025级1班' }],
  scores: [{ id: 'sc_tp', label: '求知-学习习惯-课前诵读', value: 2 }],
  aiSummary: '正向表扬（记录合计总分 > 0）',
  theme: 'positive',
};

const EVT_TONE_NEG: TeacherRecordEvent = {
  id: 'evt_tone_neg',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_wcx', name: '王晨曦', className: '2025级1班' }],
  scores: [{ id: 'sc_tn', label: '崇德-课堂纪律-专心听讲', value: -1 }],
  aiSummary: '负向待改进（记录合计总分 < 0）',
  theme: 'negative',
};

const EVT_TONE_NEU: TeacherRecordEvent = {
  id: 'evt_tone_neu',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_ljh', name: '林嘉禾', className: '2025级1班' }],
  scores: [{ id: 'sc_tz', label: '尚劳-岗位服务-图书管理', value: 0 }],
  aiSummary: '中性事实记录（记录合计总分 = 0）',
  theme: 'neutral',
};

const EVT_COMMENT: TeacherRecordEvent = {
  id: 'evt_comment',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_ljh', name: '林嘉禾', className: '2025级1班' }],
  scores: [{ id: 'sc_tg', label: '求知-科学探究-实验协作', value: 2 }],
  aiSummary: '科学课主动协助同桌完成串联电路调试，并在下课后整理好实验箱。',
  theme: 'positive',
};

const EVT_INDICATORS: TeacherRecordEvent = {
  id: 'evt_indicators',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_ljh', name: '林嘉禾', className: '2025级1班' }],
  scores: [
    { id: 'sc_i1', label: '求知-科学探究-实验动手与小组协作演示表现突出', value: 1.5 },
    { id: 'sc_i2', label: '崇德-文明守纪-爱护公物', value: 1 },
  ],
  aiSummary: '实验操作规范且主动整理器材，带动全组高效完成演示任务。',
  theme: 'positive',
};

const EVT_PHOTOS: TeacherRecordEvent = {
  id: 'evt_photos',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_zzx', name: '张子轩', className: '2025级1班' }],
  scores: [{ id: 'sc_ph', label: '尚劳-班级值日-认真清扫', value: 2 }],
  aiSummary: '放学主动留下来擦拭黑板并摆放整齐讲台教具。',
  photos: [
    { id: 'p1', label: '配图 1', url: makePhotoSvg('配图 1', '#E7F5EC', '#138542') },
    { id: 'p2', label: '配图 2', url: makePhotoSvg('配图 2', '#E8F2FF', '#176ED1') },
    { id: 'p3', label: '配图 3', url: makePhotoSvg('配图 3', '#FFF5DC', '#9E5D00') },
  ],
  theme: 'positive',
};

const EVT_STU_1: TeacherRecordEvent = {
  id: 'evt_stu_1',
  occurredDate: '2026-11-27',
  targets: [{ id: 's_zzx', name: '张子轩', className: '2025级1班' }],
  scores: [{ id: 'sc_st1', label: '求知-学习习惯-课前诵读', value: 2 }],
  aiSummary: '单名学生记录示意。',
  theme: 'positive',
};

const EVT_STU_2: TeacherRecordEvent = {
  id: 'evt_stu_2',
  occurredDate: '2026-11-27',
  targets: [
    { id: 's_grx', name: '高若曦', className: '2025级1班' },
    { id: 's_xyn', name: '谢一诺', className: '2025级1班' },
  ],
  scores: [{ id: 'sc_st2', label: '求知-学习习惯-课前诵读', value: 2 }],
  aiSummary: '2～3 名学生逐行展示示意。',
  theme: 'positive',
};

const EVT_STU_MANY: TeacherRecordEvent = {
  id: 'evt_stu_many',
  occurredDate: '2026-11-27',
  targets: [
    { id: 's_grx', name: '高若曦', className: '2025级1班' },
    { id: 's_xyn', name: '谢一诺', className: '2025级1班' },
    { id: 's_lsh', name: '罗诗涵', className: '2025级1班' },
    { id: 's_ljh', name: '林嘉禾', className: '2025级1班' },
    { id: 's_zyt', name: '周语桐', className: '2025级1班' },
    { id: 's_ssy', name: '沈书瑶', className: '2025级1班' },
  ],
  scores: [{ id: 'sc_stm', label: '求知-学习习惯-课前诵读', value: 2 }],
  aiSummary: '4 名及以上学生折叠示意。',
  theme: 'positive',
};

const EVT_GRP_SYNC: TeacherRecordEvent = {
  id: 'evt_grp_sync',
  occurredDate: '2026-11-27',
  targetKind: 'group',
  targets: [DEMO_GROUPS[0]],
  studentTargets: GROUP_MEMBERS_1.slice(0, 3),
  scores: [{ id: 'sc_gs', label: '求知-学习习惯-课前诵读', value: 2 }],
  aiSummary: '晨读声音洪亮饱满、领读配合默契。',
  theme: 'positive',
};

const EVT_GRP_ONLY: TeacherRecordEvent = {
  id: 'evt_grp_only',
  occurredDate: '2026-11-27',
  targetKind: 'group',
  targets: [DEMO_GROUPS[5]],
  studentTargets: [],
  scores: [{ id: 'sc_go', label: '尚劳-班级值日-卫生清扫', value: -2 }],
  aiSummary: '未及时清空后排垃圾桶，需按要求完成值日。',
  theme: 'negative',
};

const EVT_GRP_MANY: TeacherRecordEvent = {
  id: 'evt_grp_many',
  occurredDate: '2026-11-27',
  targetKind: 'group',
  targets: DEMO_GROUPS.slice(0, 5),
  studentTargets: [...GROUP_MEMBERS_1, ...GROUP_MEMBERS_2],
  scores: [{ id: 'sc_gm', label: '求知-学习习惯-课前诵读', value: 2 }],
  aiSummary: '多个小组联合展示表现优异。',
  theme: 'positive',
};

const EVT_CLS_1: TeacherRecordEvent = {
  id: 'evt_cls_1',
  occurredDate: '2026-11-27',
  targetKind: 'class',
  targets: [{ id: 'c_2025_1', name: '2025级1班' }],
  scores: [{ id: 'sc_c1', label: '常规管理-眼保健操-全班规范', value: 2 }],
  aiSummary: '单班级记录示意。',
  theme: 'positive',
};

const EVT_CLS_2: TeacherRecordEvent = {
  id: 'evt_cls_2',
  occurredDate: '2026-11-27',
  targetKind: 'class',
  targets: [
    { id: 'c_2025_1', name: '2025级1班' },
    { id: 'c_2025_2', name: '2025级2班' },
  ],
  scores: [{ id: 'sc_c2', label: '常规管理-两操队列-整齐有序', value: 2 }],
  aiSummary: '2～3 个班级逐行展示示意。',
  theme: 'positive',
};

const EVT_CLS_MANY: TeacherRecordEvent = {
  id: 'evt_cls_many',
  occurredDate: '2026-11-27',
  targetKind: 'class',
  targets: [
    { id: 'c_2025_1', name: '2025级1班' },
    { id: 'c_2025_2', name: '2025级2班' },
    { id: 'c_2025_3', name: '2025级3班' },
    { id: 'c_2024_1', name: '2024级1班' },
  ],
  scores: [{ id: 'sc_cm', label: '常规管理-两操队列-整齐有序', value: 2 }],
  aiSummary: '4 个及以上班级折叠示意。',
  theme: 'positive',
};

const RecordPrdApp: React.FC = () => {
  const [activeToc, setActiveToc] = useState<string>('g-mother');
  const [previewScale, setPreviewScale] = useState<'85' | '100'>('85');
  const [playingVoice, setPlayingVoice] = useState(false);

  // 可交互弹窗状态
  const [eventMenuKind, setEventMenuKind] = useState<'student' | 'group' | 'class'>('student');
  const [studentCardMode, setStudentCardMode] = useState<'one' | 'few' | 'many'>('few');
  const [groupCardMode, setGroupCardMode] = useState<'sync' | 'only' | 'many'>('sync');
  const [classCardMode, setClassCardMode] = useState<'one' | 'few' | 'many'>('few');
  const [scoreSheetMode, setScoreSheetMode] = useState<'edit' | 'add'>('edit');
  const [dateValue, setDateValue] = useState('2026-11-27');
  const [memberSyncStudents, setMemberSyncStudents] = useState<RecordTarget[]>(INITIAL_SYNC_STUDENTS);
  const [confirmKind, setConfirmKind] = useState<'remove' | 'delete'>('remove');
  const [scoreItems, setScoreItems] = useState<RecordScoreItem[]>([
    { id: 'sc_edit_1', label: '求知-学习习惯-课前诵读', value: 2 },
  ]);

  useEffect(() => {
    const sections = TOC_ITEMS.map(item => document.getElementById(item.id)).filter(Boolean) as HTMLElement[];
    if (!('IntersectionObserver' in window) || sections.length === 0) return undefined;
    const obs = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) setActiveToc(entry.target.id);
        });
      },
      { rootMargin: '-15% 0px -70% 0px' },
    );
    sections.forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const eventCardHandlers = {
    onEditTargets: noop,
    onViewAllStudents: noop,
    onQuickSwapStudent: noop,
    onQuickRemoveStudent: noop,
    onViewAllGroups: noop,
    onQuickSwapGroup: noop,
    onQuickRemoveGroup: noop,
    onQuickSwapClass: noop,
    onQuickRemoveClass: noop,
    onEditScores: noop,
    onQuickRemoveScore: noop,
    onEditComment: noop,
    onEditDate: noop,
    onEditPhotos: noop,
    onOpenEventActions: noop,
  };

  return (
    <div className={previewScale === '100' ? 'prd-root--scale-100' : ''}>
      <header className="prd-topbar">
        <div className="prd-topbar-inner">
          <div className="prd-brand">
            <span className="prd-brand-bar" />
            <span className="prd-brand-title">教师手机端 · 记录页卡片与弹窗样式核对清单</span>
          </div>
          <div className="prd-scale-switch" role="group" aria-label="手机预览缩放比例">
            <button type="button" className={`prd-scale-btn ${previewScale === '85' ? 'is-active' : ''}`} onClick={() => setPreviewScale('85')}>85% 演示壳比例</button>
            <button type="button" className={`prd-scale-btn ${previewScale === '100' ? 'is-active' : ''}`} onClick={() => setPreviewScale('100')}>100% 原始像素</button>
          </div>
        </div>
      </header>

      <div className="prd-layout">
        <aside className="prd-toc">
          <div className="prd-toc-head">样式分组导航</div>
          <nav>
            {TOC_ITEMS.map(item => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={activeToc === item.id ? 'is-active' : ''}
              >
                <span>{item.label}</span>
                <span className="prd-toc-cnt">{item.range}</span>
              </a>
            ))}
          </nav>
        </aside>

        <main>
          {/* ============================================================
              一、母卡样式（01 - 02）
             ============================================================ */}
          <section id="g-mother" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">一</span>
              <h2>母卡样式</h2>
            </div>

            {/* 01 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-phone-canvas">
                  <RecordSubmissionCard
                    log={MOTHER_SINGLE_LOG}
                    isPlayingAudio={false}
                    onToggleAudio={noop}
                    onOpenParentActions={noop}
                    onEditEventTargets={noop}
                    onEditEventScores={noop}
                    onEditEventComment={noop}
                    onEditEventDate={noop}
                    onEditEventPhotos={noop}
                    onOpenEventActions={noop}
                    onReanalyze={noop}
                    onCancelProcessing={noop}
                    onQuickSwapStudent={noop}
                  />
                  <RecordSubmissionCard
                    log={MOTHER_MULTI_VOICE_LOG}
                    isPlayingAudio={playingVoice}
                    onToggleAudio={() => setPlayingVoice(v => !v)}
                    onOpenParentActions={noop}
                    onEditEventTargets={noop}
                    onEditEventScores={noop}
                    onEditEventComment={noop}
                    onEditEventDate={noop}
                    onEditEventPhotos={noop}
                    onOpenEventActions={noop}
                    onReanalyze={noop}
                    onCancelProcessing={noop}
                    onQuickSwapStudent={noop}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">01</span>
                  <h3 className="spec-title">母卡样式</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>头部与正文</strong>：左上为录入时间，右上为 <code>···</code> 更多按钮；下方展示原始录入文本。</li>
                  <li><strong>超 2 行折叠</strong>：原始文本超过 2 行时自动省略截断，右下角展示 <code>展开 ⌄</code>（点击展开全文并切换为 <code>收起 ⌃</code>）。</li>
                  <li><strong>语音播放态</strong>：语音条位于时间右侧，点击切换播放与停止；播放时底色微深，声波圆弧依次呼吸亮起。</li>
                  <li><strong>角标</strong>：<code>记录</code></li>
                  <li><strong>多条记录角标</strong>：依次标 <code>记录 1</code>、<code>记录 2</code></li>
                </ul>
              </div>
            </article>

            {/* 02 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-phone-canvas">
                  <RecordExceptionCard
                    exceptionKind="incomplete"
                    title="未识别到具体表现"
                    description="缺少评价对象或具体表现，请核对后重试"
                    onRetry={noop}
                  />
                  <RecordExceptionCard
                    exceptionKind="unmatched"
                    title="未匹配到学生"
                    description="未在花名册中找到对应学生，请核对后重试"
                    onRetry={noop}
                  />
                  <RecordExceptionCard
                    exceptionKind="network"
                    title="识别未完成"
                    description="网络波动导致识别中断，请稍后重试"
                    onRetry={noop}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">02</span>
                  <h3 className="spec-title">识别异常样式</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>统一交互</strong>：左侧展示圆环感叹号与标题，右侧展示 <code>重试</code> 胶囊按钮；第二行说明文字与标题首字左对齐。</li>
                </ul>
              </div>
            </article>
          </section>

          {/* ============================================================
              二、子卡样式（03 - 06）
             ============================================================ */}
          <section id="g-event" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">二</span>
              <h2>子卡样式</h2>
            </div>

            {/* 03 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-phone-canvas">
                  <RecordEventCard event={EVT_TONE_POS} eventIndex={0} totalEvents={1} scope="student" {...eventCardHandlers} />
                  <RecordEventCard event={EVT_TONE_NEG} eventIndex={0} totalEvents={1} scope="student" {...eventCardHandlers} />
                  <RecordEventCard event={EVT_TONE_NEU} eventIndex={0} totalEvents={1} scope="student" {...eventCardHandlers} />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">03</span>
                  <h3 className="spec-title">子卡颜色</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>判定口径</strong>：取当前子记录内全部指标分值之和——<code>&gt; 0</code> 为正向绿，<code>&lt; 0</code> 为负向粉，<code>= 0</code> 为中性冷灰。</li>
                  <li style={{ color: '#D62D2A' }}>
                    <strong style={{ color: '#D62D2A' }}>同色联动</strong>：左列字段名（
                    <code style={{ color: '#D62D2A' }}>时间 / 学生 / 小组 / 班级 / 得分</code>
                    ）、右上两个轻图标及全卡右箭头 <code style={{ color: '#D62D2A' }}>›</code> 均跟随当前卡片色调。
                  </li>
                </ul>
              </div>
            </article>

            {/* 04 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-phone-canvas">
                  <RecordEventCard
                    event={EVT_COMMENT}
                    eventIndex={0}
                    totalEvents={1}
                    scope="student"
                    {...eventCardHandlers}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">04</span>
                  <h3 className="spec-title">评语样式</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>置顶评语</strong>：位于卡片上方，左侧配渐变竖标；多行评语时右侧 <code>›</code> 垂直居中；点击打开「修改评语」。</li>
                </ul>
              </div>
            </article>

            {/* 05 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-phone-canvas">
                  <RecordEventCard
                    event={EVT_INDICATORS}
                    eventIndex={0}
                    totalEvents={1}
                    scope="student"
                    {...eventCardHandlers}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">05</span>
                  <h3 className="spec-title">指标样式</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>文字换行与对齐</strong>：指标文字超长时允许换行，首行与左侧 <code>得分</code> 垂直对齐，色块高度随内容自适应撑开。</li>
                  <li><strong>分值格式</strong>：正分带 <code>+</code>、负分带 <code>-</code>、零分显示 <code>0</code>；有小数位时才展示小数点（如 <code>+2</code>、<code>+1.5</code>）。</li>
                  <li><strong>多指标移除钮</strong>：存在 2 条及以上指标时，每条最右侧展示微白底 <code>[×]</code> 移除钮，与上方对象行 <code>[⇄]</code> 右边缘齐平。</li>
                </ul>
              </div>
            </article>

            {/* 06 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-phone-canvas">
                  <RecordEventCard
                    event={EVT_PHOTOS}
                    eventIndex={0}
                    totalEvents={1}
                    scope="student"
                    {...eventCardHandlers}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">06</span>
                  <h3 className="spec-title">配图样式</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>按需展示</strong>：单条记录最多 <code>6</code> 张。</li>
                  <li><strong>预览与删除</strong>：点击任一缩略图进入全屏大图预览，可在预览内左右翻页与删除单张图片。</li>
                </ul>
              </div>
            </article>
          </section>

          {/* ============================================================
              三、评价对象样式（07 - 09）
             ============================================================ */}
          <section id="g-target" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">三</span>
              <h2>评价对象样式</h2>
            </div>

            {/* 07 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-mode-switch">
                  <button type="button" className={`prd-mode-btn ${studentCardMode === 'one' ? 'is-active' : ''}`} onClick={() => setStudentCardMode('one')}>1 名学生</button>
                  <button type="button" className={`prd-mode-btn ${studentCardMode === 'few' ? 'is-active' : ''}`} onClick={() => setStudentCardMode('few')}>2～3 名学生</button>
                  <button type="button" className={`prd-mode-btn ${studentCardMode === 'many' ? 'is-active' : ''}`} onClick={() => setStudentCardMode('many')}>4 名及以上</button>
                </div>
                <div className="prd-phone-canvas">
                  <RecordEventCard
                    event={studentCardMode === 'one' ? EVT_STU_1 : studentCardMode === 'few' ? EVT_STU_2 : EVT_STU_MANY}
                    eventIndex={0}
                    totalEvents={1}
                    scope="student"
                    {...eventCardHandlers}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">07</span>
                  <h3 className="spec-title">记录学生</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>1 名学生</strong>：显示 <code>姓名(班级)</code>，右侧仅 1 个替换钮 <code>[⇄]</code>；点击姓名或 <code>[⇄]</code> 打开「替换学生」弹窗。</li>
                  <li><strong>2～3 名学生</strong>：逐行展示，每行右侧提供 <code>[⇄]</code> 与移除钮 <code>[×]</code>；点击 <code>[×]</code> 弹出「移除学生」确认。</li>
                  <li><strong>4 名及以上学生</strong>：展示前 2 名学生 + 折叠条 <code>等共N名学生 ›</code>；点击折叠条打开「全部学生（N）」弹窗。</li>
                </ul>
              </div>
            </article>

            {/* 08 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-mode-switch">
                  <button type="button" className={`prd-mode-btn ${groupCardMode === 'sync' ? 'is-active' : ''}`} onClick={() => setGroupCardMode('sync')}>同步组员</button>
                  <button type="button" className={`prd-mode-btn ${groupCardMode === 'only' ? 'is-active' : ''}`} onClick={() => setGroupCardMode('only')}>仅计小组(0人)</button>
                  <button type="button" className={`prd-mode-btn ${groupCardMode === 'many' ? 'is-active' : ''}`} onClick={() => setGroupCardMode('many')}>多组折叠</button>
                </div>
                <div className="prd-phone-canvas">
                  <RecordEventCard
                    event={groupCardMode === 'sync' ? EVT_GRP_SYNC : groupCardMode === 'only' ? EVT_GRP_ONLY : EVT_GRP_MANY}
                    eventIndex={0}
                    totalEvents={1}
                    scope="student"
                    {...eventCardHandlers}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">08</span>
                  <h3 className="spec-title">记录小组</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>小组双行展示</strong>：第 1 行显示 <code>小组名（班级）</code>，第 2 行弱化完整展示 <code>分组方案名称</code>（用于区分不同方案下的同名小组）。</li>
                  <li><strong>按钮对齐与折叠</strong>：右侧 <code>[⇄]</code> 与多组时的 <code>[×]</code> 顶部对齐第 1 行；超过 3 个小组时展示前 2 组 + <code>等共N个小组 ›</code> 折叠条。</li>
                  <li><strong>组员收起为 1 行</strong>：小组下方 <code>学生</code> 行固定显示 <code>组员（已选/总数） ›</code>（分母为当前全部已选小组的去重总人数），点击打开「选择成员」弹窗。</li>
                  <li><strong>同步状态区分</strong>：<code>已选 &gt; 0</code>（同步计入所选学生个人积分）正常深色显示；<code>0/总数</code>（仅计入小组积分）弱化置灰显示。</li>
                </ul>
              </div>
            </article>

            {/* 09 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-mode-switch">
                  <button type="button" className={`prd-mode-btn ${classCardMode === 'one' ? 'is-active' : ''}`} onClick={() => setClassCardMode('one')}>1 个班级</button>
                  <button type="button" className={`prd-mode-btn ${classCardMode === 'few' ? 'is-active' : ''}`} onClick={() => setClassCardMode('few')}>2～3 个班级</button>
                  <button type="button" className={`prd-mode-btn ${classCardMode === 'many' ? 'is-active' : ''}`} onClick={() => setClassCardMode('many')}>4 个及以上</button>
                </div>
                <div className="prd-phone-canvas">
                  <RecordEventCard
                    event={classCardMode === 'one' ? EVT_CLS_1 : classCardMode === 'few' ? EVT_CLS_2 : EVT_CLS_MANY}
                    eventIndex={0}
                    totalEvents={1}
                    scope="class"
                    {...eventCardHandlers}
                  />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">09</span>
                  <h3 className="spec-title">记录班级</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>1 个班级</strong>：显示班级名称，右侧仅 1 个替换钮 <code>[⇄]</code>；点击班级名称或 <code>[⇄]</code> 打开「替换班级」弹窗。</li>
                  <li><strong>2～3 个班级</strong>：逐行展示，每行右侧提供 <code>[⇄]</code> 与移除钮 <code>[×]</code>；点击 <code>[×]</code> 弹出「移除班级」确认。</li>
                  <li><strong>4 个及以上班级</strong>：展示前 2 个班级 + 折叠条 <code>等共N个班级 ›</code>；点击折叠条打开「全部班级（N）」管理弹窗。</li>
                </ul>
              </div>
            </article>
          </section>

          {/* ============================================================
              四、母卡/子卡更多操作（10 - 12）
             ============================================================ */}
          <section id="g-sheet-menu" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">四</span>
              <h2>母卡/子卡更多操作</h2>
            </div>

            {/* 10 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordParentActionSheet
                  log={MOTHER_SINGLE_LOG}
                  onClose={noop}
                  onEditRawAndReanalyze={noop}
                  onReanalyze={noop}
                  onCopyContent={noop}
                  onDeleteSubmission={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">10</span>
                  <h3 className="spec-title">母卡「更多操作」弹窗</h3>
                  <span className="spec-trigger">入口：母卡右上 ···</span>
                </div>
                <ul className="spec-list">
                  <li><strong>菜单项</strong>：<code>编辑内容 ›</code>（进入二级输入弹窗）、<code>重新分析</code>（直接重跑整条录入）、<code>复制评价内容</code>（有原文时展示，点击复制并弹轻提示）。</li>
                  <li><strong>危险项</strong>：末项为红色 <code>删除记录</code>，点击弹出删除二次确认弹窗。</li>
                </ul>
              </div>
            </article>

            {/* 11 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordRawContentEditSheet
                  log={MOTHER_SINGLE_LOG}
                  onClose={noop}
                  onConfirm={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">11</span>
                  <h3 className="spec-title">母卡「编辑内容」弹窗</h3>
                  <span className="spec-trigger">入口：母卡更多操作 → 编辑内容</span>
                </div>
                <ul className="spec-list">
                  <li><strong>表单内容</strong>：多行输入框（占位文案 <code>请输入评价内容</code>），自动带入原录入文本。</li>
                  <li><strong>底部按钮</strong>：等宽双按钮 <code>取消</code> ｜ <code>保存并分析</code>（内容为空时主按钮置灰不可点）。</li>
                </ul>
              </div>
            </article>

            {/* 12 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-mode-switch">
                  <button type="button" className={`prd-mode-btn ${eventMenuKind === 'student' ? 'is-active' : ''}`} onClick={() => setEventMenuKind('student')}>学生记录卡</button>
                  <button type="button" className={`prd-mode-btn ${eventMenuKind === 'group' ? 'is-active' : ''}`} onClick={() => setEventMenuKind('group')}>小组记录卡</button>
                  <button type="button" className={`prd-mode-btn ${eventMenuKind === 'class' ? 'is-active' : ''}`} onClick={() => setEventMenuKind('class')}>班级记录卡</button>
                </div>
                <RecordEventActionSheet
                  open
                  event={EVT_STU_1}
                  scope={eventMenuKind === 'class' ? 'class' : 'student'}
                  isGroupEvent={eventMenuKind === 'group'}
                  onClose={noop}
                  onAddStudents={eventMenuKind === 'student' ? noop : undefined}
                  onAddGroups={eventMenuKind === 'group' ? noop : undefined}
                  onAddClasses={eventMenuKind === 'class' ? noop : undefined}
                  onAddIndicator={noop}
                  onDeleteEvent={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">12</span>
                  <h3 className="spec-title">子卡更多操作</h3>
                  <span className="spec-trigger">入口：子卡右上 ···</span>
                </div>
                <ul className="spec-list">
                  <li><strong>首项按当前记录对象切换</strong>：学生记录显示 <code>追加学生</code>，小组记录显示 <code>追加小组</code>，班级记录显示 <code>追加班级</code>。</li>
                  <li><strong>通用项</strong>：全部记录均提供 <code>追加指标</code> 与底部红色 <code>删除记录</code>。</li>
                </ul>
              </div>
            </article>
          </section>

          {/* ============================================================
              五、字段编辑弹窗（13 - 16）
             ============================================================ */}
          <section id="g-sheet-field" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">五</span>
              <h2>字段编辑弹窗</h2>
            </div>

            {/* 13 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordCommentEditSheet
                  open
                  comment="早读课主动领读古诗，声音洪亮，带动了班级晨读氛围。"
                  onClose={noop}
                  onSave={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">13</span>
                  <h3 className="spec-title">「修改评语」弹窗</h3>
                  <span className="spec-trigger">入口：点击子卡置顶评语</span>
                </div>
                <ul className="spec-list">
                  <li>多行文本框（占位文案 <code>请输入评价评语</code>），修改对家长展示的评语内容。</li>
                </ul>
              </div>
            </article>

            {/* 14 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <MobileSunlitDatePickerSheet
                  open
                  mode="single"
                  title="选择发生日期"
                  value={dateValue}
                  onConfirm={next => setDateValue(next)}
                  onClose={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">14</span>
                  <h3 className="spec-title">「选择发生日期」弹窗</h3>
                  <span className="spec-trigger">入口：点击子卡「时间」行</span>
                </div>
                <ul className="spec-list">
                  <li>标题右侧附 <code>今天</code> 快捷回跳按钮，支持点击箭头或横滑切换月份。</li>
                </ul>
              </div>
            </article>

            {/* 15 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-mode-switch">
                  <button type="button" className={`prd-mode-btn ${scoreSheetMode === 'edit' ? 'is-active' : ''}`} onClick={() => setScoreSheetMode('edit')}>修改指标</button>
                  <button type="button" className={`prd-mode-btn ${scoreSheetMode === 'add' ? 'is-active' : ''}`} onClick={() => setScoreSheetMode('add')}>追加指标</button>
                </div>
                <RecordScoreEditSheet
                  key={scoreSheetMode}
                  open
                  mode={scoreSheetMode}
                  scope="student"
                  scores={scoreItems}
                  focusScoreIndex={0}
                  onSave={next => setScoreItems(next)}
                  onClose={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">15</span>
                  <h3 className="spec-title">「修改指标 / 追加指标」弹窗</h3>
                  <span className="spec-trigger">入口：点击指标条 / 子卡 ··· → 追加指标</span>
                </div>
                <ul className="spec-list">
                  <li>点击已有指标条标题为 <code>修改指标</code>；从 <code>··· → 追加指标</code> 进入标题为 <code>追加指标</code>。</li>
                  <li>一级、二级、三级三列联动选择（可在左侧直接点选体验）。</li>
                  <li>支持 <code>加分 / 扣分</code> 切换；步进范围 <code>0～5</code>，输入框支持 <code>0</code> 与两位小数（加分绿字、扣分红字、<code>0</code> 分黑字）。</li>
                </ul>
              </div>
            </article>

            {/* 16 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordEventPhotosSheet
                  open
                  photos={EMPTY_PHOTOS}
                  onClose={noop}
                  onSave={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">16</span>
                  <h3 className="spec-title">「添加图片」弹窗</h3>
                  <span className="spec-trigger">入口：子卡右上添加图片图标</span>
                </div>
                <ul className="spec-list">
                  <li>单条记录最多添加 <code>6</code> 张图片。</li>
                </ul>
              </div>
            </article>
          </section>

          {/* ============================================================
              六、对象选择弹窗（17 - 26）
             ============================================================ */}
          <section id="g-sheet-target" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">六</span>
              <h2>对象选择弹窗</h2>
            </div>

            {/* 17：替换学生（真实完整交互：AI 推荐 / 按班级选 / 浮动级联 / 实时搜索） */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordStudentSwapSheet
                  open
                  swapTarget={DEMO_STUDENTS[0]}
                  existingTargets={SWAP_EXISTING_STUDENTS}
                  candidates={DEMO_STUDENTS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onSelect={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">17</span>
                  <h3 className="spec-title">「替换学生」弹窗</h3>
                  <span className="spec-trigger">入口：点击学生姓名或 [⇄]</span>
                </div>
                <div className="prd-live-hint">左侧为线上真实组件（393px 手机原比例）：可直接点击「AI 推荐 / 按班级选」、点班级胶囊展开级联面板或输入姓名搜索。</div>
                <ul className="spec-list">
                  <li><strong>AI 推荐</strong>：展示前 10 位同音/近音/同姓候选人；首行姓名与班级，次行 <code>匹配度 XX%</code> 胶囊（<code>≥80%</code> 绿、<code>60%~79%</code> 橙、<code>&lt;60%</code> 红），点击行弹出替换确认。</li>
                  <li><strong>按班级选</strong>：胶囊仅显示当前班级名称，点击浮动展开「年级 → 班级」两级级联面板（右侧圆点单选）；班内列表仅显示姓名与 <code>⇄</code>。</li>
                  <li><strong>已存在与空态</strong>：记录内已选学生置灰并显示 <code>已添加</code>；搜索无匹配显示 <code>无匹配结果</code> 及 <code>按班级查找 ›</code>；班级无学生显示 <code>暂无可选学生</code>。</li>
                </ul>
              </div>
            </article>

            {/* 18：全部学生（N） */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordStudentListSheet
                  open
                  students={LIST_DEMO_STUDENTS}
                  candidates={DEMO_STUDENTS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onSwapStudent={noop}
                  onRemoveStudent={noop}
                  onAddStudents={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">18</span>
                  <h3 className="spec-title">「全部学生（N）」管理弹窗</h3>
                  <span className="spec-trigger">入口：点击「等共N名学生 ›」</span>
                </div>
                <div className="prd-live-hint">可直接点击任一学生行切入同弹窗「替换学生」，或点击底部「+ 追加学生」体验同弹窗闭环切换与左上角返回。</div>
                <ul className="spec-list">
                  <li>已选超过 <code>6</code> 人时展示搜索框；点击学生行切入同弹窗「替换学生」子视图（标题左带 <code>‹</code> 返回箭头）；点击 <code>×</code> 弹出「移除学生」确认；底部 <code>+ 追加学生</code> 切入追加子视图（底栏左按钮为 <code>返回</code>）。</li>
                </ul>
              </div>
            </article>

            {/* 19：追加学生 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordStudentAddSheet
                  open
                  existingTargets={ADD_EXISTING_STUDENTS}
                  candidates={DEMO_STUDENTS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onConfirm={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">19</span>
                  <h3 className="spec-title">「追加学生」多选弹窗</h3>
                  <span className="spec-trigger">入口：子卡 ··· → 追加学生</span>
                </div>
                <ul className="spec-list">
                  <li><strong>跨班多选</strong>：按班级浏览时仅展示学生姓名（跨班搜索时同步展示班级）；记录内已有学生置灰显示 <code>已添加</code>。</li>
                  <li><strong>计数按钮</strong>：未选时右按钮为置灰 <code>确定</code>，勾选后实时显示 <code>确定（N人）</code>；当前名单为空进入时标题为 <code>选择学生</code>。</li>
                </ul>
              </div>
            </article>

            {/* 20：替换小组 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordGroupSwapSheet
                  open
                  swapTarget={DEMO_GROUPS[0]}
                  existingTargets={SWAP_EXISTING_GROUPS}
                  candidates={DEMO_GROUPS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onSelect={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">20</span>
                  <h3 className="spec-title">「替换小组」弹窗</h3>
                  <span className="spec-trigger">入口：点击小组名称或行内 [⇄]</span>
                </div>
                <ul className="spec-list">
                  <li><strong>双行筛选</strong>：第 1 行为班级级联胶囊，第 2 行为该班级下的分组方案横向胶囊（仅 1 个方案时以灰色文字展示方案名）。</li>
                  <li><strong>候选行与空态</strong>：组名下方预览成员与人数，已有小组显示 <code>已添加</code>；点选候选组弹出替换确认；无结果提示 <code>无匹配结果</code> 或 <code>暂无可选小组</code>。</li>
                </ul>
              </div>
            </article>

            {/* 21：全部小组（N） */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordGroupListSheet
                  open
                  groups={LIST_DEMO_GROUPS}
                  candidates={DEMO_GROUPS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onSwapGroup={noop}
                  onRemoveGroup={noop}
                  onAddGroups={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">21</span>
                  <h3 className="spec-title">「全部小组（N）」管理弹窗</h3>
                  <span className="spec-trigger">入口：点击「等共N个小组 ›」</span>
                </div>
                <div className="prd-live-hint">可直接点击任一小组行切入同弹窗「替换小组」，或点击底部「+ 追加小组」体验同弹窗闭环切换与左上角返回。</div>
                <ul className="spec-list">
                  <li>第 1 行为小组名，第 2 行为 <code>班级 · 分组方案</code>，已选超过 <code>6</code> 组时展示搜索框；点击小组行切入同弹窗「替换小组」（标题左带 <code>‹</code> 返回）；点击 <code>×</code> 弹出「移除小组」确认；底部 <code>+ 追加小组</code> 切入追加子视图（底栏左按钮为 <code>返回</code>）。</li>
                </ul>
              </div>
            </article>

            {/* 22：追加小组 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordGroupAddSheet
                  open
                  existingTargets={SWAP_EXISTING_GROUPS}
                  candidates={DEMO_GROUPS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onConfirm={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">22</span>
                  <h3 className="spec-title">「追加小组」多选弹窗</h3>
                  <span className="spec-trigger">入口：子卡 ··· → 追加小组</span>
                </div>
                <ul className="spec-list">
                  <li><strong>跨班跨方案多选</strong>：双行班级/方案筛选，支持勾选多个小组；记录内已有小组置灰显示 <code>已添加</code>。</li>
                  <li><strong>计数按钮</strong>：未选时右按钮为置灰 <code>确定</code>，勾选后实时显示 <code>确定（N个小组）</code>。</li>
                </ul>
              </div>
            </article>

            {/* 23：选择成员 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordGroupMemberSyncSheet
                  open
                  groups={MEMBER_SYNC_GROUPS}
                  selectedStudents={memberSyncStudents}
                  studentPool={DEMO_STUDENTS}
                  onClose={noop}
                  onConfirm={next => setMemberSyncStudents(next)}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">23</span>
                  <h3 className="spec-title">小组「选择成员」弹窗</h3>
                  <span className="spec-trigger">入口：点击小组卡「组员（X/Y） ›」</span>
                </div>
                <ul className="spec-list">
                  <li><strong>快捷操作</strong>：左侧显示 <code>已选 X/Y</code>，右侧提供 <code>全选</code> 与 <code>清空</code>（到达边界时置灰）。</li>
                  <li><strong>多小组分组与 0 人模式</strong>：2 个及以上小组按 <code>小组名 · 班级 · 分组方案</code> 分组展示；允许全部取消保存为 <code>0</code> 人，卡片回显置灰 <code>组员（0/Y） ›</code>。</li>
                </ul>
              </div>
            </article>

            {/* 24：替换班级 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordClassSwapSheet
                  open
                  swapTarget={DEMO_CLASS_TARGETS[3]}
                  existingTargets={SWAP_EXISTING_CLASSES}
                  candidates={DEMO_CLASS_TARGETS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onSelect={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">24</span>
                  <h3 className="spec-title">「替换班级」弹窗</h3>
                  <span className="spec-trigger">入口：点击班级名称或 [⇄]</span>
                </div>
                <div className="prd-live-hint">可直接点击「AI 推荐 / 按年级选」切换页签、点左侧年级栏或输入年级/班级名称搜索。</div>
                <ul className="spec-list">
                  <li><strong>AI 推荐</strong>：展示同年级相邻班号与跨年级同班号候选班，<code>匹配度 XX%</code> 胶囊居次行，已有班级置灰显示 <code>已添加</code>。</li>
                  <li><strong>按年级选</strong>：左侧年级导航默认锁定当前班所在年级（不展示班级数），右侧直接展示班级列表；仅 1 个年级时收起左侧栏。</li>
                  <li><strong>空状态</strong>：搜索无匹配显示 <code>无匹配结果</code> 及 <code>按年级查找 ›</code>；年级无班级显示 <code>暂无可选班级</code>。</li>
                </ul>
              </div>
            </article>

            {/* 25：全部班级（N） */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordClassListSheet
                  open
                  selectedClasses={LIST_DEMO_CLASSES}
                  candidates={DEMO_CLASS_TARGETS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onSwapClass={noop}
                  onRemoveClass={noop}
                  onAddClasses={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">25</span>
                  <h3 className="spec-title">「全部班级（N）」管理弹窗</h3>
                  <span className="spec-trigger">入口：点击「等共N个班级 ›」</span>
                </div>
                <div className="prd-live-hint">可直接点击任一班级行切入同弹窗「替换班级」，或点击底部「+ 追加班级」体验同弹窗闭环切换与左上角返回。</div>
                <ul className="spec-list">
                  <li>每行展示 <code>班级名 + 年级</code>，已选超过 <code>6</code> 个班级时展示搜索框；点击班级行切入同弹窗「替换班级」（标题左带 <code>‹</code> 返回）；点击 <code>×</code> 弹出「移除班级」确认；底部 <code>+ 追加班级</code> 切入追加子视图（底栏左按钮为 <code>返回</code>）。</li>
                </ul>
              </div>
            </article>

            {/* 26：追加班级 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <RecordClassAddSheet
                  open
                  existingTargets={ADD_EXISTING_CLASSES}
                  candidates={DEMO_CLASS_TARGETS}
                  classes={DEMO_CLASSES}
                  onClose={noop}
                  onConfirm={noop}
                />
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">26</span>
                  <h3 className="spec-title">「追加班级」多选弹窗</h3>
                  <span className="spec-trigger">入口：子卡 ··· → 追加班级</span>
                </div>
                <ul className="spec-list">
                  <li><strong>跨年级多选</strong>：左侧年级导航不展示班级数，右侧班级列表圆圈多选（搜索时同步展示年级）；记录内已有班级置灰显示 <code>已添加</code>。</li>
                  <li><strong>计数按钮</strong>：未选时右按钮为置灰 <code>确定</code>，勾选后实时显示 <code>确定（N个班级）</code>；当前名单为空进入时标题为 <code>选择班级</code>。</li>
                </ul>
              </div>
            </article>
          </section>

          {/* ============================================================
              七、二次确认弹窗与顶部轻提示（27 - 28）
             ============================================================ */}
          <section id="g-sheet-confirm" className="prd-group-block">
            <div className="prd-group-header">
              <span className="prd-group-badge">七</span>
              <h2>二次确认弹窗与顶部轻提示（Toast）</h2>
            </div>

            {/* 27 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-mode-switch">
                  <button type="button" className={`prd-mode-btn ${confirmKind === 'remove' ? 'is-active' : ''}`} onClick={() => setConfirmKind('remove')}>移除确认（金色）</button>
                  <button type="button" className={`prd-mode-btn ${confirmKind === 'delete' ? 'is-active' : ''}`} onClick={() => setConfirmKind('delete')}>删除确认（浅红）</button>
                </div>
                {confirmKind === 'remove' ? (
                  <MobileConfirmSheet
                    open
                    title="移除学生"
                    description={<span>确认将 <strong className="text-[var(--tm-text-primary)]">谢一诺(2025级1班)</strong> 从本条记录中移除？</span>}
                    confirmLabel="确认移除"
                    tone="primary"
                    showHandle={false}
                    sheetClassName="tm-gold-sheet"
                    themeVariables={recordHomePageVariables as React.CSSProperties}
                    header={<MobileSunlitSheetHeader title="移除学生" onClose={noop} />}
                    onConfirm={noop}
                    onClose={noop}
                  />
                ) : (
                  <MobileConfirmSheet
                    open
                    title="删除记录"
                    description="确认删除本次录入及其包含的 2 条记录？删除后将无法恢复。"
                    confirmLabel="确认删除"
                    tone="danger-soft"
                    showHandle={false}
                    sheetClassName="tm-gold-sheet"
                    themeVariables={recordHomePageVariables as React.CSSProperties}
                    header={<MobileSunlitSheetHeader title="删除记录" onClose={noop} />}
                    onConfirm={noop}
                    onClose={noop}
                  />
                )}
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">27</span>
                  <h3 className="spec-title">全套二次确认弹窗标题与按钮对照表</h3>
                </div>
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th>操作类型</th>
                      <th>弹窗标题</th>
                      <th>右按钮文案与色调</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td>移除单名学生 / 小组 / 班级 / 指标</td><td><code>移除学生</code> / <code>移除小组</code> / <code>移除班级</code> / <code>移除指标</code></td><td>金色按钮 <code>确认移除</code></td></tr>
                    <tr><td>替换学生 / 替换小组 / 替换班级</td><td><code>替换学生</code> / <code>替换小组</code> / <code>替换班级</code></td><td>金色按钮 <code>确认替换</code></td></tr>
                    <tr><td>取消同步给小组成员</td><td><code>仅给小组加分</code></td><td>金色按钮 <code>确认仅计小组</code></td></tr>
                    <tr><td>删除整条母卡录入</td><td><code>删除记录</code></td><td>柔和浅红按钮 <code>确认删除</code></td></tr>
                    <tr><td>删除单条子记录（最后 1 条提示同步删母卡）</td><td><code>删除记录</code></td><td>柔和浅红按钮 <code>确认删除</code></td></tr>
                  </tbody>
                </table>
              </div>
            </article>

            {/* 28 */}
            <article className="spec-row">
              <div className="spec-visual teacher-mobile-app" style={phoneTokenScope}>
                <div className="prd-toast-stack">
                  <MobileToast message="已复制评价内容" />
                  <MobileToast message="最多添加 6 张图片" />
                  <MobileToast message="请在右上角的小程序设置中，开启麦克风权限" />
                </div>
              </div>
              <div className="spec-info">
                <div className="spec-title-row">
                  <span className="spec-no">28</span>
                  <h3 className="spec-title">页面反馈与顶部轻提示（Toast）唯一触发范围</h3>
                </div>
                <ul className="spec-list">
                  <li><strong>常规编辑原位刷新</strong>：评语、时间、学生、小组、成员同步、班级、指标分值、配图增删、重新分析及确认删除完成后，卡片直接在原位即时刷新结果。</li>
                  <li>
                    <strong>仅以下 3 类场景弹出顶部轻提示胶囊</strong>：
                    <br />1. 母卡更多操作点击复制后：<code>已复制评价内容</code>；
                    <br />2. 单条记录配图已满或超额选择时：<code>最多添加 6 张图片</code>；
                    <br />3. 语音麦克风权限受限时：<code>请在右上角的小程序设置中，开启麦克风权限</code>。
                  </li>
                </ul>
              </div>
            </article>
          </section>
        </main>
      </div>
    </div>
  );
};

export default RecordPrdApp;
