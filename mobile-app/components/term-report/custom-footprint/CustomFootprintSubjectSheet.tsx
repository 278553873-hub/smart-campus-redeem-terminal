import React, { useEffect, useState } from 'react';
import { Activity, Check, ChevronDown, PencilLine, Upload } from 'lucide-react';
import MobileBottomSheet from '../../ui/MobileBottomSheet';
import StarRatingRow from './StarRatingRow';
import {
  CUSTOM_FOOTPRINT_GRADE_OPTIONS,
  getCustomFootprintGradeTone,
  getDimensionDisplayStars,
  getSubjectTotalStars,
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
  onSelectSubject: (subjectId: string) => void;
  onToggleParentBonus: (subjectId: string) => void;
  onChangeBodyStats?: (next: { heightCm: string; weightKg: string }) => void;
  onChangePhysicalMetric?: (metricId: string, nextValue: string) => void;
  onChangeDimensionStar?: (subjectId: string, dimensionId: string, nextStars: number) => void;
  onChangeGrade?: (subjectId: string, nextGrade: CustomFootprintGradeLevel) => void;
  onChangeEvaluation?: (subjectId: string, nextText: string) => void;
  onClose: () => void;
}

export interface CustomFootprintSubjectDetailContentProps {
  canEdit: boolean;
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
  initialSelectedHealthMetric?: PhysicalMetricId | null;
  onToggleParentBonus: (subjectId: string) => void;
  onChangeBodyStats?: (next: { heightCm: string; weightKg: string }) => void;
  onChangePhysicalMetric?: (metricId: string, nextValue: string) => void;
  onChangeDimensionStar?: (subjectId: string, dimensionId: string, nextStars: number) => void;
  onChangeGrade?: (subjectId: string, nextGrade: CustomFootprintGradeLevel) => void;
  onChangeEvaluation?: (subjectId: string, nextText: string) => void;
}

/**
 * 学科详情正文内容（高内聚抽离，同时供底部抽屉渲染与独立测试复用）：
 * - 等级展示采用平台通用中性徽标，不按“优良中差”写死语义颜色，兼容 A+/A/甲乙/星级等任意校本等级规则；
 * - 教师端（canEdit=true）：支持通过「编辑 / 完成」修改学科等级、逐项点击调整子项星级、编辑「学科评价」文本；
 * - 家长端（canEdit=false）：纯只读展示学科等级、五星榜与「学科评价」，无任何编辑控件。
 */
export const CustomFootprintSubjectDetailContent: React.FC<CustomFootprintSubjectDetailContentProps> = ({
  canEdit,
  studentGender = 'male',
  studentGrade,
  activeSubject,
  bodyStats,
  physicalMetricOverrides,
  isBonusApplied,
  dimensionStarOverrides,
  gradeOverride,
  evaluationText,
  initialSelectedHealthMetric = null,
  onToggleParentBonus,
  onChangeBodyStats,
  onChangePhysicalMetric,
  onChangeDimensionStar,
  onChangeGrade,
  onChangeEvaluation,
}) => {
  const [isEditingScore, setIsEditingScore] = useState(false);
  const [isEditingHealth, setIsEditingHealth] = useState(false);
  const [isEditingEval, setIsEditingEval] = useState(false);
  const [selectedHealthMetric, setSelectedHealthMetric] = useState<PhysicalMetricId | null>(
    initialSelectedHealthMetric,
  );

  useEffect(() => {
    setIsEditingScore(false);
    setIsEditingHealth(false);
    setIsEditingEval(false);
    setSelectedHealthMetric(initialSelectedHealthMetric);
  }, [activeSubject.id, canEdit, initialSelectedHealthMetric]);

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
            const showBonusBadge = Boolean(
              dim.supportsParentBonus
              && isBonusApplied
              && !(dimensionStarOverrides && `${activeSubject.id}:${dim.id}` in dimensionStarOverrides),
            );
            return (
              <li key={dim.id} className="tm-cf-dim-item">
                <div className="tm-cf-dim-item__left">
                  <span className="tm-cf-dim-item__label">{dim.label}</span>
                  {showBonusBadge && (
                    <span className="tm-cf-bonus-badge">家长助力 +1★</span>
                  )}
                </div>
                <StarRatingRow
                  value={stars}
                  max={5}
                  size="md"
                  editable={canEdit && isEditingScore}
                  dimensionLabel={dim.label}
                  onChange={nextStars => onChangeDimensionStar?.(activeSubject.id, dim.id, nextStars)}
                />
              </li>
            );
          })}
        </ul>

        {/* 家长记录加星交互（仅教师端编辑态或演示查看时可见；家长端只读查看报告） */}
        {canEdit && isEditingScore && activeSubject.parentBonus && (
          <div className="tm-cf-parent-bonus-box">
            <div className="tm-cf-parent-bonus-box__info">
              <span className="tm-cf-parent-bonus-box__tag">家校联动加星</span>
              <p className="tm-cf-parent-bonus-box__rule">{activeSubject.parentBonus.ruleText}</p>
              {isBonusApplied && (
                <p className="tm-cf-parent-bonus-box__record">
                  已计入：{activeSubject.parentBonus.sampleUploadLabel}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onToggleParentBonus(activeSubject.id)}
              className={`tm-cf-parent-bonus-btn ${isBonusApplied ? 'tm-cf-parent-bonus-btn--done' : ''}`}
            >
              {isBonusApplied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>已加 1 星</span>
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

      {/* 3. 学科评语正文卡片（不显示「学科评价」标题，正文首行空两格；教师端可编辑，家长端只读） */}
      <section className="tm-cf-sheet-card tm-cf-sheet-eval" aria-label={`${activeSubject.name}学习评语`}>
        {canEdit && onChangeEvaluation && (
          <div className="tm-cf-sheet-eval__actions">
            <button
              type="button"
              onClick={() => setIsEditingEval(prev => !prev)}
              aria-label={isEditingEval ? '完成学科评语编辑' : '编辑学科评语'}
              className={`tm-sr-edit-btn ${isEditingEval ? 'tm-sr-edit-btn--active' : ''}`}
            >
              <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEditingEval ? '完成' : '编辑'}</span>
            </button>
          </div>
        )}
        {canEdit && isEditingEval && onChangeEvaluation ? (
          <textarea
            value={evaluationText}
            onChange={event => onChangeEvaluation(activeSubject.id, event.target.value)}
            rows={6}
            placeholder="请输入学科评语内容..."
            className="tm-cf-edit-textarea"
          />
        ) : (
          <p className="tm-cf-sheet-eval__text">{evaluationText}</p>
        )}
      </section>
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
  onSelectSubject,
  onToggleParentBonus,
  onChangeBodyStats,
  onChangePhysicalMetric,
  onChangeDimensionStar,
  onChangeGrade,
  onChangeEvaluation,
  onClose,
}) => {
  const activeSubject = subjects.find(item => item.id === activeSubjectId) ?? subjects[0];
  if (!activeSubject) return null;

  const isBonusApplied = Boolean(parentBonusMap[activeSubject.id]);
  const resolvedEvaluation = evaluationOverrides?.[activeSubject.id] ?? activeSubject.evaluationText;
  const resolvedGradeOverride = gradeOverrides?.[activeSubject.id];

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
        studentGender={studentGender}
        studentGrade={studentGrade}
        activeSubject={activeSubject}
        bodyStats={bodyStats}
        physicalMetricOverrides={physicalMetricOverrides}
        isBonusApplied={isBonusApplied}
        dimensionStarOverrides={dimensionStarOverrides}
        gradeOverride={resolvedGradeOverride}
        evaluationText={resolvedEvaluation}
        onToggleParentBonus={onToggleParentBonus}
        onChangeBodyStats={onChangeBodyStats}
        onChangePhysicalMetric={onChangePhysicalMetric}
        onChangeDimensionStar={onChangeDimensionStar}
        onChangeGrade={onChangeGrade}
        onChangeEvaluation={onChangeEvaluation}
      />
    </MobileBottomSheet>
  );
};

export default CustomFootprintSubjectSheet;
