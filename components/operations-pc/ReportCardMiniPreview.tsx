import React from 'react';
import {
  REPORT_CATEGORY_OPTIONS,
  resolveCardStyleVisual,
  type PromptSectionCategoryId,
  type ReportCardStyleId,
  type ReportSectionAccentTone,
  type ReportSectionContentLayout,
} from './operationsTermReportPrompts';

interface ReportCardMiniPreviewProps {
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardStyleId;
  previewLayout?: ReportSectionContentLayout;
  hideCategoryHead?: boolean;
  /** 开启双态预览：同时展示「无列表时」与「有列表时」两种卡片效果 */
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
  previewLayout = 'numberedList',
  hideCategoryHead = false,
  stateLabel,
}: {
  title: string;
  category: PromptSectionCategoryId;
  cardStyle: ReportCardStyleId;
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
    if (listMarkerStyle === 'timeline') {
      return (
        <span className="ops-rcp-rail" aria-hidden="true">
          <span className="ops-rcp-timeline-dot" />
        </span>
      );
    }
    if (listMarkerStyle === 'softTag') {
      return <span className="ops-rcp-num ops-rcp-num--soft">{label}</span>;
    }
    if (listMarkerStyle === 'underline') {
      return <span className="ops-rcp-num ops-rcp-num--underline">{label}</span>;
    }
    return <span className="ops-rcp-num ops-rcp-num--gradient">{label}</span>;
  };

  const renderBody = () => {
    if (contentLayout === 'numberedList') {
      const items = [
        { title: '巩固优势习惯', text: '每天保持 10 分钟自主阅读与口述复盘。' },
        { title: '延展表达信心', text: '结合日常微记录练习把想法写得更具体。' },
      ];
      return (
        <div className={`ops-rcp-list ${listMarkerStyle === 'timeline' ? 'ops-rcp-list--timeline' : ''}`}>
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
        <div className="ops-rcp-bars">
          {[['语文', '优', 92], ['数学', '优', 96], ['英语', '良', 82]].map(([subj, level, width]) => (
            <div key={String(subj)} className="ops-rcp-bar-row">
              <span className="ops-rcp-bar-name">{subj}</span>
              <span className="ops-rcp-bar-track"><span style={{ width: `${width}%` }} /></span>
              <span className="ops-rcp-bar-level">{level}</span>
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
            <span className="ops-rcp-card-edit">编辑</span>
          </div>
          <div className="ops-rcp-card-body">{renderBody()}</div>
        </div>
      </div>
    </div>
  );
}

/** 运营后台内嵌的手机端报告卡片实时预览（支持双态并排呈现无列表时与有列表时效果） */
export default function ReportCardMiniPreview({
  title,
  category,
  cardStyle,
  previewLayout = 'numberedList',
  hideCategoryHead = false,
  dualMode = false,
}: ReportCardMiniPreviewProps) {
  if (dualMode) {
    return (
      <div className="ops-rcp-dual-grid" aria-label="无列表与有列表双态卡片预览">
        <SingleCardPreview
          title={title}
          category={category}
          cardStyle={cardStyle}
          previewLayout="prose"
          hideCategoryHead
          stateLabel="无列表时"
        />
        <SingleCardPreview
          title={title}
          category={category}
          cardStyle={cardStyle}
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
      previewLayout={previewLayout}
      hideCategoryHead={hideCategoryHead}
    />
  );
}
