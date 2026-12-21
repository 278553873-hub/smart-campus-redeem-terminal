import React, { useRef, useState } from 'react';
import { Modal } from '@arco-design/web-react';
import { Maximize2 } from 'lucide-react';
import TermReportCover from '../../mobile-app/components/term-report/TermReportCover';
import { DEFAULT_COVER_STYLE, type CoverStyle } from '../../mobile-app/domain/termReportAppearance';
import { teacherBrandCssVariables } from '../../mobile-app/styles/teacherMobileTokens';
import type { Student } from '../../mobile-app/types';
import '../../mobile-app/components/student-report/studentReport.css';
import {
  REPORT_COVER_THEME_OPTIONS,
  REPORT_THEME_OPTIONS,
  type ReportCoverThemePreset,
  type ReportThemePreset,
} from './operationsTermReportPrompts';

interface TermReportThemePhonePreviewProps {
  reportTheme: ReportThemePreset;
  coverTheme: ReportCoverThemePreset;
  compact?: boolean;
}

const PREVIEW_GRADE_OPTIONS = ['小班', '一年级', '三年级', '五年级', '七年级'] as const;

export default function TermReportThemePhonePreview({
  reportTheme,
  coverTheme,
  compact = false,
}: TermReportThemePhonePreviewProps) {
  const [gender, setGender] = useState<'male' | 'female'>('female');
  const [grade, setGrade] = useState<string>('一年级');
  const [focusView, setFocusView] = useState<'cover' | 'body'>('cover');
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const themeMeta = REPORT_THEME_OPTIONS.find(item => item.value === reportTheme) ?? REPORT_THEME_OPTIONS[0];
  const coverMeta = REPORT_COVER_THEME_OPTIONS.find(item => item.value === coverTheme) ?? REPORT_COVER_THEME_OPTIONS[0];

  const coverStyle: CoverStyle = {
    ...DEFAULT_COVER_STYLE,
    theme: coverTheme,
  };

  const student: Student = {
    id: 'ops-theme-preview',
    name: gender === 'male' ? '陈子涵' : '林小满',
    studentNo: '20260102',
    gender,
    grade,
    class: `${grade}2班`,
    avatar: '',
  };

  const themeVariables = {
    ...(teacherBrandCssVariables as Record<string, string>),
    '--tm-brand-primary': themeMeta.primary,
    '--tm-brand-primary-soft': themeMeta.softBg,
    '--tm-brand-primary-soft-strong': themeMeta.softBorder,
    '--tm-brand-primary-strong': themeMeta.strongText,
    '--tm-gold-card-accent-bar': `linear-gradient(180deg, ${themeMeta.gradientStart} 0%, ${themeMeta.gradientEnd} 100%)`,
    '--ops-rcp-theme-primary': themeMeta.primary,
    '--ops-rcp-theme-grad-start': themeMeta.gradientStart,
    '--ops-rcp-theme-grad-end': themeMeta.gradientEnd,
    '--ops-rcp-theme-soft': themeMeta.softBg,
    '--ops-rcp-theme-soft-border': themeMeta.softBorder,
    '--ops-rcp-theme-strong': themeMeta.strongText,
  } as React.CSSProperties;

  const phoneWidth = 375;
  const displayWidth = compact ? 236 : 264;
  const scale = displayWidth / phoneWidth;
  const screenHeight = compact ? 378 : 428;

  const renderPhoneContent = (targetWidth: number, targetScale: number, containerRef?: React.RefObject<HTMLDivElement | null>, maxHeight?: number) => (
    <div
      ref={containerRef}
      className="ops-phone-viewport"
      style={{ width: targetWidth, height: maxHeight }}
    >
      <div
        className="ops-phone-scaler"
        style={{
          ...themeVariables,
          width: phoneWidth,
          transform: `scale(${targetScale})`,
          transformOrigin: 'top left',
        }}
      >
        <TermReportCover
          student={student}
          classLabel={`${grade}2班`}
          tags={['好奇善问', '认真专注', '乐于分享']}
          coverStyle={coverStyle}
        />

        {/* 手机正文主题色联动片段（分类竖条、总评顶线卡、渐变序号列表） */}
        <div className="ops-phone-body-demo">
          <div className="ops-rcp-cat-head">
            <span className="ops-rcp-cat-bar" aria-hidden="true" />
            <span className="ops-rcp-cat-title" style={{ fontSize: 16 }}>成长寄语</span>
          </div>

          <div className="ops-rcp-card ops-rcp-card--highlight" style={{ padding: 16 }}>
            <svg className="ops-rcp-quote-mark" viewBox="0 0 40 30" fill="currentColor" aria-hidden="true">
              <path d="M16.2 13.8C16.2 21.8 11.4 27.6 3.6 29.6L1.8 25.4C6.6 23.8 9.2 20.6 9.8 16.4H3.4C1.5 16.4 0 14.9 0 13V3.4C0 1.5 1.5 0 3.4 0H12.8C14.7 0 16.2 1.5 16.2 3.4V13.8ZM39.6 13.8C39.6 21.8 34.8 27.6 27 29.6L25.2 25.4C30 23.8 32.6 20.6 33.2 16.4H26.8C24.9 16.4 23.4 14.9 23.4 13V3.4C23.4 1.5 24.9 0 26.8 0H36.2C38.1 0 39.6 1.5 39.6 3.4V13.8Z" />
            </svg>
            <div className="ops-rcp-card-head">
              <span className="ops-rcp-card-title" style={{ fontSize: 15 }}>老师眼中的你</span>
            </div>
            <p className="ops-rcp-prose" style={{ fontSize: 13.5 }}>
              这学期你在课堂专注力与同伴互助上进步明显，能主动分享思考过程，保持着对学习的好奇与热情。
            </p>
          </div>

          <div className="ops-rcp-card" style={{ padding: 16 }}>
            <div className="ops-rcp-card-head">
              <span className="ops-rcp-card-title" style={{ fontSize: 15 }}>成长建议</span>
            </div>
            <div className="ops-rcp-list">
              <div className="ops-rcp-list-item">
                <span className="ops-rcp-num ops-rcp-num--gradient" style={{ fontSize: 15 }}>01</span>
                <div>
                  <div className="ops-rcp-item-title" style={{ fontSize: 13.5 }}>坚持每日共读</div>
                  <div className="ops-rcp-item-text" style={{ fontSize: 12.5 }}>每天保持 15 分钟自主阅读并复述关键情节。</div>
                </div>
              </div>
              <div className="ops-rcp-list-item">
                <span className="ops-rcp-num ops-rcp-num--gradient" style={{ fontSize: 15 }}>02</span>
                <div>
                  <div className="ops-rcp-item-title" style={{ fontSize: 13.5 }}>大方表达观点</div>
                  <div className="ops-rcp-item-text" style={{ fontSize: 12.5 }}>小组讨论时尝试先总结结论再展开举例。</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const jumpTo = (target: 'cover' | 'body') => {
    setFocusView(target);
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: target === 'cover' ? 0 : el.scrollHeight * 0.56,
      behavior: 'smooth',
    });
  };

  return (
    <div className="ops-phone-preview-wrap">
      <div className="ops-phone-preview-controls">
        <div className="ops-phone-mini-tabs" role="group" aria-label="手机预览定位">
          <button
            type="button"
            className={`ops-phone-mini-btn${focusView === 'cover' ? ' is-active' : ''}`}
            onClick={() => jumpTo('cover')}
          >
            封面
          </button>
          <button
            type="button"
            className={`ops-phone-mini-btn${focusView === 'body' ? ' is-active' : ''}`}
            onClick={() => jumpTo('body')}
          >
            正文主题
          </button>
        </div>

        <div className="ops-phone-mini-tabs" role="group" aria-label="预览性别">
          {(['male', 'female'] as const).map(item => (
            <button
              key={item}
              type="button"
              className={`ops-phone-mini-btn${gender === item ? ' is-active' : ''}`}
              onClick={() => setGender(item)}
            >
              {item === 'male' ? '男' : '女'}
            </button>
          ))}
        </div>

        <select
          className="ops-phone-grade-select"
          aria-label="预览年级"
          value={grade}
          onChange={event => setGrade(event.target.value)}
        >
          {PREVIEW_GRADE_OPTIONS.map(item => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>

        <button
          type="button"
          className="ops-phone-expand-btn"
          title="放大查看手机端完整效果"
          aria-label="放大查看手机端完整效果"
          onClick={() => setExpanded(true)}
        >
          <Maximize2 size={13} />
        </button>
      </div>

      <div className="ops-phone-shell">
        {renderPhoneContent(displayWidth, scale, scrollRef, screenHeight)}
      </div>

      <div className="ops-phone-preview-caption">
        <span>主题：{themeMeta.label}</span>
        <span>·</span>
        <span>封面：{coverMeta.label}</span>
      </div>

      <Modal
        visible={expanded}
        title={`手机端效果预览（${themeMeta.label} · 封面${coverMeta.label} · ${grade}${gender === 'male' ? '男生' : '女生'}）`}
        className="operations-pc-overlay"
        footer={null}
        style={{ width: 440, maxWidth: '94vw' }}
        onCancel={() => setExpanded(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="ops-phone-preview-controls" style={{ width: 340 }}>
            <div className="ops-phone-mini-tabs">
              {(['male', 'female'] as const).map(item => (
                <button
                  key={item}
                  type="button"
                  className={`ops-phone-mini-btn${gender === item ? ' is-active' : ''}`}
                  onClick={() => setGender(item)}
                >
                  {item === 'male' ? '男生' : '女生'}
                </button>
              ))}
            </div>
            <select
              className="ops-phone-grade-select"
              aria-label="放大预览年级"
              value={grade}
              onChange={event => setGrade(event.target.value)}
            >
              {PREVIEW_GRADE_OPTIONS.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="ops-phone-shell">
            {renderPhoneContent(340, 340 / phoneWidth, undefined, 560)}
          </div>
        </div>
      </Modal>
    </div>
  );
}
