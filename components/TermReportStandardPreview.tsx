import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import '../mobile-app/components/student-report/studentReport.css';
import TermReportCover from '../mobile-app/components/term-report/TermReportCover';
import FiveEducationRadarSimple from '../mobile-app/components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../mobile-app/components/GrowthRadianceChart';
import SubjectGradesChart from '../mobile-app/components/SubjectGradesChart';
import SubjectRadarChart from '../mobile-app/components/SubjectRadarChart';
import {
  ReportCategory,
  ReportSectionCard,
} from '../mobile-app/components/student-report';
import {
  MOCK_GRADE_SUBJECT_REPORT_TEMPLATES,
  MOCK_PE_REPORT_DETAILS,
  MOCK_SUBJECTS,
  MOCK_SUBJECT_REPORT_TEMPLATES,
  MOCK_TERM_REPORT_AI_DATA_FEMALE,
} from '../mobile-app/constants';
import { FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS } from '../mobile-app/data/firstGradeChineseTermReport';
import { parseStructuredReportHtml } from '../mobile-app/domain/termReportStructuredContent';
import { teacherBrandCssVariables } from '../mobile-app/styles/teacherMobileTokens';
import { getReportBackgroundStyleAssets } from '../mobile-app/assets/termReportBackgroundAssets';
import { useReportAppearance } from '../mobile-app/hooks/useReportAppearance';
import type { Student } from '../mobile-app/types';
import { DEFAULT_REPORT_BACKGROUND_STYLE } from '../shared/termReportBackgroundStyles';
import { groupTermReportModulesByCategory } from '../shared/termReportStructure';
import {
  DEFAULT_TERM_REPORT_CATEGORY_TITLES,
  SUBJECT_SCORES_SECTION_ID,
  type TermReportConfigEdition,
  type TermReportConfigState,
} from '../shared/termReportConfig';
import { planTermReportA4Pages } from '../shared/termReportA4Layout';
import TermReportA4Preview, { type TermReportA4RealData } from './term-report/TermReportA4Preview';

interface TermReportStandardPreviewProps {
  schoolId?: string;
  config: TermReportConfigState;
  schoolName?: string;
  edition?: TermReportConfigEdition;
  embedded?: boolean;
}

const PREVIEW_STUDENT: Student = {
  id: 'preview-student',
  name: '林小满',
  studentNo: '20250102',
  gender: 'female',
  grade: '一年级',
  class: '一年级2班',
  score: 96,
  coins: 120,
  avatar: '',
};

const PREVIEW_TAGS = ['乐于助人', '专注思考', '阳光运动'] as const;

const PREVIEW_RADAR_END = [
  { label: '德育', score: 96 },
  { label: '智育', score: 84 },
  { label: '体育', score: 66 },
  { label: '美育', score: 76 },
  { label: '劳育', score: 93 },
];

const PREVIEW_RADAR_START = [
  { label: '德育', score: 78 },
  { label: '智育', score: 72 },
  { label: '体育', score: 62 },
  { label: '美育', score: 68 },
  { label: '劳育', score: 76 },
];

const PREVIEW_RADAR_AVG = [
  { label: '德育', score: 84 },
  { label: '智育', score: 82 },
  { label: '体育', score: 80 },
  { label: '美育', score: 81 },
  { label: '劳育', score: 83 },
];

const PREVIEW_SUBJECT_LIST = MOCK_SUBJECTS.slice(0, 6);

const resolveSubjectEvaluationText = (subject: string, studentName: string) => {
  const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[PREVIEW_STUDENT.grade];
  const reportContent =
    gradeTemplates?.[subject] ||
    MOCK_SUBJECT_REPORT_TEMPLATES[subject] ||
    MOCK_PE_REPORT_DETAILS;
  const paragraphs = reportContent
    .map(section => section.content.replace(/宋卓/g, studentName).trim())
    .filter(Boolean)
    .slice(0, 3);
  if (paragraphs.length > 0) {
    return paragraphs.join('\n\n');
  }
  return `${studentName}本学期在${subject}学习中态度端正、基础扎实，课堂专注度高，能够按时高质量完成各项学习任务，并在小组探究与课堂表达中展现出良好的思维习惯。\n\n下阶段建议在巩固课内核心知识的基础上，适当拓展自主思考与生活化应用，进一步提升综合分析与迁移能力，期待新学期取得更大进步。`;
};

const ACTIVITY_TONES: Array<'sky' | 'gold' | 'teal' | 'apricot'> = ['sky', 'gold', 'teal', 'apricot'];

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
    { label: '拓展表现', score: 8, fullScore: 10 },
  ];
};

/** 期末报告实时预览：直接复用教师手机端真实期末报告组件、文案数据与视觉令牌 */
const TermReportStandardPreview: React.FC<TermReportStandardPreviewProps> = ({
  schoolId = 'school-default',
  config,
  schoolName,
  edition = 'school',
  embedded = false,
}) => {
  const [activeDetailSubject, setActiveDetailSubject] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'mobile' | 'a4'>('mobile');

  const showDetailedSubjectReport = edition !== 'personal' && config.subjectDisplayMode === 'detailed_report';
  const subjectSectionEnabled = Boolean(
    config.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  );
  const a4SummaryPlan = useMemo(
    () =>
      planTermReportA4Pages({
        sections: config.sections,
        categoryOrder: config.categoryOrder,
        categoryTitles: config.categoryTitles,
        includeSubjectDetail: false,
      }),
    [config.sections, config.categoryOrder, config.categoryTitles],
  );

  useEffect(() => {
    if (!showDetailedSubjectReport || !subjectSectionEnabled) {
      setActiveDetailSubject(null);
    }
  }, [showDetailedSubjectReport, subjectSectionEnabled]);

  const previewAppearance = useReportAppearance(schoolId, schoolName?.trim() || '');
  const activeBackgroundStyle = config.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
  const bgAssets = getReportBackgroundStyleAssets(activeBackgroundStyle);

  const shortName = PREVIEW_STUDENT.name.length > 2
    ? PREVIEW_STUDENT.name.substring(PREVIEW_STUDENT.name.length - 2)
    : PREVIEW_STUDENT.name;

  const overallHtml = useMemo(
    () => MOCK_TERM_REPORT_AI_DATA_FEMALE.overallAssessment.replace(/{name}/g, shortName),
    [shortName],
  );
  const parsedSuggestions = useMemo(
    () => parseStructuredReportHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.growthAdvice),
    [],
  );
  const parsedActivities = useMemo(
    () => parseStructuredReportHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.parentActivityGuide),
    [],
  );

  const activeSubjectEvaluation = useMemo(() => {
    if (!activeDetailSubject) return '';
    return resolveSubjectEvaluationText(activeDetailSubject, PREVIEW_STUDENT.name);
  }, [activeDetailSubject]);

  const a4RealReportData = useMemo<TermReportA4RealData>(() => ({
    tags: PREVIEW_TAGS,
    fiveEducationDimensions: PREVIEW_RADAR_END.map((dim, idx) => ({
      label: dim.label,
      score: dim.score,
      startScore: PREVIEW_RADAR_START[idx]?.score,
      classAverageScore: PREVIEW_RADAR_AVG[idx]?.score,
    })),
    subjectScores: PREVIEW_SUBJECT_LIST.map(item => ({
      subject: item.subject,
      grade: item.grade,
    })),
    highlights: [
      {
        tag: '课堂之星',
        date: '11月18日',
        description: '科学实验课上主动协助小组完成观察记录与汇报，条理清晰，赢得全班掌声。',
      },
      {
        tag: '阅读达人',
        date: '12月04日',
        description: '在班级读书分享会上声情并茂地讲述绘本故事，带动多位同学爱上阅读。',
      },
    ],
    overallAssessment: overallHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    growthSuggestions: {
      intro: parsedSuggestions.intro,
      items: parsedSuggestions.items,
      fallbackText: MOCK_TERM_REPORT_AI_DATA_FEMALE.growthAdvice.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    },
    parentChildActivityGuide: {
      intro: parsedActivities.intro,
      items: parsedActivities.items,
      fallbackText: MOCK_TERM_REPORT_AI_DATA_FEMALE.parentActivityGuide.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    },
    parentMessage: '',
    studentMessage: '',
    subjectDetails: PREVIEW_SUBJECT_LIST.map(item => ({
      subject: item.subject,
      grade: item.grade,
      dimensions: resolveSubjectDimensions(item.subject),
      evaluation: resolveSubjectEvaluationText(item.subject, PREVIEW_STUDENT.name),
    })),
  }), [overallHtml, parsedSuggestions, parsedActivities]);

  const groupedCategories = groupTermReportModulesByCategory(config.sections, config.categoryOrder)
    .map(group => ({
      ...group,
      displayTitle: config.categoryTitles[group.category.id]?.trim() || DEFAULT_TERM_REPORT_CATEGORY_TITLES[group.category.id],
      enabledModules: group.modules.filter(item => item.enabled),
    }))
    .filter(group => group.enabledModules.length > 0);

  const renderSectionCard = (sectionId: string, rawTitle: string) => {
    const title = rawTitle.trim() || '未命名卡片';
    const effectiveFiveEducationStyle = edition === 'personal' ? 'radar' : config.fiveEducationChartStyle;
    switch (sectionId) {
      case 'fiveEducationRadar':
        if (effectiveFiveEducationStyle === 'nebula' || effectiveFiveEducationStyle === 'rays') {
          return (
            <GrowthRadianceChart
              key={sectionId}
              dimensions={PREVIEW_RADAR_END}
              startDimensions={PREVIEW_RADAR_START}
              studentName={PREVIEW_STUDENT.name}
              title={title}
              armShape={effectiveFiveEducationStyle === 'rays' ? 'radial' : 'spiral'}
            />
          );
        }
        return (
          <ReportSectionCard key={sectionId} title={title} surface="standard">
            <FiveEducationRadarSimple
              dimensions={PREVIEW_RADAR_END}
              startDimensions={PREVIEW_RADAR_START}
              classAverageDimensions={PREVIEW_RADAR_AVG}
            />
          </ReportSectionCard>
        );
      case SUBJECT_SCORES_SECTION_ID:
        return (
          <ReportSectionCard key={sectionId} title={title} surface="standard">
            <SubjectGradesChart
              subjects={PREVIEW_SUBJECT_LIST}
              showClickHint={showDetailedSubjectReport}
              onSubjectClick={showDetailedSubjectReport ? subject => setActiveDetailSubject(subject) : undefined}
              hideTitle
            />
          </ReportSectionCard>
        );
      case 'highlightMoments':
        return (
          <ReportSectionCard key={sectionId} title={title} surface="standard">
            <div className="space-y-2.5">
              <div className="rounded-xl border border-[#F3E6B8] bg-[#FFFDF4] p-3.5">
                <div className="flex items-center justify-between text-xs text-[#646E7A]">
                  <span className="rounded-full bg-[#FFF2C2] px-2 py-0.5 font-semibold text-[#7A4B00]">
                    课堂之星
                  </span>
                  <span>11月18日</span>
                </div>
                <p className="m-0 mt-2 text-[13px] leading-6 text-[#262D34]">
                  科学实验课上主动协助小组完成观察记录与汇报，条理清晰，赢得全班掌声。
                </p>
              </div>
              <div className="rounded-xl border border-[#E5ECF5] bg-[#FAFCFF] p-3.5">
                <div className="flex items-center justify-between text-xs text-[#646E7A]">
                  <span className="rounded-full bg-[#E8F3FF] px-2 py-0.5 font-semibold text-[#176ED1]">
                    阅读达人
                  </span>
                  <span>12月04日</span>
                </div>
                <p className="m-0 mt-2 text-[13px] leading-6 text-[#262D34]">
                  在班级读书分享会上声情并茂地讲述绘本故事，带动多位同学爱上阅读。
                </p>
              </div>
            </div>
          </ReportSectionCard>
        );
      case 'overallEvaluation':
        return (
          <ReportSectionCard key={sectionId} title={title} surface="highlight" dataTermCard="overall">
            <div
              className="rich-text-content tm-sr-rich-prose"
              dangerouslySetInnerHTML={{ __html: overallHtml }}
            />
          </ReportSectionCard>
        );
      case 'growthSuggestions':
        return (
          <ReportSectionCard key={sectionId} title={title} surface="standard">
            {parsedSuggestions.items.length > 0 ? (
              <>
                {parsedSuggestions.intro && <p className="tm-sr-card-intro">{parsedSuggestions.intro}</p>}
                <div className={`tm-sr-inline-list ${parsedSuggestions.intro ? '' : 'tm-sr-inline-list--no-intro'}`.trim()}>
                  {parsedSuggestions.items.map((item, idx) => (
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
              <div
                className="rich-text-content tm-sr-rich-prose"
                dangerouslySetInnerHTML={{ __html: MOCK_TERM_REPORT_AI_DATA_FEMALE.growthAdvice }}
              />
            )}
          </ReportSectionCard>
        );
      case 'parentChildActivityGuide':
        return (
          <ReportSectionCard key={sectionId} title={title} surface="standard">
            {parsedActivities.items.length > 0 ? (
              <>
                {parsedActivities.intro && <p className="tm-sr-card-intro">{parsedActivities.intro}</p>}
                <div className={`tm-sr-inline-list ${parsedActivities.intro ? '' : 'tm-sr-inline-list--no-intro'}`.trim()}>
                  {parsedActivities.items.map((item, idx) => (
                    <div key={`${idx}-${item.title}`} className="tm-sr-inline-item">
                      <span
                        className="tm-sr-inline-item__dot"
                        data-tone={ACTIVITY_TONES[idx % ACTIVITY_TONES.length]}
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
              <div
                className="rich-text-content tm-sr-rich-prose"
                dangerouslySetInnerHTML={{ __html: MOCK_TERM_REPORT_AI_DATA_FEMALE.parentActivityGuide }}
              />
            )}
          </ReportSectionCard>
        );
      case 'parentMessage':
        return (
          <ReportSectionCard key={sectionId} title={title} surface="accent" accentTone="gold">
            <p className="m-0 text-xs leading-5 text-[#646E7A]">
              暂未留言，写下对孩子本学期的反馈与寄语，留作未来回顾。
            </p>
          </ReportSectionCard>
        );
      case 'studentMessage':
        return (
          <ReportSectionCard key={sectionId} title={title} surface="accent" accentTone="sky">
            <p className="m-0 text-xs leading-5 text-[#646E7A]">
              暂未留言，记录这学期的收获与当时的想法，未来再看更有意义。
            </p>
          </ReportSectionCard>
        );
      default:
        return (
          <ReportSectionCard key={sectionId} title={title} surface="standard">
            <p className="m-0 text-xs text-[#646E7A]">模块内容预览</p>
          </ReportSectionCard>
        );
    }
  };

  const previewCard = (
      <div
        style={teacherBrandCssVariables as React.CSSProperties}
        className={embedded
          ? 'relative overflow-hidden rounded-[var(--tm-radius-card)] border border-[var(--tm-border-subtle)] bg-white'
          : 'relative overflow-hidden rounded-[24px] border border-[#DCE3EE] bg-white shadow-[0_10px_28px_rgba(15,23,42,0.06)]'}
      >
        {bgAssets.pageBgSrc && (
          <div
            aria-hidden="true"
            className="tm-sr-watercolor-backdrop"
            style={{ backgroundImage: `url(${bgAssets.pageBgSrc})` }}
          />
        )}
        <div className={`relative z-10 ${embedded ? '' : 'max-h-[720px] overflow-y-auto scrollbar-hide [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'}`}>
          {/* 教师手机端真实封面 */}
          <TermReportCover
            student={PREVIEW_STUDENT}
            classLabel="一年级2班"
            tags={PREVIEW_TAGS}
            appearance={previewAppearance}
          />

          {/* 教师手机端真实正文区 */}
          <div
            data-bg-style={activeBackgroundStyle}
            className={`tm-sr-term-canvas !p-0 !px-3.5 !pb-6 !pt-4 space-y-5 ${bgAssets.pageBgSrc ? '!bg-transparent' : '!bg-[#F5F7FA]'}`}
          >
            {groupedCategories.length === 0 ? (
              <div className="rounded-2xl border border-[#E5E6EB] bg-white/90 px-4 py-10 text-center text-xs text-[#86909C]">
                暂未开启任何报告板块
              </div>
            ) : (
              groupedCategories.map(group => (
                <ReportCategory key={group.category.id} title={group.displayTitle}>
                  {group.enabledModules.map(section => renderSectionCard(section.id, section.name))}
                </ReportCategory>
              ))
            )}
            {bgAssets.ornamentSrc && groupedCategories.length > 0 && (
              <div className="tm-sr-end-ornament">
                <img src={bgAssets.ornamentSrc} alt="" aria-hidden="true" draggable={false} />
              </div>
            )}
          </div>
        </div>

        {/* 学科明细报告底部弹窗（开启「含学科明细报告」时点击学科触发） */}
        {activeDetailSubject && (
          <div
            className="absolute inset-0 z-20 flex flex-col justify-end bg-slate-900/35 backdrop-blur-[1px]"
            role="dialog"
            aria-label={`${activeDetailSubject}学科明细报告`}
            onClick={() => setActiveDetailSubject(null)}
          >
            <div
              className="flex max-h-[82%] flex-col overflow-hidden rounded-t-[20px] bg-white shadow-[0_-8px_28px_rgba(15,23,42,0.16)]"
              onClick={event => event.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#EAEFF5] px-4 py-3">
                <span className="text-[15px] font-bold text-[#262D34]">学科学习</span>
                <button
                  type="button"
                  onClick={() => setActiveDetailSubject(null)}
                  className="flex h-7 w-7 items-center justify-center rounded-full border-0 bg-[#F3F6FA] text-[#646E7A] hover:bg-[#E5E9F2]"
                  aria-label="关闭学科明细报告"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* 学科快切标签栏（参考草堂小学底部弹窗交互） */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto border-b border-[#F0F3F7] bg-[#FAFBFD] px-3.5 py-2.5 scrollbar-hide [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="tablist"
                aria-label="切换查看各学科报告"
              >
                {PREVIEW_SUBJECT_LIST.map(item => {
                  const isSelected = item.subject === activeDetailSubject;
                  return (
                    <button
                      key={item.subject}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveDetailSubject(item.subject)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'border-[#FFCE26] bg-[#FFF5C8] text-[#4A2B04]'
                          : 'border-transparent bg-white text-[#646E7A] hover:text-[#262D34]'
                      }`}
                    >
                      {item.subject}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3.5 overflow-y-auto bg-[#F7F9FB] px-4 py-4 scrollbar-hide [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="rounded-xl border border-[#EAEFF5] bg-white p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[14px] font-bold text-[#262D34]">{activeDetailSubject}</span>
                    <span className="rounded-full bg-[#F3F6FA] px-2.5 py-0.5 text-xs font-semibold text-[#262D34]">
                      等级：{PREVIEW_SUBJECT_LIST.find(item => item.subject === activeDetailSubject)?.grade ?? '优'}
                    </span>
                  </div>
                  <SubjectRadarChart dimensions={resolveSubjectDimensions(activeDetailSubject)} />
                </div>

                <div className="rounded-xl border border-[#EAEFF5] bg-white p-3.5">
                  <div className="mb-1.5 text-[13px] font-bold text-[#262D34]">学科评价</div>
                  <p className="m-0 whitespace-pre-line text-xs leading-5 text-[#4E5969]">
                    {activeSubjectEvaluation}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
  );

  if (embedded) return previewCard;

  return (
    <aside
      aria-label="预览"
      className="w-full shrink-0 xl:sticky xl:top-4 xl:w-[384px]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="m-0 text-sm font-semibold text-[#1D2129]">预览</h3>
          <span className="rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[11px] font-medium text-[#4E5969]">
            A4 约 {a4SummaryPlan.basePageCount} 页
          </span>
        </div>
        <div
          className="inline-flex items-center rounded bg-[#F2F3F5] p-0.5"
          role="radiogroup"
          aria-label="报告预览形态"
        >
          <button
            type="button"
            role="radio"
            aria-checked={previewMode === 'mobile'}
            onClick={() => setPreviewMode('mobile')}
            className={`rounded px-2.5 py-0.5 text-xs font-medium transition-colors ${
              previewMode === 'mobile'
                ? 'bg-white text-[#165DFF] shadow-sm'
                : 'text-[#4E5969] hover:text-[#1D2129]'
            }`}
          >
            手机端
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={previewMode === 'a4'}
            onClick={() => setPreviewMode('a4')}
            className={`rounded px-2.5 py-0.5 text-xs font-medium transition-colors ${
              previewMode === 'a4'
                ? 'bg-white text-[#165DFF] shadow-sm'
                : 'text-[#4E5969] hover:text-[#1D2129]'
            }`}
          >
            A4 打印版
          </button>
        </div>
      </div>

      {previewMode === 'mobile' ? (
        previewCard
      ) : (
        <div className="max-h-[760px] overflow-y-auto rounded-[20px] border border-[#E5E6EB] bg-[#F7F9FB] p-3">
          <TermReportA4Preview
            sections={config.sections}
            categoryOrder={config.categoryOrder}
            categoryTitles={config.categoryTitles}
            schoolName={schoolName?.trim() || '示范学校'}
            studentName={PREVIEW_STUDENT.name}
            studentGender={PREVIEW_STUDENT.gender}
            studentGrade={PREVIEW_STUDENT.grade}
            classLabel={PREVIEW_STUDENT.class}
            appearance={previewAppearance}
            backgroundStyleId={activeBackgroundStyle}
            fiveEducationChartStyle={edition === 'personal' ? 'radar' : config.fiveEducationChartStyle}
            reportData={a4RealReportData}
            supportsSubjectDetail={showDetailedSubjectReport && subjectSectionEnabled}
            compact
          />
        </div>
      )}
    </aside>
  );
};

export default TermReportStandardPreview;
