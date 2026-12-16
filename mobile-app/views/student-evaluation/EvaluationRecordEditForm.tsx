import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, ChevronDown, Minus, Plus } from 'lucide-react';
import {
  getEnabledRecordTags,
  getRecordTagColorStyle,
  normalizeRecordTagIds,
  sortSchoolRecordTags,
  toggleRecordTagId,
} from '../../../shared/recordTags';
import { useSchoolRecordTagConfig } from '../../hooks/useSchoolRecordTagConfig';
import EvaluationIndicatorCascadePicker from '../../components/evaluation/EvaluationIndicatorCascadePicker';
import MobileSunlitDatePickerSheet from '../../components/ui/MobileSunlitDatePickerSheet';
import { normalizeRecordIndicatorPath } from '../../components/student-detail/studentDetailTimelineFilter';
import { teacherIndicatorCatalogs, type TeacherIndicatorLevelOne } from '../../data/teacherIndicatorCatalog';
import type { StudentEvaluationRecord, StudentEvaluationRecordUpdate } from './types';

const SCORE_PRESETS = [-2, -1, 1, 2, 3] as const;
const MAX_AI_COMMENT_LENGTH = 200;

export interface EvaluationRecordEditDraftState {
  evaluationDate: string;
  indicatorPath: [string, string, string];
  scoreChange: number;
  aiComment: string;
  tagIds: string[];
  reason: string;
  validationAttempted: boolean;
  isValid: boolean;
  setEvaluationDate: (next: string) => void;
  setIndicatorPath: React.Dispatch<React.SetStateAction<[string, string, string]>>;
  updateScore: (nextScore: number) => void;
  setAiComment: (next: string) => void;
  toggleTagId: (tagId: string) => void;
  setReason: (next: string) => void;
  submit: () => void;
}

const resolveInitialIndicatorTuple = (
  rawPath: readonly string[],
  catalog: readonly TeacherIndicatorLevelOne[],
): [string, string, string] => {
  const normalized = normalizeRecordIndicatorPath(rawPath, catalog);
  const firstLevel = catalog.find(item => item.name === normalized[0]) ?? catalog[0];
  const levelOne = normalized[0] || firstLevel?.name || '';
  const levelTwo = normalized[1] || firstLevel?.children[0]?.name || '';
  const matchedLevelTwo = firstLevel?.children.find(item => item.name === levelTwo) ?? firstLevel?.children[0];
  const levelThree = normalized[2] || matchedLevelTwo?.children[0]?.name || '';
  return [levelOne, levelTwo, levelThree];
};

export const useEvaluationRecordEditDraft = ({
  record,
  isEditingOthersRecord,
  termStartDate,
  termEndDate,
  catalog = teacherIndicatorCatalogs.student.levels,
  onSave,
}: {
  record: StudentEvaluationRecord;
  isEditingOthersRecord: boolean;
  termStartDate: string;
  termEndDate: string;
  catalog?: readonly TeacherIndicatorLevelOne[];
  onSave: (update: StudentEvaluationRecordUpdate) => void;
}): EvaluationRecordEditDraftState => {
  const [evaluationDate, setEvaluationDate] = useState(record.evaluation_date);
  const [indicatorPath, setIndicatorPath] = useState<[string, string, string]>(
    () => resolveInitialIndicatorTuple(record.indicatorPath, catalog),
  );
  const [scoreChange, setScoreChange] = useState(record.scoreChange);
  const [aiComment, setAiComment] = useState(record.aiComment);
  const [tagIds, setTagIds] = useState<string[]>(() => normalizeRecordTagIds(record.tagIds));
  const [reason, setReason] = useState('');
  const [validationAttempted, setValidationAttempted] = useState(false);

  useEffect(() => {
    setEvaluationDate(record.evaluation_date);
    setIndicatorPath(resolveInitialIndicatorTuple(record.indicatorPath, catalog));
    setScoreChange(record.scoreChange);
    setAiComment(record.aiComment);
    setTagIds(normalizeRecordTagIds(record.tagIds));
    setReason('');
    setValidationAttempted(false);
  }, [catalog, record.id]);

  const isValid = useMemo(() => (
    Boolean(evaluationDate)
    && evaluationDate >= termStartDate
    && evaluationDate <= termEndDate
    && indicatorPath.every(item => item.trim().length > 0)
    && scoreChange >= -5
    && scoreChange <= 5
  ), [evaluationDate, indicatorPath, scoreChange, termEndDate, termStartDate]);

  const updateScore = (nextScore: number) => {
    let adjusted = nextScore;
    if (adjusted === 0) adjusted += scoreChange > 0 ? -1 : 1;
    setScoreChange(Math.max(-5, Math.min(5, adjusted)));
  };

  const toggleTagId = (tagId: string) => {
    setTagIds(current => toggleRecordTagId(current, tagId));
  };

  const submit = () => {
    setValidationAttempted(true);
    if (!isValid) return;
    onSave({
      evaluation_date: evaluationDate,
      indicatorPath: indicatorPath.map(item => item.trim()),
      scoreChange,
      aiComment: aiComment.trim(),
      tagIds,
      reason: reason.trim(),
    });
  };

  return {
    evaluationDate,
    indicatorPath,
    scoreChange,
    aiComment,
    tagIds,
    reason,
    validationAttempted,
    isValid,
    setEvaluationDate,
    setIndicatorPath,
    updateScore,
    setAiComment,
    toggleTagId,
    setReason,
    submit,
  };
};

interface EvaluationRecordEditFormProps {
  draft: EvaluationRecordEditDraftState;
  timeLabel?: string;
  isEditingOthersRecord: boolean;
  termStartDate: string;
  termEndDate: string;
  catalog?: readonly TeacherIndicatorLevelOne[];
  originalReference?: React.ReactNode;
}

/**
 * 评价编辑核心表单（详情抽屉内嵌编辑与独立编辑页共用）：
 * - 接入学校真实学生指标三级级联选择、晨光晴金公共日期选择、常用分值快选+微调与 AI 评语编辑；
 * - 顶部通过只读插槽保留原始记录/录音对照，绝不修改原始记录。
 */
const EvaluationRecordEditForm: React.FC<EvaluationRecordEditFormProps> = ({
  draft,
  timeLabel,
  isEditingOthersRecord,
  termStartDate,
  termEndDate,
  catalog = teacherIndicatorCatalogs.student.levels,
  originalReference,
}) => {
  const [showIndicatorPicker, setShowIndicatorPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const { tags: schoolTags } = useSchoolRecordTagConfig();
  const selectableTags = useMemo(() => {
    const enabled = getEnabledRecordTags(schoolTags);
    const enabledSet = new Set(enabled.map(tag => tag.id));
    const disabledSelected = sortSchoolRecordTags(schoolTags).filter(
      tag => !enabledSet.has(tag.id) && draft.tagIds.includes(tag.id),
    );
    return [...enabled, ...disabledSelected];
  }, [draft.tagIds, schoolTags]);

  const cascadeOptions = useMemo<readonly [readonly string[], readonly string[], readonly string[]]>(() => {
    const l1Names = catalog.map(item => item.name);
    if (draft.indicatorPath[0] && !l1Names.includes(draft.indicatorPath[0])) {
      l1Names.push(draft.indicatorPath[0]);
    }
    const activeL1 = catalog.find(item => item.name === draft.indicatorPath[0]);
    const l2Names = activeL1 ? activeL1.children.map(item => item.name) : [];
    if (draft.indicatorPath[1] && !l2Names.includes(draft.indicatorPath[1])) {
      l2Names.push(draft.indicatorPath[1]);
    }
    const activeL2 = activeL1?.children.find(item => item.name === draft.indicatorPath[1]);
    const l3Names = activeL2 ? activeL2.children.map(item => item.name) : [];
    if (draft.indicatorPath[2] && !l3Names.includes(draft.indicatorPath[2])) {
      l3Names.push(draft.indicatorPath[2]);
    }
    return [l1Names, l2Names, l3Names];
  }, [catalog, draft.indicatorPath]);

  const handleCascadeChange = (depth: number, value: string) => {
    draft.setIndicatorPath(current => {
      if (depth === 0) {
        const nextL1 = catalog.find(item => item.name === value);
        const firstL2 = nextL1?.children[0];
        const firstL3 = firstL2?.children[0];
        return [value, firstL2?.name ?? current[1], firstL3?.name ?? current[2]];
      }
      if (depth === 1) {
        const currentL1 = catalog.find(item => item.name === current[0]);
        const nextL2 = currentL1?.children.find(item => item.name === value);
        const firstL3 = nextL2?.children[0];
        return [current[0], value, firstL3?.name ?? current[2]];
      }
      return [current[0], current[1], value];
    });
  };

  const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';

  return (
    <div className="space-y-4">
      {originalReference}

      {/* 1. 记录时间（评价日期，接入晨光公共日期选择，自动保留原时分） */}
      <section aria-label="记录时间">
        <h3 className="text-[13px] font-semibold text-[var(--tm-text-primary)]">记录时间</h3>
        <button
          type="button"
          onClick={() => setShowDatePicker(true)}
          aria-haspopup="dialog"
          aria-label={`选择评价日期，当前${draft.evaluationDate}${timeLabel ? ` ${timeLabel}` : ''}`}
          className={`mt-2 flex h-12 w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 text-left transition-colors active:bg-[var(--tm-bg-surface-soft)] ${focusClass}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
            <span className="text-[14px] font-semibold tabular-nums text-[var(--tm-text-primary)]">
              {draft.evaluationDate}
            </span>
            {timeLabel && (
              <span className="text-[12px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
                {timeLabel}
              </span>
            )}
          </span>
          <span className="shrink-0 text-[12px] font-semibold text-[var(--tm-brand-primary-strong)]">修改</span>
        </button>
      </section>

      {/* 2. 评价指标（学校真实三级指标级联选择） */}
      <section aria-label="评价指标">
        <h3 className="text-[13px] font-semibold text-[var(--tm-text-primary)]">评价指标</h3>
        <button
          type="button"
          onClick={() => setShowIndicatorPicker(open => !open)}
          aria-expanded={showIndicatorPicker}
          aria-label={`切换评价指标，当前${draft.indicatorPath.join(' / ')}`}
          className={`mt-2 flex min-h-12 w-full items-center justify-between gap-2 rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 py-2 text-left transition-colors active:bg-[var(--tm-bg-surface-soft)] ${focusClass}`}
        >
          <span className="min-w-0 flex-1 text-[13px] leading-5 text-[var(--tm-text-secondary)]">
            {draft.indicatorPath.map((segment, index) => {
              const isLeaf = index === draft.indicatorPath.length - 1;
              return (
                <React.Fragment key={`${segment}-${index}`}>
                  {index > 0 && <span className="mx-1 opacity-55" aria-hidden="true">/</span>}
                  <span className={isLeaf ? 'font-semibold text-[var(--tm-text-primary)]' : undefined}>
                    {segment}
                  </span>
                </React.Fragment>
              );
            })}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-[var(--tm-brand-primary-strong)]">
            <span>{showIndicatorPicker ? '收起' : '切换'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform [transition-duration:var(--tm-duration-fast)] ${showIndicatorPicker ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        {showIndicatorPicker && (
          <div className="mt-2.5">
            <EvaluationIndicatorCascadePicker
              value={draft.indicatorPath}
              options={cascadeOptions}
              onChange={handleCascadeChange}
            />
          </div>
        )}
      </section>

      {/* 3. 评价分值（常用快选胶囊 + 精确步进微调） */}
      <section aria-label="评价分值">
        <h3 className="text-[13px] font-semibold text-[var(--tm-text-primary)]">评价分值</h3>
        <div className="mt-2 space-y-2.5 rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface-soft)] p-2.5">
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="常用分值快选">
            {SCORE_PRESETS.map(preset => {
              const active = draft.scoreChange === preset;
              const isNeg = preset < 0;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => draft.updateScore(preset)}
                  className={`tm-numeral flex min-h-10 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[13px] font-bold tabular-nums transition-colors [transition-duration:var(--tm-duration-fast)] ${focusClass} ${
                    active
                      ? isNeg
                        ? 'bg-[var(--tm-record-negative-text)] text-[var(--tm-text-inverse)]'
                        : 'bg-[var(--tm-record-positive-text)] text-[var(--tm-text-inverse)]'
                      : isNeg
                        ? 'bg-[var(--tm-bg-surface)] text-[var(--tm-record-negative-text)]'
                        : 'bg-[var(--tm-bg-surface)] text-[var(--tm-record-positive-text)]'
                  }`}
                >
                  {preset > 0 ? `+${preset}` : preset}
                </button>
              );
            })}
          </div>
          <div className="flex h-11 items-center justify-between rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface)] px-1">
            <button
              type="button"
              onClick={() => draft.updateScore(draft.scoreChange - 1)}
              disabled={draft.scoreChange <= -5}
              aria-label="减少评价分值"
              className={`flex h-11 w-11 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] disabled:text-[var(--tm-text-disabled)] ${focusClass}`}
            >
              <Minus className="h-4 w-4" />
            </button>
            <span
              className={`tm-numeral text-[20px] font-bold tabular-nums ${
                draft.scoreChange < 0 ? 'text-[var(--tm-record-negative-text)]' : 'text-[var(--tm-record-positive-text)]'
              }`}
            >
              {draft.scoreChange > 0 ? `+${draft.scoreChange}` : draft.scoreChange}
            </span>
            <button
              type="button"
              onClick={() => draft.updateScore(draft.scoreChange + 1)}
              disabled={draft.scoreChange >= 5}
              aria-label="增加评价分值"
              className={`flex h-11 w-11 items-center justify-center rounded-[var(--tm-radius-control-compact)] text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] disabled:text-[var(--tm-text-disabled)] ${focusClass}`}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. AI 评语（支持自由修改与补充） */}
      <section aria-label="AI 评语">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="evaluation-edit-ai-comment" className="text-[13px] font-semibold text-[var(--tm-text-primary)]">
            AI 评语
          </label>
          <span className="text-[11px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">
            {draft.aiComment.length}/{MAX_AI_COMMENT_LENGTH}
          </span>
        </div>
        <textarea
          id="evaluation-edit-ai-comment"
          value={draft.aiComment}
          maxLength={MAX_AI_COMMENT_LENGTH}
          onChange={event => draft.setAiComment(event.target.value)}
          rows={4}
          placeholder="请输入或微调 AI 生成的评语"
          className="mt-2 min-h-[108px] w-full resize-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-input-border)] bg-[var(--tm-input-bg)] px-3.5 py-2.5 text-[14px] font-medium leading-6 text-[var(--tm-input-text)] outline-none placeholder:text-[var(--tm-input-placeholder)] focus:border-[var(--tm-input-focus-border)] focus:ring-2 focus:ring-[var(--tm-input-focus-ring)]"
        />
      </section>

      {/* 5. 记录标签（多选，仅学校存在启用标签或记录已有历史标签时展示） */}
      {selectableTags.length > 0 && (
        <section aria-label="记录标签">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-[var(--tm-text-primary)]">记录标签</h3>
            <span className="text-[11px] font-medium text-[var(--tm-text-tertiary)]">可多选</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="选择记录标签">
            {selectableTags.map(tag => {
              const active = draft.tagIds.includes(tag.id);
              const palette = getRecordTagColorStyle(tag.color);
              return (
                <button
                  key={tag.id}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => draft.toggleTagId(tag.id)}
                  style={active
                    ? {
                      backgroundColor: palette.activeBg,
                      color: palette.activeText,
                      borderColor: 'transparent',
                    }
                    : {
                      backgroundColor: 'var(--tm-bg-surface-soft)',
                      color: 'var(--tm-text-primary)',
                      borderColor: 'transparent',
                    }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors active:opacity-80 ${focusClass}`}
                >
                  {active ? (
                    <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: palette.dot }} aria-hidden="true" />
                  )}
                  <span>{tag.name}</span>
                  {tag.status === 'disabled' && (
                    <span className="text-[10px] opacity-80">已停用</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {draft.validationAttempted && !draft.isValid && (
        <p role="alert" className="rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-record-negative-bg)] px-3 py-2.5 text-[12px] font-medium text-[var(--tm-record-negative-text)]">
          请完整填写评价信息，分值为 -5 至 +5。
        </p>
      )}

      <MobileSunlitDatePickerSheet
        open={showDatePicker}
        mode="single"
        title="选择评价日期"
        value={draft.evaluationDate}
        min={termStartDate}
        max={termEndDate}
        onConfirm={nextDate => draft.setEvaluationDate(nextDate)}
        onClose={() => setShowDatePicker(false)}
      />
    </div>
  );
};

export default EvaluationRecordEditForm;
