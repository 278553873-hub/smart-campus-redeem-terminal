import React from 'react';
import {
  REPORT_CATEGORY_OPTIONS,
  resolveCardStyleVisual,
  type PromptSectionCategoryId,
  type ReportCardStyleId,
  type ReportSectionAccentTone,
  type ReportSectionContentLayout,
  type ReportSectionContentMode,
  type SubjectDetailStyleId,
} from './operationsTermReportPrompts';
import type { FiveEducationChartStyle } from '../../shared/termReportConfig';

interface ReportCardMiniPreviewProps {
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardStyleId;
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

const ACCENT_LINE_COLORS: Record<ReportSectionAccentTone, string> = {
  teal: '#189E85',
  sky: '#2486E8',
  gold: '#F2B807',
  apricot: '#EB7216',
  neutral: '#C3CCD6',
};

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
  cardStyle: ReportCardStyleId;
  contentMode?: ReportSectionContentMode;
  fixedText?: string;
  fiveEducationStyle?: FiveEducationChartStyle;
  systemPreviewKind?: 'fiveEducation' | 'subjectScores';
  previewLayout: ReportSectionContentLayout;
  hideCategoryHead?: boolean;
  stateLabel?: string;
}) {
  const visual = resolveCardStyleVisual(cardStyle, previewLayout);
  const { cardSurface, accentTone = 'teal', contentLayout, listMarkerStyle = 'gradient' } = visual;

  const categoryLabel = (REPORT_CATEGORY_OPTIONS.find(item => item.value === category)?.label ?? '成长寄语').replace(/^\d+\s*/, '');
  const displayTitle = title.trim() || '未命名板块';
  const accentColor = ACCENT_LINE_COLORS[accentTone] ?? ACCENT_LINE_COLORS.teal;

  const canvasVars = {
    '--ops-rcp-theme-primary': '#FFCE26',
    '--ops-rcp-theme-grad-start': '#FF9F0A',
    '--ops-rcp-theme-grad-end': '#FFCE26',
    '--ops-rcp-theme-soft': '#FFFDF2',
    '--ops-rcp-theme-soft-border': '#FFF5C8',
    '--ops-rcp-theme-strong': '#9E5D00',
    ...(cardSurface === 'accent' ? { '--ops-rcp-accent': accentColor } : {}),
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
            <p key={idx} className="ops-rcp-prose">{paragraph}</p>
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
        const items: Array<[string, string, string]> = [
          ['语文', '优', 'excellent'],
          ['数学', '优', 'excellent'],
          ['英语', '良', 'good'],
          ['科学', '优', 'excellent'],
          ['音乐', '优', 'excellent'],
          ['体育与健康', '优', 'excellent'],
        ];
        return (
          <div className="ops-rcp-subject-scores-wrap">
            <div className="ops-rcp-subject-grid">
              {items.map(([subj, grade, tone]) => (
                <div key={subj} className={`ops-rcp-subject-cell ops-rcp-subject-cell--${tone}`}>
                  <span className="ops-rcp-subject-cell-name">{subj}</span>
                  <strong className="ops-rcp-subject-cell-grade">{grade}</strong>
                </div>
              ))}
            </div>
            <div className="ops-rcp-subject-hint">系统成绩数值直出，点击学科进入学科明细报告</div>
          </div>
        );
      }
      const styleTitle = fiveEducationStyle === 'nebula'
        ? '星云图（六维成长星云）'
        : fiveEducationStyle === 'rays'
          ? '光芒图（五育光芒射线）'
          : '雷达图（五育发展对比）';
      return (
        <div className="ops-rcp-system-chart">
          <div className="ops-rcp-system-chart-icon" aria-hidden="true">
            {fiveEducationStyle === 'nebula' ? (
              <svg viewBox="0 0 88 64" width="88" height="64">
                <circle cx="44" cy="32" r="24" fill="#EEF4FF" stroke="#93C5FD" strokeDasharray="3 3" />
                <circle cx="44" cy="32" r="14" fill="#DBEAFE" />
                <circle cx="44" cy="14" r="4" fill="#2486E8" />
                <circle cx="62" cy="24" r="3.5" fill="#189E85" />
                <circle cx="58" cy="46" r="4" fill="#FFCE26" />
                <circle cx="30" cy="46" r="3.5" fill="#EB7216" />
                <circle cx="26" cy="24" r="3.5" fill="#8B7CF6" />
              </svg>
            ) : fiveEducationStyle === 'rays' ? (
              <svg viewBox="0 0 88 64" width="88" height="64">
                <line x1="44" y1="32" x2="44" y2="8" stroke="#FF9F0A" strokeWidth="3" strokeLinecap="round" />
                <line x1="44" y1="32" x2="68" y2="22" stroke="#2486E8" strokeWidth="3" strokeLinecap="round" />
                <line x1="44" y1="32" x2="60" y2="54" stroke="#189E85" strokeWidth="3" strokeLinecap="round" />
                <line x1="44" y1="32" x2="28" y2="54" stroke="#EB7216" strokeWidth="3" strokeLinecap="round" />
                <line x1="44" y1="32" x2="20" y2="22" stroke="#8B7CF6" strokeWidth="3" strokeLinecap="round" />
                <circle cx="44" cy="32" r="5" fill="#FFCE26" />
              </svg>
            ) : (
              <svg viewBox="0 0 88 64" width="88" height="64">
                <polygon points="44,8 68,24 59,52 29,52 20,24" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
                <polygon points="44,15 61,27 54,46 34,46 27,27" fill="rgba(255, 206, 38, 0.25)" stroke="#FF9F0A" strokeWidth="1.8" />
              </svg>
            )}
          </div>
          <div className="ops-rcp-system-chart-text">
            <strong>{styleTitle}</strong>
            <span className="ops-secondary">系统统计数据自动渲染，不调用 AI</span>
          </div>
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

    if (contentLayout === 'dotList') {
      return (
        <div className="ops-rcp-list">
          {['周末共读分享会', '家庭小小值日官'].map((label, idx) => (
            <div key={label} className="ops-rcp-list-item">
              <span className="ops-rcp-dot" style={{ background: DOT_COLORS[idx % DOT_COLORS.length] }} />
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
          {cardSurface === 'highlight' && (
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

/** 学科明细报告实时样式预览（区分通用得分维度 / 草堂星级维度，及体育学科附带体测子卡） */
export function SubjectDetailMiniPreview({
  detailStyle = 'default_score',
  includePhysicalFitness = false,
}: {
  detailStyle?: SubjectDetailStyleId;
  includePhysicalFitness?: boolean;
}) {
  const isStars = detailStyle === 'caotang_stars';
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
            {isStars ? '五星评价' : '得分维度'}
          </span>
        </div>

        <div className="ops-rcp-card-body">
          {isStars ? (
            <div className="ops-rcp-dim-rows">
              {(includePhysicalFitness
                ? [
                  { label: '课程学习', stars: '★★★★★', bonus: false },
                  { label: '体质健康', stars: '★★★★☆', bonus: false },
                  { label: '体锻活动', stars: '★★★★☆', bonus: true },
                ]
                : [
                  { label: '阅读与朗读', stars: '★★★★★', bonus: false },
                  { label: '书写与表达', stars: '★★★★☆', bonus: false },
                  { label: '课堂参与', stars: '★★★★☆', bonus: false },
                ]
              ).map(row => (
                <div key={row.label} className="ops-rcp-dim-row">
                  <span className="ops-rcp-dim-name">
                    {row.label}
                    {row.bonus && <span className="ops-rcp-bonus-tag">家长助力 +1★</span>}
                  </span>
                  <span className="ops-rcp-subject-stars">{row.stars}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="ops-rcp-dim-rows">
              {(includePhysicalFitness
                ? [
                  { label: '课堂表现', score: '9 / 10' },
                  { label: '运动技能', score: '18 / 20' },
                  { label: '体能测试', score: '27 / 30' },
                ]
                : [
                  { label: '认字写字', score: '4 / 4' },
                  { label: '课外阅读', score: '5 / 6' },
                  { label: '期末检测', score: '64 / 70' },
                ]
              ).map(row => (
                <div key={row.label} className="ops-rcp-dim-row">
                  <span className="ops-rcp-dim-name">{row.label}</span>
                  <strong className="ops-rcp-dim-score">{row.score}</strong>
                </div>
              ))}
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

/** 运营后台内嵌的手机端报告卡片实时预览（AI 板块双态对比；固定文案、用户填写与系统数据直出真实形态） */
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
    return (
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
