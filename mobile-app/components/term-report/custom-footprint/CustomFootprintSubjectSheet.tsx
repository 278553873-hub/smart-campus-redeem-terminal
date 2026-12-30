import React, { useEffect, useRef, useState } from 'react';
import { Activity, Check, ChevronDown, ImagePlus, PencilLine, Upload } from 'lucide-react';
import MobileBottomSheet from '../../ui/MobileBottomSheet';
import StarRatingRow from './StarRatingRow';
import {
  CUSTOM_FOOTPRINT_GRADE_OPTIONS,
  getCustomFootprintGradeTone,
  getDimensionDisplayStars,
  getSubjectTotalStars,
  isParentBonusEffective,
  resolveCustomFootprintGradeLevel,
  type CustomFootprintGradeLevel,
  type CustomFootprintSubject,
} from './customFootprintData';
import {
  computeBmi,
  evaluateBmiStandard,
  evaluatePerformanceMetric,
  parsePrimaryGrade,
  type PhysicalMetricId,
  type StudentGender,
} from './physicalHealthStandards';

/** 定制版 H5 清爽翠绿局部强调令牌（保持纯白底与晴空冷灰中性体系，只在品牌强调色上呼应草堂小学绿色系） */
const CUSTOM_FOOTPRINT_GREEN_ACCENT_VARS: React.CSSProperties = {
  '--tm-brand-primary': '#269B69',
  '--tm-brand-primary-pressed': '#1D7D54',
  '--tm-brand-primary-foreground': '#FFFFFF',
  '--tm-brand-primary-strong': '#1B6F4B',
  '--tm-brand-primary-soft': '#F2FAF6',
  '--tm-brand-primary-soft-strong': '#DFF4E8',
  '--tm-bg-surface-soft': '#F7F9FB',
  '--tm-border-subtle': '#EAEFF5',
  '--tm-focus-ring': '#18573C',
  '--tm-gold-card-accent-bar': 'linear-gradient(180deg, #43B57E 0%, #1F7A52 100%)',
  '--tm-gold-card-border': '#E4EFEA',
} as React.CSSProperties;

interface CustomFootprintSubjectSheetProps {
  open: boolean;
  canEdit: boolean;
  /** 家长端查看视角：支持在未上传时直接上传单张照片闭环，已上传时支持更换照片 */
  isParentViewer?: boolean;
  studentGender: StudentGender;
  studentGrade?: string;
  subjects: readonly CustomFootprintSubject[];
  activeSubjectId: string;
  bodyStats: {
    heightCm: string;
    weightKg: string;
  };
  physicalMetricOverrides?: Readonly<Record<string, string>>;
  parentBonusMap: Readonly<Record<string, boolean>>;
  dimensionStarOverrides?: Readonly<Record<string, number>>;
  gradeOverrides?: Readonly<Record<string, CustomFootprintGradeLevel>>;
  evaluationOverrides?: Readonly<Record<string, string>>;
  parentPhotoOverrides?: Readonly<Record<string, string | undefined>>;
  onSelectSubject: (subjectId: string) => void;
  onToggleParentBonus: (subjectId: string) => void;
  onUploadParentPhoto?: (subjectId: string, photoUrl: string) => void;
  onChangeBodyStats?: (next: { heightCm: string; weightKg: string }) => void;
  onChangePhysicalMetric?: (metricId: string, nextValue: string) => void;
  onChangeDimensionStar?: (subjectId: string, dimensionId: string, nextStars: number) => void;
  onChangeGrade?: (subjectId: string, nextGrade: CustomFootprintGradeLevel) => void;
  onChangeEvaluation?: (subjectId: string, nextText: string) => void;
  onPreviewImage?: (image: { src: string; alt: string }) => void;
  onClose: () => void;
}

export interface CustomFootprintSubjectDetailContentProps {
  canEdit: boolean;
  isParentViewer?: boolean;
  studentGender?: StudentGender;
  studentGrade?: string;
  activeSubject: CustomFootprintSubject;
  bodyStats?: {
    heightCm: string;
    weightKg: string;
  };
  physicalMetricOverrides?: Readonly<Record<string, string>>;
  isBonusApplied: boolean;
  dimensionStarOverrides?: Readonly<Record<string, number>>;
  gradeOverride?: CustomFootprintGradeLevel;
  evaluationText: string;
  parentPhotoUrl?: string;
  initialSelectedHealthMetric?: PhysicalMetricId | null;
  onToggleParentBonus: (subjectId: string) => void;
  onUploadParentPhoto?: (subjectId: string, photoUrl: string) => void;
  onChangeBodyStats?: (next: { heightCm: string; weightKg: string }) => void;
  onChangePhysicalMetric?: (metricId: string, nextValue: string) => void;
  onChangeDimensionStar?: (subjectId: string, dimensionId: string, nextStars: number) => void;
  onChangeGrade?: (subjectId: string, nextGrade: CustomFootprintGradeLevel) => void;
  onChangeEvaluation?: (subjectId: string, nextText: string) => void;
  onPreviewImage?: (image: { src: string; alt: string }) => void;
}

/**
 * 学科详情正文内容（高内聚抽离，同时供底部抽屉渲染与独立测试复用）：
 * - 等级展示采用平台通用中性徽标，不按“优良中差”写死语义颜色，兼容 A+/A/甲乙/星级等任意校本等级规则；
 * - 草堂定制学科明细仅展示学科等级、评价维度五星榜及（体育专属）体质健康记录，不展示学科评语，无需 AI 生成；
 * - 教师端（canEdit=true）：支持通过「编辑 / 完成」修改学科等级、逐项点击调整子项星级与体测数值；
 * - 家长端（canEdit=false）：纯只读展示学科等级、五星榜与体测国家标准，无任何编辑控件。
 */
export const CustomFootprintSubjectDetailContent: React.FC<CustomFootprintSubjectDetailContentProps> = ({
  canEdit,
  isParentViewer = !canEdit,
  studentGender = 'male',
  studentGrade,
  activeSubject,
  bodyStats,
  physicalMetricOverrides,
  isBonusApplied,
  dimensionStarOverrides,
  gradeOverride,
  parentPhotoUrl,
  initialSelectedHealthMetric = null,
  onToggleParentBonus,
  onUploadParentPhoto,
  onChangeBodyStats,
  onChangePhysicalMetric,
  onChangeDimensionStar,
  onChangeGrade,
  onPreviewImage,
}) => {
  const [isEditingScore, setIsEditingScore] = useState(false);
  const [isEditingHealth, setIsEditingHealth] = useState(false);
  const [selectedHealthMetric, setSelectedHealthMetric] = useState<PhysicalMetricId | null>(
    initialSelectedHealthMetric,
  );
  const parentPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setIsEditingScore(false);
    setIsEditingHealth(false);
    setSelectedHealthMetric(initialSelectedHealthMetric);
  }, [activeSubject.id, canEdit, initialSelectedHealthMetric]);

  const handleParentPhotoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadParentPhoto?.(activeSubject.id, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resolvedStarsList = activeSubject.dimensions.map(dim => {
    const key = `${activeSubject.id}:${dim.id}`;
    if (dimensionStarOverrides && key in dimensionStarOverrides) {
      return dimensionStarOverrides[key];
    }
    return getDimensionDisplayStars(dim, isBonusApplied);
  });

  const computedTotalStars = resolvedStarsList.reduce((sum, item) => sum + item, 0);
  const fallbackTotalStars = getSubjectTotalStars(activeSubject, isBonusApplied);
  const gradeLevel = gradeOverride ?? resolveCustomFootprintGradeLevel(
    dimensionStarOverrides ? computedTotalStars : fallbackTotalStars,
    activeSubject.gradeThresholds,
  );
  const gradeTone = getCustomFootprintGradeTone(gradeLevel);

  const primaryGrade = parsePrimaryGrade(studentGrade);
  const heightCm = bodyStats?.heightCm ?? '125.8';
  const weightKg = bodyStats?.weightKg ?? '25.4';
  const computedBmi = computeBmi(heightCm, weightKg);

  // 体质健康记录（不直接展示身高/体重，自动换算为 BMI 指数 + 4 项国标体测指标）
  const resolvedPhysicalMetrics = activeSubject.physicalMetrics?.map(metric => ({
    ...metric,
    value: physicalMetricOverrides?.[metric.id] ?? metric.value,
  }));

  const healthDisplayItems: Array<{
    id: PhysicalMetricId;
    label: string;
    value: string;
    unit?: string;
  }> = resolvedPhysicalMetrics && resolvedPhysicalMetrics.length > 0
    ? [
        {
          id: 'bmi',
          label: 'BMI指数',
          value: computedBmi !== null ? computedBmi.toFixed(1) : '—',
          unit: 'kg/m²',
        },
        ...resolvedPhysicalMetrics.map(item => ({
          id: item.id,
          label: item.label,
          value: item.value,
          unit: item.unit,
        })),
      ]
    : [];

  const bmiPreviewEval = evaluateBmiStandard(computedBmi, primaryGrade, studentGender);
  const parentBonusRule = activeSubject.parentBonus;
  const targetBonusDim = parentBonusRule
    ? activeSubject.dimensions.find(dim => dim.id === parentBonusRule.targetDimensionId)
    : undefined;
  const hasBonusDimStarOverride = Boolean(
    targetBonusDim && dimensionStarOverrides && `${activeSubject.id}:${targetBonusDim.id}` in dimensionStarOverrides,
  );
  const isBonusCappedAtMax = Boolean(
    targetBonusDim && isBonusApplied && !hasBonusDimStarOverride && !isParentBonusEffective(targetBonusDim, isBonusApplied),
  );
  const resolvedParentPhotoUrl = parentPhotoUrl ?? parentBonusRule?.samplePhotoUrl;

  return (
    <div className="tm-cf-sheet-body">
      {/* 1. 学科名称 + 等级 + 各维度星星榜（满星5颗：实心+空心） */}
      <section className="tm-cf-sheet-card" aria-label={`${activeSubject.name}评价维度星星榜`}>
        <div className="tm-cf-sheet-summary__top tm-cf-sheet-summary__top--spaced">
          <div className="tm-cf-sheet-summary__title-wrap">
            <h3 className="tm-cf-sheet-summary__name">{activeSubject.name}</h3>
            <span className={`tm-cf-grade-chip tm-cf-grade-pill--${gradeTone}`}>{gradeLevel}</span>
          </div>
          {canEdit && (onChangeGrade || onChangeDimensionStar) && (
            <button
              type="button"
              onClick={() => setIsEditingScore(prev => !prev)}
              aria-label={isEditingScore ? '完成学科等级与星级编辑' : '编辑学科等级与星级'}
              className={`tm-sr-edit-btn ${isEditingScore ? 'tm-sr-edit-btn--active' : ''}`}
            >
              <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEditingScore ? '完成' : '编辑'}</span>
            </button>
          )}
        </div>

        {/* 教师端编辑态：可直接选择修改学科总评等级 */}
        {canEdit && isEditingScore && onChangeGrade && (
          <div className="tm-cf-grade-editor" role="group" aria-label={`选择${activeSubject.name}总评等级`}>
            <span className="tm-cf-grade-editor__label">学科等级</span>
            <div className="tm-cf-grade-editor__options">
              {CUSTOM_FOOTPRINT_GRADE_OPTIONS.map(option => {
                const isSelected = option === gradeLevel;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onChangeGrade(activeSubject.id, option)}
                    aria-pressed={isSelected}
                    className={`tm-cf-grade-option ${isSelected ? 'tm-cf-grade-option--active' : ''}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <ul className="tm-cf-dim-list" role="list">
          {activeSubject.dimensions.map((dim, idx) => {
            const stars = resolvedStarsList[idx];
            const isTargetBonusDim = Boolean(parentBonusRule && dim.id === parentBonusRule.targetDimensionId);
            const hasOverride = Boolean(dimensionStarOverrides && `${activeSubject.id}:${dim.id}` in dimensionStarOverrides);
            const isEffectiveBonus = Boolean(isParentBonusEffective(dim, isBonusApplied) && !hasOverride);
            const isCapped = Boolean(isTargetBonusDim && isBonusApplied && !hasOverride && !isEffectiveBonus);
            return (
              <li
                key={dim.id}
                className={`tm-cf-dim-item ${isTargetBonusDim ? 'tm-cf-dim-item--with-attachment' : ''}`}
              >
                <div className="tm-cf-dim-item__main">
                  <div className="tm-cf-dim-item__left">
                    <span className="tm-cf-dim-item__label">{dim.label}</span>
                  </div>
                  <StarRatingRow
                    value={stars}
                    max={5}
                    size="md"
                    editable={canEdit && isEditingScore}
                    dimensionLabel={dim.label}
                    onChange={nextStars => onChangeDimensionStar?.(activeSubject.id, dim.id, nextStars)}
                  />
                </div>

                {/* 方案 A：图随维度走——家长上传满宽大图直接融入对应加星维度行内；家长端未上传可直接上传闭环，零多余文案 */}
                {isTargetBonusDim && parentBonusRule && (
                  <div className="tm-cf-dim-attachment" aria-label={`${activeSubject.name}${dim.label}家长上传`}>
                    {isParentViewer && (
                      <input
                        ref={parentPhotoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleParentPhotoFileChange}
                        className="sr-only"
                        aria-label={`上传${activeSubject.name}${dim.label}活动照片`}
                      />
                    )}
                    {isBonusApplied && resolvedParentPhotoUrl ? (
                      <>
                        <div className="tm-cf-dim-attachment__bar">
                          <span
                            className={`tm-cf-dim-attachment__status ${
                              isCapped
                                ? 'tm-cf-dim-attachment__status--capped'
                                : 'tm-cf-dim-attachment__status--bonus'
                            }`}
                          >
                            {isCapped ? '家长助力 · 已满 5★' : '家长助力 加1★'}
                          </span>
                          {isParentViewer && onUploadParentPhoto && (
                            <button
                              type="button"
                              onClick={() => parentPhotoInputRef.current?.click()}
                              className="tm-cf-dim-attachment__replace-btn"
                            >
                              更换照片
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onPreviewImage?.({
                            src: resolvedParentPhotoUrl,
                            alt: `${activeSubject.name}家长上传照片`,
                          })}
                          className="tm-cf-dim-attachment__photo-btn"
                          aria-label={`查看${activeSubject.name}家长上传大图`}
                        >
                          <img
                            src={resolvedParentPhotoUrl}
                            alt={`${activeSubject.name}家长上传照片`}
                            className="tm-cf-dim-attachment__photo"
                            loading="lazy"
                          />
                        </button>
                      </>
                    ) : isParentViewer ? (
                      <button
                        type="button"
                        onClick={() => parentPhotoInputRef.current?.click()}
                        className="tm-cf-dim-attachment__upload-btn"
                        aria-label={`上传${activeSubject.name}${dim.label}照片`}
                      >
                        <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{dim.baseStars < 5 ? '上传照片 · 助力加1★' : '上传照片'}</span>
                      </button>
                    ) : (
                      <span className="tm-cf-dim-attachment__empty-tag">家长暂未上传</span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {/* 家长记录加星交互（仅教师端编辑态可见；精简无冗长文案） */}
        {canEdit && isEditingScore && activeSubject.parentBonus && (
          <div className="tm-cf-parent-bonus-box">
            <div className="tm-cf-parent-bonus-box__info">
              <span className="tm-cf-parent-bonus-box__tag">家校联动加星</span>
              <p className="tm-cf-parent-bonus-box__record">
                {isBonusApplied
                  ? (isBonusCappedAtMax ? '家长助力（已满 5★）' : '家长助力 加1★')
                  : '家长暂未上传'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleParentBonus(activeSubject.id)}
              className={`tm-cf-parent-bonus-btn ${isBonusApplied ? 'tm-cf-parent-bonus-btn--done' : ''}`}
            >
              {isBonusApplied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isBonusCappedAtMax ? '已满 5★' : '已加 1 星'}</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>计入 +1★</span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* 2. 体育与健康专属：体质健康记录（输入身高/体重、展示 BMI 指数 + 4 项国标体测；点击任意项查看国家最新标准区间与成长方向） */}
      {healthDisplayItems.length > 0 && (
        <section className="tm-cf-sheet-card" aria-label="体质健康记录">
          <div className="tm-cf-sheet-card__head">
            <h4 className="tm-cf-sheet-card__title tm-cf-sheet-card__title--with-icon">
              <Activity className="h-4 w-4 text-[var(--tm-brand-primary,#269B69)]" aria-hidden="true" />
              <span>体质健康记录</span>
            </h4>
            {canEdit && (onChangeBodyStats || onChangePhysicalMetric) && (
              <button
                type="button"
                onClick={() => {
                  setIsEditingHealth(prev => {
                    const next = !prev;
                    if (next) setSelectedHealthMetric(null);
                    return next;
                  });
                }}
                aria-label={isEditingHealth ? '完成体质健康记录编辑' : '编辑体质健康记录'}
                className={`tm-sr-edit-btn ${isEditingHealth ? 'tm-sr-edit-btn--active' : ''}`}
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditingHealth ? '完成' : '编辑'}</span>
              </button>
            )}
          </div>

          {canEdit && isEditingHealth ? (
            <div className="tm-cf-health-editor" aria-label="编辑体质健康记录数值">
              <div className="tm-cf-health-editor__bmi-group">
                <div className="tm-cf-health-editor__row">
                  <label className="tm-cf-health-editor__field">
                    <span className="tm-cf-health-editor__label">身高（cm）</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={heightCm}
                      onChange={event => onChangeBodyStats?.({ heightCm: event.target.value, weightKg })}
                      className="tm-cf-health-editor__input tm-numeral"
                    />
                  </label>
                  <label className="tm-cf-health-editor__field">
                    <span className="tm-cf-health-editor__label">体重（kg）</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weightKg}
                      onChange={event => onChangeBodyStats?.({ heightCm, weightKg: event.target.value })}
                      className="tm-cf-health-editor__input tm-numeral"
                    />
                  </label>
                </div>
                <div className="tm-cf-health-editor__bmi-preview">
                  <span className="tm-cf-health-editor__bmi-text">
                    自动换算 BMI：<strong className="tm-numeral">{bmiPreviewEval.valueText}</strong> kg/m²
                  </span>
                  <span className={`tm-cf-std-badge tm-cf-std-badge--${bmiPreviewEval.tone}`}>
                    {bmiPreviewEval.statusLabel}
                  </span>
                </div>
              </div>

              <div className="tm-cf-health-editor__grid">
                {resolvedPhysicalMetrics?.map(metric => (
                  <label key={metric.id} className="tm-cf-health-editor__field">
                    <span className="tm-cf-health-editor__label">
                      {metric.label}{metric.unit ? `（${metric.unit}）` : ''}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={metric.value}
                      onChange={event => onChangePhysicalMetric?.(metric.id, event.target.value)}
                      className="tm-cf-health-editor__input tm-numeral"
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="tm-cf-health-list">
              {healthDisplayItems.map(item => {
                const isExpanded = selectedHealthMetric === item.id;
                const evaluation = isExpanded
                  ? (item.id === 'bmi'
                    ? bmiPreviewEval
                    : evaluatePerformanceMetric(item.id, item.value, primaryGrade, studentGender))
                  : null;
                return (
                  <div
                    key={item.id}
                    className={`tm-cf-health-item ${isExpanded ? 'tm-cf-health-item--open' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedHealthMetric(prev => (prev === item.id ? null : item.id))}
                      aria-expanded={isExpanded}
                      aria-label={`${item.label} ${item.value}${item.unit ?? ''}，${isExpanded ? '点击收起' : '点击展开'}国家标准`}
                      className="tm-cf-health-row"
                    >
                      <span className="tm-cf-health-row__label">{item.label}</span>
                      <span className="tm-cf-health-row__right">
                        <span className="tm-cf-health-row__value-group tm-numeral">
                          <span className="tm-cf-health-row__value">{item.value}</span>
                          {item.unit && <span className="tm-cf-health-row__unit">{item.unit}</span>}
                        </span>
                        <ChevronDown
                          className={`tm-cf-health-row__chevron ${isExpanded ? 'tm-cf-health-row__chevron--open' : ''}`}
                          aria-hidden="true"
                        />
                      </span>
                    </button>

                    {isExpanded && evaluation && (
                      <div
                        className="tm-cf-health-panel"
                        role="region"
                        aria-label={`${evaluation.metricName}国家标准解读`}
                      >
                        <div className="tm-cf-health-panel__meta">
                          <span className="tm-cf-std-panel__cohort">当前评定</span>
                          <span className={`tm-cf-std-badge tm-cf-std-badge--${evaluation.tone}`}>
                            {evaluation.statusLabel}
                          </span>
                        </div>

                        {/* 4 段式国家标准可视化标尺 + 当前位置指针 */}
                        <div className="tm-cf-std-gauge">
                          {evaluation.numericValue !== null && (
                            <div
                              className="tm-cf-std-gauge__pin-wrap"
                              style={{ left: `${evaluation.markerPercent}%` }}
                            >
                              <span className={`tm-cf-std-gauge__pin tm-cf-std-gauge__pin--${evaluation.tone} tm-numeral`}>
                                {evaluation.valueText}
                              </span>
                              <span className={`tm-cf-std-gauge__caret tm-cf-std-gauge__caret--${evaluation.tone}`} />
                            </div>
                          )}

                          <div className="tm-cf-std-gauge__track" aria-hidden="true">
                            {evaluation.segments.map(seg => (
                              <div
                                key={seg.label}
                                className={`tm-cf-std-gauge__seg tm-cf-std-gauge__seg--${seg.tone} ${seg.active ? 'tm-cf-std-gauge__seg--active' : ''}`}
                              />
                            ))}
                          </div>

                          <div className="tm-cf-std-gauge__ticks tm-numeral" aria-hidden="true">
                            <span>{evaluation.tickLabels[0]}</span>
                            <span>{evaluation.tickLabels[1]}</span>
                            <span>{evaluation.tickLabels[2]}</span>
                          </div>

                          <div className="tm-cf-std-gauge__legend">
                            {evaluation.segments.map(seg => (
                              <div
                                key={seg.label}
                                className={`tm-cf-std-gauge__cell ${seg.active ? 'tm-cf-std-gauge__cell--active' : ''}`}
                              >
                                <span className="tm-cf-std-gauge__cell-label">{seg.label}</span>
                                <span className="tm-cf-std-gauge__cell-range tm-numeral">{seg.rangeText}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <p className="tm-cf-health-panel__advice">{evaluation.advice}</p>
                        <p className="tm-cf-health-panel__source">
                          依据{evaluation.standardSource}{evaluation.cohortLabel}标准评定
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

/**
 * 学科成绩分布详情底部抽屉（遵循平台设计 Token）：
 * 顶部支持 9 科无缝横滑快切；按教师端/家长端自动切换编辑权限。
 */
const CustomFootprintSubjectSheet: React.FC<CustomFootprintSubjectSheetProps> = ({
  open,
  canEdit,
  isParentViewer = !canEdit,
  studentGender,
  studentGrade,
  subjects,
  activeSubjectId,
  bodyStats,
  physicalMetricOverrides,
  parentBonusMap,
  dimensionStarOverrides,
  gradeOverrides,
  evaluationOverrides,
  parentPhotoOverrides,
  onSelectSubject,
  onToggleParentBonus,
  onUploadParentPhoto,
  onChangeBodyStats,
  onChangePhysicalMetric,
  onChangeDimensionStar,
  onChangeGrade,
  onChangeEvaluation,
  onPreviewImage,
  onClose,
}) => {
  const activeSubject = subjects.find(item => item.id === activeSubjectId) ?? subjects[0];
  if (!activeSubject) return null;

  const isBonusApplied = Boolean(parentBonusMap[activeSubject.id]);
  const resolvedEvaluation = evaluationOverrides?.[activeSubject.id] ?? activeSubject.evaluationText;
  const resolvedGradeOverride = gradeOverrides?.[activeSubject.id];
  const resolvedParentPhotoUrl = parentPhotoOverrides?.[activeSubject.id] ?? activeSubject.parentBonus?.samplePhotoUrl;

  return (
    <MobileBottomSheet
      open={open}
      title="学科学习"
      onClose={onClose}
      size="tall"
      contentInset="standard"
      contentTone="plain"
      themeVariables={CUSTOM_FOOTPRINT_GREEN_ACCENT_VARS}
      subHeader={
        <div
          className="tm-cf-sheet-tabs"
          role="tablist"
          aria-label="切换查看9个学科成绩"
        >
          {subjects.map(subject => {
            const isSelected = subject.id === activeSubject.id;
            return (
              <button
                key={subject.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectSubject(subject.id)}
                className={`tm-cf-sheet-tab ${isSelected ? 'tm-cf-sheet-tab--active' : ''}`}
              >
                {subject.name}
              </button>
            );
          })}
        </div>
      }
    >
      <CustomFootprintSubjectDetailContent
        canEdit={canEdit}
        isParentViewer={isParentViewer}
        studentGender={studentGender}
        studentGrade={studentGrade}
        activeSubject={activeSubject}
        bodyStats={bodyStats}
        physicalMetricOverrides={physicalMetricOverrides}
        isBonusApplied={isBonusApplied}
        dimensionStarOverrides={dimensionStarOverrides}
        gradeOverride={resolvedGradeOverride}
        evaluationText={resolvedEvaluation}
        parentPhotoUrl={resolvedParentPhotoUrl}
        onToggleParentBonus={onToggleParentBonus}
        onUploadParentPhoto={onUploadParentPhoto}
        onChangeBodyStats={onChangeBodyStats}
        onChangePhysicalMetric={onChangePhysicalMetric}
        onChangeDimensionStar={onChangeDimensionStar}
        onChangeGrade={onChangeGrade}
        onChangeEvaluation={onChangeEvaluation}
        onPreviewImage={onPreviewImage}
      />
    </MobileBottomSheet>
  );
};

export default CustomFootprintSubjectSheet;
