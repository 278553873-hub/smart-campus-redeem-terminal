import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Checkbox,
  Input,
  Message,
  Modal,
  Progress,
  Radio,
  Select,
  Table,
  Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { Download, Eye, FileDown, RotateCcw } from 'lucide-react';
import {
  applyA4ExportSelection,
  buildA4ExportSelectableItems,
  calculateSubjectDetailA4PageCount,
  getDefaultA4ExportSelectedIds,
  planTermReportA4Pages,
  type A4ExportSelectableItem,
} from '../shared/termReportA4Layout';
import { DEFAULT_REPORT_BACKGROUND_STYLE } from '../shared/termReportBackgroundStyles';
import {
  readPlatformSchoolReportPolicy,
  readTermReportConfig,
  SUBJECT_SCORES_SECTION_ID,
  subscribeTermReportConfig,
  type TermReportConfigState,
} from '../shared/termReportConfig';
import {
  readTermReportMessagesWithFallback,
  resolveTermReportMessageStudentKey,
} from '../shared/termReportMessagesStore';
import { buildChuandaFiveForces } from '../mobile-app/components/term-report/chuandaTermReportData';
import {
  MOCK_GRADE_SUBJECT_REPORT_TEMPLATES,
  MOCK_PE_REPORT_DETAILS,
  MOCK_SUBJECTS,
  MOCK_SUBJECT_REPORT_TEMPLATES,
  MOCK_TERM_REPORT_AI_DATA,
  MOCK_TERM_REPORT_AI_DATA_FEMALE,
} from '../mobile-app/constants';
import { FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS } from '../mobile-app/data/firstGradeChineseTermReport';
import { parseStructuredReportHtml } from '../mobile-app/domain/termReportStructuredContent';
import { TERM_REPORT_PERIOD } from '../mobile-app/domain/termReportTags';
import { useReportAppearance } from '../mobile-app/hooks/useReportAppearance';
import {
  generateBatchStudentReportA4Pdf,
  generateStudentReportA4Pdf,
  type StudentReportA4PdfPayload,
} from '../mobile-app/utils/studentReportA4PdfExport';
import type { StudentReportExportProgress } from '../mobile-app/utils/studentReportLongImageExport';
import TermReportA4Preview, { type TermReportA4RealData } from './term-report/TermReportA4Preview';

interface SchoolTermReportBatchPanelProps {
  schoolId: string;
  schoolName?: string;
}

interface SchoolReportStudentRow {
  id: string;
  studentNo: string;
  name: string;
  gender: 'male' | 'female';
  grade: string;
  className: string;
  status: 'confirmed' | 'ready' | 'pending';
  tags: readonly string[];
  fiveScores: readonly [number, number, number, number, number];
}

const isExportableStatus = (status: SchoolReportStudentRow['status']): boolean =>
  status === 'confirmed' || status === 'ready';

const TERM_OPTIONS = [
  '2026-2027 学年第一学期',
  '2025-2026 学年第二学期',
  '2025-2026 学年第一学期',
] as const;

const SEED_STUDENTS: readonly SchoolReportStudentRow[] = [
  { id: 'stu-101', studentNo: '20250101', name: '唐欣妍', gender: 'female', grade: '二年级', className: '二年级1班', status: 'confirmed', tags: ['全面发展', '成熟可靠', '独立自主'], fiveScores: [94, 90, 84, 92, 95] },
  { id: 'stu-102', studentNo: '20250102', name: '林小满', gender: 'female', grade: '二年级', className: '二年级1班', status: 'confirmed', tags: ['乐于助人', '专注思考', '阳光运动'], fiveScores: [96, 86, 78, 88, 93] },
  { id: 'stu-103', studentNo: '20250103', name: '陈子涵', gender: 'male', grade: '二年级', className: '二年级1班', status: 'confirmed', tags: ['好奇善问', '踏实勤奋', '热爱运动'], fiveScores: [91, 93, 95, 82, 89] },
  { id: 'stu-104', studentNo: '20250104', name: '周明轩', gender: 'male', grade: '二年级', className: '二年级1班', status: 'ready', tags: ['逻辑清晰', '乐于合作', '遵守规则'], fiveScores: [89, 95, 86, 84, 88] },
  { id: 'stu-105', studentNo: '20250105', name: '苏晚晴', gender: 'female', grade: '二年级', className: '二年级1班', status: 'pending', tags: ['认真细致', '文明礼貌', '热爱阅读'], fiveScores: [90, 88, 80, 91, 87] },
  { id: 'stu-106', studentNo: '20250201', name: '顾星辰', gender: 'male', grade: '二年级', className: '二年级2班', status: 'confirmed', tags: ['勇敢表达', '创意十足', '阳光自信'], fiveScores: [92, 87, 94, 90, 86] },
  { id: 'stu-107', studentNo: '20250202', name: '许清禾', gender: 'female', grade: '二年级', className: '二年级2班', status: 'confirmed', tags: ['书香润心', '温柔体贴', '自律有序'], fiveScores: [95, 91, 82, 95, 92] },
  { id: 'stu-108', studentNo: '20250203', name: '陆景行', gender: 'male', grade: '二年级', className: '二年级2班', status: 'ready', tags: ['勤于探索', '积极担当', '坚持不懈'], fiveScores: [90, 94, 91, 85, 90] },
  { id: 'stu-109', studentNo: '20250204', name: '沈知微', gender: 'female', grade: '二年级', className: '二年级2班', status: 'pending', tags: ['静心专注', '巧思善画', '友善互助'], fiveScores: [93, 85, 79, 94, 88] },
  { id: 'stu-201', studentNo: '20240101', name: '宋卓', gender: 'male', grade: '三年级', className: '三年级1班', status: 'confirmed', tags: ['思辨敏锐', '集体荣誉', '动手能手'], fiveScores: [93, 94, 89, 86, 92] },
  { id: 'stu-202', studentNo: '20240102', name: '江语桐', gender: 'female', grade: '三年级', className: '三年级1班', status: 'confirmed', tags: ['大方自信', '才艺兼修', '热心公益'], fiveScores: [96, 89, 85, 96, 94] },
  { id: 'stu-203', studentNo: '20240103', name: '谢云起', gender: 'male', grade: '三年级', className: '三年级1班', status: 'ready', tags: ['科学小达人', '沉稳踏实', '坚持阅读'], fiveScores: [90, 96, 87, 83, 91] },
  { id: 'stu-204', studentNo: '20240201', name: '温叙白', gender: 'male', grade: '三年级', className: '三年级2班', status: 'confirmed', tags: ['乐于分享', '阳光健朗', '自律高效'], fiveScores: [92, 88, 95, 84, 90] },
  { id: 'stu-205', studentNo: '20240202', name: '叶知夏', gender: 'female', grade: '三年级', className: '三年级2班', status: 'ready', tags: ['细致严谨', '审美在线', '善解人意'], fiveScores: [94, 92, 83, 93, 95] },
  { id: 'stu-206', studentNo: '20240203', name: '何安然', gender: 'female', grade: '三年级', className: '三年级2班', status: 'pending', tags: ['温暖有礼', '稳步成长', '热爱自然'], fiveScores: [91, 84, 81, 89, 90] },
];

const FIVE_LABELS: ReadonlyArray<{ label: string; description: string; avg: number }> = [
  { label: '崇德', description: '德育', avg: 84 },
  { label: '求知', description: '智育', avg: 82 },
  { label: '向阳', description: '体育', avg: 80 },
  { label: '尚美', description: '美育', avg: 81 },
  { label: '躬行', description: '劳育', avg: 83 },
];

const stripHtml = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const triggerBrowserDownload = (file: File, fileName: string) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
};

const resolveSubjectDimensions = (subject: string) => {
  if (subject === '语文') return FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS;
  if (subject === '数学') {
    return [
      { label: '课堂观察', score: 8, fullScore: 10 },
      { label: '作业情况', score: 18, fullScore: 20 },
      { label: '数学阅读', score: 5, fullScore: 5 },
      { label: '数学设计', score: 5, fullScore: 5 },
      { label: '数学思维', score: 4, fullScore: 5 },
    ];
  }
  return [
    { label: '课堂参与', score: 9, fullScore: 10 },
    { label: '学习习惯', score: 9, fullScore: 10 },
    { label: '知识掌握', score: 8.5, fullScore: 10 },
    { label: '实践应用', score: 9, fullScore: 10 },
  ];
};

const resolveSubjectEval = (subject: string, grade: string, studentName: string) => {
  const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[grade];
  const sections = gradeTemplates?.[subject] || MOCK_SUBJECT_REPORT_TEMPLATES[subject] || MOCK_PE_REPORT_DETAILS;
  const text = sections
    .map(sec => sec.content.replace(/宋卓/g, studentName).trim())
    .filter(Boolean)
    .slice(0, 2)
    .join('\n');
  return text || `${studentName}本学期在${subject}学习中态度端正、基础扎实，课堂专注度高，能够按时高质量完成各项学习任务。`;
};

const SchoolTermReportBatchPanel: React.FC<SchoolTermReportBatchPanelProps> = ({
  schoolId,
  schoolName = '星河实验学校',
}) => {
  const [config, setConfig] = useState<TermReportConfigState>(() => readTermReportConfig(schoolId, 'school'));
  useEffect(() => {
    setConfig(readTermReportConfig(schoolId, 'school'));
    return subscribeTermReportConfig(schoolId, () => {
      setConfig(readTermReportConfig(schoolId, 'school'));
    });
  }, [schoolId]);

  const appearance = useReportAppearance(schoolId, schoolName);

  // 筛选条件
  const [term, setTerm] = useState<string>(TERM_OPTIONS[0]);
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'ready' | 'pending'>('all');
  const [keyword, setKeyword] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);

  // 单人 A4 预览 & 单人直接选板块下载弹窗状态
  const [previewStudent, setPreviewStudent] = useState<SchoolReportStudentRow | null>(null);
  const [singleDownloadStudent, setSingleDownloadStudent] = useState<SchoolReportStudentRow | null>(null);
  const [downloadingStudentId, setDownloadingStudentId] = useState<string | null>(null);

  // 批量导出弹窗状态（固定按学生拆分独立 PDF 打包为 ZIP）
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchScope, setBatchScope] = useState<'selected' | 'filtered' | 'all'>('filtered');
  const [exportingProgress, setExportingProgress] = useState<StudentReportExportProgress | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => {
    abortControllerRef.current?.abort();
  }, []);

  const supportsSubjectDetail =
    config.subjectDisplayMode === 'detailed_report'
    && Boolean(config.sections.find(sec => sec.id === SUBJECT_SCORES_SECTION_ID)?.enabled);

  const activeBackgroundStyle = config.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
  const subjectList = useMemo(() => MOCK_SUBJECTS.slice(0, 6), []);

  // 统一可选导出板块清单（封面 + 当前启用正文板块 + 可选学科明细报告）
  const selectableExportItems = useMemo<A4ExportSelectableItem[]>(
    () =>
      buildA4ExportSelectableItems({
        sections: config.sections,
        categoryOrder: config.categoryOrder,
        supportsSubjectDetail,
        subjectCount: subjectList.length,
      }),
    [config.sections, config.categoryOrder, supportsSubjectDetail, subjectList.length],
  );

  const defaultSelectedExportIds = useMemo(
    () => getDefaultA4ExportSelectedIds(selectableExportItems),
    [selectableExportItems],
  );

  const [selectedExportIds, setSelectedExportIds] = useState<string[]>(defaultSelectedExportIds);

  // 当学校报告配置板块增减时，自动同步有效勾选项
  useEffect(() => {
    setSelectedExportIds(prev => {
      const validIds = new Set(selectableExportItems.map(item => item.id));
      const kept = prev.filter(id => validIds.has(id));
      return kept.length > 0 ? kept : defaultSelectedExportIds;
    });
  }, [selectableExportItems, defaultSelectedExportIds]);

  const resolvedExportSelection = useMemo(
    () => applyA4ExportSelection(config.sections, selectedExportIds, supportsSubjectDetail),
    [config.sections, selectedExportIds, supportsSubjectDetail],
  );

  const baseA4Plan = useMemo(
    () =>
      planTermReportA4Pages({
        sections: config.sections,
        categoryOrder: config.categoryOrder,
        categoryTitles: config.categoryTitles,
        includeSubjectDetail: false,
      }),
    [config.sections, config.categoryOrder, config.categoryTitles],
  );

  const selectedA4Plan = useMemo(
    () =>
      planTermReportA4Pages({
        sections: resolvedExportSelection.filteredSections,
        categoryOrder: config.categoryOrder,
        categoryTitles: config.categoryTitles,
        includeCover: resolvedExportSelection.includeCover,
        includeSubjectDetail: resolvedExportSelection.includeSubjectDetail,
        subjectCount: subjectList.length,
      }),
    [
      resolvedExportSelection,
      config.categoryOrder,
      config.categoryTitles,
      subjectList.length,
    ],
  );

  const detailExtraPages = calculateSubjectDetailA4PageCount(subjectList.length);
  const singleStudentPageCount = selectedA4Plan.totalPageCount;
  const allItemIds = useMemo(() => selectableExportItems.map(item => item.id), [selectableExportItems]);
  const isAllSectionsChecked =
    selectableExportItems.length > 0 && selectedExportIds.length === selectableExportItems.length;
  const isPartiallyChecked =
    selectedExportIds.length > 0 && selectedExportIds.length < selectableExportItems.length;

  const handleToggleExportItem = (itemId: string, checked: boolean) => {
    setSelectedExportIds(prev => {
      if (checked) {
        return prev.includes(itemId) ? prev : [...prev, itemId];
      }
      return prev.filter(id => id !== itemId);
    });
  };

  // 年级与班级选项联动
  const gradeOptions = useMemo(
    () => Array.from(new Set(SEED_STUDENTS.map(item => item.grade))),
    [],
  );
  const classOptions = useMemo(
    () =>
      Array.from(
        new Set(
          SEED_STUDENTS
            .filter(item => gradeFilter === 'all' || item.grade === gradeFilter)
            .map(item => item.className),
        ),
      ),
    [gradeFilter],
  );

  const filteredStudents = useMemo(() => {
    const cleanKeyword = keyword.trim().toLowerCase();
    return SEED_STUDENTS.filter(item => {
      if (gradeFilter !== 'all' && item.grade !== gradeFilter) return false;
      if (classFilter !== 'all' && item.className !== classFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (
        cleanKeyword
        && !item.name.toLowerCase().includes(cleanKeyword)
        && !item.studentNo.toLowerCase().includes(cleanKeyword)
      ) {
        return false;
      }
      return true;
    });
  }, [gradeFilter, classFilter, statusFilter, keyword]);

  const filteredReadyStudents = useMemo(
    () => filteredStudents.filter(item => isExportableStatus(item.status)),
    [filteredStudents],
  );
  const allReadyStudents = useMemo(
    () => SEED_STUDENTS.filter(item => isExportableStatus(item.status)),
    [],
  );
  const selectedReadyStudents = useMemo(() => {
    const selectedSet = new Set(selectedRowKeys);
    return SEED_STUDENTS.filter(item => isExportableStatus(item.status) && selectedSet.has(item.id));
  }, [selectedRowKeys]);

  const buildStudentA4Payload = (
    row: SchoolReportStudentRow,
    selectionOverride?: {
      includeCover: boolean;
      includeSubjectDetail: boolean;
      filteredSections: TermReportConfigState['sections'];
    },
  ): StudentReportA4PdfPayload => {
    const aiSeed = row.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE : MOCK_TERM_REPORT_AI_DATA;
    const shortName = row.name.length > 2 ? row.name.slice(-2) : row.name;
    const parsedAdvice = parseStructuredReportHtml(aiSeed.growthAdvice);
    const parsedGuide = parseStructuredReportHtml(aiSeed.parentActivityGuide);
    const msgKey = resolveTermReportMessageStudentKey({
      schoolId,
      studentNo: row.studentNo,
      studentId: row.id,
    });
    const msgEntry = readTermReportMessagesWithFallback([msgKey, row.id], TERM_REPORT_PERIOD.id);
    const fiveForces = buildChuandaFiveForces({
      id: row.id,
      studentNo: row.studentNo,
      name: row.name,
      gender: row.gender,
      grade: row.grade,
      class: row.className,
      score: 92,
      coins: 0,
      avatar: '',
    });

    const schoolPolicy = readPlatformSchoolReportPolicy(schoolId);
    const isCaotangPolicy = schoolPolicy?.defaultCoverStyle === 'caotang';

    return {
      reportTitle: isCaotangPolicy ? '成长足迹' : '期末报告',
      subtitle: term,
      schoolName,
      className: row.className,
      studentName: row.name,
      studentGender: row.gender,
      studentGrade: row.grade,
      tags: row.tags,
      appearance,
      backgroundStyleId: activeBackgroundStyle,
      coverStyleId: isCaotangPolicy ? 'caotang' : 'default',
      themeVariant: isCaotangPolicy ? 'caotang' : 'default',
      sectionWatermarks: schoolPolicy?.sectionWatermarks,
      sections: selectionOverride ? selectionOverride.filteredSections : resolvedExportSelection.filteredSections,
      categoryOrder: config.categoryOrder,
      categoryTitles: config.categoryTitles,
      includeCover: selectionOverride ? selectionOverride.includeCover : resolvedExportSelection.includeCover,
      includeSubjectDetail: selectionOverride
        ? selectionOverride.includeSubjectDetail
        : resolvedExportSelection.includeSubjectDetail,
      subjectDetails: subjectList.map(sub => ({
        subject: sub.subject,
        grade: sub.grade,
        dimensions: resolveSubjectDimensions(sub.subject),
        evaluation: resolveSubjectEval(sub.subject, row.grade, row.name),
      })),
      sectionContents: {
        fiveEducationRadar: {
          dimensions: FIVE_LABELS.map((meta, idx) => ({
            label: meta.label,
            description: meta.description,
            score: row.fiveScores[idx],
            startScore: Math.max(55, row.fiveScores[idx] - 11),
            classAverageScore: meta.avg,
          })),
        },
        subjectGradeDistribution: {
          subjectScores: subjectList.map(sub => ({ subject: sub.subject, grade: sub.grade })),
        },
        highlightMoments: {
          highlights: (aiSeed.highlightMoments ?? []).map(hm => ({
            description: hm.description || '',
            imageUrl: hm.imageUrl || undefined,
          })),
          totalHighlightCount: (aiSeed.highlightMoments ?? []).length,
        },
        fiveAbilitiesAnalysis: {
          structuredItems: fiveForces.map(item => ({ title: item.label, text: item.analysis })),
        },
        overallEvaluation: {
          paragraphs: [stripHtml(aiSeed.overallAssessment.replace(/{name}/g, shortName))],
        },
        growthSuggestions: {
          intro: parsedAdvice.intro,
          structuredItems: parsedAdvice.items,
          paragraphs: [stripHtml(aiSeed.growthAdvice)],
        },
        parentChildActivityGuide: {
          intro: parsedGuide.intro,
          structuredItems: parsedGuide.items,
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
  };

  const buildPreviewData = (row: SchoolReportStudentRow): TermReportA4RealData => {
    const payload = buildStudentA4Payload(row, {
      includeCover: true,
      includeSubjectDetail: supportsSubjectDetail,
      filteredSections: config.sections,
    });
    return {
      tags: row.tags,
      fiveEducationDimensions: payload.sectionContents?.fiveEducationRadar?.dimensions,
      subjectScores: payload.sectionContents?.subjectGradeDistribution?.subjectScores,
      highlights: (payload.sectionContents?.highlightMoments?.highlights ?? []).map(item => ({
        tag: item.title,
        date: item.date,
        description: item.description,
        imageUrl: item.imageUrl,
      })),
      overallAssessment: payload.sectionContents?.overallEvaluation?.paragraphs?.[0] ?? '',
      growthSuggestions: {
        intro: payload.sectionContents?.growthSuggestions?.intro,
        items: payload.sectionContents?.growthSuggestions?.structuredItems ?? [],
        fallbackText: payload.sectionContents?.growthSuggestions?.paragraphs?.[0],
      },
      parentChildActivityGuide: {
        intro: payload.sectionContents?.parentChildActivityGuide?.intro,
        items: payload.sectionContents?.parentChildActivityGuide?.structuredItems ?? [],
        fallbackText: payload.sectionContents?.parentChildActivityGuide?.paragraphs?.[0],
      },
      fiveAbilities: (payload.sectionContents?.fiveAbilitiesAnalysis?.structuredItems ?? []).map(item => ({
        label: item.title,
        analysis: item.text,
      })),
      parentMessage: payload.sectionContents?.parentMessage?.paragraphs?.[0] ?? '',
      studentMessage: payload.sectionContents?.studentMessage?.paragraphs?.[0] ?? '',
      subjectDetails: (payload.subjectDetails ?? []).map(item => ({
        subject: item.subject,
        grade: item.grade,
        dimensions: item.dimensions ?? [],
        evaluation: item.evaluation,
      })),
    };
  };

  const handleDownloadSinglePdf = async (row: SchoolReportStudentRow) => {
    if (downloadingStudentId) return;
    if (selectedExportIds.length === 0) {
      Message.warning('请至少选择 1 个导出板块');
      return;
    }
    setDownloadingStudentId(row.id);
    try {
      const result = await generateStudentReportA4Pdf({
        studentId: row.id,
        payload: buildStudentA4Payload(row),
      });
      triggerBrowserDownload(result.file, result.fileName);
      Message.success(`已开始下载「${row.name}」的 A4 打印版 PDF（共 ${result.pageCount} 页）`);
      setSingleDownloadStudent(null);
    } catch (error) {
      console.error('[学校后台学期报告] 单人 PDF 下载失败', error);
      Message.error('生成 PDF 失败，请重试');
    } finally {
      setDownloadingStudentId(null);
    }
  };

  const openBatchExportModal = () => {
    const defaultScope: 'selected' | 'filtered' | 'all' =
      selectedReadyStudents.length > 0
        ? 'selected'
        : filteredReadyStudents.length > 0
          ? 'filtered'
          : 'all';
    setBatchScope(defaultScope);
    setBatchPreviewStudentId(null);
    setExportingProgress(null);
    setBatchModalOpen(true);
  };

  const targetBatchStudents = useMemo(() => {
    if (batchScope === 'selected') return selectedReadyStudents;
    if (batchScope === 'filtered') return filteredReadyStudents;
    return allReadyStudents;
  }, [batchScope, selectedReadyStudents, filteredReadyStudents, allReadyStudents]);

  // 批量导出右侧实时 A4 预览样本（默认导出范围内第 1 位学生，可切换抽查）
  const [batchPreviewStudentId, setBatchPreviewStudentId] = useState<string | null>(null);
  const batchPreviewStudent = useMemo(
    () =>
      targetBatchStudents.find(item => item.id === batchPreviewStudentId)
      ?? targetBatchStudents[0]
      ?? null,
    [targetBatchStudents, batchPreviewStudentId],
  );

  const handleStartBatchExport = async () => {
    if (targetBatchStudents.length === 0) {
      Message.warning('当前导出范围内暂无可导出的期末报告');
      return;
    }
    if (selectedExportIds.length === 0) {
      Message.warning('请至少选择 1 个导出板块');
      return;
    }
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setExportingProgress({
      label: `准备导出 ${targetBatchStudents.length} 名学生报告...`,
      percent: 2,
      completed: 0,
      total: targetBatchStudents.length,
    });

    try {
      const scopeLabel =
        batchScope === 'selected'
          ? `${schoolName}_已选${targetBatchStudents.length}人`
          : batchScope === 'filtered'
            ? `${schoolName}_${classFilter !== 'all' ? classFilter : gradeFilter !== 'all' ? gradeFilter : '筛选范围'}`
            : `${schoolName}_全校`;

      const result = await generateBatchStudentReportA4Pdf({
        students: targetBatchStudents.map(row => ({
          studentId: row.id,
          payload: buildStudentA4Payload(row),
        })),
        packMode: 'zip_per_student',
        archiveBaseName: `${term}_${scopeLabel}_期末报告`,
        signal: controller.signal,
        onProgress: progress => {
          if (!controller.signal.aborted) {
            setExportingProgress(progress);
          }
        },
      });

      if (controller.signal.aborted) return;
      triggerBrowserDownload(result.file, result.fileName);
      Message.success(`已打包导出 ${result.studentCount} 份独立 PDF（ZIP 压缩包）`);
      setBatchModalOpen(false);
      setExportingProgress(null);
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') {
        setExportingProgress(null);
        return;
      }
      console.error('[学校后台学期报告] 批量导出 PDF 失败', error);
      Message.error('批量导出失败，请重试');
      setExportingProgress(null);
    }
  };

  const handleCloseBatchModal = () => {
    abortControllerRef.current?.abort();
    setExportingProgress(null);
    setBatchModalOpen(false);
  };

  const handleResetFilters = () => {
    setGradeFilter('all');
    setClassFilter('all');
    setStatusFilter('all');
    setKeyword('');
  };

  const columns: TableColumnProps<SchoolReportStudentRow>[] = [
    {
      title: '学号',
      dataIndex: 'studentNo',
      width: 120,
      render: val => <span className="tabular-nums text-[#4E5969]">{val}</span>,
    },
    {
      title: '姓名',
      dataIndex: 'name',
      width: 120,
      render: val => <span className="font-medium text-[#1D2129]">{val}</span>,
    },
    {
      title: '年级',
      dataIndex: 'grade',
      width: 110,
    },
    {
      title: '班级',
      dataIndex: 'className',
      width: 130,
    },
    {
      title: '报告状态',
      dataIndex: 'status',
      width: 110,
      render: (status: SchoolReportStudentRow['status']) => (
        <Tag
          size="small"
          color={status === 'confirmed' ? 'arcoblue' : status === 'ready' ? 'green' : 'gray'}
        >
          {status === 'confirmed' ? '已确认' : status === 'ready' ? '已生成' : '未生成'}
        </Tag>
      ),
    },
    {
      title: 'A4 页数',
      dataIndex: 'id',
      width: 150,
      render: (_val, row) =>
        isExportableStatus(row.status) ? (
          <span className="tabular-nums text-[#4E5969]">
            {baseA4Plan.basePageCount} 页
            {supportsSubjectDetail ? `（含明细 +${detailExtraPages} 页）` : ''}
          </span>
        ) : (
          <span className="text-[#C9CDD4]">—</span>
        ),
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 190,
      render: (_val, row) => (
        <div className="flex items-center gap-1">
          <Button
            type="text"
            size="small"
            disabled={!isExportableStatus(row.status)}
            icon={<Eye size={14} />}
            onClick={() => setPreviewStudent(row)}
          >
            A4 预览
          </Button>
          <Button
            type="text"
            size="small"
            disabled={!isExportableStatus(row.status)}
            loading={downloadingStudentId === row.id}
            icon={<Download size={14} />}
            onClick={() => setSingleDownloadStudent(row)}
          >
            下载 PDF
          </Button>
        </div>
      ),
    },
  ];

  const renderExportSectionSelector = (compactBar = false) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-[#1D2129]">导出板块</span>
        <Checkbox
          checked={isAllSectionsChecked}
          indeterminate={isPartiallyChecked}
          onChange={checked => setSelectedExportIds(checked ? allItemIds : [])}
        >
          全选
        </Checkbox>
      </div>

      <div
        className={
          compactBar
            ? 'flex flex-wrap items-center gap-x-5 gap-y-2 rounded bg-[#F7F8FA] px-3.5 py-2.5'
            : 'grid grid-cols-2 gap-x-6 gap-y-3 rounded bg-[#F7F8FA] px-4 py-3.5'
        }
      >
        {selectableExportItems.map(item => (
          <Checkbox
            key={item.id}
            checked={selectedExportIds.includes(item.id)}
            onChange={next => handleToggleExportItem(item.id, next)}
          >
            {item.title}
          </Checkbox>
        ))}
      </div>

      {selectedExportIds.length === 0 && (
        <div className="text-xs text-[#F53F3F]">请至少选择 1 个导出板块</div>
      )}
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-4 px-6 py-5 font-sans text-sm text-[#4E5969]">
      {/* 1. 面包屑 */}
      <div className="mb-1 flex h-5 items-center text-[13px] leading-[20px] text-[#86909C]">
        <span>报表中心</span>
        <span className="mx-2 text-[#C9CDD4]">/</span>
        <span className="text-[#1D2129]">学期报告</span>
      </div>

      {/* 2. 主内容卡片 */}
      <div className="flex flex-col rounded border border-[#E5E6EB] bg-white p-6 shadow-[0_4px_10px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-base font-semibold leading-[24px] text-[#1D2129]">学期报告</h2>
        </div>

        {/* 3. 筛选区 */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Select
            style={{ width: 210 }}
            value={term}
            onChange={val => setTerm(String(val))}
            options={TERM_OPTIONS.map(item => ({ label: item, value: item }))}
            aria-label="选择学期"
          />
          <Select
            style={{ width: 130 }}
            value={gradeFilter}
            onChange={val => {
              setGradeFilter(String(val));
              setClassFilter('all');
            }}
            options={[
              { label: '全部年级', value: 'all' },
              ...gradeOptions.map(g => ({ label: g, value: g })),
            ]}
            aria-label="筛选年级"
          />
          <Select
            style={{ width: 140 }}
            value={classFilter}
            onChange={val => setClassFilter(String(val))}
            options={[
              { label: '全部班级', value: 'all' },
              ...classOptions.map(c => ({ label: c, value: c })),
            ]}
            aria-label="筛选班级"
          />
          <Select
            style={{ width: 130 }}
            value={statusFilter}
            onChange={val => setStatusFilter(val as 'all' | 'confirmed' | 'ready' | 'pending')}
            options={[
              { label: '全部状态', value: 'all' },
              { label: '已确认', value: 'confirmed' },
              { label: '已生成', value: 'ready' },
              { label: '未生成', value: 'pending' },
            ]}
            aria-label="筛选报告状态"
          />
          <Input.Search
            allowClear
            style={{ width: 220 }}
            placeholder="搜索姓名或学号"
            value={keyword}
            onChange={setKeyword}
          />
          <Button icon={<RotateCcw size={14} />} onClick={handleResetFilters}>
            重置
          </Button>
        </div>

        {/* 4. 分割线 */}
        <div className="my-4 h-px bg-[#E5E6EB]" />

        {/* 5. 主操作区 */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#4E5969]">
            <span>
              当前筛选 <strong className="tabular-nums text-[#1D2129]">{filteredStudents.length}</strong> 人（可导出{' '}
              <strong className="tabular-nums text-[#00B42A]">{filteredReadyStudents.length}</strong> 份）
            </span>
            {selectedReadyStudents.length > 0 && (
              <Tag color="arcoblue" size="small">
                已勾选 {selectedReadyStudents.length} 人
              </Tag>
            )}
          </div>

          <Button
            type="primary"
            icon={<FileDown size={15} />}
            disabled={allReadyStudents.length === 0}
            onClick={openBatchExportModal}
          >
            批量导出 PDF
          </Button>
        </div>

        {/* 6 & 7. 表格与分页 */}
        <Table<SchoolReportStudentRow>
          rowKey="id"
          border={{ wrapper: true, cell: false }}
          columns={columns}
          data={filteredStudents}
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys,
            onChange: keys => setSelectedRowKeys(keys.map(String)),
            checkboxProps: record => ({
              disabled: !isExportableStatus(record.status),
            }),
          }}
          pagination={{
            pageSize: 10,
            showTotal: true,
          }}
        />
      </div>

      {/* 单人 A4 预览弹窗 */}
      <Modal
        visible={Boolean(previewStudent)}
        title={previewStudent ? `${previewStudent.name}（${previewStudent.className}）· A4 预览` : 'A4 预览'}
        style={{ width: 920, maxWidth: '94vw' }}
        footer={
          previewStudent ? (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#86909C]">
                {selectedExportIds.length > 0 ? `共 ${singleStudentPageCount} 页` : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button onClick={() => setPreviewStudent(null)}>关闭</Button>
                <Button
                  type="primary"
                  icon={<Download size={14} />}
                  disabled={selectedExportIds.length === 0}
                  loading={downloadingStudentId === previewStudent.id}
                  onClick={() => handleDownloadSinglePdf(previewStudent)}
                >
                  下载 PDF
                </Button>
              </div>
            </div>
          ) : null
        }
        onCancel={() => setPreviewStudent(null)}
      >
        {previewStudent && (
          <div className="flex max-h-[75vh] flex-col gap-4 overflow-y-auto pr-1">
            {renderExportSectionSelector(true)}

            {selectedExportIds.length > 0 ? (
              <TermReportA4Preview
                sections={resolvedExportSelection.filteredSections}
                categoryOrder={config.categoryOrder}
                categoryTitles={config.categoryTitles}
                includeCover={resolvedExportSelection.includeCover}
                termSubtitle={term}
                schoolName={schoolName}
                studentName={previewStudent.name}
                studentGender={previewStudent.gender}
                studentGrade={previewStudent.grade}
                classLabel={previewStudent.className}
                appearance={appearance}
                backgroundStyleId={activeBackgroundStyle}
                fiveEducationChartStyle={config.fiveEducationChartStyle}
                reportData={buildPreviewData(previewStudent)}
                supportsSubjectDetail={supportsSubjectDetail}
                controlledIncludeSubjectDetail={resolvedExportSelection.includeSubjectDetail}
                hideToolbar
                compact
              />
            ) : (
              <div className="flex h-48 items-center justify-center rounded border border-dashed border-[#E5E6EB] bg-[#F7F8FA] text-[13px] text-[#86909C]">
                请至少勾选 1 个板块
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* 单人下载 PDF 选板块弹窗 */}
      <Modal
        visible={Boolean(singleDownloadStudent)}
        title={singleDownloadStudent ? `下载 PDF · ${singleDownloadStudent.name}` : '下载 PDF'}
        style={{ width: 520, maxWidth: '92vw' }}
        onCancel={() => !downloadingStudentId && setSingleDownloadStudent(null)}
        footer={
          singleDownloadStudent ? (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#86909C]">
                {selectedExportIds.length > 0 ? `共 ${singleStudentPageCount} 页` : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  disabled={Boolean(downloadingStudentId)}
                  onClick={() => setSingleDownloadStudent(null)}
                >
                  取消
                </Button>
                <Button
                  type="primary"
                  icon={<Download size={14} />}
                  disabled={selectedExportIds.length === 0}
                  loading={downloadingStudentId === singleDownloadStudent.id}
                  onClick={() => handleDownloadSinglePdf(singleDownloadStudent)}
                >
                  下载 PDF
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        {singleDownloadStudent && <div className="py-1">{renderExportSectionSelector(false)}</div>}
      </Modal>

      {/* 批量导出 PDF 弹窗（左选范围与板块，右实时 A4 预览） */}
      <Modal
        visible={batchModalOpen}
        title="批量导出 PDF"
        style={{ width: exportingProgress ? 520 : 1000, maxWidth: '94vw' }}
        maskClosable={!exportingProgress}
        closable={!exportingProgress}
        onCancel={handleCloseBatchModal}
        footer={
          exportingProgress ? (
            <div className="flex justify-end">
              <Button onClick={handleCloseBatchModal}>取消导出</Button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#86909C]">
                {selectedExportIds.length > 0
                  ? `共 ${targetBatchStudents.length} 人，每人 ${singleStudentPageCount} 页`
                  : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button onClick={handleCloseBatchModal}>取消</Button>
                <Button
                  type="primary"
                  disabled={targetBatchStudents.length === 0 || selectedExportIds.length === 0}
                  onClick={handleStartBatchExport}
                >
                  开始导出
                </Button>
              </div>
            </div>
          )
        }
      >
        {exportingProgress ? (
          <div className="space-y-3 py-4">
            <div className="flex items-center justify-between text-[13px] text-[#1D2129]">
              <span>{exportingProgress.label}</span>
              <span className="tabular-nums font-medium">{exportingProgress.percent ?? 0}%</span>
            </div>
            <Progress percent={exportingProgress.percent ?? 0} showText={false} />
          </div>
        ) : (
          <div className="flex h-[68vh] min-h-[480px] gap-5">
          <div className="flex w-[320px] shrink-0 flex-col gap-5 overflow-y-auto py-1 pr-1">
            {/* 导出范围 */}
            <div className="space-y-2">
              <div className="text-[13px] font-semibold text-[#1D2129]">导出范围</div>
              <Radio.Group
                direction="vertical"
                value={batchScope}
                onChange={val => setBatchScope(val as 'selected' | 'filtered' | 'all')}
              >
                <Radio value="selected" disabled={selectedReadyStudents.length === 0}>
                  已勾选（{selectedReadyStudents.length} 人）
                </Radio>
                <Radio value="filtered" disabled={filteredReadyStudents.length === 0}>
                  当前筛选（{filteredReadyStudents.length} 人）
                </Radio>
                <Radio value="all" disabled={allReadyStudents.length === 0}>
                  全校（{allReadyStudents.length} 人）
                </Radio>
              </Radio.Group>
            </div>

            {/* 导出板块自选 */}
            {renderExportSectionSelector(false)}
          </div>

          {/* 右侧实时 A4 预览 */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded bg-[#F2F3F5]">
            <div className="flex shrink-0 items-center gap-2 border-b border-[#E5E6EB] px-4 py-2.5">
              <span className="text-[13px] text-[#4E5969]">预览</span>
              <Select
                size="small"
                style={{ width: 200 }}
                showSearch
                disabled={targetBatchStudents.length === 0}
                value={batchPreviewStudent?.id}
                onChange={val => setBatchPreviewStudentId(String(val))}
                options={targetBatchStudents.map(item => ({
                  label: `${item.name} · ${item.className}`,
                  value: item.id,
                }))}
                aria-label="切换预览学生"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {!batchPreviewStudent ? (
                <div className="flex h-full items-center justify-center text-[13px] text-[#86909C]">
                  当前范围暂无可导出学生
                </div>
              ) : selectedExportIds.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[13px] text-[#86909C]">
                  请至少勾选 1 个板块
                </div>
              ) : (
                <TermReportA4Preview
                  key={batchPreviewStudent.id}
                  sections={resolvedExportSelection.filteredSections}
                  categoryOrder={config.categoryOrder}
                  categoryTitles={config.categoryTitles}
                  includeCover={resolvedExportSelection.includeCover}
                  termSubtitle={term}
                  schoolName={schoolName}
                  studentName={batchPreviewStudent.name}
                  studentGender={batchPreviewStudent.gender}
                  studentGrade={batchPreviewStudent.grade}
                  classLabel={batchPreviewStudent.className}
                  appearance={appearance}
                  backgroundStyleId={activeBackgroundStyle}
                  fiveEducationChartStyle={config.fiveEducationChartStyle}
                  reportData={buildPreviewData(batchPreviewStudent)}
                  supportsSubjectDetail={supportsSubjectDetail}
                  controlledIncludeSubjectDetail={resolvedExportSelection.includeSubjectDetail}
                  hideToolbar
                  displayWidthOverride={520}
                />
              )}
            </div>
          </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SchoolTermReportBatchPanel;
