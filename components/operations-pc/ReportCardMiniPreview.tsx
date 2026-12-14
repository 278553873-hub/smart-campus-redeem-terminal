import React from 'react';
import {
  REPORT_CATEGORY_OPTIONS,
  type ReportSectionAccentTone,
  type ReportSectionCardSurface,
  type ReportSectionContentLayout,
} from './operationsTermReportPrompts';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

interface ReportCardMiniPreviewProps {
  title: string;
  category: TermReportCategoryId;
  cardSurface: ReportSectionCardSurface;
  accentTone?: ReportSectionAccentTone;
  contentLayout: ReportSectionContentLayout;
}

const ACCENT_LINE_COLORS: Record<ReportSectionAccentTone, string> = {
  teal: '#189E85',
  sky: '#2486E8',
  gold: '#F2B807',
  apricot: '#EB7216',
  neutral: '#C3CCD6',
};

const DOT_COLORS = ['#2486E8', '#FFCE26', '#189E85', '#EB7216'];

/** 运营后台内嵌的手机端报告卡片实时小预览（严格还原方案 A 全白轻量化三档表面与内部版式） */
export default function ReportCardMiniPreview({
  title,
  category,
  cardSurface,
  accentTone = 'teal',
  contentLayout,
}: ReportCardMiniPreviewProps) {
  const categoryLabel = (REPORT_CATEGORY_OPTIONS.find(item => item.value === category)?.label ?? '综合评价与建议').replace(/^\d+\s*/, '');
  const displayTitle = title.trim() || '未命名板块';
  const accentColor = ACCENT_LINE_COLORS[accentTone] ?? ACCENT_LINE_COLORS.teal;

  const renderBody = () => {
    if (contentLayout === 'numberedList') {
      return (
        <>
          <p className="ops-rcp-intro">结合本学期课堂观察与日常成长记录，建议下阶段围绕以下两项持续推进：</p>
          <div className="ops-rcp-list">
            <div className="ops-rcp-list-item">
              <span className="ops-rcp-num">01</span>
              <div>
                <div className="ops-rcp-item-title">巩固优势习惯</div>
                <div className="ops-rcp-item-text">每天保持 10 分钟自主阅读与口述复盘。</div>
              </div>
            </div>
            <div className="ops-rcp-list-item">
              <span className="ops-rcp-num">02</span>
              <div>
                <div className="ops-rcp-item-title">延展表达信心</div>
                <div className="ops-rcp-item-text">结合生活微记录练习把想法写得更具体。</div>
              </div>
            </div>
          </div>
        </>
      );
    }

    if (contentLayout === 'dotList') {
      return (
        <>
          <p className="ops-rcp-intro">推荐 2 项家庭易执行的陪伴互动：</p>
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
        </>
      );
    }

    if (contentLayout === 'dimensionList') {
      return (
        <div className="ops-rcp-list ops-rcp-list--flush">
          {[
            { name: '崇德', text: '乐于帮助同伴，遵守集体秩序。' },
            { name: '求知', text: '课堂专注度高，善于提出新问题。' },
          ].map(item => (
            <div key={item.name} className="ops-rcp-dim-item">
              <div className="ops-rcp-dim-label">{item.name}</div>
              <div className="ops-rcp-item-text">{item.text}</div>
            </div>
          ))}
        </div>
      );
    }

    if (contentLayout === 'quoteGroups') {
      return (
        <div className="ops-rcp-quote-stack">
          <div className="ops-rcp-quote-line">“在家特别喜欢整理画笔，做手工能专注四十分钟。”</div>
          <div className="ops-rcp-quote-meta">—— 多方声音按角色拆分独立细竖线卡</div>
        </div>
      );
    }

    if (contentLayout === 'highlightMedia') {
      return (
        <div className="ops-rcp-media-demo">
          <div className="ops-rcp-media-thumb">校园高光照片占位</div>
          <div className="ops-rcp-prose">在运动会接力赛中坚持冲刺，结束后主动照顾同组同学。</div>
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
        本学期你在日常自律与课堂专注上表现尤为稳健，总能温和地带动身边同学共同进步。愿你在新的学期继续保持这份笃定与好奇，向着阳光快乐生长！
      </p>
    );
  };

  return (
    <div className="ops-rcp-canvas" aria-label="手机端卡片实时效果预览">
      <div className="ops-rcp-cat-head">
        <span className="ops-rcp-cat-bar" aria-hidden="true" />
        <span className="ops-rcp-cat-title">{categoryLabel}</span>
      </div>
      <div
        className={`ops-rcp-card ops-rcp-card--${cardSurface}`}
        style={cardSurface === 'accent' ? ({ '--ops-rcp-accent': accentColor } as React.CSSProperties) : undefined}
      >
        {cardSurface === 'highlight' && (
          <svg className="ops-rcp-quote-mark" viewBox="0 0 40 30" fill="currentColor" aria-hidden="true">
            <path d="M16.2 13.8C16.2 21.8 11.4 27.6 3.6 29.6L1.8 25.4C6.6 23.8 9.2 20.6 9.8 16.4H3.4C1.5 16.4 0 14.9 0 13V3.4C0 1.5 1.5 0 3.4 0H12.8C14.7 0 16.2 1.5 16.2 3.4V13.8ZM39.6 13.8C39.6 21.8 34.8 27.6 27 29.6L25.2 25.4C30 23.8 32.6 20.6 33.2 16.4H26.8C24.9 16.4 23.4 14.9 23.4 13V3.4C23.4 1.5 24.9 0 26.8 0H36.2C38.1 0 39.6 1.5 39.6 3.4V13.8Z" />
          </svg>
        )}
        <div className="ops-rcp-card-head">
          <span className="ops-rcp-card-title">{displayTitle}</span>
          <span className="ops-rcp-card-edit">编辑</span>
        </div>
        <div className="ops-rcp-card-body">{renderBody()}</div>
      </div>
    </div>
  );
}
