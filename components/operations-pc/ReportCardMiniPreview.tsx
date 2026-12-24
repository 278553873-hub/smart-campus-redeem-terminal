import React from 'react';
import { ImagePlus, Mic, PencilLine } from 'lucide-react';
import {
  getCardAccentColorMeta,
  REPORT_CATEGORY_OPTIONS,
  resolveCardStyleVisual,
  type PromptSectionCategoryId,
  type ReportCardAppearance,
  type ReportCardStyleId,
  type ReportSectionContentLayout,
  type ReportSectionContentMode,
  type SubjectDetailStyleId,
} from './operationsTermReportPrompts';
import type { FiveEducationChartStyle } from '../../shared/termReportConfig';
import type { TermReportA4SlotSize } from '../../shared/termReportA4Layout';
import {
  DEFAULT_REPORT_BACKGROUND_STYLE,
  getReportBackgroundStyleMeta,
  type ReportBackgroundStyleId,
} from '../../shared/termReportBackgroundStyles';
import { getReportBackgroundStyleAssets } from '../../mobile-app/assets/termReportBackgroundAssets';
import FiveEducationRadarSimple from '../../mobile-app/components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../../mobile-app/components/GrowthRadianceChart';
import SubjectGradesChart from '../../mobile-app/components/SubjectGradesChart';
import SubjectRadarChart from '../../mobile-app/components/SubjectRadarChart';
import StarRatingRow from '../../mobile-app/components/term-report/custom-footprint/StarRatingRow';
import TermReportA4Preview from '../term-report/TermReportA4Preview';
import {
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
import '../../mobile-app/components/student-report/studentReport.css';
import '../../mobile-app/components/term-report/custom-footprint/customFootprint.css';

const SAMPLE_FIVE_EDUCATION_CURRENT = PREVIEW_FIVE_EDUCATION_DIMENSIONS.map(item => ({
  label: item.label,
  score: item.score,
  description: item.description,
}));

const SAMPLE_FIVE_EDUCATION_START = PREVIEW_FIVE_EDUCATION_DIMENSIONS.map(item => ({
  label: item.label,
  score: item.startScore,
}));

const SAMPLE_SUBJECT_GRADES = PREVIEW_SUBJECT_SCORES.map(item => ({ ...item }));

interface ReportCardMiniPreviewProps {
  sectionId?: string;
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardAppearance | ReportCardStyleId;
  contentMode?: ReportSectionContentMode;
  fixedText?: string;
  fiveEducationStyle?: FiveEducationChartStyle;
  /** 系统数据类板块的预览类型：五育画像 / 学科成绩网格 */
  systemPreviewKind?: 'fiveEducation' | 'subjectScores';
  previewLayout?: ReportSectionContentLayout;
  hideCategoryHead?: boolean;
  /** 嵌入完整报告流时去掉外层灰底预览壳，仅渲染纯净报告卡片本体，消除双重边框 */
  bare?: boolean;
  /** 开启双态预览：AI 生成类板块同时展示「无列表时」与「有列表时」两种卡片效果 */
  dualMode?: boolean;
}

const DOT_COLORS = PREVIEW_FOUR_DOT_COLORS;

const resolvePreviewProseText = (sectionId?: string): string => {
  if (sectionId === 'overallEvaluation') return PREVIEW_OVERALL_ASSESSMENT;
  if (sectionId === 'growthSuggestions') {
    return `${PREVIEW_GROWTH_SUGGESTIONS.intro}${PREVIEW_GROWTH_SUGGESTIONS.items.map(item => `${item.title}：${item.text}`).join('')}`;
  }
  if (sectionId === 'parentChildActivityGuide') {
    return `${PREVIEW_PARENT_ACTIVITY_GUIDE.intro}${PREVIEW_PARENT_ACTIVITY_GUIDE.items.map(item => `${item.title}：${item.text}`).join('')}`;
  }
  if (sectionId === 'fiveAbilitiesAnalysis') {
    return PREVIEW_FIVE_ABILITIES.map(item => `${item.label}：${item.analysis}`).join('');
  }
  if (sectionId === 'highlightMoments') {
    return PREVIEW_HIGHLIGHTS.map(item => `${item.tag}：${item.description}`).join('');
  }
  return PREVIEW_GENERIC_PROSE;
};

const resolvePreviewListItems = (sectionId?: string): ReadonlyArray<{ title: string; text: string }> => {
  if (sectionId === 'growthSuggestions') return PREVIEW_GROWTH_SUGGESTIONS.items;
  if (sectionId === 'parentChildActivityGuide') return PREVIEW_PARENT_ACTIVITY_GUIDE.items;
  if (sectionId === 'fiveAbilitiesAnalysis') {
    return PREVIEW_FIVE_ABILITIES.map(item => ({ title: item.label, text: item.analysis }));
  }
  return PREVIEW_GENERIC_LIST_ITEMS;
};

function SingleCardPreview({
  sectionId,
  title,
  category,
  cardStyle,
  contentMode = 'ai',
  fixedText,
  fiveEducationStyle = 'radar',
  systemPreviewKind = 'fiveEducation',
  previewLayout = 'numberedList',
  hideCategoryHead = false,
  bare = false,
  stateLabel,
}: {
  sectionId?: string;
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardAppearance | ReportCardStyleId;
  contentMode?: ReportSectionContentMode;
  fixedText?: string;
  fiveEducationStyle?: FiveEducationChartStyle;
  systemPreviewKind?: 'fiveEducation' | 'subjectScores';
  previewLayout: ReportSectionContentLayout;
  hideCategoryHead?: boolean;
  bare?: boolean;
  stateLabel?: string;
}) {
  const visual = resolveCardStyleVisual(cardStyle, previewLayout);
  const { cardSurface, watermark, accentColor, contentLayout, listMarkerStyle = 'gradient', firstLineIndent } = visual;
  const colorMeta = getCardAccentColorMeta(accentColor);

  const categoryLabel = (REPORT_CATEGORY_OPTIONS.find(item => item.value === category)?.label ?? '成长寄语').replace(/^\d+\s*/, '');
  const displayTitle = title.trim() || '未命名板块';

  const canvasVars = {
    '--ops-rcp-theme-primary': colorMeta.hex,
    '--ops-rcp-theme-grad-start': colorMeta.gradStart,
    '--ops-rcp-theme-grad-end': colorMeta.gradEnd,
    '--ops-rcp-theme-soft': colorMeta.softBg,
    '--ops-rcp-theme-soft-border': colorMeta.softBorder,
    '--ops-rcp-theme-strong': colorMeta.strongText,
    ...(cardSurface === 'accent' ? { '--ops-rcp-accent': colorMeta.hex } : {}),
  } as React.CSSProperties;

  const renderListMarker = (index: number) => {
    const label = String(index + 1).padStart(2, '0');
    if (listMarkerStyle === 'softTag') {
      return <span className="ops-rcp-num ops-rcp-num--soft">{label}</span>;
    }
    if (listMarkerStyle === 'underline') {
      return <span className="ops-rcp-num ops-rcp-num--underline">{label}</span>;
    }
    return <span className="ops-rcp-num ops-rcp-num--gradient">{label}</span>;
  };

  const renderBody = () => {
    if (contentMode === 'fixedText') {
      const paragraphs = (fixedText ?? '')
        .split(/\n+/)
        .map(line => line.trim())
        .filter(Boolean);
      if (paragraphs.length === 0) {
        return <p className="ops-rcp-prose ops-secondary">固定文案将原样展示在此处…</p>;
      }
      return (
        <div className="ops-rcp-fixed-paragraphs">
          {paragraphs.map((paragraph, idx) => (
            <p key={idx} className={`ops-rcp-prose${firstLineIndent ? ' ops-rcp-prose--indent' : ''}`}>
              {paragraph}
            </p>
          ))}
        </div>
      );
    }

    if (contentMode === 'userInput') {
      const emptyPrompt = sectionId === 'parentMessage'
        ? '暂未留言，支持打字、语音或上传图片记录对孩子本学期的反馈与寄语。'
        : sectionId === 'studentMessage'
          ? '暂未留言，支持打字、语音或上传图片记录这学期的收获与想法。'
          : '暂未填写，支持打字、语音或上传图片记录本学期的成长内容。';
      return (
        <div className="ops-rcp-real-msg-empty">
          <p className="ops-rcp-real-msg-prompt">{emptyPrompt}</p>
          <div className="ops-rcp-real-msg-actions" aria-hidden="true">
            <span className="ops-rcp-real-msg-pill">
              <PencilLine size={12} />
              <span>打字留言</span>
            </span>
            <span className="ops-rcp-real-msg-pill ops-rcp-real-msg-pill--primary">
              <Mic size={12} />
              <span>语音留言</span>
            </span>
            <span className="ops-rcp-real-msg-pill">
              <ImagePlus size={12} />
              <span>上传图片</span>
            </span>
          </div>
        </div>
      );
    }

    if (contentMode === 'systemData') {
      if (systemPreviewKind === 'subjectScores') {
        return (
          <div className="ops-rcp-real-subject-wrap">
            <SubjectGradesChart
              subjects={SAMPLE_SUBJECT_GRADES}
              hideTitle
              showClickHint={false}
            />
          </div>
        );
      }
      return (
        <div className="ops-rcp-real-radar-wrap">
          <FiveEducationRadarSimple
            dimensions={SAMPLE_FIVE_EDUCATION_CURRENT}
            startDimensions={SAMPLE_FIVE_EDUCATION_START}
            showDescription
          />
        </div>
      );
    }

    if (contentLayout === 'numberedList') {
      const items = resolvePreviewListItems(sectionId);
      return (
        <div className="ops-rcp-list">
          {items.map((item, idx) => (
            <div key={item.title} className="ops-rcp-list-item">
              {renderListMarker(idx)}
              <div>
                <div className="ops-rcp-item-title">{item.title}</div>
                <div className="ops-rcp-item-text">{item.text}</div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (contentLayout === 'plainList') {
      const items = resolvePreviewListItems(sectionId);
      return (
        <div className="ops-rcp-list">
          {items.map(item => (
            <div key={item.title} className="ops-rcp-list-item ops-rcp-list-item--plain">
              <div>
                <div className="ops-rcp-item-title">{item.title}</div>
                <div className="ops-rcp-item-text">{item.text}</div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (contentLayout === 'dotList' || contentLayout === 'multiColorDotList') {
      const isMulti = contentLayout === 'multiColorDotList';
      const items = resolvePreviewListItems(sectionId);
      return (
        <div className="ops-rcp-list">
          {items.map((item, idx) => (
            <div key={item.title} className="ops-rcp-list-item">
              <span
                className="ops-rcp-dot"
                style={{ background: isMulti ? DOT_COLORS[idx % DOT_COLORS.length] : colorMeta.hex }}
              />
              <div>
                <div className="ops-rcp-item-title">{item.title}</div>
                <div className="ops-rcp-item-text">{item.text}</div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (contentLayout === 'highlightMedia') {
      const showMarker = listMarkerStyle !== 'none';
      return (
        <div className="ops-rcp-list">
          {PREVIEW_HIGHLIGHTS.map((item, idx) => (
            <div key={item.tag} className="ops-rcp-list-item">
              {showMarker && renderListMarker(idx)}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ops-rcp-item-title">
                  {item.tag} <span className="ops-secondary" style={{ fontWeight: 400, fontSize: 11 }}>{item.date}</span>
                </div>
                <div className="ops-rcp-item-text">{item.description}</div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (contentLayout === 'scoreChart') {
      return (
        <div className="ops-rcp-subject-grid">
          {SAMPLE_SUBJECT_GRADES.map(({ subject, grade }) => (
            <div key={subject} className="ops-rcp-subject-cell ops-rcp-subject-cell--excellent">
              <span className="ops-rcp-subject-cell-name">{subject}</span>
              <strong className="ops-rcp-subject-cell-grade">{grade}</strong>
            </div>
          ))}
        </div>
      );
    }

    return (
      <p className="ops-rcp-prose">
        {resolvePreviewProseText(sectionId)}
      </p>
    );
  };

  return (
    <div className="ops-rcp-item-wrap">
      {stateLabel && <div className="ops-rcp-state-label">{stateLabel}</div>}
      <div
        className={`ops-rcp-canvas${bare ? ' ops-rcp-canvas--bare' : ''}`}
        style={canvasVars}
        aria-label={stateLabel ? `手机端卡片预览（${stateLabel}）` : '手机端卡片预览'}
      >
        {!hideCategoryHead && (
          <div className="ops-rcp-cat-head">
            <span className="ops-rcp-cat-bar" aria-hidden="true" />
            <span className="ops-rcp-cat-title">{categoryLabel}</span>
          </div>
        )}
        <div className={`ops-rcp-card ops-rcp-card--${cardSurface}`}>
          {watermark === 'quote' && (
            <svg className="ops-rcp-quote-mark" viewBox="0 0 40 30" fill="currentColor" aria-hidden="true">
              <path d="M16.2 13.8C16.2 21.8 11.4 27.6 3.6 29.6L1.8 25.4C6.6 23.8 9.2 20.6 9.8 16.4H3.4C1.5 16.4 0 14.9 0 13V3.4C0 1.5 1.5 0 3.4 0H12.8C14.7 0 16.2 1.5 16.2 3.4V13.8ZM39.6 13.8C39.6 21.8 34.8 27.6 27 29.6L25.2 25.4C30 23.8 32.6 20.6 33.2 16.4H26.8C24.9 16.4 23.4 14.9 23.4 13V3.4C23.4 1.5 24.9 0 26.8 0H36.2C38.1 0 39.6 1.5 39.6 3.4V13.8Z" />
            </svg>
          )}
          <div className="ops-rcp-card-head">
            <div className="ops-rcp-card-title-group">
              <span className="ops-rcp-card-title">{displayTitle}</span>
            </div>
          </div>
          <div className="ops-rcp-card-body">{renderBody()}</div>
        </div>
      </div>
    </div>
  );
}

/** 报告整体风格纯净背景预览（并排展示手机端与 A4 纸面纯净背景，不叠加文字或重复文案） */
export function ReportOverallStylePreview({
  backgroundStyle = 'watercolor_mist',
}: {
  backgroundStyle?: ReportBackgroundStyleId;
}) {
  const meta = getReportBackgroundStyleMeta(backgroundStyle);
  const assets = getReportBackgroundStyleAssets(backgroundStyle);
  const hasBg = Boolean(assets.pageBgSrc);

  return (
    <div className="ops-dual-preview-row" aria-label={`报告整体风格背景预览：${meta.label}`}>
      <div className="ops-dual-preview-col">
        <div className="ops-dual-preview-head">手机端效果</div>
        <div
          className={`ops-overall-style-stage ops-overall-style-stage--mobile${hasBg ? ' has-bg' : ''}`}
          style={hasBg ? { backgroundImage: `url(${assets.pageBgSrc})` } : undefined}
        >
          {assets.ornamentSrc && (
            <img
              src={assets.ornamentSrc}
              alt=""
              aria-hidden="true"
              className="ops-overall-style-ornament"
            />
          )}
        </div>
      </div>

      <div className="ops-dual-preview-col">
        <div className="ops-dual-preview-head">A4 打印效果</div>
        <div
          className={`ops-overall-style-stage ops-overall-style-stage--a4${hasBg ? ' has-bg' : ''}`}
          style={hasBg ? { backgroundImage: `url(${assets.pageBgSrc})` } : undefined}
        >
          {assets.ornamentSrc && (
            <img
              src={assets.ornamentSrc}
              alt=""
              aria-hidden="true"
              className="ops-overall-style-ornament"
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** 板块双端并排对比预览（基础元件库所有板块统一同屏左右对比「手机端效果」与「A4 打印效果」，与封面一致） */
export function SectionDualChannelPreview({
  sectionId,
  title,
  category,
  cardStyle,
  contentMode = 'ai',
  fixedText,
  a4SlotSize = 'half',
  backgroundStyle = DEFAULT_REPORT_BACKGROUND_STYLE,
  fiveEducationStyle = 'radar',
  systemPreviewKind = 'fiveEducation',
  previewLayout = 'numberedList',
  dualMode = true,
  compact = false,
}: {
  sectionId: string;
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardAppearance | ReportCardStyleId;
  contentMode?: ReportSectionContentMode;
  fixedText?: string;
  a4SlotSize?: TermReportA4SlotSize;
  backgroundStyle?: ReportBackgroundStyleId;
  fiveEducationStyle?: FiveEducationChartStyle;
  systemPreviewKind?: 'fiveEducation' | 'subjectScores';
  previewLayout?: ReportSectionContentLayout;
  dualMode?: boolean;
  compact?: boolean;
}) {
  const isDualAiMobile = contentMode === 'ai' && dualMode;
  const a4Width = compact ? 256 : 284;
  const resolvedSectionId = sectionId || 'customPreviewSection';
  const resolvedTitle = title.trim() || '未命名板块';
  const resolvedCategory = category === 'cover' ? 'overview' : category;
  const listMobileLayout: ReportSectionContentLayout =
    sectionId === 'highlightMoments' ? 'highlightMedia' : 'numberedList';

  // AI 生成类板块：以「手机端效果」与「A4 打印效果」为两大类并排展示，每大类内同排展示「无列表时」与「有列表时」
  if (isDualAiMobile) {
    const inlineA4Width = compact ? 172 : 204;

    return (
      <div
        className={`ops-dual-ai-row${compact ? ' is-compact' : ''}`}
        aria-label="手机端与 A4 打印双端对比预览（含无列表与有列表）"
      >
        <div className="ops-dual-ai-group ops-dual-ai-group--mobile">
          <div className="ops-dual-preview-head">手机端效果</div>
          <div className="ops-dual-ai-subpair ops-dual-ai-subpair--mobile">
            <div className="ops-dual-preview-col ops-dual-ai-subcol">
              <div className="ops-rcp-state-label">无列表时</div>
              <ReportCardMiniPreview
                sectionId={sectionId}
                title={title}
                category={category}
                cardStyle={cardStyle}
                contentMode="ai"
                fixedText={fixedText}
                fiveEducationStyle={fiveEducationStyle}
                systemPreviewKind={systemPreviewKind}
                previewLayout="prose"
                hideCategoryHead
                dualMode={false}
              />
            </div>

            <div className="ops-dual-preview-col ops-dual-ai-subcol">
              <div className="ops-rcp-state-label">有列表时</div>
              <ReportCardMiniPreview
                sectionId={sectionId}
                title={title}
                category={category}
                cardStyle={cardStyle}
                contentMode="ai"
                fixedText={fixedText}
                fiveEducationStyle={fiveEducationStyle}
                systemPreviewKind={systemPreviewKind}
                previewLayout={listMobileLayout}
                hideCategoryHead
                dualMode={false}
              />
            </div>
          </div>
        </div>

        <div className="ops-dual-ai-group ops-dual-ai-group--a4">
          <div className="ops-dual-preview-head">A4 打印效果</div>
          <div className="ops-dual-ai-subpair ops-dual-ai-subpair--a4">
            <div className="ops-dual-preview-col ops-dual-ai-subcol">
              <div className="ops-rcp-state-label">无列表时</div>
              <TermReportA4Preview
                sections={[
                  {
                    id: resolvedSectionId,
                    name: resolvedTitle,
                    category: resolvedCategory,
                    enabled: true,
                    a4SlotSize,
                    contentMode: 'ai',
                    cardStyle,
                    fixedText,
                    previewLayout: 'prose',
                  },
                ]}
                backgroundStyleId={backgroundStyle}
                fiveEducationChartStyle={fiveEducationStyle}
                onlyPageKinds={['preface', 'content']}
                maxPages={1}
                hideToolbar
                displayWidthOverride={inlineA4Width}
              />
            </div>

            <div className="ops-dual-preview-col ops-dual-ai-subcol">
              <div className="ops-rcp-state-label">有列表时</div>
              <TermReportA4Preview
                sections={[
                  {
                    id: resolvedSectionId,
                    name: resolvedTitle,
                    category: resolvedCategory,
                    enabled: true,
                    a4SlotSize,
                    contentMode: 'ai',
                    cardStyle,
                    fixedText,
                    previewLayout: 'list',
                  },
                ]}
                backgroundStyleId={backgroundStyle}
                fiveEducationChartStyle={fiveEducationStyle}
                onlyPageKinds={['preface', 'content']}
                maxPages={1}
                hideToolbar
                displayWidthOverride={inlineA4Width}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`ops-dual-channel-grid${compact ? ' is-compact' : ''}`}
      aria-label="手机端与 A4 打印双端对比预览"
    >
      <div className="ops-dual-preview-col">
        <div className="ops-dual-preview-head">手机端效果</div>
        <ReportCardMiniPreview
          sectionId={sectionId}
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode={contentMode}
          fixedText={fixedText}
          fiveEducationStyle={fiveEducationStyle}
          systemPreviewKind={systemPreviewKind}
          previewLayout={previewLayout}
          dualMode={dualMode}
        />
      </div>

      <div className="ops-dual-preview-col">
        <div className="ops-dual-preview-head">A4 打印效果</div>
        <TermReportA4Preview
          sections={[
            {
              id: resolvedSectionId,
              name: resolvedTitle,
              category: resolvedCategory,
              enabled: true,
              a4SlotSize,
              contentMode,
              cardStyle,
              fixedText,
            },
          ]}
          backgroundStyleId={backgroundStyle}
          fiveEducationChartStyle={fiveEducationStyle}
          onlyPageKinds={['preface', 'content']}
          maxPages={1}
          hideToolbar
          displayWidthOverride={a4Width}
        />
      </div>
    </div>
  );
}

/** 学科明细报告双端并排对比预览（左：手机端真实雷达图/五星；右：A4 打印真实学科明细页） */
export function SubjectDetailDualChannelPreview({
  detailStyle = 'default_score',
  includePhysicalFitness = false,
  backgroundStyle = DEFAULT_REPORT_BACKGROUND_STYLE,
}: {
  detailStyle?: SubjectDetailStyleId;
  includePhysicalFitness?: boolean;
  backgroundStyle?: ReportBackgroundStyleId;
}) {
  return (
    <div
      className="ops-dual-channel-grid"
      aria-label="学科明细报告手机端与 A4 双端对比预览"
    >
      <div className="ops-dual-preview-col">
        <div className="ops-dual-preview-head">手机端效果</div>
        <SubjectDetailMiniPreview
          detailStyle={detailStyle}
          includePhysicalFitness={includePhysicalFitness}
        />
      </div>

      <div className="ops-dual-preview-col">
        <div className="ops-dual-preview-head">A4 打印效果</div>
        <TermReportA4Preview
          sections={[
            {
              id: 'subjectGradeDistribution',
              name: '学科学习',
              category: 'overview',
              enabled: true,
            },
          ]}
          backgroundStyleId={backgroundStyle}
          supportsSubjectDetail
          defaultIncludeSubjectDetail
          subjectDetailStyle={detailStyle}
          includePhysicalFitness={includePhysicalFitness}
          onlyPageKinds={['subjectDetail']}
          maxPages={1}
          hideToolbar
          displayWidthOverride={284}
        />
      </div>
    </div>
  );
}

/** 学科明细报告真实手机端样式预览（直接复用教师手机端 SubjectRadarChart 与草堂 StarRatingRow 组件） */
export function SubjectDetailMiniPreview({
  detailStyle = 'default_score',
  includePhysicalFitness = false,
  bare = false,
}: {
  detailStyle?: SubjectDetailStyleId;
  includePhysicalFitness?: boolean;
  bare?: boolean;
}) {
  const isStars = detailStyle === 'caotang_stars';
  const subjectSample = includePhysicalFitness ? PREVIEW_SUBJECT_DETAIL_PE : PREVIEW_SUBJECT_DETAIL_CHINESE;

  return (
    <div
      className={`ops-rcp-canvas ops-rcp-detail-canvas${bare ? ' ops-rcp-canvas--bare' : ''}`}
      aria-label="学科明细报告手机端预览"
    >
      <div className="ops-rcp-card ops-rcp-card--standard">
        <div className="ops-rcp-card-head">
          <div className="ops-rcp-card-title-group">
            <span className="ops-rcp-card-title">{subjectSample.subject}</span>
            <span className="ops-rcp-detail-grade-pill">{subjectSample.grade}</span>
          </div>
        </div>

        <div className="ops-rcp-card-body">
          {isStars ? (
            <div className="ops-rcp-dim-rows">
              {subjectSample.starDimensions.map(row => (
                <div key={row.label} className="ops-rcp-dim-row">
                  <span className="ops-rcp-dim-name">
                    {row.label}
                    {row.bonus && <span className="ops-rcp-bonus-tag">家长助力 +1★</span>}
                  </span>
                  <StarRatingRow value={row.stars} max={5} size="sm" />
                </div>
              ))}
            </div>
          ) : (
            <div className="ops-rcp-real-subject-radar">
              <SubjectRadarChart dimensions={[...subjectSample.dimensions]} scale="score" />
              <div className="ops-rcp-radar-legend" aria-label="学科维度等级图例">
                <span><i style={{ color: '#16984A' }}>●</i> 优秀</span>
                <span><i style={{ color: '#145AB0' }}>●</i> 良好</span>
                <span><i style={{ color: '#9E5D00' }}>▲</i> 待提升</span>
                <span><i style={{ color: '#EE4743' }}>▼</i> 需加强</span>
              </div>
            </div>
          )}

          {includePhysicalFitness && (
            <div className="ops-rcp-fitness-box">
              <div className="ops-rcp-fitness-head">
                <strong>体质健康记录（体育学科附带）</strong>
                <span>国家标准 · 系统规则直出</span>
              </div>
              <div className="ops-rcp-fitness-grid">
                {[
                  ['BMI 指数', '16.2 kg/m²'],
                  ['肺活量', '1410 ml'],
                  ['50 米跑', '10.5 秒'],
                  ['1 分钟跳绳', '108 个'],
                  ['坐位体前屈', '12.6 cm'],
                ].map(([label, val]) => (
                  <div key={label} className="ops-rcp-fitness-item">
                    <span>{label}</span>
                    <strong>{val}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="ops-rcp-detail-eval">
            <span className="ops-rcp-detail-eval-label">学科评价</span>
            <p className="ops-rcp-prose">{subjectSample.evaluation}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 运营后台内嵌的手机端报告卡片实时预览（系统数据直出真实手机端图表组件，AI 板块双态对比） */
export default function ReportCardMiniPreview({
  sectionId,
  title,
  category,
  cardStyle,
  contentMode = 'ai',
  fixedText,
  fiveEducationStyle = 'radar',
  systemPreviewKind = 'fiveEducation',
  previewLayout = 'numberedList',
  hideCategoryHead = false,
  bare = false,
  dualMode = false,
}: ReportCardMiniPreviewProps) {
  if (contentMode === 'systemData') {
    if (systemPreviewKind === 'fiveEducation' && (fiveEducationStyle === 'nebula' || fiveEducationStyle === 'rays')) {
      const isRays = fiveEducationStyle === 'rays';
      return (
        <div
          className={`ops-rcp-real-nebula-stage report-page-container tm-sr-nebula-host${bare ? ' ops-rcp-real-nebula-stage--bare' : ''}`}
          aria-label={`五育发展画像真实手机端预览：${isRays ? '光芒图' : '星云图'}`}
        >
          <GrowthRadianceChart
            dimensions={SAMPLE_FIVE_EDUCATION_CURRENT}
            startDimensions={SAMPLE_FIVE_EDUCATION_START}
            studentName="示例学生"
            title={title.trim() || (isRays ? '太阳光谱图' : '成长星云')}
            interactive={false}
            armShape={isRays ? 'radial' : 'spiral'}
          />
        </div>
      );
    }

    return (
      <div className={bare ? undefined : 'ops-rcp-real-card-stage'}>
        <SingleCardPreview
          sectionId={sectionId}
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode="systemData"
          fiveEducationStyle={fiveEducationStyle}
          systemPreviewKind={systemPreviewKind}
          previewLayout="scoreChart"
          hideCategoryHead
          bare={bare}
        />
      </div>
    );
  }

  if (contentMode === 'fixedText') {
    return (
      <SingleCardPreview
        sectionId={sectionId}
        title={title}
        category={category}
        cardStyle={cardStyle}
        contentMode="fixedText"
        fixedText={fixedText}
        previewLayout="prose"
        hideCategoryHead
        bare={bare}
      />
    );
  }

  if (contentMode === 'userInput') {
    return (
      <SingleCardPreview
        sectionId={sectionId}
        title={title}
        category={category}
        cardStyle={cardStyle}
        contentMode="userInput"
        previewLayout="prose"
        hideCategoryHead
        bare={bare}
      />
    );
  }

  if (dualMode) {
    return (
      <div className="ops-rcp-dual-grid" aria-label="无列表与有列表双态卡片预览">
        <SingleCardPreview
          sectionId={sectionId}
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode="ai"
          previewLayout="prose"
          hideCategoryHead
          bare={bare}
          stateLabel="无列表时"
        />
        <SingleCardPreview
          sectionId={sectionId}
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode="ai"
          previewLayout="numberedList"
          hideCategoryHead
          bare={bare}
          stateLabel="有列表时"
        />
      </div>
    );
  }

  return (
    <SingleCardPreview
      sectionId={sectionId}
      title={title}
      category={category}
      cardStyle={cardStyle}
      contentMode="ai"
      previewLayout={previewLayout}
      hideCategoryHead={hideCategoryHead}
      bare={bare}
    />
  );
}
