import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import {
  planTermReportA4Pages,
  type A4PlannedBlock,
  type A4PlannedPage,
  type A4PlanInputSection,
} from '../../shared/termReportA4Layout';
import type { FiveEducationChartStyle } from '../../shared/termReportConfig';
import {
  DEFAULT_REPORT_BACKGROUND_STYLE,
  type ReportBackgroundStyleId,
} from '../../shared/termReportBackgroundStyles';
import {
  isValidReportCardWatermarkId,
  resolveCaotangPatternFromWatermark,
  type ReportCardWatermarkId,
} from '../../shared/termReportCardPatterns';
import type { TermReportCategoryId } from '../../shared/termReportStructure';
import TermReportCover from '../../mobile-app/components/term-report/TermReportCover';
import FiveEducationRadarSimple from '../../mobile-app/components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../../mobile-app/components/GrowthRadianceChart';
import SubjectRadarChart from '../../mobile-app/components/SubjectRadarChart';
import CustomFootprintCardPattern from '../../mobile-app/components/term-report/custom-footprint/CustomFootprintCardPattern';
import StarRatingRow from '../../mobile-app/components/term-report/custom-footprint/StarRatingRow';
import { CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS } from '../../mobile-app/components/term-report/custom-footprint/caotangParentBonusSamples';
import { buildChuandaFiveForces } from '../../mobile-app/components/term-report/chuandaTermReportData';
import {
  MOCK_GRADE_SUBJECT_REPORT_TEMPLATES,
  MOCK_PE_REPORT_DETAILS,
  MOCK_SUBJECTS,
  MOCK_SUBJECT_REPORT_TEMPLATES,
  MOCK_TERM_REPORT_AI_DATA_FEMALE,
} from '../../mobile-app/constants';
import { FIRST_GRADE_CHINESE_RUBRIC_DIMENSIONS } from '../../mobile-app/data/firstGradeChineseTermReport';
import { parseStructuredReportHtml } from '../../mobile-app/domain/termReportStructuredContent';
import { DEFAULT_COVER_STYLE, type ReportAppearance } from '../../mobile-app/domain/termReportAppearance';
import { getReportBackgroundStyleAssets } from '../../mobile-app/assets/termReportBackgroundAssets';
import { teacherBrandCssVariables } from '../../mobile-app/styles/teacherMobileTokens';
import type { Student } from '../../mobile-app/types';
import {
  getPreviewAccentToken,
  PREVIEW_FIVE_ABILITIES,
  PREVIEW_FIVE_EDUCATION_DIMENSIONS,
  PREVIEW_FOUR_DOT_COLORS,
  PREVIEW_GENERIC_LIST_ITEMS,
  PREVIEW_GENERIC_PROSE,
  PREVIEW_GROWTH_SUGGESTIONS,
  PREVIEW_HIGHLIGHTS,
  PREVIEW_OVERALL_ASSESSMENT,
  PREVIEW_PARENT_ACTIVITY_GUIDE,
  PREVIEW_SUBJECT_DETAIL_CHINESE,
  PREVIEW_SUBJECT_DETAIL_PE,
  PREVIEW_SUBJECT_SCORES,
} from '../../shared/termReportPreviewSamples';
import customFootprintCoverBg from '../../mobile-app/assets/resources/term-report-covers/custom-footprint-cover-bg.jpg';
import customFootprintMascot from '../../mobile-app/assets/resources/term-report-covers/custom-footprint-mascot.png';
import '../../mobile-app/components/term-report/custom-footprint/customFootprint.css';

export interface TermReportA4PreviewSection extends A4PlanInputSection {
  cardStyle?: string | {
    decoration?: string;
    watermark?: string;
    listStyle?: string;
    accentColor?: string;
    firstLineIndent?: boolean;
  };
  fixedText?: string;
  /** 基础元件库双态预览专用：强制按「无列表时（prose）」或「有列表时（list）」渲染，与手机端逐字同步 */
  previewLayout?: 'prose' | 'list';
}

export interface TermReportA4StructuredItem {
  title: string;
  text: string;
}

export interface TermReportA4HighlightItem {
  tag?: string;
  date?: string;
  description: string;
  imageUrl?: string;
}

export interface TermReportA4SubjectDetailData {
  subject: string;
  grade: string;
  dimensions: ReadonlyArray<{ label: string; score: number; fullScore: number }>;
  evaluation: string;
}

export interface TermReportA4RadarDimension {
  label: string;
  score: number;
  startScore?: number;
  classAverageScore?: number;
  description?: string;
}

/** 与手机端 100% 同源的真实报告内容数据 */
export interface TermReportA4RealData {
  tags?: readonly string[];
  fiveEducationDimensions?: readonly TermReportA4RadarDimension[];
  subjectScores?: ReadonlyArray<{ subject: string; grade: string }>;
  highlights?: readonly TermReportA4HighlightItem[];
  overallAssessment?: string;
  growthSuggestions?: { intro?: string; items: readonly TermReportA4StructuredItem[]; fallbackText?: string };
  parentChildActivityGuide?: { intro?: string; items: readonly TermReportA4StructuredItem[]; fallbackText?: string };
  fiveAbilities?: ReadonlyArray<{ label: string; analysis: string }>;
  /** 家长留言（为空字符串或 undefined 时按未填写态渲染手写横线） */
  parentMessage?: string;
  /** 学生留言（为空字符串或 undefined 时按未填写态渲染手写横线） */
  studentMessage?: string;
  subjectDetails?: readonly TermReportA4SubjectDetailData[];
}

export interface TermReportA4PreviewProps {
  sections: readonly TermReportA4PreviewSection[];
  categoryOrder?: readonly TermReportCategoryId[] | null;
  categoryTitles?: Partial<Record<TermReportCategoryId, string>>;
  schoolName?: string;
  studentName?: string;
  studentGender?: 'male' | 'female';
  studentGrade?: string;
  classLabel?: string;
  /** 运营模版封面样式（default 标准平台封面 / caotang 草堂绘本封面） */
  coverStyleId?: 'default' | 'caotang';
  /** 报告内页背景风格（默认背景风格一：清雅水彩） */
  backgroundStyleId?: ReportBackgroundStyleId;
  /** 学校自定义封面与校徽配置（包含上传的封面图、Logo、配色主题） */
  appearance?: ReportAppearance;
  /** 五育图表样式（雷达图 / 星云图 / 光芒图） */
  fiveEducationChartStyle?: FiveEducationChartStyle;
  /** 与手机端 100% 同源的真实业务数据 */
  reportData?: TermReportA4RealData;
  /** 是否包含封面（默认 true；取消封面时，第 1 页顶部自动渲染简洁的学生姓名与班级信息栏） */
  includeCover?: boolean;
  /** 学期副标题（无封面首页右侧信息栏展示，默认 2026-2027 学年第一学期） */
  termSubtitle?: string;
  /** 是否开启了「含学科明细报告」能力 */
  supportsSubjectDetail?: boolean;
  /** 默认是否勾选包含学科明细报告 */
  defaultIncludeSubjectDetail?: boolean;
  /** 受控模式：外部统一控制是否包含学科明细报告（传入时同步隐藏内部独立复选框） */
  controlledIncludeSubjectDetail?: boolean;
  /** 学科明细报告详情样式（雷达图维度 / 草堂星级维度） */
  subjectDetailStyle?: 'default_score' | 'caotang_stars';
  /** 体育学科是否附带体质健康体测数据 */
  includePhysicalFitness?: boolean;
  /** 仅渲染指定类型的页（如 ['cover'] / ['preface', 'content'] / ['subjectDetail']，供基础元件库单板块 A4 预览） */
  onlyPageKinds?: ReadonlyArray<'cover' | 'preface' | 'content' | 'subjectDetail'>;
  /** 最多渲染前 N 页（供单板块预览聚焦展示） */
  maxPages?: number;
  /** 隐藏外层工具条（嵌入单卡或侧栏预览时更清爽） */
  hideToolbar?: boolean;
  /** 自定义单页缩放显示宽度（像素） */
  displayWidthOverride?: number;
  /** 紧凑模式（用于较窄预览容器） */
  compact?: boolean;
}

const DOT_COLORS = PREVIEW_FOUR_DOT_COLORS;

interface ResolvedA4CardAppearance {
  decoration: 'none' | 'topLine' | 'leftAccent';
  watermark: ReportCardWatermarkId;
  listStyle: 'none' | 'gradientNumber' | 'softTagNumber' | 'underlineNumber' | 'dot' | 'multiColorDot';
  accentColor: string;
  firstLineIndent: boolean;
}

const resolveA4CardAppearance = (
  raw?: TermReportA4PreviewSection['cardStyle'],
  fallbackListStyle: ResolvedA4CardAppearance['listStyle'] = 'gradientNumber',
): ResolvedA4CardAppearance => {
  if (!raw || typeof raw === 'string') {
    return {
      decoration: 'none',
      watermark: 'none',
      listStyle: fallbackListStyle,
      accentColor: 'theme',
      firstLineIndent: true,
    };
  }
  const decoration =
    raw.decoration === 'topLine' || raw.decoration === 'topLineQuote'
      ? 'topLine'
      : raw.decoration === 'leftAccent'
        ? 'leftAccent'
        : 'none';
  const watermark: ReportCardWatermarkId = isValidReportCardWatermarkId(raw.watermark)
    ? raw.watermark
    : raw.decoration === 'topLineQuote'
      ? 'quote'
      : 'none';
  const listStyle = (raw.listStyle as ResolvedA4CardAppearance['listStyle']) || fallbackListStyle;
  return {
    decoration,
    watermark,
    listStyle,
    accentColor: raw.accentColor || 'theme',
    firstLineIndent: raw.firstLineIndent !== false,
  };
};

const renderA4ListMarker = (
  index: number,
  listStyle: ResolvedA4CardAppearance['listStyle'],
  accentColor: string,
) => {
  if (listStyle === 'none') return null;
  const token = getPreviewAccentToken(accentColor);
  const label = String(index + 1).padStart(2, '0');
  if (listStyle === 'dot' || listStyle === 'multiColorDot') {
    const bg = listStyle === 'multiColorDot' ? DOT_COLORS[index % DOT_COLORS.length] : token.hex;
    return <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: bg }} />;
  }
  if (listStyle === 'softTagNumber') {
    return (
      <span
        className="mt-0.5 inline-flex h-[18px] w-[22px] shrink-0 items-center justify-center rounded text-[10px] font-bold tabular-nums"
        style={{ background: token.softBg, border: `1px solid ${token.softBorder}`, color: token.strongText }}
      >
        {label}
      </span>
    );
  }
  if (listStyle === 'underlineNumber') {
    return (
      <span
        className="mt-0.5 inline-flex shrink-0 flex-col items-center text-[11px] font-bold leading-none tabular-nums text-[#1D2129]"
      >
        <span>{label}</span>
        <span className="mt-0.5 h-[2px] w-3.5 rounded-full" style={{ background: token.hex }} />
      </span>
    );
  }
  return (
    <span
      className="mt-0.5 inline-flex shrink-0 text-[12px] font-extrabold leading-none tabular-nums"
      style={{ color: token.gradStart }}
    >
      {label}
    </span>
  );
};

const stripHtml = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const resolveDefaultSubjectDimensions = (subject: string) => {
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

const resolveDefaultSubjectEval = (subject: string, grade: string, studentName: string) => {
  const gradeTemplates = MOCK_GRADE_SUBJECT_REPORT_TEMPLATES[grade];
  const sections = gradeTemplates?.[subject] || MOCK_SUBJECT_REPORT_TEMPLATES[subject] || MOCK_PE_REPORT_DETAILS;
  const text = sections.map(s => s.content.replace(/宋卓/g, studentName).trim()).filter(Boolean).slice(0, 2).join('\n');
  return text || `${studentName}本学期在${subject}学习中态度端正、基础扎实，课堂专注度高，能够按时高质量完成各项学习任务。`;
};

/** 真实按基准 A4 尺寸（595 × 842 逻辑像素）渲染纯净画册单页，绝无工程标注文案与杂乱渐变 */
const A4BasePageCanvas: React.FC<{
  page: A4PlannedPage;
  totalPages: number;
  hidePageNumber?: boolean;
  showCoverlessHeader?: boolean;
  termSubtitle?: string;
  schoolName: string;
  student: Student;
  classLabel: string;
  coverStyleId: 'default' | 'caotang';
  backgroundStyleId: ReportBackgroundStyleId;
  appearance?: ReportAppearance;
  fiveEducationChartStyle: FiveEducationChartStyle;
  subjectDetailStyle?: 'default_score' | 'caotang_stars';
  includePhysicalFitness?: boolean;
  sectionMap: Map<string, TermReportA4PreviewSection>;
  data: Required<TermReportA4RealData>;
  subjectDetailMap: Map<string, TermReportA4SubjectDetailData>;
}> = ({
  page,
  totalPages,
  hidePageNumber = false,
  showCoverlessHeader = false,
  termSubtitle = '2026-2027 学年第一学期',
  schoolName,
  student,
  classLabel,
  coverStyleId,
  backgroundStyleId,
  appearance,
  fiveEducationChartStyle,
  subjectDetailStyle = 'default_score',
  includePhysicalFitness = false,
  sectionMap,
  data,
  subjectDetailMap,
}) => {
  const BASE_W = 595;
  const BASE_H = 842;

  if (page.kind === 'cover') {
    if (coverStyleId === 'caotang') {
      const caotangBaseW = 420;
      const caotangBaseH = Math.round((caotangBaseW * BASE_H) / BASE_W);
      const caotangScale = BASE_W / caotangBaseW;
      return (
        <div style={{ width: BASE_W, height: BASE_H }} className="relative overflow-hidden bg-white">
          <div
            style={{
              ...(teacherBrandCssVariables as React.CSSProperties),
              width: caotangBaseW,
              height: caotangBaseH,
              transform: `scale(${caotangScale})`,
              transformOrigin: 'top left',
            }}
          >
            <div className="tm-cf-report" style={{ height: caotangBaseH, minHeight: caotangBaseH }}>
              <section
                className="tm-cf-cover"
                aria-label="A4 草堂小学定制封面"
                style={{
                  backgroundImage: `url(${customFootprintCoverBg})`,
                  height: caotangBaseH,
                  minHeight: caotangBaseH,
                  paddingTop: 28,
                  paddingBottom: 24,
                }}
              >
                <header className="tm-cf-cover__heading">
                  <h1 className="tm-cf-cover__title">成长足迹</h1>
                  <svg className="tm-cf-cover__title-wave" viewBox="0 0 96 10" fill="none" aria-hidden="true">
                    <path
                      d="M4 6.5c14-5 28 3.5 44-1.5s30 3.5 44-1.5"
                      stroke="#46B87E"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.78"
                    />
                  </svg>
                  <p className="tm-cf-cover__term">2026-2027 学年上学期 · {schoolName}</p>
                </header>
                <div className="tm-cf-cover__art-stage" style={{ margin: '6px auto' }}>
                  <div className="tm-cf-cover__art-frame tm-cf-cover__art-frame--mascot" style={{ width: 204, height: 204 }}>
                    <div className="tm-cf-cover__art-halo" aria-hidden="true" />
                    <div className="tm-cf-cover__dashed-ring" aria-hidden="true" />
                    <img
                      src={customFootprintMascot}
                      alt="草堂小学吉祥物"
                      className="tm-cf-cover__art-img tm-cf-cover__art-img--mascot"
                      draggable={false}
                    />
                  </div>
                </div>
                <footer className="tm-cf-cover__colophon">
                  <div className="tm-cf-cover__colophon-divider" aria-hidden="true">
                    <span className="tm-cf-cover__colophon-line" />
                    <svg className="tm-cf-cover__footprints" viewBox="0 0 36 18" fill="none">
                      <ellipse cx="11" cy="11.5" rx="3.2" ry="4.4" transform="rotate(-14 11 11.5)" fill="#5AB47E" opacity="0.68" />
                      <ellipse cx="25" cy="9.5" rx="3.2" ry="4.4" transform="rotate(14 25 9.5)" fill="#E89E3C" opacity="0.62" />
                    </svg>
                    <span className="tm-cf-cover__colophon-line" />
                  </div>
                  <div className="tm-cf-cover__student-row">
                    <div className="tm-cf-cover__student-identity">
                      <h2 className="tm-cf-cover__student-name">{student.name}</h2>
                      <p className="tm-cf-cover__student-class">{classLabel}</p>
                    </div>
                  </div>
                </footer>
              </section>
            </div>
          </div>
        </div>
      );
    }

    // 默认 A4 封面按原生 595 × 842 纸面直接排布，完整展示标题、插画、姓名、班级与 3 个素养标签，绝不截断
    return (
      <div
        style={{
          ...(teacherBrandCssVariables as React.CSSProperties),
          width: BASE_W,
          height: BASE_H,
          display: 'flex',
          '--tm-term-cover-bg': '#FFFFFF',
          '--tm-term-cover-girl-bg': '#FFFFFF',
          '--tm-term-cover-sage-bg': '#FFFFFF',
          '--tm-term-cover-sand-bg': '#FFFFFF',
          '--tm-term-cover-wash-standard': '0.28',
          '--tm-term-cover-wash-primary-lower': '0.28',
          '--tm-term-cover-wash-primary-middle': '0.28',
          '--tm-term-cover-wash-primary-upper': '0.28',
          '--tm-term-cover-wash-middle': '0.28',
        } as React.CSSProperties}
        className="ops-a4-cover-fit relative overflow-hidden bg-white"
      >
        <TermReportCover
          student={student}
          classLabel={classLabel}
          tags={data.tags}
          appearance={appearance}
          coverStyle={appearance ? undefined : DEFAULT_COVER_STYLE}
        />
      </div>
    );
  }

  const renderRealBlockBody = (block: A4PlannedBlock) => {
    const secMeta = sectionMap.get(block.id);
    const cardApp = resolveA4CardAppearance(
      secMeta?.cardStyle,
      block.id === 'parentChildActivityGuide' ? 'multiColorDot' : 'gradientNumber',
    );

    // 1. 学科明细卡（每页最多 2 科，支持雷达图维度 / 草堂星级维度，以及体育附带体测数据，确保零截断）
    if (block.kind === 'subjectDetail' && block.subjectName) {
      const isPeSubject = block.subjectName.includes('体育');
      const sampleFallback = isPeSubject ? PREVIEW_SUBJECT_DETAIL_PE : PREVIEW_SUBJECT_DETAIL_CHINESE;
      const detail = subjectDetailMap.get(block.subjectName) ?? {
        subject: block.subjectName,
        grade: sampleFallback.grade,
        dimensions: resolveDefaultSubjectDimensions(block.subjectName),
        evaluation: sampleFallback.evaluation,
      };
      const isStarStyle = subjectDetailStyle === 'caotang_stars';
      return (
        <div className="flex flex-col gap-2 text-[13px] leading-[1.6] text-[#262D34]">
          <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-1">
            <span className="text-[12.5px] font-medium text-[#646E7A]">学期综合等级</span>
            <span className="rounded-full bg-[#FFF5C8] px-2.5 py-0.5 text-[12px] font-bold text-[#4A2B04]">
              {detail.grade}
            </span>
          </div>

          {isStarStyle ? (
            <div className={sampleFallback.starDimensions.length > 3 ? 'grid grid-cols-2 gap-1.5' : 'flex flex-col gap-1.5'}>
              {sampleFallback.starDimensions.map(dim => (
                <div
                  key={dim.label}
                  className="flex flex-col rounded-md bg-[#F7F9FB] px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="min-w-0 truncate text-[12px] font-medium text-[#262D34]">
                      {dim.label}
                    </span>
                    <StarRatingRow value={dim.stars} max={5} size="sm" />
                  </div>
                  {dim.bonus && (
                    <div className="mt-1.5 flex flex-col gap-1.5 border-t border-dashed border-[#E2E8F0] pt-1.5">
                      <span className="text-[11px] font-semibold text-[#1B6F4B]">家长助力 加1★</span>
                      <img
                        src={CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS.pe}
                        alt="家长上传照片示例"
                        className="h-28 w-full rounded object-cover border border-[#E5ECF3]"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-[144px] h-[144px] shrink-0 overflow-hidden flex items-center justify-center">
                <div style={{ transform: 'scale(0.51)', transformOrigin: 'center center', width: 280, height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <SubjectRadarChart dimensions={[...detail.dimensions.slice(0, 6)]} scale="score" />
                </div>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1">
                {detail.dimensions.slice(0, 6).map(dim => (
                  <div key={dim.label} className="flex items-center justify-between border-b border-[#F1F5F9] pb-1 text-[11.5px]">
                    <span className="truncate text-[#646E7A]">{dim.label}</span>
                    <span className="ml-1 shrink-0 font-semibold tabular-nums text-[#262D34]">{dim.score}/{dim.fullScore}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {includePhysicalFitness && isPeSubject && (
            <div className="rounded-md border border-[#DCF0E6] bg-[#F4FBF7] px-2.5 py-1.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#1B6F4B]">
                <span>体质健康记录</span>
                <span className="font-normal text-[#5E7D6E]">国家学生体质健康标准</span>
              </div>
              <div className="grid grid-cols-5 gap-1 text-[10.5px]">
                {[
                  ['BMI', '16.2'],
                  ['肺活量', '1410ml'],
                  ['50米跑', '10.5秒'],
                  ['跳绳', '108个'],
                  ['体前屈', '12.6cm'],
                ].map(([k, v]) => (
                  <div key={k} className="rounded bg-white px-1 py-0.5 text-center border border-[#E5F1EB]">
                    <div className="text-[9.5px] text-[#646E7A]">{k}</div>
                    <div className="font-semibold tabular-nums text-[#1D2129]">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isStarStyle && detail.evaluation && (
            <p className="m-0 font-normal text-[13px] leading-[1.68] text-[#3A4350] whitespace-pre-line">
              {detail.evaluation}
            </p>
          )}
        </div>
      );
    }

    // 2. 开篇导语（独立整页扉页，标题位于版心最上方，纯净散文排版，不展示学校署名与学期落款）
    if (block.id === 'openingPreface') {
      const rawText = secMeta?.fixedText?.trim()
        || '一学期的时光悄然流淌，这份期末报告记录了你在课堂、校园与生活中的每一次认真与闪光。\n\n每一次专注倾听、每一回勇敢举手、每一份善意互助，都串联成独一无二的成长足迹。愿你在新的阶段继续向阳生长，奔赴更广阔的星辰与远方！';
      const paragraphs = rawText.split(/\n+/).map(s => s.trim()).filter(Boolean);
      return (
        <div className="flex flex-1 flex-col justify-start px-5 pt-1">
          <div className="mb-7 flex flex-col items-center gap-2 text-center">
            <h4 className="m-0 text-[21px] font-bold tracking-[0.16em] text-[#262D34]">{block.title}</h4>
            <span className="h-[2.5px] w-11 rounded-full" style={{ background: getPreviewAccentToken(cardApp.accentColor).hex }} />
          </div>

          <div className="space-y-4 font-normal text-[13px] leading-[1.82] text-[#3A4350]">
            {paragraphs.map((p, idx) => (
              <p key={idx} className={`m-0 ${cardApp.firstLineIndent ? 'indent-[2em]' : ''}`}>{p}</p>
            ))}
          </div>
        </div>
      );
    }

    // 3. 五育发展画像（直接复用真实的 FiveEducationRadarSimple / GrowthRadianceChart，精准缩放确保底部标尺 100% 完整展示）
    if (block.id === 'fiveEducationRadar') {
      const endDims = data.fiveEducationDimensions.map(dim => ({
        label: dim.label,
        score: dim.score,
        description: dim.description,
      }));
      const startDims = data.fiveEducationDimensions.map(dim => ({
        label: dim.label,
        score: dim.startScore ?? Math.max(50, dim.score - 12),
      }));

      if (fiveEducationChartStyle === 'nebula' || fiveEducationChartStyle === 'rays') {
        const isThird = block.slotSize === 'third';
        const isFull = block.slotSize === 'full';
        const boxH = isThird ? 182 : isFull ? 330 : 248;
        const boxW = isThird ? 168 : isFull ? 286 : 216;
        const chartScale = isThird ? 0.44 : isFull ? 0.76 : 0.56;
        return (
          <div className="flex flex-1 items-center justify-center" style={{ minHeight: boxH }}>
            <div style={{ width: boxW, height: boxH, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ transform: `scale(${chartScale})`, transformOrigin: 'center center', width: 360, flexShrink: 0 }}>
                <GrowthRadianceChart
                  dimensions={endDims}
                  startDimensions={startDims}
                  studentName={student.name}
                  title={block.title}
                  interactive={false}
                  armShape={fiveEducationChartStyle === 'rays' ? 'radial' : 'spiral'}
                />
              </div>
            </div>
          </div>
        );
      }

      const radarWidth = block.slotSize === 'third' ? 184 : block.slotSize === 'full' ? 316 : 242;
      return (
        <div className="flex flex-1 items-center justify-center">
          <div style={{ width: radarWidth }}>
            <FiveEducationRadarSimple
              dimensions={endDims}
              startDimensions={startDims}
              showDescription
            />
          </div>
        </div>
      );
    }

    // 4. 学科成绩汇总（干净清晰的网格成绩单）
    if (block.id === 'subjectGradeDistribution') {
      const scores = data.subjectScores;
      return (
        <div className="grid grid-cols-3 gap-x-4 gap-y-2.5 pt-1 text-[13px]">
          {scores.map(item => {
            const isGood = item.grade.includes('良');
            return (
              <div
                key={item.subject}
                className="flex items-center justify-between border-b border-[#EEF2F6] pb-2"
              >
                <span className="truncate font-medium text-[#262D34]">{item.subject}</span>
                <span
                  className={`ml-2 shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                    isGood ? 'bg-[#EAF4FF] text-[#145AB0]' : 'bg-[#FFF5C8] text-[#6B3E00]'
                  }`}
                >
                  {item.grade}
                </span>
              </div>
            );
          })}
        </div>
      );
    }

    // 4.5 基础元件库 AI 板块双态对比（强制按「无列表时 prose」或「有列表时 list」渲染，与手机端 100% 同源文本与列表样式）
    if (secMeta?.previewLayout === 'prose') {
      let proseText = PREVIEW_GENERIC_PROSE;
      if (block.id === 'overallEvaluation') {
        proseText = data.overallAssessment;
      } else if (block.id === 'growthSuggestions') {
        proseText = `${data.growthSuggestions.intro ?? ''}${data.growthSuggestions.items.map(item => `${item.title}：${item.text}`).join('')}`;
      } else if (block.id === 'parentChildActivityGuide') {
        proseText = `${data.parentChildActivityGuide.intro ?? ''}${data.parentChildActivityGuide.items.map(item => `${item.title}：${item.text}`).join('')}`;
      } else if (block.id === 'fiveAbilitiesAnalysis') {
        proseText = data.fiveAbilities.map(item => `${item.label}：${item.analysis}`).join('');
      } else if (block.id === 'highlightMoments') {
        proseText = data.highlights.map(item => `${item.tag ? `${item.tag}：` : ''}${item.description}`).join('');
      }
      return (
        <div className="flex flex-col gap-2.5 font-normal text-[13px] leading-[1.68] text-[#3A4350]">
          <p className="m-0 whitespace-pre-line">{proseText}</p>
        </div>
      );
    }

    if (secMeta?.previewLayout === 'list' && (block.id === 'overallEvaluation' || (
      block.id !== 'highlightMoments'
      && block.id !== 'fiveAbilitiesAnalysis'
      && block.id !== 'growthSuggestions'
      && block.id !== 'parentChildActivityGuide'
    ))) {
      return (
        <div className="flex flex-col gap-3.5 font-normal text-[13px] leading-[1.68] text-[#3A4350]">
          {PREVIEW_GENERIC_LIST_ITEMS.map((item, idx) => (
            <div key={item.title} className="flex items-start gap-2">
              {renderA4ListMarker(idx, cardApp.listStyle, cardApp.accentColor)}
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[#3A4350]">{item.title}</div>
                <div className="mt-1 font-normal text-[13px] leading-[1.68] text-[#3A4350]">{item.text}</div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 5. 高光时刻（方案 A：左文 + 右侧自适应大图，按条数与原图长宽比完整呈现，与 PDF 导出 1:1 对齐）
    if (block.id === 'highlightMoments') {
      const hasAnyImage = data.highlights.some(item => Boolean(item.imageUrl));
      const maxItems = block.slotSize === 'full' ? (hasAnyImage ? 5 : 6) : (hasAnyImage ? 2 : 3);
      const items = data.highlights.slice(0, maxItems);
      if (items.length === 0) {
        return <p className="m-0 font-normal text-[13px] text-[#646E7A]">本学期暂未录入高光时刻记录。</p>;
      }
      const isGenerousLayout = block.slotSize === 'full' && items.length <= 3;
      const imgSizeClass = block.slotSize !== 'full'
        ? 'max-h-[112px] max-w-[140px]'
        : isGenerousLayout
          ? 'max-h-[170px] max-w-[186px]'
          : 'max-h-[124px] max-w-[148px]';
      return (
        <div className={`flex flex-col ${isGenerousLayout ? 'gap-4' : 'gap-3'}`}>
          {items.map((item, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3.5 ${idx > 0 ? `border-t border-[#EEF2F6] ${isGenerousLayout ? 'pt-4' : 'pt-3'}` : ''}`}
            >
              {renderA4ListMarker(idx, cardApp.listStyle, cardApp.accentColor)}
              <div className="min-w-0 flex-1 space-y-1">
                {(item.tag || item.date) && (
                  <div className="flex items-center gap-2 text-[12.5px]">
                    {item.tag && <span className="font-semibold text-[#3A4350]">{item.tag}</span>}
                    {item.date && <span className="text-[#86909C]">{item.date}</span>}
                  </div>
                )}
                <p className="m-0 font-normal text-[13px] leading-[1.68] text-[#3A4350]">{item.description}</p>
              </div>
              {item.imageUrl && (
                <div className="shrink-0 overflow-hidden rounded-[8px] border border-[#E5ECF3] bg-[#F8FAFC]">
                  <img
                    src={item.imageUrl}
                    alt={item.tag || `高光${idx + 1}`}
                    className={`block h-auto w-auto object-contain ${imgSizeClass}`}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    // 6. 家长留言 / 学生留言（有内容直出文字、未填展示手写横线，按档位适配行数）
    if (block.id === 'parentMessage' || block.id === 'studentMessage') {
      const isParent = block.id === 'parentMessage';
      const msgText = (isParent ? data.parentMessage : data.studentMessage).trim();
      const lineCount = block.slotSize === 'third' ? 3 : block.slotSize === 'full' ? 10 : 5;
      return (
        <div className="flex flex-1 flex-col pt-1">
          {msgText ? (
            <p className="m-0 whitespace-pre-line font-normal text-[13px] leading-[1.62] text-[#3A4350]">{msgText}</p>
          ) : (
            <div className="flex flex-1 flex-col justify-between pb-1">
              {Array.from({ length: lineCount }).map((_, idx) => (
                <div key={idx} className="h-7 border-b border-dashed border-[#D8E1EB]" />
              ))}
            </div>
          )}
        </div>
      );
    }

    // 7. 五力分析（与手机端文本与列表样式完全同步）
    if (block.id === 'fiveAbilitiesAnalysis') {
      return (
        <div className="flex flex-col gap-1.5 font-normal text-[13px] leading-[1.58] text-[#3A4350]">
          {data.fiveAbilities.map((item, idx) => (
            <div key={item.label} className="flex items-start gap-2">
              {renderA4ListMarker(idx, cardApp.listStyle, cardApp.accentColor)}
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-[#3A4350]">{item.label}：</span>
                <span className="font-normal text-[#3A4350]">{item.analysis}</span>
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 8. 老师眼中的你
    if (block.id === 'overallEvaluation') {
      return (
        <div className="flex flex-col gap-2.5 font-normal text-[13px] leading-[1.68] text-[#3A4350]">
          <p className="m-0 whitespace-pre-line">{data.overallAssessment}</p>
        </div>
      );
    }

    // 9. 成长建议 / 家校共育（导语与正文严格统一字号、字重与柔和墨灰，组间间距分明）
    if (block.id === 'growthSuggestions' || block.id === 'parentChildActivityGuide') {
      const structured = block.id === 'growthSuggestions' ? data.growthSuggestions : data.parentChildActivityGuide;
      return (
        <div className="flex flex-col gap-3.5 font-normal text-[13px] leading-[1.68] text-[#3A4350]">
          {structured.intro && <p className="m-0 font-normal text-[13px] text-[#3A4350]">{structured.intro}</p>}
          {structured.items.length > 0 ? (
            <div className="flex flex-col gap-3.5">
              {structured.items.map((item, idx) => (
                <div key={`${idx}-${item.title}`} className="flex items-start gap-2">
                  {renderA4ListMarker(idx, cardApp.listStyle, cardApp.accentColor)}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#3A4350]">{item.title}</div>
                    <div className="mt-1 font-normal text-[13px] leading-[1.68] text-[#3A4350]">{item.text}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0">{structured.fallbackText}</p>
          )}
        </div>
      );
    }

    // 10. 自定义板块（固定文案支持首行缩进两格；用户填写支持手写横线；AI 生成同步共享文案）
    if (secMeta?.contentMode === 'userInput') {
      const lineCount = block.slotSize === 'third' ? 3 : block.slotSize === 'full' ? 10 : 5;
      return (
        <div className="flex flex-1 flex-col justify-between pb-1 pt-1">
          {Array.from({ length: lineCount }).map((_, idx) => (
            <div key={idx} className="h-7 border-b border-dashed border-[#D8E1EB]" />
          ))}
        </div>
      );
    }
    if (secMeta?.contentMode === 'fixedText') {
      const rawFixed = secMeta.fixedText?.trim() || '固定文案将原样展示在此处。';
      const paragraphs = rawFixed.split(/\n+/).map(s => s.trim()).filter(Boolean);
      return (
        <div className="space-y-2 font-normal text-[13px] leading-[1.65] text-[#3A4350]">
          {paragraphs.map((p, idx) => (
            <p key={idx} className={`m-0 ${cardApp.firstLineIndent ? 'indent-[2em]' : ''}`}>{p}</p>
          ))}
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-2 font-normal text-[13px] leading-[1.6] text-[#3A4350]">
        <p className="m-0 whitespace-pre-line">{secMeta?.fixedText?.trim() || PREVIEW_GENERIC_PROSE}</p>
        <div className="flex flex-col gap-1.5">
          {PREVIEW_GENERIC_LIST_ITEMS.map((item, idx) => (
            <div key={item.title} className="flex items-start gap-2">
              {renderA4ListMarker(idx, cardApp.listStyle, cardApp.accentColor)}
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-[#3A4350]">{item.title}：</span>
                <span className="font-normal text-[#3A4350]">{item.text}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const bgAssets = getReportBackgroundStyleAssets(backgroundStyleId);
  const cleanClass = classLabel.trim();
  const cleanGrade = (student.grade ?? '').trim();
  const coverlessClassBadge =
    !cleanGrade || cleanClass.includes(cleanGrade) || cleanClass.includes('年级')
      ? cleanClass
      : `${cleanClass} · ${cleanGrade}`;
  const cleanTerm = termSubtitle.trim();
  const coverlessContextText = [
    schoolName.trim(),
    cleanTerm ? `${cleanTerm}${cleanTerm.endsWith('期末报告') ? '' : '期末报告'}` : '期末报告',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      style={{
        ...(teacherBrandCssVariables as React.CSSProperties),
        width: BASE_W,
        height: BASE_H,
        ...(bgAssets.pageBgSrc
          ? {
              backgroundImage: `url(${bgAssets.pageBgSrc})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center bottom',
            }
          : {}),
      }}
      className="relative flex flex-col overflow-hidden bg-white text-left"
    >
      {/* A4 纯净无框杂志版心：对齐教师手机端已认可的 A4 PDF，17mm 安全页边距与舒展留白节奏 */}
      <div
        className={`relative z-10 flex min-h-0 flex-1 flex-col gap-7 px-12 pb-12 ${
          showCoverlessHeader ? 'pt-8' : 'pt-11'
        }`}
      >
        {showCoverlessHeader && (
          <header className="-mb-2 flex shrink-0 items-center justify-between gap-3 border-b border-[#DEE6F0]/85 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="shrink-0 text-[18px] font-bold leading-none tracking-[-0.01em] text-[#1E252D]">
                {student.name}
              </span>
              {coverlessClassBadge && (
                <span className="inline-flex h-[20px] shrink-0 items-center rounded-full border border-[#E2E9F2] bg-[#F3F6FA] px-2.5 text-[10.5px] font-semibold leading-none text-[#3D4B5C]">
                  {coverlessClassBadge}
                </span>
              )}
            </div>
            <span className="min-w-0 truncate text-right text-[10.5px] font-medium leading-none text-[#646E7A]">
              {coverlessContextText}
            </span>
          </header>
        )}

        {page.blocks.map(block => {
          const secMeta = sectionMap.get(block.id);
          const cardApp = resolveA4CardAppearance(
            secMeta?.cardStyle,
            block.id === 'parentChildActivityGuide' ? 'multiColorDot' : 'gradientNumber',
          );
          const patternVariant = resolveCaotangPatternFromWatermark(cardApp.watermark);
          const accentToken = getPreviewAccentToken(cardApp.accentColor);
          const isOpeningPreface = block.id === 'openingPreface';
          if (isOpeningPreface) {
            return (
              <div
                key={block.id}
                style={{ flex: `${block.gridUnits} 0 0%` }}
                className={`relative flex min-h-0 flex-col${patternVariant ? ' overflow-hidden rounded-2xl p-4' : ''}`}
              >
                {patternVariant && <CustomFootprintCardPattern variant={patternVariant} />}
                <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                  {renderRealBlockBody(block)}
                </div>
              </div>
            );
          }

          return (
            <section
              key={block.id}
              style={{ flex: `${block.gridUnits} 0 0%` }}
              className={`relative flex min-h-0 flex-col${patternVariant ? ' overflow-hidden rounded-xl px-4 py-3' : ''}`}
            >
              {patternVariant && <CustomFootprintCardPattern variant={patternVariant} />}
              <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="h-[18px] w-[4px] shrink-0 rounded-full" style={{ background: accentToken.hex }} />
                  <span className="truncate text-[18px] font-bold tracking-[-0.01em] text-[#1D2129]">{block.title}</span>
                </div>
                {renderRealBlockBody(block)}
              </div>
            </section>
          );
        })}

        {/* 留白页：优雅居中放置通用清雅水彩点缀插画，避免留白太空 */}
        {page.usedGridUnits < 6 && bgAssets.ornamentSrc && (
          <div
            style={{ flex: `${6 - page.usedGridUnits} 0 0%` }}
            className="flex min-h-0 flex-col items-center justify-center px-6"
          >
            <img
              src={bgAssets.ornamentSrc}
              alt=""
              aria-hidden="true"
              className="max-h-[124px] w-[72%] object-contain opacity-90 select-none"
              draggable={false}
            />
          </div>
        )}
      </div>

      {/* 极简右下角页码（对齐教师手机端标准 A4 PDF；单板块单页局部预览时隐藏页码） */}
      {!hidePageNumber && (
        <div className="pointer-events-none absolute bottom-5 right-11 z-10 text-[10.5px] font-medium leading-none tabular-nums text-[#86909C]">
          {String(page.pageNumber).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
        </div>
      )}
    </div>
  );
};

/**
 * 期末报告 A4 出版级固定分页预览组件（运营后台模版预览 & 学校 PC 配置预览共用）：
 * 100% 同源渲染真实数据、真实配置封面图、真实五育对比雷达图（无分值）与通用清雅画册水彩底图。
 */
const TermReportA4Preview: React.FC<TermReportA4PreviewProps> = ({
  sections,
  categoryOrder,
  categoryTitles,
  schoolName = '四川大学附属实验小学分校',
  studentName = '林小满',
  studentGender = 'female',
  studentGrade = '一年级',
  classLabel = '一年级2班',
  coverStyleId = 'default',
  backgroundStyleId = DEFAULT_REPORT_BACKGROUND_STYLE,
  appearance,
  fiveEducationChartStyle = 'radar',
  reportData,
  includeCover = true,
  termSubtitle = '2026-2027 学年第一学期',
  supportsSubjectDetail = false,
  defaultIncludeSubjectDetail = false,
  controlledIncludeSubjectDetail,
  subjectDetailStyle = 'default_score',
  includePhysicalFitness = false,
  onlyPageKinds,
  maxPages,
  hideToolbar = false,
  displayWidthOverride,
  compact = false,
}) => {
  const [internalIncludeDetail, setInternalIncludeDetail] = useState(
    Boolean(supportsSubjectDetail && defaultIncludeSubjectDetail),
  );
  const includeSubjectDetail =
    typeof controlledIncludeSubjectDetail === 'boolean'
      ? controlledIncludeSubjectDetail
      : internalIncludeDetail;
  const [expandedPageIdx, setExpandedPageIdx] = useState<number | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    if (expandedPageIdx === null || typeof window === 'undefined') return;
    const syncViewport = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    syncViewport();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpandedPageIdx(null);
      }
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [expandedPageIdx]);

  const previewStudent: Student = useMemo(
    () => ({
      id: 'a4-preview-student',
      name: studentName,
      studentNo: '20260102',
      gender: studentGender,
      grade: studentGrade,
      class: classLabel,
      score: 96,
      coins: 120,
      avatar: '',
    }),
    [studentName, studentGender, studentGrade, classLabel],
  );

  const resolvedData = useMemo<Required<TermReportA4RealData>>(() => {
    const effectiveScores = reportData?.subjectScores && reportData.subjectScores.length > 0
      ? reportData.subjectScores
      : PREVIEW_SUBJECT_SCORES.map(item => ({ ...item }));

    return {
      tags: reportData?.tags && reportData.tags.length > 0
        ? reportData.tags
        : ['好奇善问', '认真专注', '乐于分享'],
      fiveEducationDimensions: reportData?.fiveEducationDimensions && reportData.fiveEducationDimensions.length > 0
        ? reportData.fiveEducationDimensions
        : PREVIEW_FIVE_EDUCATION_DIMENSIONS.map(item => ({ ...item })),
      subjectScores: effectiveScores,
      highlights: reportData?.highlights && reportData.highlights.length > 0
        ? reportData.highlights
        : PREVIEW_HIGHLIGHTS.map(item => ({ ...item })),
      overallAssessment: reportData?.overallAssessment?.trim() || PREVIEW_OVERALL_ASSESSMENT,
      growthSuggestions: reportData?.growthSuggestions ?? {
        intro: PREVIEW_GROWTH_SUGGESTIONS.intro,
        items: PREVIEW_GROWTH_SUGGESTIONS.items.map(item => ({ ...item })),
      },
      parentChildActivityGuide: reportData?.parentChildActivityGuide ?? {
        intro: PREVIEW_PARENT_ACTIVITY_GUIDE.intro,
        items: PREVIEW_PARENT_ACTIVITY_GUIDE.items.map(item => ({ ...item })),
      },
      fiveAbilities: reportData?.fiveAbilities && reportData.fiveAbilities.length > 0
        ? reportData.fiveAbilities
        : PREVIEW_FIVE_ABILITIES.map(item => ({ ...item })),
      parentMessage: reportData?.parentMessage ?? '',
      studentMessage: reportData?.studentMessage ?? '',
      subjectDetails: reportData?.subjectDetails && reportData.subjectDetails.length > 0
        ? reportData.subjectDetails
        : effectiveScores.map(item => {
            const isPe = item.subject.includes('体育');
            const sample = isPe ? PREVIEW_SUBJECT_DETAIL_PE : PREVIEW_SUBJECT_DETAIL_CHINESE;
            return {
              subject: item.subject,
              grade: item.grade,
              dimensions: isPe
                ? PREVIEW_SUBJECT_DETAIL_PE.dimensions.map(d => ({ ...d }))
                : item.subject === '语文'
                  ? PREVIEW_SUBJECT_DETAIL_CHINESE.dimensions.map(d => ({ ...d }))
                  : resolveDefaultSubjectDimensions(item.subject),
              evaluation: sample.evaluation,
            };
          }),
    };
  }, [reportData]);

  const effectiveIncludeDetail = Boolean(
    (supportsSubjectDetail && includeSubjectDetail)
    || onlyPageKinds?.includes('subjectDetail'),
  );
  const subjectDetailMap = useMemo(
    () => new Map(resolvedData.subjectDetails.map(item => [item.subject, item])),
    [resolvedData.subjectDetails],
  );
  const sectionMap = useMemo(
    () => new Map(sections.map(sec => [sec.id, sec])),
    [sections],
  );

  const plan = useMemo(() => {
    const orderedSubjects = includePhysicalFitness
      ? [
        ...resolvedData.subjectDetails.filter(item => item.subject.includes('体育')).map(item => item.subject),
        ...resolvedData.subjectDetails.filter(item => !item.subject.includes('体育')).map(item => item.subject),
      ]
      : resolvedData.subjectDetails.map(item => item.subject);
    return planTermReportA4Pages({
      sections,
      categoryOrder,
      categoryTitles,
      includeCover,
      includeSubjectDetail: effectiveIncludeDetail,
      subjectNames: orderedSubjects,
    });
  }, [sections, categoryOrder, categoryTitles, includeCover, effectiveIncludeDetail, resolvedData.subjectDetails, includePhysicalFitness]);

  const visiblePages = useMemo(() => {
    let list = onlyPageKinds && onlyPageKinds.length > 0
      ? plan.pages.filter(page => onlyPageKinds.includes(page.kind))
      : plan.pages;
    if (typeof maxPages === 'number' && maxPages > 0) {
      list = list.slice(0, maxPages);
    }
    return list;
  }, [plan.pages, onlyPageKinds, maxPages]);

  const BASE_W = 595;
  const BASE_H = 842;
  const displayWidth = displayWidthOverride ?? (compact ? 352 : 420);
  const scale = displayWidth / BASE_W;
  const displayHeight = Math.round(BASE_H * scale);
  const isSinglePartialPreview = Boolean(onlyPageKinds && onlyPageKinds.length > 0 && visiblePages.length === 1);
  // 放大审阅弹窗按视口尺寸自动等比缩放，保证整张 A4 纸一屏全量展示，无需上下滚动
  const modalScale = Math.max(
    0.45,
    Math.min((viewportSize.h - 104) / BASE_H, (viewportSize.w - 64) / BASE_W, 1.15),
  );
  const modalWidth = Math.round(BASE_W * modalScale);
  const modalHeight = Math.round(BASE_H * modalScale);

  return (
    <div className="flex flex-col gap-3">
      {/* 纸面外部工具栏（仅在配置台辅助查看页数与学科明细开关，绝不印入 A4 纸面内） */}
      {!hideToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-2 text-[12px] text-[#4E5969]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[#1D2129]">A4 共 {plan.totalPageCount} 页</span>
            {effectiveIncludeDetail && (
              <span className="text-[#86909C]">
                （主报告 {plan.basePageCount} 页 + 学科明细 {plan.subjectDetailPageCount} 页）
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {supportsSubjectDetail && typeof controlledIncludeSubjectDetail !== 'boolean' && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#1D2129] select-none">
                <input
                  type="checkbox"
                  checked={includeSubjectDetail}
                  onChange={e => setInternalIncludeDetail(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#165DFF]"
                />
                含学科明细
              </label>
            )}
            <span className="text-[11px] text-[#86909C]">点击单页可放大</span>
          </div>
        </div>
      )}

      {/* A4 画册书页预览 */}
      <div className="flex flex-wrap justify-center gap-4">
        {visiblePages.map((page, pageIdx) => (
          <div
            key={page.pageNumber}
            style={{ width: displayWidth, height: displayHeight }}
            className="group relative shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-[#DCE3EE] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition-shadow hover:shadow-[0_12px_30px_rgba(15,23,42,0.14)]"
            onClick={() => setExpandedPageIdx(pageIdx)}
            role="button"
            tabIndex={0}
            aria-label={`放大查看第 ${page.pageNumber} 页 A4 报告`}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setExpandedPageIdx(pageIdx);
              }
            }}
          >
            <div
              style={{
                width: BASE_W,
                height: BASE_H,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                pointerEvents: 'none',
              }}
            >
              <A4BasePageCanvas
                page={page}
                totalPages={plan.totalPageCount}
                hidePageNumber={isSinglePartialPreview}
                showCoverlessHeader={!plan.includeCover && page.pageNumber === 1 && !isSinglePartialPreview}
                termSubtitle={termSubtitle}
                schoolName={schoolName}
                student={previewStudent}
                classLabel={classLabel}
                coverStyleId={coverStyleId}
                backgroundStyleId={backgroundStyleId}
                appearance={appearance}
                fiveEducationChartStyle={fiveEducationChartStyle}
                subjectDetailStyle={subjectDetailStyle}
                includePhysicalFitness={includePhysicalFitness}
                sectionMap={sectionMap}
                data={resolvedData}
                subjectDetailMap={subjectDetailMap}
              />
            </div>

            <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
              <Maximize2 className="h-3 w-3" />
              放大审阅
            </span>
          </div>
        ))}
      </div>

      {/* 高清大图审阅弹窗（一屏全量等比展示整张 A4 纸，无上下滚动条） */}
      {expandedPageIdx !== null && visiblePages[expandedPageIdx] && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="A4 报告高清审阅"
          onClick={() => setExpandedPageIdx(null)}
        >
          <div
            className="relative flex flex-col items-center gap-2.5"
            onClick={e => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-4 rounded-full bg-white/95 px-4 py-1.5 text-[12px] text-[#1D2129] shadow-lg"
              style={{ width: modalWidth }}
            >
              <span className="font-semibold">
                {visiblePages.length > 1
                  ? `第 ${expandedPageIdx + 1} / ${visiblePages.length} 页`
                  : 'A4 打印全页预览'}
              </span>
              <div className="flex items-center gap-1.5">
                {visiblePages.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={expandedPageIdx === 0}
                      onClick={() => setExpandedPageIdx(i => (i !== null && i > 0 ? i - 1 : i))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E5E6EB] bg-white text-[#4E5969] disabled:opacity-40"
                      aria-label="上一页"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={expandedPageIdx >= visiblePages.length - 1}
                      onClick={() => setExpandedPageIdx(i => (i !== null && i < visiblePages.length - 1 ? i + 1 : i))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E5E6EB] bg-white text-[#4E5969] disabled:opacity-40"
                      aria-label="下一页"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setExpandedPageIdx(null)}
                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F2F3F5] text-[#4E5969] hover:bg-[#E5E6EB]"
                  aria-label="关闭高清审阅"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className="overflow-hidden rounded-lg bg-white shadow-2xl"
              style={{ width: modalWidth, height: modalHeight }}
            >
              <div
                style={{
                  width: BASE_W,
                  height: BASE_H,
                  transform: `scale(${modalScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <A4BasePageCanvas
                  page={visiblePages[expandedPageIdx]}
                  totalPages={plan.totalPageCount}
                  hidePageNumber={isSinglePartialPreview}
                  showCoverlessHeader={
                    !plan.includeCover
                    && visiblePages[expandedPageIdx].pageNumber === 1
                    && !isSinglePartialPreview
                  }
                  termSubtitle={termSubtitle}
                  schoolName={schoolName}
                  student={previewStudent}
                  classLabel={classLabel}
                  coverStyleId={coverStyleId}
                  backgroundStyleId={backgroundStyleId}
                  appearance={appearance}
                  fiveEducationChartStyle={fiveEducationChartStyle}
                  subjectDetailStyle={subjectDetailStyle}
                  includePhysicalFitness={includePhysicalFitness}
                  sectionMap={sectionMap}
                  data={resolvedData}
                  subjectDetailMap={subjectDetailMap}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TermReportA4Preview;
