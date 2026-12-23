import React, { useMemo, useState } from 'react';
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
import type { TermReportCategoryId } from '../../shared/termReportStructure';
import TermReportCover from '../../mobile-app/components/term-report/TermReportCover';
import FiveEducationRadarSimple from '../../mobile-app/components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../../mobile-app/components/GrowthRadianceChart';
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
import customFootprintCoverBg from '../../mobile-app/assets/resources/term-report-covers/custom-footprint-cover-bg.jpg';
import customFootprintMascot from '../../mobile-app/assets/resources/term-report-covers/custom-footprint-mascot.png';
import '../../mobile-app/components/term-report/custom-footprint/customFootprint.css';

export interface TermReportA4PreviewSection extends A4PlanInputSection {
  cardStyle?: string | { decoration?: string; listStyle?: string; accentColor?: string };
  fixedText?: string;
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
  /** 是否开启了「含学科明细报告」能力 */
  supportsSubjectDetail?: boolean;
  /** 默认是否勾选包含学科明细报告 */
  defaultIncludeSubjectDetail?: boolean;
  /** 紧凑模式（用于较窄预览容器） */
  compact?: boolean;
}

const DOT_COLORS = ['#3B9EF5', '#FFCE26', '#2EC2A4', '#FF9240', '#8B7CF6'] as const;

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
  schoolName: string;
  student: Student;
  classLabel: string;
  coverStyleId: 'default' | 'caotang';
  backgroundStyleId: ReportBackgroundStyleId;
  appearance?: ReportAppearance;
  fiveEducationChartStyle: FiveEducationChartStyle;
  sectionMap: Map<string, TermReportA4PreviewSection>;
  data: Required<TermReportA4RealData>;
  subjectDetailMap: Map<string, TermReportA4SubjectDetailData>;
}> = ({
  page,
  totalPages,
  schoolName,
  student,
  classLabel,
  coverStyleId,
  backgroundStyleId,
  appearance,
  fiveEducationChartStyle,
  sectionMap,
  data,
  subjectDetailMap,
}) => {
  const BASE_W = 595;
  const BASE_H = 842;

  if (page.kind === 'cover') {
    const coverBaseW = 375;
    const coverBaseH = Math.round((coverBaseW * BASE_H) / BASE_W);
    const coverScale = BASE_W / coverBaseW;
    return (
      <div style={{ width: BASE_W, height: BASE_H }} className="relative overflow-hidden bg-white">
        <div
          style={{
            ...(teacherBrandCssVariables as React.CSSProperties),
            width: coverBaseW,
            height: coverBaseH,
            transform: `scale(${coverScale})`,
            transformOrigin: 'top left',
          }}
        >
          {coverStyleId === 'caotang' ? (
            <div className="tm-cf-report" style={{ height: coverBaseH, minHeight: coverBaseH }}>
              <section
                className="tm-cf-cover"
                aria-label="A4 草堂小学定制封面"
                style={{
                  backgroundImage: `url(${customFootprintCoverBg})`,
                  height: coverBaseH,
                  minHeight: coverBaseH,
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
          ) : (
            <div
              style={{
                height: coverBaseH,
                display: 'flex',
                // A4 打印封面采用纯净亮白纸底 + 极轻柔局部水彩光晕，避免满页铺色发重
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
            >
              <TermReportCover
                student={student}
                classLabel={classLabel}
                tags={data.tags}
                appearance={appearance}
                coverStyle={appearance ? undefined : DEFAULT_COVER_STYLE}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  const renderRealBlockBody = (block: A4PlannedBlock) => {
    const secMeta = sectionMap.get(block.id);

    // 1. 学科明细卡（每页最多 2 科，纯净排版）
    if (block.kind === 'subjectDetail' && block.subjectName) {
      const detail = subjectDetailMap.get(block.subjectName) ?? {
        subject: block.subjectName,
        grade: '优',
        dimensions: resolveDefaultSubjectDimensions(block.subjectName),
        evaluation: resolveDefaultSubjectEval(block.subjectName, student.grade, student.name),
      };
      return (
        <div className="flex flex-col gap-3 text-[12px] leading-[1.68] text-[#262D34]">
          <div className="flex items-center justify-between border-b border-[#EEF2F6] pb-2">
            <span className="text-[12.5px] font-medium text-[#646E7A]">学期综合等级</span>
            <span className="rounded-full bg-[#FFF5C8] px-3 py-0.5 text-[12px] font-bold text-[#4A2B04]">
              {detail.grade}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-x-4 gap-y-2">
            {detail.dimensions.slice(0, 6).map(dim => {
              const pct = Math.max(12, Math.min(100, Math.round((dim.score / Math.max(1, dim.fullScore)) * 100)));
              return (
                <div key={dim.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-[#646E7A]">{dim.label}</span>
                    <span className="ml-1 shrink-0 font-semibold tabular-nums text-[#262D34]">{dim.score}/{dim.fullScore}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#EDF2F7]">
                    <div className="h-full rounded-full bg-[#FFCE26]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="m-0 pt-1 text-[12px] leading-[1.72] text-[#262D34] line-clamp-5 whitespace-pre-line">
            {detail.evaluation}
          </p>
        </div>
      );
    }

    // 2. 开篇导语（独立整页扉页，纯净典雅散文风）
    if (block.id === 'openingPreface') {
      const rawText = secMeta?.fixedText?.trim()
        || '一学期的时光悄然流淌，这份期末报告记录了你在课堂、校园与生活中的每一次认真与闪光。\n\n每一次专注倾听、每一回勇敢举手、每一份善意互助，都串联成独一无二的成长足迹。愿你在新的阶段继续向阳生长，奔赴更广阔的星辰与远方！';
      const paragraphs = rawText.split(/\n+/).map(s => s.trim()).filter(Boolean);
      return (
        <div className="flex flex-1 flex-col justify-center px-10 py-8">
          <div className="mb-8 flex flex-col items-center gap-2 text-center">
            <h4 className="m-0 text-[20px] font-bold tracking-[0.16em] text-[#262D34]">{block.title}</h4>
            <span className="h-[2px] w-10 rounded-full bg-[#FFCE26]" />
          </div>

          <div className="space-y-4 text-[13.5px] leading-[1.95] text-[#2D3640]">
            {paragraphs.map((p, idx) => (
              <p key={idx} className="m-0 indent-[2em]">{p}</p>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-end gap-1 text-right text-[12px] text-[#646E7A]">
            <span className="font-semibold text-[#262D34]">{schoolName}</span>
            <span>2026-2027 学年第一学期</span>
          </div>
        </div>
      );
    }

    // 3. 五育发展画像（直接复用真实的 FiveEducationRadarSimple / GrowthRadianceChart：有学期结束 vs 学期开始 vs 班级平均对比，绝不显示具体分值）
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
      const hasAvg = data.fiveEducationDimensions.some(dim => typeof dim.classAverageScore === 'number');
      const avgDims = hasAvg
        ? data.fiveEducationDimensions.map(dim => ({
            label: dim.label,
            score: dim.classAverageScore ?? 80,
          }))
        : undefined;

      if (fiveEducationChartStyle === 'nebula' || fiveEducationChartStyle === 'rays') {
        return (
          <div className="flex flex-1 items-center justify-center overflow-hidden">
            <div style={{ transform: 'scale(0.84)', transformOrigin: 'center center', width: 360 }}>
              <GrowthRadianceChart
                dimensions={endDims}
                startDimensions={startDims}
                studentName={student.name}
                title={block.title}
                armShape={fiveEducationChartStyle === 'rays' ? 'radial' : 'spiral'}
              />
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-1 items-center justify-center overflow-hidden">
          <div style={{ width: 286 }}>
            <FiveEducationRadarSimple
              dimensions={endDims}
              startDimensions={startDims}
              classAverageDimensions={avgDims}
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
        <div className="grid grid-cols-3 gap-x-4 gap-y-2.5 pt-1 text-[12.5px]">
          {scores.map(item => {
            const isGood = item.grade.includes('良');
            return (
              <div
                key={item.subject}
                className="flex items-center justify-between border-b border-[#EEF2F6] pb-2"
              >
                <span className="truncate font-medium text-[#262D34]">{item.subject}</span>
                <span
                  className={`ml-2 shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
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

    // 5. 高光时刻（纯净画报排版，紧密自然向上排布）
    if (block.id === 'highlightMoments') {
      const items = data.highlights.slice(0, block.slotSize === 'full' ? 6 : 3);
      const total = data.highlights.length;
      if (items.length === 0) {
        return <p className="m-0 text-[12px] text-[#646E7A]">本学期暂未录入高光时刻记录。</p>;
      }
      return (
        <div className="flex flex-col gap-4">
          {items.map((item, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3.5 ${idx > 0 ? 'border-t border-[#EEF2F6] pt-3.5' : ''}`}
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF5C8] text-[10.5px] font-bold text-[#6B3E00]">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                {(item.tag || item.date) && (
                  <div className="flex items-center gap-2 text-[11px]">
                    {item.tag && <span className="font-semibold text-[#262D34]">{item.tag}</span>}
                    {item.date && <span className="text-[#86909C]">{item.date}</span>}
                  </div>
                )}
                <p className="m-0 text-[12px] leading-[1.7] text-[#262D34]">{item.description}</p>
              </div>
              {item.imageUrl && (
                <div className="h-[74px] w-[100px] shrink-0 overflow-hidden rounded-lg border border-[#EAEFF5] bg-[#F7F9FB]">
                  <img src={item.imageUrl} alt={item.tag || `高光${idx + 1}`} className="h-full w-full object-cover" />
                </div>
              )}
            </div>
          ))}
          {total > items.length && (
            <div className="text-[11px] text-[#86909C]">
              本学期共记录 {total} 个高光瞬间，更多内容请于电子报告查看
            </div>
          )}
        </div>
      );
    }

    // 6. 家长留言 / 学生留言（干净清爽的书信/手写区，有内容直出文字、未填仅展示宽松手写横线，不加多余签名日期）
    if (block.id === 'parentMessage' || block.id === 'studentMessage') {
      const isParent = block.id === 'parentMessage';
      const msgText = (isParent ? data.parentMessage : data.studentMessage).trim();
      return (
        <div className="flex flex-1 flex-col pt-1">
          {msgText ? (
            <p className="m-0 whitespace-pre-line text-[12.5px] leading-[1.8] text-[#262D34]">{msgText}</p>
          ) : (
            <div className="flex flex-1 flex-col justify-between pb-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-8 border-b border-dashed border-[#D8E1EB]" />
              ))}
            </div>
          )}
        </div>
      );
    }

    // 7. 五力分析（去掉多余灰底色块，列表紧密排布、下方自然留白）
    if (block.id === 'fiveAbilitiesAnalysis') {
      return (
        <div className="flex flex-col gap-2.5 text-[12px] leading-[1.65]">
          {data.fiveAbilities.map((item, idx) => (
            <div key={item.label} className="flex items-start gap-2.5">
              <span
                className="mt-2 h-2 w-2 shrink-0 rounded-full"
                style={{ background: DOT_COLORS[idx % DOT_COLORS.length] }}
              />
              <div className="min-w-0 flex-1">
                <span className="font-bold text-[#1D2129]">{item.label}：</span>
                <span className="text-[#374151]">{item.analysis}</span>
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 8. 老师眼中的你
    if (block.id === 'overallEvaluation') {
      return (
        <div className="flex flex-col gap-2.5 text-[12.5px] leading-[1.78] text-[#262D34]">
          <p className="m-0 whitespace-pre-line">{data.overallAssessment}</p>
        </div>
      );
    }

    // 9. 成长建议 / 家校共育（去掉每条项多余底色块，列表紧密排布在上方，下方自然留白）
    if (block.id === 'growthSuggestions' || block.id === 'parentChildActivityGuide') {
      const structured = block.id === 'growthSuggestions' ? data.growthSuggestions : data.parentChildActivityGuide;
      const isGuide = block.id === 'parentChildActivityGuide';
      return (
        <div className="flex flex-col gap-2.5 text-[12px] leading-[1.68] text-[#262D34]">
          {structured.intro && <p className="m-0 text-[12px] text-[#646E7A]">{structured.intro}</p>}
          {structured.items.length > 0 ? (
            <div className="flex flex-col gap-3">
              {structured.items.map((item, idx) => (
                <div key={`${idx}-${item.title}`} className="flex items-start gap-2.5">
                  {isGuide ? (
                    <span
                      className="mt-2 h-2 w-2 shrink-0 rounded-full"
                      style={{ background: DOT_COLORS[idx % DOT_COLORS.length] }}
                    />
                  ) : (
                    <span className="mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#FFF5C8] text-[10px] font-bold text-[#6B3E00]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-[#1D2129]">{item.title}</div>
                    <div className="mt-0.5 text-[12px] leading-[1.68] text-[#374151]">{item.text}</div>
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

    // 10. 自定义板块
    return (
      <p className="m-0 whitespace-pre-line text-[12.5px] leading-[1.75] text-[#262D34]">
        {secMeta?.fixedText?.trim() || `${student.name}本学期在「${block.title}」维度表现稳健，持续在真实校园与家庭实践中稳步成长。`}
      </p>
    );
  };

  const bgAssets = getReportBackgroundStyleAssets(backgroundStyleId);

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
      {/* 极简纯净页眉（命名统一为「期末报告」） */}
      <div className="relative z-10 flex h-[44px] shrink-0 items-center justify-between border-b border-[#EEF2F6] px-11 text-[11px] text-[#86909C]">
        <span className="truncate font-medium text-[#646E7A]">{schoolName} · 期末报告</span>
        <span className="shrink-0">{student.name} · {classLabel}</span>
      </div>

      {/* A4 方案 A 纯净杂志版心：彻底去掉板块间通栏横线，以大号醒目标题 + 宽留白自然分组 */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-8 px-11 py-7">
        {page.blocks.map(block => {
          const isOpeningPreface = block.id === 'openingPreface';
          if (isOpeningPreface) {
            return (
              <div key={block.id} style={{ flex: `${block.gridUnits} 0 0%` }} className="flex min-h-0 flex-col">
                {renderRealBlockBody(block)}
              </div>
            );
          }

          const accentBarColor =
            block.id === 'parentChildActivityGuide'
              ? '#2EC2A4'
              : block.id === 'studentMessage' || block.id === 'growthSuggestions'
                ? '#3B9EF5'
                : '#FFCE26';

          return (
            <section
              key={block.id}
              style={{ flex: `${block.gridUnits} 0 0%` }}
              className="flex min-h-0 flex-col overflow-hidden"
            >
              <div className="mb-4 flex items-center gap-2.5">
                <span className="h-[18px] w-[4.5px] shrink-0 rounded-full" style={{ background: accentBarColor }} />
                <span className="truncate text-[18.5px] font-bold tracking-[-0.01em] text-[#1D2129]">{block.title}</span>
              </div>
              {renderRealBlockBody(block)}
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

      {/* 极简纯净页脚（仅页码） */}
      <div className="relative z-10 flex h-[36px] shrink-0 items-center justify-center px-11 text-[10.5px] font-medium tabular-nums text-[#86909C]">
        {String(page.pageNumber).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
      </div>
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
  supportsSubjectDetail = false,
  defaultIncludeSubjectDetail = false,
  compact = false,
}) => {
  const [includeSubjectDetail, setIncludeSubjectDetail] = useState(
    Boolean(supportsSubjectDetail && defaultIncludeSubjectDetail),
  );
  const [expandedPageIdx, setExpandedPageIdx] = useState<number | null>(null);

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
    const shortName = studentName.length > 2 ? studentName.slice(-2) : studentName;
    const defaultSuggestions = parseStructuredReportHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.growthAdvice);
    const defaultActivities = parseStructuredReportHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.parentActivityGuide);
    const defaultSubjects = MOCK_SUBJECTS.slice(0, 6).map(item => ({ subject: item.subject, grade: item.grade }));
    const effectiveScores = reportData?.subjectScores && reportData.subjectScores.length > 0
      ? reportData.subjectScores
      : defaultSubjects;

    return {
      tags: reportData?.tags && reportData.tags.length > 0
        ? reportData.tags
        : ['乐于助人', '专注思考', '阳光运动'],
      fiveEducationDimensions: reportData?.fiveEducationDimensions && reportData.fiveEducationDimensions.length > 0
        ? reportData.fiveEducationDimensions
        : [
            { label: '德育', score: 96, startScore: 78, classAverageScore: 84 },
            { label: '智育', score: 84, startScore: 72, classAverageScore: 82 },
            { label: '体育', score: 66, startScore: 62, classAverageScore: 80 },
            { label: '美育', score: 76, startScore: 68, classAverageScore: 81 },
            { label: '劳育', score: 93, startScore: 76, classAverageScore: 83 },
          ],
      subjectScores: effectiveScores,
      highlights: reportData?.highlights && reportData.highlights.length > 0
        ? reportData.highlights
        : [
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
      overallAssessment: reportData?.overallAssessment?.trim()
        || stripHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.overallAssessment.replace(/{name}/g, shortName)),
      growthSuggestions: reportData?.growthSuggestions ?? {
        intro: defaultSuggestions.intro,
        items: defaultSuggestions.items,
        fallbackText: stripHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.growthAdvice),
      },
      parentChildActivityGuide: reportData?.parentChildActivityGuide ?? {
        intro: defaultActivities.intro,
        items: defaultActivities.items,
        fallbackText: stripHtml(MOCK_TERM_REPORT_AI_DATA_FEMALE.parentActivityGuide),
      },
      fiveAbilities: reportData?.fiveAbilities && reportData.fiveAbilities.length > 0
        ? reportData.fiveAbilities
        : buildChuandaFiveForces(previewStudent).map(item => ({ label: item.label, analysis: item.analysis })),
      parentMessage: reportData?.parentMessage ?? '',
      studentMessage: reportData?.studentMessage ?? '',
      subjectDetails: reportData?.subjectDetails && reportData.subjectDetails.length > 0
        ? reportData.subjectDetails
        : effectiveScores.map(item => ({
            subject: item.subject,
            grade: item.grade,
            dimensions: resolveDefaultSubjectDimensions(item.subject),
            evaluation: resolveDefaultSubjectEval(item.subject, studentGrade, studentName),
          })),
    };
  }, [reportData, previewStudent, studentName, studentGrade]);

  const effectiveIncludeDetail = supportsSubjectDetail && includeSubjectDetail;
  const subjectDetailMap = useMemo(
    () => new Map(resolvedData.subjectDetails.map(item => [item.subject, item])),
    [resolvedData.subjectDetails],
  );
  const sectionMap = useMemo(
    () => new Map(sections.map(sec => [sec.id, sec])),
    [sections],
  );

  const plan = useMemo(
    () =>
      planTermReportA4Pages({
        sections,
        categoryOrder,
        categoryTitles,
        includeSubjectDetail: effectiveIncludeDetail,
        subjectNames: resolvedData.subjectDetails.map(item => item.subject),
      }),
    [sections, categoryOrder, categoryTitles, effectiveIncludeDetail, resolvedData.subjectDetails],
  );

  const BASE_W = 595;
  const BASE_H = 842;
  const displayWidth = compact ? 352 : 420;
  const scale = displayWidth / BASE_W;
  const displayHeight = Math.round(BASE_H * scale);

  return (
    <div className="flex flex-col gap-3">
      {/* 纸面外部工具栏（仅在配置台辅助查看页数与学科明细开关，绝不印入 A4 纸面内） */}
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
          {supportsSubjectDetail && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#1D2129] select-none">
              <input
                type="checkbox"
                checked={includeSubjectDetail}
                onChange={e => setIncludeSubjectDetail(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#165DFF]"
              />
              含学科明细
            </label>
          )}
          <span className="text-[11px] text-[#86909C]">点击单页可放大</span>
        </div>
      </div>

      {/* A4 画册书页预览 */}
      <div className="flex flex-wrap justify-center gap-4">
        {plan.pages.map((page, pageIdx) => (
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
                schoolName={schoolName}
                student={previewStudent}
                classLabel={classLabel}
                coverStyleId={coverStyleId}
                backgroundStyleId={backgroundStyleId}
                appearance={appearance}
                fiveEducationChartStyle={fiveEducationChartStyle}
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

      {/* 高清大图审阅弹窗 */}
      {expandedPageIdx !== null && plan.pages[expandedPageIdx] && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="A4 报告高清审阅"
          onClick={() => setExpandedPageIdx(null)}
        >
          <div
            className="relative flex max-h-[94vh] flex-col items-center gap-3"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex w-full items-center justify-between gap-4 rounded-full bg-white/95 px-4 py-1.5 text-[12px] text-[#1D2129] shadow-lg">
              <span className="font-semibold">
                第 {expandedPageIdx + 1} / {plan.totalPageCount} 页
              </span>
              <div className="flex items-center gap-1.5">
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
                  disabled={expandedPageIdx >= plan.pages.length - 1}
                  onClick={() => setExpandedPageIdx(i => (i !== null && i < plan.pages.length - 1 ? i + 1 : i))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E5E6EB] bg-white text-[#4E5969] disabled:opacity-40"
                  aria-label="下一页"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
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

            <div className="overflow-auto rounded-lg shadow-2xl" style={{ maxHeight: 'calc(94vh - 54px)' }}>
              <A4BasePageCanvas
                page={plan.pages[expandedPageIdx]}
                totalPages={plan.totalPageCount}
                schoolName={schoolName}
                student={previewStudent}
                classLabel={classLabel}
                coverStyleId={coverStyleId}
                backgroundStyleId={backgroundStyleId}
                appearance={appearance}
                fiveEducationChartStyle={fiveEducationChartStyle}
                sectionMap={sectionMap}
                data={resolvedData}
                subjectDetailMap={subjectDetailMap}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TermReportA4Preview;
