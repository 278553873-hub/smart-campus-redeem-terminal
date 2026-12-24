import React, { useState } from 'react';
import { Modal } from '@arco-design/web-react';
import { Maximize2 } from 'lucide-react';
import TermReportCover from '../../mobile-app/components/term-report/TermReportCover';
import { DEFAULT_COVER_STYLE } from '../../mobile-app/domain/termReportAppearance';
import { teacherBrandCssVariables } from '../../mobile-app/styles/teacherMobileTokens';
import type { Student } from '../../mobile-app/types';
import customFootprintCoverBg from '../../mobile-app/assets/resources/term-report-covers/custom-footprint-cover-bg.jpg';
import customFootprintMascot from '../../mobile-app/assets/resources/term-report-covers/custom-footprint-mascot.png';
import '../../mobile-app/components/student-report/studentReport.css';
import '../../mobile-app/components/term-report/custom-footprint/customFootprint.css';
import {
  getCoverStyleMeta,
  type ReportCoverStyleId,
} from './operationsTermReportPrompts';

interface TermReportThemePhonePreviewProps {
  coverStyleId: ReportCoverStyleId;
  compact?: boolean;
  /** 自定义展示宽度（用于报告模版实时预览流，与下方卡片等宽无缝衔接） */
  widthOverride?: number;
  /** 自定义展示高度（用于与右侧 A4 封面严格等高上下对齐，按真实比例自动推导宽度） */
  targetHeightOverride?: number;
  /** 隐藏顶部性别/年级/放大工具栏（嵌入双端对比或完整报告流时更纯净） */
  hideControls?: boolean;
  /** 嵌入完整报告滚动流模式：不套外层卡片边框与阴影，直接无缝融入报告画布 */
  embedded?: boolean;
  /** 点击封面直接放大审阅（悬停浮现与 A4 一致的“放大审阅”胶囊） */
  clickToExpand?: boolean;
  /** 受控预览性别（用于基础元件库双端封面联动） */
  gender?: 'male' | 'female';
  onGenderChange?: (gender: 'male' | 'female') => void;
  /** 受控预览年级（用于基础元件库双端封面联动） */
  grade?: string;
  onGradeChange?: (grade: string) => void;
}

export const PREVIEW_GRADE_OPTIONS = ['小班', '一年级', '三年级', '五年级', '七年级'] as const;

export default function TermReportThemePhonePreview({
  coverStyleId,
  compact = false,
  widthOverride,
  targetHeightOverride,
  hideControls = false,
  embedded = false,
  clickToExpand = false,
  gender: controlledGender,
  onGenderChange,
  grade: controlledGrade,
  onGradeChange,
}: TermReportThemePhonePreviewProps) {
  const [innerGender, setInnerGender] = useState<'male' | 'female'>('female');
  const [innerGrade, setInnerGrade] = useState<string>('一年级');
  const [expanded, setExpanded] = useState(false);

  const gender = controlledGender ?? innerGender;
  const grade = controlledGrade ?? innerGrade;
  const setGender = (next: 'male' | 'female') => {
    setInnerGender(next);
    onGenderChange?.(next);
  };
  const setGrade = (next: string) => {
    setInnerGrade(next);
    onGradeChange?.(next);
  };

  const coverMeta = getCoverStyleMeta(coverStyleId);
  const isCaotang = coverStyleId === 'caotang';

  const student: Student = {
    id: 'ops-cover-preview',
    name: gender === 'male' ? '陈子涵' : '林小满',
    studentNo: '20260102',
    gender,
    grade,
    class: `${grade}2班`,
    avatar: '',
  };

  const phoneWidth = 375;
  // 真实测量封面内容高度（含姓名、班级与 3 个素养标签），一屏完整呈现，禁止出现底部空白滚动条
  const naturalHeight = isCaotang ? 620 : 654;
  // 扣除卡片外框上下各 1px 边框，确保外框总高度与右侧 A4（border-box）分毫不差
  const innerTargetHeight = typeof targetHeightOverride === 'number' ? targetHeightOverride - 2 : undefined;
  const scale = typeof innerTargetHeight === 'number'
    ? innerTargetHeight / naturalHeight
    : (widthOverride ?? (compact ? 256 : 272)) / phoneWidth;
  const displayWidth = typeof innerTargetHeight === 'number'
    ? Math.round(phoneWidth * scale)
    : (widthOverride ?? (compact ? 256 : 272));
  const screenHeight = typeof innerTargetHeight === 'number'
    ? innerTargetHeight
    : Math.round(naturalHeight * scale);

  const renderCoverCanvas = (targetWidth: number, targetScale: number, targetHeight: number) => (
    <div
      className={`ops-phone-viewport ops-phone-viewport--static${embedded ? ' ops-phone-viewport--embedded' : ''}`}
      style={{ width: targetWidth, height: targetHeight }}
    >
      <div
        className="ops-phone-scaler"
        style={{
          ...(teacherBrandCssVariables as React.CSSProperties),
          width: phoneWidth,
          height: naturalHeight,
          transform: `scale(${targetScale})`,
          transformOrigin: 'top left',
        }}
      >
        {isCaotang ? (
          <div className="tm-cf-report" style={{ height: naturalHeight, minHeight: naturalHeight }}>
            <section
              className="tm-cf-cover"
              aria-label="草堂小学定制封面预览"
              style={{ backgroundImage: `url(${customFootprintCoverBg})`, height: naturalHeight, minHeight: naturalHeight }}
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
                <p className="tm-cf-cover__term">2025-2026 学年上学期 · 草堂小学</p>
              </header>

              <div className="tm-cf-cover__art-stage">
                <div className="tm-cf-cover__art-frame tm-cf-cover__art-frame--mascot">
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
                    <circle cx="8" cy="5.5" r="1.15" fill="#5AB47E" opacity="0.68" />
                    <circle cx="10.8" cy="4.8" r="1.05" fill="#5AB47E" opacity="0.68" />
                    <circle cx="13.4" cy="5.7" r="0.95" fill="#5AB47E" opacity="0.68" />
                    <ellipse cx="25" cy="9.5" rx="3.2" ry="4.4" transform="rotate(14 25 9.5)" fill="#E89E3C" opacity="0.62" />
                    <circle cx="22.6" cy="3.8" r="0.95" fill="#E89E3C" opacity="0.62" />
                    <circle cx="25.2" cy="2.9" r="1.05" fill="#E89E3C" opacity="0.62" />
                    <circle cx="28" cy="3.6" r="1.15" fill="#E89E3C" opacity="0.62" />
                  </svg>
                  <span className="tm-cf-cover__colophon-line" />
                </div>
                <div className="tm-cf-cover__student-row">
                  <div className="tm-cf-cover__student-identity">
                    <h2 className="tm-cf-cover__student-name">{student.name}</h2>
                    <p className="tm-cf-cover__student-class">{grade}2班</p>
                  </div>
                </div>
              </footer>
            </section>
          </div>
        ) : (
          <TermReportCover
            student={student}
            classLabel={`${grade}2班`}
            tags={['好奇善问', '认真专注', '乐于分享']}
            coverStyle={DEFAULT_COVER_STYLE}
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="ops-phone-preview-wrap">
      {!hideControls && (
        <div className="ops-phone-preview-controls">
          {!isCaotang && (
            <>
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
            </>
          )}
          <span style={{ marginRight: 'auto' }} />
          {!clickToExpand && (
            <button
              type="button"
              className="ops-phone-expand-btn"
              title="放大查看封面效果"
              aria-label="放大查看封面效果"
              onClick={() => setExpanded(true)}
            >
              <Maximize2 size={13} />
            </button>
          )}
        </div>
      )}

      {embedded ? (
        renderCoverCanvas(displayWidth, scale, screenHeight)
      ) : clickToExpand ? (
        <div
          className="ops-cover-frameless-card ops-cover-frameless-card--clickable"
          role="button"
          tabIndex={0}
          aria-label="放大查看手机端封面效果"
          onClick={() => setExpanded(true)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setExpanded(true);
            }
          }}
        >
          {renderCoverCanvas(displayWidth, scale, screenHeight)}
          <span className="ops-cover-zoom-pill">
            <Maximize2 size={12} />
            放大审阅
          </span>
        </div>
      ) : (
        <div className="ops-cover-frameless-card">
          {renderCoverCanvas(displayWidth, scale, screenHeight)}
        </div>
      )}

      <Modal
        visible={expanded}
        title={`封面预览 · ${coverMeta.label}`}
        className="operations-pc-overlay"
        footer={null}
        style={{ width: 420, maxWidth: '94vw' }}
        onCancel={() => setExpanded(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          {!isCaotang && (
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
          )}
          <div className="ops-cover-frameless-card">
            {renderCoverCanvas(340, 340 / phoneWidth, Math.round(naturalHeight * (340 / phoneWidth)))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
