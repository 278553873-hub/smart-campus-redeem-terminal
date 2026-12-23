import React from 'react';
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
import {
  getReportBackgroundStyleMeta,
  type ReportBackgroundStyleId,
} from '../../shared/termReportBackgroundStyles';
import { getReportBackgroundStyleAssets } from '../../mobile-app/assets/termReportBackgroundAssets';
import FiveEducationRadarSimple from '../../mobile-app/components/FiveEducationRadarSimple';
import GrowthRadianceChart from '../../mobile-app/components/GrowthRadianceChart';
import SubjectGradesChart from '../../mobile-app/components/SubjectGradesChart';
import SubjectRadarChart from '../../mobile-app/components/SubjectRadarChart';
import StarRatingRow from '../../mobile-app/components/term-report/custom-footprint/StarRatingRow';
import '../../mobile-app/components/student-report/studentReport.css';
import '../../mobile-app/components/term-report/custom-footprint/customFootprint.css';

const SAMPLE_FIVE_EDUCATION_CURRENT = [
  { label: '德行合一', score: 90, description: '德育' },
  { label: '勤学乐创', score: 92, description: '智育' },
  { label: '健体润心', score: 86, description: '体育' },
  { label: '诗情雅趣', score: 94, description: '美育' },
  { label: '博观笃行', score: 88, description: '劳育' },
];

const SAMPLE_FIVE_EDUCATION_START = [
  { label: '德行合一', score: 76 },
  { label: '勤学乐创', score: 80 },
  { label: '健体润心', score: 74 },
  { label: '诗情雅趣', score: 82 },
  { label: '博观笃行', score: 75 },
];

const SAMPLE_SUBJECT_GRADES = [
  { subject: '语文', grade: '优' },
  { subject: '数学', grade: '优' },
  { subject: '英语', grade: '良' },
  { subject: '科学', grade: '优' },
  { subject: '音乐', grade: '优' },
  { subject: '体育与健康', grade: '优' },
];

const SAMPLE_CHINESE_RADAR_DIMS = [
  { label: '认字写字', score: 4, fullScore: 4 },
  { label: '背诵默写', score: 6, fullScore: 6 },
  { label: '课外阅读', score: 4, fullScore: 6 },
  { label: '口语交际', score: 4, fullScore: 4 },
  { label: '习作表达', score: 6.5, fullScore: 10 },
  { label: '期末检测', score: 52.5, fullScore: 70 },
];

const SAMPLE_PE_RADAR_DIMS = [
  { label: '课堂表现', score: 9, fullScore: 10 },
  { label: '运动技能', score: 18, fullScore: 20 },
  { label: '体能测试', score: 26, fullScore: 30 },
  { label: '团队协作', score: 9, fullScore: 10 },
];

interface ReportCardMiniPreviewProps {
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
  /** 开启双态预览：AI 生成类板块同时展示「无列表时」与「有列表时」两种卡片效果 */
  dualMode?: boolean;
}

const DOT_COLORS = ['#2486E8', '#FFCE26', '#189E85', '#EB7216'];

function SingleCardPreview({
  title,
  category,
  cardStyle,
  contentMode = 'ai',
  fixedText,
  fiveEducationStyle = 'radar',
  systemPreviewKind = 'fiveEducation',
  previewLayout = 'numberedList',
  hideCategoryHead = false,
  stateLabel,
}: {
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardAppearance | ReportCardStyleId;
  contentMode?: ReportSectionContentMode;
  fixedText?: string;
  fiveEducationStyle?: FiveEducationChartStyle;
  systemPreviewKind?: 'fiveEducation' | 'subjectScores';
  previewLayout: ReportSectionContentLayout;
  hideCategoryHead?: boolean;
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
      return (
        <div className="ops-rcp-user-input-box">
          支持用户录入文字、语音或上传图片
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
      const items = [
        { title: '巩固优势习惯', text: '每天保持 10 分钟自主阅读与口述复盘。' },
        { title: '延展表达信心', text: '结合日常微记录练习把想法写得更具体。' },
      ];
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
      const items = [
        { title: '巩固优势习惯', text: '每天保持 10 分钟自主阅读与口述复盘。' },
        { title: '延展表达信心', text: '结合日常微记录练习把想法写得更具体。' },
      ];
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
      return (
        <div className="ops-rcp-list">
          {['周末共读分享会', '家庭小小值日官'].map((label, idx) => (
            <div key={label} className="ops-rcp-list-item">
              <span
                className="ops-rcp-dot"
                style={{ background: isMulti ? DOT_COLORS[idx % DOT_COLORS.length] : colorMeta.hex }}
              />
              <div>
                <div className="ops-rcp-item-title">{label}</div>
                <div className="ops-rcp-item-text">注重过程倾听与正向鼓励，留存成长小片段。</div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (contentLayout === 'highlightMedia') {
      return (
        <div className="ops-rcp-list">
          <div className="ops-rcp-list-item">
            {renderListMarker(0)}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ops-rcp-media-demo">
                <div className="ops-rcp-media-thumb">真实照片 / 奖状</div>
                <div className="ops-rcp-prose">在校运会接力赛中坚持冲刺，主动照顾同组同学。</div>
              </div>
            </div>
          </div>
          <div className="ops-rcp-list-item">
            {renderListMarker(1)}
            <div className="ops-rcp-prose">无真实图片时直接展示纯文字高光。</div>
          </div>
        </div>
      );
    }

    if (contentLayout === 'scoreChart') {
      return (
        <div className="ops-rcp-subject-grid">
          {[['语文', '优'], ['数学', '优'], ['英语', '良']].map(([subj, level]) => (
            <div key={subj} className="ops-rcp-subject-cell ops-rcp-subject-cell--excellent">
              <span className="ops-rcp-subject-cell-name">{subj}</span>
              <strong className="ops-rcp-subject-cell-grade">{level}</strong>
            </div>
          ))}
        </div>
      );
    }

    return (
      <p className="ops-rcp-prose">
        本学期你在日常自律与课堂专注上表现尤为稳健，总能温和地带动身边同学共同进步。愿你在新学期继续保持这份笃定与好奇！
      </p>
    );
  };

  return (
    <div className="ops-rcp-item-wrap">
      {stateLabel && <div className="ops-rcp-state-label">{stateLabel}</div>}
      <div className="ops-rcp-canvas" style={canvasVars} aria-label={stateLabel ? `手机端卡片预览（${stateLabel}）` : '手机端卡片预览'}>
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
            {contentMode !== 'userInput' && contentMode !== 'systemData' && <span className="ops-rcp-card-edit">编辑</span>}
          </div>
          <div className="ops-rcp-card-body">{renderBody()}</div>
        </div>
      </div>
    </div>
  );
}

/** 报告整体风格纯净背景预览（仅展示背景底纸与留白点缀，不叠加文字或重复文案） */
export function ReportOverallStylePreview({
  backgroundStyle = 'watercolor_mist',
}: {
  backgroundStyle?: ReportBackgroundStyleId;
}) {
  const meta = getReportBackgroundStyleMeta(backgroundStyle);
  const assets = getReportBackgroundStyleAssets(backgroundStyle);
  const hasBg = Boolean(assets.pageBgSrc);

  return (
    <div className="ops-overall-style-preview" aria-label={`报告整体风格背景预览：${meta.label}`}>
      <div
        className={`ops-overall-style-stage ops-overall-style-stage--pure${hasBg ? ' has-bg' : ''}`}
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
  );
}

/** 学科明细报告真实手机端样式预览（直接复用教师手机端 SubjectRadarChart 与草堂 StarRatingRow 组件） */
export function SubjectDetailMiniPreview({
  detailStyle = 'default_score',
  includePhysicalFitness = false,
}: {
  detailStyle?: SubjectDetailStyleId;
  includePhysicalFitness?: boolean;
}) {
  const isStars = detailStyle === 'caotang_stars';
  const radarDimensions = includePhysicalFitness ? SAMPLE_PE_RADAR_DIMS : SAMPLE_CHINESE_RADAR_DIMS;

  return (
    <div className="ops-rcp-canvas ops-rcp-detail-canvas" aria-label="学科明细报告手机端预览">
      <div className="ops-rcp-card ops-rcp-card--standard">
        <div className="ops-rcp-card-head">
          <div className="ops-rcp-card-title-group">
            <span className="ops-rcp-card-title">
              {includePhysicalFitness ? '体育与健康' : '语文'}
            </span>
            <span className="ops-rcp-detail-grade-pill">优</span>
          </div>
          <span className="ops-rcp-card-edit">
            {isStars ? '草堂星级维度' : '雷达图维度'}
          </span>
        </div>

        <div className="ops-rcp-card-body">
          {isStars ? (
            <div className="ops-rcp-dim-rows">
              {(includePhysicalFitness
                ? [
                  { label: '课程学习', stars: 5, bonus: false },
                  { label: '体质健康', stars: 4, bonus: false },
                  { label: '体锻活动', stars: 4, bonus: true },
                ]
                : [
                  { label: '阅读与朗读', stars: 5, bonus: false },
                  { label: '书写与表达', stars: 4, bonus: false },
                  { label: '课堂参与', stars: 4, bonus: false },
                ]
              ).map(row => (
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
              <SubjectRadarChart dimensions={radarDimensions} scale="score" />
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
            <span className="ops-rcp-detail-eval-label">学科评价（AI 生成）</span>
            <p className="ops-rcp-prose">
              {includePhysicalFitness
                ? '本学期你在体育课堂上动作标准、乐于合作，日常体锻打卡坚持得很好，继续保持每天户外运动习惯！'
                : '本学期你在课堂上专注投入、表达自然流畅，平时积累扎实，继续保持每天阅读与思考的好习惯！'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 运营后台内嵌的手机端报告卡片实时预览（系统数据直出真实手机端图表组件，AI 板块双态对比） */
export default function ReportCardMiniPreview({
  title,
  category,
  cardStyle,
  contentMode = 'ai',
  fixedText,
  fiveEducationStyle = 'radar',
  systemPreviewKind = 'fiveEducation',
  previewLayout = 'numberedList',
  hideCategoryHead = false,
  dualMode = false,
}: ReportCardMiniPreviewProps) {
  if (contentMode === 'systemData') {
    if (systemPreviewKind === 'fiveEducation' && (fiveEducationStyle === 'nebula' || fiveEducationStyle === 'rays')) {
      const isRays = fiveEducationStyle === 'rays';
      return (
        <div
          className="ops-rcp-real-nebula-stage report-page-container tm-sr-nebula-host"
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
      <div className="ops-rcp-real-card-stage">
        <SingleCardPreview
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode="systemData"
          fiveEducationStyle={fiveEducationStyle}
          systemPreviewKind={systemPreviewKind}
          previewLayout="scoreChart"
          hideCategoryHead
        />
      </div>
    );
  }

  if (contentMode === 'fixedText') {
    return (
      <SingleCardPreview
        title={title}
        category={category}
        cardStyle={cardStyle}
        contentMode="fixedText"
        fixedText={fixedText}
        previewLayout="prose"
        hideCategoryHead
      />
    );
  }

  if (contentMode === 'userInput') {
    return (
      <SingleCardPreview
        title={title}
        category={category}
        cardStyle={cardStyle}
        contentMode="userInput"
        previewLayout="prose"
        hideCategoryHead
      />
    );
  }

  if (dualMode) {
    return (
      <div className="ops-rcp-dual-grid" aria-label="无列表与有列表双态卡片预览">
        <SingleCardPreview
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode="ai"
          previewLayout="prose"
          hideCategoryHead
          stateLabel="无列表时"
        />
        <SingleCardPreview
          title={title}
          category={category}
          cardStyle={cardStyle}
          contentMode="ai"
          previewLayout="numberedList"
          hideCategoryHead
          stateLabel="有列表时"
        />
      </div>
    );
  }

  return (
    <SingleCardPreview
      title={title}
      category={category}
      cardStyle={cardStyle}
      contentMode="ai"
      previewLayout={previewLayout}
      hideCategoryHead={hideCategoryHead}
    />
  );
}
