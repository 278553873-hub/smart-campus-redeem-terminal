import React, { useEffect, useMemo, useState } from 'react';
import { Download, ZoomIn } from 'lucide-react';
import '../../mobile-app/components/student-report/studentReport.css';
import TermReportCover from '../../mobile-app/components/term-report/TermReportCover';
import FiveEducationRadarSimple from '../../mobile-app/components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../../mobile-app/components/GrowthRadianceChart';
import SubjectGradesChart from '../../mobile-app/components/SubjectGradesChart';
import SubjectRadarChart from '../../mobile-app/components/SubjectRadarChart';
import {
  ReportCategory,
  ReportSectionCard,
} from '../../mobile-app/components/student-report';
import {
  MOCK_GRADE_SUBJECT_REPORT_TEMPLATES,
  MOCK_PE_REPORT_DETAILS,
  MOCK_SUBJECTS,
  MOCK_SUBJECT_REPORT_TEMPLATES,
  MOCK_TERM_REPORT_AI_DATA,
  MOCK_TERM_REPORT_AI_DATA_FEMALE,
} from '../../mobile-app/constants';
import { FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS } from '../../mobile-app/data/firstGradeChineseTermReport';
import {
  getSchoolStudentReportContent,
  getSchoolTermReportProfile,
} from '../../mobile-app/data/schoolTermReportProfiles';
import { TERM_REPORT_PERIOD } from '../../mobile-app/domain/termReportTags';
import { parseStructuredReportHtml } from '../../mobile-app/domain/termReportStructuredContent';
import { useReportAppearance } from '../../mobile-app/hooks/useReportAppearance';
import { useTermReportTags } from '../../mobile-app/hooks/useTermReportTags';
import { termReportTagKey } from '../../mobile-app/services/termReportTagStore';
import { teacherBrandCssVariables } from '../../mobile-app/styles/teacherMobileTokens';
import { getReportBackgroundStyleAssets } from '../../mobile-app/assets/termReportBackgroundAssets';
import type { Student } from '../../mobile-app/types';
import { DEFAULT_REPORT_BACKGROUND_STYLE } from '../../shared/termReportBackgroundStyles';
import { groupTermReportModulesByCategory } from '../../shared/termReportStructure';
import {
  DEFAULT_TERM_REPORT_CATEGORY_TITLES,
  hasStoredTermReportConfig,
  readTermReportConfig,
  resolveTermReportSchoolId,
  SUBJECT_SCORES_SECTION_ID,
  subscribeTermReportConfig,
  type TermReportConfigState,
} from '../../shared/termReportConfig';
import {
  readTermReportMessages,
  resolveTermReportMessageStudentKey,
} from '../../shared/termReportMessagesStore';
import StudentReportExportSheet from '../../mobile-app/components/student-report/StudentReportExportSheet';
import type { StudentReportLongImagePayload } from '../../mobile-app/utils/studentReportLongImageExport';
import type { StudentReportA4PdfPayload } from '../../mobile-app/utils/studentReportA4PdfExport';
import MobileBottomSheet from '../../mobile-app/components/ui/MobileBottomSheet';
import { ImagePreview } from '../media/ImageGallery';
import { ParentTermReportMessageCard } from './ParentTermReportMessages';
import { ParentPageHeader, ParentPageShell } from './ParentUI';

export interface ParentTermReportChild {
  id: string;
  classId: string;
  name: string;
  gender: 'male' | 'female';
  schoolCode: string;
  school: string;
  className: string;
  studentNo: string;
  fiveScores: Record<'德' | '智' | '体' | '美' | '劳', number>;
}

interface ParentTermReportViewProps {
  child: ParentTermReportChild;
  onBack: () => void;
}

const ADMISSION_YEAR_TO_GRADE: Readonly<Record<number, string>> = {
  2026: '一年级',
  2025: '二年级',
  2024: '三年级',
  2023: '四年级',
  2022: '五年级',
  2021: '六年级',
  2020: '七年级',
  2019: '八年级',
  2018: '九年级',
};

const ACTIVITY_TONES: Array<'sky' | 'gold' | 'teal' | 'apricot'> = ['sky', 'gold', 'teal', 'apricot'];

/** 根据班级名称（如「2025级1班」「幼儿园大班」「高一2班」）推算年级，确保匹配分年级封面插画。 */
export function resolveParentChildGrade(className: string): string {
  const trimmed = (className || '').trim();
  const explicitMatch = trimmed.match(
    /(幼儿园|[小中大]班|学前班|(?:小学)?[一二三四五六七八九1-9]年级|初[一二三123]|高[一二三123])/,
  );
  if (explicitMatch) return explicitMatch[1];

  const yearMatch = trimmed.match(/(20\d{2})级/);
  if (yearMatch) {
    const year = Number(yearMatch[1]);
    if (ADMISSION_YEAR_TO_GRADE[year]) return ADMISSION_YEAR_TO_GRADE[year];
  }
  return '二年级';
}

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
  if (subject === '英语') {
    return [
      { label: '课堂表现', score: 10, fullScore: 10 },
      { label: '家庭作业', score: 8, fullScore: 10 },
      { label: '单词识记', score: 9, fullScore: 10 },
      { label: '书写作业', score: 9, fullScore: 10 },
      { label: '期末检测', score: 51, fullScore: 60 },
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

const resolveSubjectEvaluationText = (subject: string, grade: string, studentName: string) => {
  const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[grade];
  const reportContent =
    gradeTemplates?.[subject] ||
    MOCK_SUBJECT_REPORT_TEMPLATES[subject] ||
    MOCK_PE_REPORT_DETAILS;
  const paragraphs = reportContent
    .map(section => section.content.replace(/宋卓/g, studentName).trim())
    .filter(Boolean);
  if (paragraphs.length > 0) return paragraphs;
  return [
    `${studentName}本学期在${subject}学习中态度端正、基础扎实，课堂专注度高，能够按时高质量完成各项学习任务。`,
  ];
};

const resolveChildRadarDimensions = (
  child: ParentTermReportChild,
  schoolProfile: ReturnType<typeof getSchoolTermReportProfile>,
  studentContent: ReturnType<typeof getSchoolStudentReportContent>,
) => {
  const customDims = studentContent?.dimensions ?? schoolProfile?.radarDimensions;
  if (customDims && customDims.length > 0) {
    return {
      endDimensions: customDims.map(dim => ({
        label: dim.label,
        score: dim.score,
        description: dim.description,
      })),
      startDimensions: customDims.map(dim => ({
        label: dim.label,
        score: dim.startScore,
      })),
      showDescription: customDims.some(dim => Boolean(dim.description)),
    };
  }

  const endDimensions = [
    { label: '崇德', score: child.fiveScores['德'], description: '德育' },
    { label: '求知', score: child.fiveScores['智'], description: '智育' },
    { label: '向阳', score: child.fiveScores['体'], description: '体育' },
    { label: '尚美', score: child.fiveScores['美'], description: '美育' },
    { label: '躬行', score: child.fiveScores['劳'], description: '劳育' },
  ];
  const startDimensions = endDimensions.map(item => ({
    label: item.label,
    score: Math.max(55, item.score - 12),
  }));
  return { endDimensions, startDimensions, showDescription: true };
};

/** 通用版期末报告若学校尚未覆盖保存过本地配置，演示态默认展示完整板块（含高光时刻与双端留言入口） */
const resolveEffectiveParentReportConfig = (schoolId: string): TermReportConfigState => {
  const baseConfig = readTermReportConfig(schoolId, 'school');
  if (hasStoredTermReportConfig(schoolId)) {
    return baseConfig;
  }
  const schoolProfile = getSchoolTermReportProfile(schoolId);
  const hiddenSet = new Set(schoolProfile?.hiddenSections ?? []);
  return {
    ...baseConfig,
    sections: baseConfig.sections.map(section => {
      if (section.id === SUBJECT_SCORES_SECTION_ID && hiddenSet.has('subject-results')) {
        return { ...section, enabled: false };
      }
      if (section.id === 'highlightMoments') {
        return { ...section, enabled: !hiddenSet.has('highlights') };
      }
      if (section.id === 'parentMessage' || section.id === 'studentMessage') {
        return { ...section, enabled: true };
      }
      return section;
    }),
  };
};

const ParentTermReportView: React.FC<ParentTermReportViewProps> = ({ child, onBack }) => {
  const resolvedSchoolId = resolveTermReportSchoolId(child.schoolCode);
  const childGrade = useMemo(() => resolveParentChildGrade(child.className), [child.className]);

  const [reportConfig, setReportConfig] = useState<TermReportConfigState>(() =>
    resolveEffectiveParentReportConfig(resolvedSchoolId),
  );
  useEffect(() => {
    setReportConfig(resolveEffectiveParentReportConfig(resolvedSchoolId));
    return subscribeTermReportConfig(resolvedSchoolId, () => {
      setReportConfig(resolveEffectiveParentReportConfig(resolvedSchoolId));
    });
  }, [resolvedSchoolId]);

  const [activeDetailSubject, setActiveDetailSubject] = useState<string | null>(null);
  const [previewHighlightImage, setPreviewHighlightImage] = useState<string | null>(null);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);

  const reportStudent: Student = useMemo(() => ({
    id: child.id,
    studentNo: child.studentNo,
    name: child.name,
    gender: child.gender,
    grade: childGrade,
    class: child.className,
    score: Math.round(
      (child.fiveScores['德'] + child.fiveScores['智'] + child.fiveScores['体'] + child.fiveScores['美'] + child.fiveScores['劳']) / 5,
    ),
    coins: 0,
    avatar: '',
  }), [child, childGrade]);

  const schoolProfile = useMemo(() => getSchoolTermReportProfile(resolvedSchoolId), [resolvedSchoolId]);
  const studentReportContent = useMemo(
    () => getSchoolStudentReportContent(resolvedSchoolId, child.name),
    [resolvedSchoolId, child.name],
  );
  const coverAppearance = useReportAppearance(resolvedSchoolId, child.school);

  const aiMockData = child.gender === 'female' ? MOCK_TERM_REPORT_AI_DATA_FEMALE : MOCK_TERM_REPORT_AI_DATA;
  const tagKey = termReportTagKey(resolvedSchoolId, child.id, TERM_REPORT_PERIOD.id);
  const defaultTags = studentReportContent?.tags ?? aiMockData.studentTags;
  const { tags: coverTags } = useTermReportTags(tagKey, defaultTags);

  const messageStudentKey = resolveTermReportMessageStudentKey({
    schoolId: resolvedSchoolId,
    studentNo: child.studentNo,
    studentId: child.id,
  });

  const { endDimensions, startDimensions, showDescription } = useMemo(
    () => resolveChildRadarDimensions(child, schoolProfile, studentReportContent),
    [child, schoolProfile, studentReportContent],
  );

  const shortName = child.name.length > 2 ? child.name.substring(child.name.length - 2) : child.name;
  const overallHtml = useMemo(
    () => aiMockData.overallAssessment.replace(/{name}/g, shortName),
    [aiMockData.overallAssessment, shortName],
  );
  const growthAdviceHtml = studentReportContent?.growthAdvice ?? aiMockData.growthAdvice;
  const parentGuideHtml = studentReportContent?.parentActivityGuide ?? aiMockData.parentActivityGuide;

  const parsedAdvice = useMemo(() => parseStructuredReportHtml(growthAdviceHtml), [growthAdviceHtml]);
  const parsedActivities = useMemo(() => parseStructuredReportHtml(parentGuideHtml), [parentGuideHtml]);

  /** 高光时刻：无真实图片时不展示任何默认占位图 */
  const highlightMoments = useMemo(
    () => (aiMockData.highlightMoments ?? []).map(item => ({
      description: item.description || '',
      imageUrl: item.imageUrl || '',
    })),
    [aiMockData.highlightMoments],
  );

  const showDetailedSubjectReport = reportConfig.subjectDisplayMode === 'detailed_report';
  const subjectSectionEnabled = Boolean(
    reportConfig.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled,
  );

  useEffect(() => {
    if (!showDetailedSubjectReport || !subjectSectionEnabled) {
      setActiveDetailSubject(null);
    }
  }, [showDetailedSubjectReport, subjectSectionEnabled]);

  const groupedCategories = useMemo(
    () =>
      groupTermReportModulesByCategory(reportConfig.sections, reportConfig.categoryOrder)
        .map(group => ({
          ...group,
          displayTitle:
            reportConfig.categoryTitles[group.category.id]?.trim() ||
            DEFAULT_TERM_REPORT_CATEGORY_TITLES[group.category.id],
          enabledModules: group.modules.filter(item => item.enabled),
        }))
        .filter(group => group.enabledModules.length > 0),
    [reportConfig],
  );

  const activeSubjectParagraphs = useMemo(
    () => (activeDetailSubject ? resolveSubjectEvaluationText(activeDetailSubject, childGrade, child.name) : []),
    [activeDetailSubject, childGrade, child.name],
  );

  const renderSectionCard = (sectionId: string, rawTitle: string) => {
    const title = rawTitle.trim() || '未命名板块';
    switch (sectionId) {
      case 'fiveEducationRadar': {
        const useRadiance = reportConfig.fiveEducationChartStyle === 'nebula' || reportConfig.fiveEducationChartStyle === 'rays';
        if (useRadiance) {
          return (
            <React.Fragment key={sectionId}>
              <GrowthRadianceChart
                dimensions={endDimensions}
                startDimensions={startDimensions}
                studentName={child.name}
                title={title}
                armShape={reportConfig.fiveEducationChartStyle === 'rays' ? 'radial' : 'spiral'}
              />
              <ReportSectionCard title="发展雷达图">
                <FiveEducationRadarSimple
                  dimensions={endDimensions}
                  startDimensions={startDimensions}
                  showDescription={showDescription}
                />
              </ReportSectionCard>
            </React.Fragment>
          );
        }
        return (
          <ReportSectionCard key={sectionId} title={title}>
            <FiveEducationRadarSimple
              dimensions={endDimensions}
              startDimensions={startDimensions}
              showDescription={showDescription}
            />
          </ReportSectionCard>
        );
      }

      case SUBJECT_SCORES_SECTION_ID:
        return (
          <ReportSectionCard key={sectionId} title={title}>
            <SubjectGradesChart
              subjects={MOCK_SUBJECTS}
              showClickHint={showDetailedSubjectReport}
              onSubjectClick={showDetailedSubjectReport ? subject => setActiveDetailSubject(subject) : undefined}
              hideTitle
            />
          </ReportSectionCard>
        );

      case 'highlightMoments':
        return (
          <ReportSectionCard key={sectionId} title={title}>
            {highlightMoments.length === 0 ? (
              <p className="m-0 text-[13px] leading-relaxed text-[var(--tm-text-secondary,#646E7A)]">
                本学期暂未录入高光时刻记录。
              </p>
            ) : (
              <div className="tm-sr-highlight-list">
                {highlightMoments.map((item, idx) => {
                  const indexLabel = String(idx + 1).padStart(2, '0');
                  const hasImage = Boolean(item.imageUrl);
                  return (
                    <div key={`${indexLabel}-${item.description.slice(0, 12)}`} className="tm-sr-highlight-item">
                      <div className="tm-sr-highlight-item__rail" aria-hidden="true">
                        <span className="tm-sr-highlight-item__num">{indexLabel}</span>
                      </div>
                      <div className="tm-sr-highlight-item__main">
                        <p className="tm-sr-highlight-item__body">{item.description}</p>
                        {hasImage && (
                          <button
                            type="button"
                            onClick={() => setPreviewHighlightImage(item.imageUrl)}
                            aria-label={`查看大图 高光时刻 ${indexLabel}`}
                            className="tm-sr-highlight-item__media relative block w-full overflow-hidden rounded-[var(--tm-radius-control-compact,8px)] border-0 p-0 text-left active:scale-[0.99]"
                          >
                            <img
                              src={item.imageUrl}
                              alt={`高光时刻 ${indexLabel}`}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                              <ZoomIn className="h-3 w-3" aria-hidden="true" />
                              查看大图
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
          <ReportSectionCard key={sectionId} title={title}>
            {parsedAdvice.items.length > 0 ? (
              <>
                {parsedAdvice.intro && <p className="tm-sr-card-intro">{parsedAdvice.intro}</p>}
                <div className={`tm-sr-inline-list ${parsedAdvice.intro ? '' : 'tm-sr-inline-list--no-intro'}`.trim()}>
                  {parsedAdvice.items.map((item, idx) => (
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
                dangerouslySetInnerHTML={{ __html: growthAdviceHtml }}
              />
            )}
          </ReportSectionCard>
        );

      case 'parentChildActivityGuide':
        return (
          <ReportSectionCard key={sectionId} title={title}>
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
                dangerouslySetInnerHTML={{ __html: parentGuideHtml }}
              />
            )}
          </ReportSectionCard>
        );

      case 'parentMessage':
        return (
          <ParentTermReportMessageCard
            key={sectionId}
            id="section-parent-message"
            studentKey={messageStudentKey}
            period={TERM_REPORT_PERIOD.id}
            author="parent"
            title={title}
            editable
            embeddedInReport
          />
        );

      case 'studentMessage':
        return (
          <ParentTermReportMessageCard
            key={sectionId}
            id="section-student-message"
            studentKey={messageStudentKey}
            period={TERM_REPORT_PERIOD.id}
            author="student"
            title={title}
            editable
            embeddedInReport
          />
        );

      default:
        return null;
    }
  };

  const stripHtml = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const supportsSubjectDetailExport =
    reportConfig.subjectDisplayMode === 'detailed_report'
    && Boolean(reportConfig.sections.find(item => item.id === SUBJECT_SCORES_SECTION_ID)?.enabled);
  const activeBackgroundStyle = reportConfig.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
  const bgAssets = getReportBackgroundStyleAssets(activeBackgroundStyle);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <ParentPageHeader
        title="期末报告"
        backLabel="返回报告列表"
        onBack={onBack}
      />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {bgAssets.pageBgSrc && (
          <div
            aria-hidden="true"
            className="tm-sr-watercolor-backdrop"
            style={{ backgroundImage: `url(${bgAssets.pageBgSrc})` }}
          />
        )}
        <ParentPageShell className={`relative z-10 pb-24 ${bgAssets.pageBgSrc ? '!bg-transparent' : 'bg-[var(--pm-page-plain-content-bg)]'}`}>
          <div
            style={teacherBrandCssVariables as React.CSSProperties}
            data-color-theme="yellow"
            data-bg-style={activeBackgroundStyle}
            className="tm-sr-term-canvas min-h-full"
          >
            <TermReportCover
              student={reportStudent}
              classLabel={child.className}
              tags={coverTags}
              appearance={coverAppearance}
            />

            <div className="space-y-6 px-4 pb-8 pt-4">
              {groupedCategories.length === 0 ? (
                <ReportSectionCard title="提示">
                  <p className="m-0 text-[13px] text-[var(--tm-text-secondary,#646E7A)]">
                    学校暂未开启期末报告展示板块。
                  </p>
                </ReportSectionCard>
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
        </ParentPageShell>
      </div>

      {/* 底部悬浮导出栏（与教师端保持同一位置，避开微信小程序右上角胶囊） */}
      <div
        className="tm-sr-bottom-bar print:hidden"
        style={teacherBrandCssVariables as React.CSSProperties}
        data-report-bottom-bar=""
        role="region"
        aria-label="报告悬浮操作栏"
      >
        <button
          type="button"
          onClick={() => setExportSheetOpen(true)}
          aria-label="导出期末报告"
          className="tm-sr-float-pill tm-sr-float-pill--export"
        >
          <Download size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>导出</span>
        </button>
      </div>

      {/* 开启「含学科明细报告」时，点击学科方块展示该学科评价详情 */}
      <MobileBottomSheet
        open={Boolean(activeDetailSubject)}
        title={activeDetailSubject ? `${activeDetailSubject} · 学科学习` : '学科学习'}
        onClose={() => setActiveDetailSubject(null)}
      >
        {activeDetailSubject && (
          <div className="space-y-4 pb-4" style={teacherBrandCssVariables as React.CSSProperties}>
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
              role="tablist"
              aria-label="切换查看各学科报告"
            >
              {MOCK_SUBJECTS.map(item => {
                const isSelected = item.subject === activeDetailSubject;
                return (
                  <button
                    key={item.subject}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveDetailSubject(item.subject)}
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                      isSelected
                        ? 'border-[#FFCE26] bg-[#FFF5C8] text-[#4A2B04]'
                        : 'border-[var(--pm-border-subtle)] bg-[var(--pm-bg-surface)] text-[var(--pm-text-secondary)]'
                    }`}
                  >
                    {item.subject}
                  </button>
                );
              })}
            </div>

            <div className="rounded-[var(--pm-radius-card-compact)] border border-[var(--pm-border-subtle)] bg-[var(--pm-bg-surface)] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[15px] font-bold text-[var(--pm-text-primary)]">{activeDetailSubject}</span>
                <span className="rounded-full bg-[var(--pm-bg-surface-soft)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--pm-text-primary)]">
                  等级：{MOCK_SUBJECTS.find(item => item.subject === activeDetailSubject)?.grade ?? '优'}
                </span>
              </div>
              <SubjectRadarChart dimensions={resolveSubjectDimensions(activeDetailSubject)} />
            </div>

            <div className="rounded-[var(--pm-radius-card-compact)] border border-[var(--pm-border-subtle)] bg-[var(--pm-bg-surface)] p-4">
              <h4 className="m-0 mb-2 text-[14px] font-bold text-[var(--pm-text-primary)]">学科评价</h4>
              <div className="space-y-2.5 text-[13.5px] leading-[1.7] text-[var(--pm-text-secondary)]">
                {activeSubjectParagraphs.map((paragraph, index) => (
                  <p key={index} className="m-0">{paragraph}</p>
                ))}
              </div>
            </div>
          </div>
        )}
      </MobileBottomSheet>

      {previewHighlightImage && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={[previewHighlightImage]}
          initialIndex={0}
          label="高光时刻照片"
          topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
          onClose={() => setPreviewHighlightImage(null)}
        />
      )}

      <StudentReportExportSheet
        open={exportSheetOpen}
        reportTitle="期末报告"
        currentStudent={{ id: child.id, name: child.name }}
        a4PdfConfig={{
          supportsSubjectDetail: supportsSubjectDetailExport,
          subjectDetailCount: MOCK_SUBJECTS.length,
          defaultFormat: 'a4_pdf',
          buildA4Payload: (_student, { includeSubjectDetail }): StudentReportA4PdfPayload => {
            const msgEntry = readTermReportMessages(messageStudentKey, TERM_REPORT_PERIOD.id);
            return {
              reportTitle: '期末报告',
              subtitle: '2026-2027 学年第一学期',
              schoolName: child.school,
              className: child.className,
              studentName: child.name,
              studentGender: child.gender,
              studentGrade: childGrade,
              tags: coverTags,
              appearance: coverAppearance,
              backgroundStyleId: activeBackgroundStyle,
              sections: reportConfig.sections,
              categoryOrder: reportConfig.categoryOrder,
              categoryTitles: reportConfig.categoryTitles,
              includeSubjectDetail,
              subjectDetails: MOCK_SUBJECTS.map(sub => ({
                subject: sub.subject,
                grade: sub.grade,
                dimensions: resolveSubjectDimensions(sub.subject),
                evaluation: resolveSubjectEvaluationText(sub.subject, childGrade, child.name).join('\n'),
              })),
              sectionContents: {
                fiveEducationRadar: {
                  dimensions: endDimensions.map((dim, idx) => ({
                    label: dim.label,
                    score: dim.score,
                    startScore: startDimensions[idx]?.score,
                    description: dim.description,
                  })),
                },
                subjectGradeDistribution: {
                  subjectScores: MOCK_SUBJECTS.map(sub => ({ subject: sub.subject, grade: sub.grade })),
                },
                highlightMoments: {
                  highlights: highlightMoments.map(item => ({
                    description: item.description,
                    imageUrl: item.imageUrl || undefined,
                  })),
                  totalHighlightCount: highlightMoments.length,
                },
                overallEvaluation: {
                  paragraphs: [stripHtml(overallHtml)],
                },
                growthSuggestions: {
                  intro: parsedAdvice.intro,
                  structuredItems: parsedAdvice.items,
                  paragraphs: [stripHtml(growthAdviceHtml)],
                },
                parentChildActivityGuide: {
                  intro: parsedActivities.intro,
                  structuredItems: parsedActivities.items,
                  paragraphs: [stripHtml(parentGuideHtml)],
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
          },
        }}
        buildStudentPayload={(): StudentReportLongImagePayload => ({
          kind: 'term',
          reportTitle: '期末报告',
          subtitle: '2026-2027学年上学期 · 综合素质成长档案',
          schoolName: child.school,
          className: child.className,
          studentName: child.name,
          generatedDate: '2026-11-30',
          sections: [
            {
              title: '五育发展画像',
              lines: endDimensions.map(dim => `${dim.label}：${dim.score} 分`),
            },
            {
              title: '老师眼中的你',
              lines: [stripHtml(overallHtml)],
            },
            {
              title: '成长建议',
              lines: [stripHtml(growthAdviceHtml)],
            },
          ],
        })}
        onClose={() => setExportSheetOpen(false)}
      />
    </div>
  );
};

export default ParentTermReportView;
