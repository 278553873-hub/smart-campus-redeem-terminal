import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { EDUCATION_NEBULA_PALETTE } from '../shared/educationCategoryPalette';
import {
  getTermReportNebulaPreviewSnapshot,
  resetTermReportNebulaOverride,
  setTermReportNebulaArmShape,
  setTermReportNebulaBackdrop,
  setTermReportNebulaOverrideRows,
  subscribeTermReportNebulaPreview,
  type NebulaPreviewDimensionRow,
} from '../shared/termReportNebulaPreviewStore';

interface NebulaPreset {
  id: string;
  label: string;
  rows: NebulaPreviewDimensionRow[];
}

const NEBULA_PRESETS: readonly NebulaPreset[] = [
  {
    id: 'four-char-eight-note',
    label: '4字名+8字备注',
    rows: [
      { label: '德行合一', description: '良好品格与责任心', baseScore: 64, score: 90 },
      { label: '勤学乐创', description: '自主探究与创新力', baseScore: 68, score: 94 },
      { label: '健体润心', description: '身心健康阳光运动', baseScore: 60, score: 82 },
      { label: '诗情雅趣', description: '审美感知与艺术力', baseScore: 66, score: 88 },
      { label: '博观笃行', description: '劳动习惯与实践力', baseScore: 62, score: 86 },
    ],
  },
  {
    id: 'real-six-negative',
    label: '真实六育(含-114)',
    rows: [
      { label: '求真', baseScore: 0, score: 64, referenceMedian: 63.5, referenceMax: 109 },
      { label: '乐健', baseScore: 0, score: 22, referenceMedian: 22.0, referenceMax: 55 },
      { label: '尚美', baseScore: 0, score: 26, referenceMedian: 14.0, referenceMax: 30 },
      { label: '悦群', baseScore: 0, score: 3, referenceMedian: 3.0, referenceMax: 12 },
      { label: '从善', baseScore: 0, score: -114, referenceMedian: 3.0, referenceMax: 32 },
      { label: '学活', baseScore: 0, score: 4, referenceMedian: 1.0, referenceMax: 4 },
    ],
  },
  {
    id: 'five-60-gap',
    label: '五育60分拉开',
    rows: [
      { label: '崇德', description: '德育', baseScore: 60, score: 88 },
      { label: '求知', description: '智育', baseScore: 60, score: 96 },
      { label: '向阳', description: '体育', baseScore: 60, score: 62 },
      { label: '尚美', description: '美育', baseScore: 60, score: 78 },
      { label: '躬行', description: '劳育', baseScore: 60, score: 54 },
    ],
  },
  {
    id: 'all-zero',
    label: '全零/负分',
    rows: [
      { label: '崇德', description: '德育', baseScore: 0, score: 0 },
      { label: '求知', description: '智育', baseScore: 0, score: 0 },
      { label: '向阳', description: '体育', baseScore: 0, score: -3 },
      { label: '尚美', description: '美育', baseScore: 0, score: 0 },
      { label: '躬行', description: '劳育', baseScore: 0, score: -1 },
    ],
  },
];

const EXTRA_DIM_CANDIDATES: ReadonlyArray<{
  shortLabel: string;
  shortDesc: string;
  longLabel: string;
  longDesc: string;
}> = [
  { shortLabel: '悦群', shortDesc: '群育', longLabel: '积极交往', longDesc: '同伴合作与沟通力' },
  { shortLabel: '润心', shortDesc: '心育', longLabel: '阳光心态', longDesc: '情绪管理与抗挫力' },
  { shortLabel: '善创', shortDesc: '科创', longLabel: '数字素养', longDesc: '科学思维与创造力' },
  { shortLabel: '乐读', shortDesc: '阅读', longLabel: '阅读表达', longDesc: '深度阅读与表达力' },
  { shortLabel: '笃行', shortDesc: '实践', longLabel: '社会实践', longDesc: '生活自理与行动力' },
];

/**
 * 学期报告「星云 / 雷达分值模拟预览卡」（挂载于手机壳右侧外侧，不影响手机端真实界面）。
 * 普通版与川大附小定制版共用：支持自由修改每一育的基础分、当前分、增删维度或套用 4字名+8字备注 等预设，左侧图表实时响应。
 */
const TermReportNebulaPreviewControls: React.FC = () => {
  const [snapshot, setSnapshot] = useState(getTermReportNebulaPreviewSnapshot);
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    return subscribeTermReportNebulaPreview(() => {
      setSnapshot(getTermReportNebulaPreviewSnapshot());
    });
  }, []);

  if (!snapshot.active) return null;

  const rows = snapshot.overrideRows ?? snapshot.defaultRows;
  const effectiveArmShape = snapshot.armShapeOverridden ? snapshot.armShape : snapshot.defaultArmShape;
  const isModified =
    snapshot.overrideRows !== null
    || snapshot.backdrop !== 'dark'
    || snapshot.armShapeOverridden;

  const commitRows = (nextRows: NebulaPreviewDimensionRow[], clearDrafts = false) => {
    if (clearDrafts) setDraftInputs({});
    setTermReportNebulaOverrideRows(nextRows);
  };

  const handleReset = () => {
    setDraftInputs({});
    resetTermReportNebulaOverride();
  };

  const handleInputChange = (
    index: number,
    field: 'baseScore' | 'score',
    rawValue: string,
  ) => {
    const key = `${index}-${field}`;
    // 允许自由清空或先敲负号“-”，不抢光标
    if (!/^-?\d*\.?\d*$/.test(rawValue)) return;
    setDraftInputs(prev => ({ ...prev, [key]: rawValue }));

    const trimmed = rawValue.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;

    const next = rows.map((row, idx) => {
      if (idx !== index) return row;
      return {
        ...row,
        [field]: parsed,
      };
    });
    commitRows(next);
  };

  const handleInputBlur = (index: number, field: 'baseScore' | 'score') => {
    const key = `${index}-${field}`;
    setDraftInputs(prev => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleBatchBaseScore = (baseScore: number) => {
    commitRows(rows.map(row => ({ ...row, baseScore })), true);
  };

  const handleAddDimension = () => {
    if (rows.length >= 8) return;
    const used = new Set(rows.map(r => r.label));
    const useLongMode = rows.some(r => Array.from(r.label).length >= 4 && Array.from(r.description ?? '').length >= 5);
    const matched = EXTRA_DIM_CANDIDATES.find(item =>
      !used.has(useLongMode ? item.longLabel : item.shortLabel)
      && !used.has(item.longLabel)
      && !used.has(item.shortLabel),
    );
    const nextLabel = matched
      ? (useLongMode ? matched.longLabel : matched.shortLabel)
      : (useLongMode ? `综合素养${rows.length + 1}` : `维度${rows.length + 1}`);
    const nextDesc = matched
      ? (useLongMode ? matched.longDesc : matched.shortDesc)
      : (useLongMode ? '综合实践与成长力' : undefined);
    const defaultBase = rows[0]?.baseScore ?? 60;
    commitRows([
      ...rows,
      { label: nextLabel, description: nextDesc, baseScore: defaultBase, score: defaultBase + 18 },
    ], true);
  };

  const handleRemoveDimension = (index: number) => {
    if (rows.length <= 3) return;
    commitRows(rows.filter((_, idx) => idx !== index), true);
  };

  return (
    <section
      className="w-full shrink-0 self-start rounded-2xl border border-slate-200/85 bg-white/95 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl max-[900px]:hidden"
      aria-label="成长星云分值模拟预览"
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-100 pb-2">
        <div className="flex min-w-0 items-center gap-1">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
          <h2 className="m-0 truncate text-[12px] font-bold text-slate-800">星云分值预览</h2>
        </div>
        <button
          type="button"
          onClick={handleReset}
          disabled={!isModified}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-default disabled:opacity-40"
        >
          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
          <span>恢复</span>
        </button>
      </div>

      {/* 视觉风格切换：图表样式（成长星云/太阳光谱/雷达图）+ 画布背景（黑色/白色） */}
      <div className="mt-2 space-y-1.5 border-b border-slate-100 pb-2">
        <div className="space-y-1 text-[10px] text-slate-500">
          <span>图表样式</span>
          <div className="grid grid-cols-3 gap-0.5 rounded-md bg-slate-100 p-0.5" role="tablist" aria-label="图表样式切换">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveArmShape === 'spiral'}
              onClick={() => setTermReportNebulaArmShape('spiral')}
              className={`rounded px-1 py-1 text-[10px] font-semibold transition-colors ${effectiveArmShape === 'spiral' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              成长星云
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveArmShape === 'radial'}
              onClick={() => setTermReportNebulaArmShape('radial')}
              className={`rounded px-1 py-1 text-[10px] font-semibold transition-colors ${effectiveArmShape === 'radial' ? 'bg-amber-400 text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              太阳光谱
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveArmShape === 'radar'}
              onClick={() => setTermReportNebulaArmShape('radar')}
              className={`rounded px-1 py-1 text-[10px] font-semibold transition-colors ${effectiveArmShape === 'radar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              雷达图
            </button>
          </div>
        </div>
        {effectiveArmShape !== 'radar' && (
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
            <span>画布背景</span>
            <div className="inline-flex rounded-md bg-slate-100 p-0.5" role="tablist" aria-label="画布背景切换">
              <button
                type="button"
                role="tab"
                aria-selected={snapshot.backdrop === 'dark'}
                onClick={() => setTermReportNebulaBackdrop('dark')}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${snapshot.backdrop === 'dark' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                黑色
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={snapshot.backdrop === 'light'}
                onClick={() => setTermReportNebulaBackdrop('light')}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${snapshot.backdrop === 'light' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                白色
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 典型场景快捷切换（含 4字名+8字备注 长文本压测） */}
      <div className="mt-2 grid grid-cols-2 gap-1">
        {NEBULA_PRESETS.map(preset => (
          <button
            key={preset.id}
            type="button"
            onClick={() => commitRows(preset.rows.map(item => ({ ...item })), true)}
            className="truncate rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] font-medium text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
            title={preset.label}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* 批量基础分快捷设置 */}
      <div className="mt-2 flex items-center justify-between gap-1.5 text-[10px] text-slate-500">
        <span>一键基础分</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleBatchBaseScore(60)}
            className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-200"
          >
            全设60
          </button>
          <button
            type="button"
            onClick={() => handleBatchBaseScore(0)}
            className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-200"
          >
            全设0
          </button>
        </div>
      </div>

      {/* 每一育基础分 / 当前分实时编辑表 */}
      <div className="mt-2 space-y-1">
        <div className="grid grid-cols-[minmax(0,1fr)_48px_48px_18px] items-center gap-1 px-1 text-[10px] font-semibold text-slate-400">
          <span>维度</span>
          <span className="text-center">基础分</span>
          <span className="text-center">当前分</span>
          <span />
        </div>

        {rows.map((row, index) => {
          const color = EDUCATION_NEBULA_PALETTE[index % EDUCATION_NEBULA_PALETTE.length];
          const baseKey = `${index}-baseScore`;
          const scoreKey = `${index}-score`;
          const baseDisplay = baseKey in draftInputs ? draftInputs[baseKey] : String(row.baseScore);
          const scoreDisplay = scoreKey in draftInputs ? draftInputs[scoreKey] : String(row.score);
          const tooltipText = row.description ? `${row.label}（${row.description}）` : row.label;
          return (
            <div
              key={`${row.label}-${index}`}
              className="grid grid-cols-[minmax(0,1fr)_48px_48px_18px] items-center gap-1 rounded-lg bg-slate-50/90 px-1.5 py-1"
            >
              <div className="flex min-w-0 items-center gap-1">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: `rgb(${color.rgb[0]}, ${color.rgb[1]}, ${color.rgb[2]})` }}
                  aria-hidden="true"
                />
                <span className="truncate text-[11px] font-semibold text-slate-700" title={tooltipText}>
                  {row.label}
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                aria-label={`${row.label}基础分`}
                value={baseDisplay}
                onChange={event => handleInputChange(index, 'baseScore', event.target.value)}
                onBlur={() => handleInputBlur(index, 'baseScore')}
                className="h-6 w-full rounded border border-slate-200 bg-white px-1 text-center text-[11px] font-semibold tabular-nums text-slate-700 outline-none focus:border-sky-400"
              />
              <input
                type="text"
                inputMode="numeric"
                aria-label={`${row.label}当前分`}
                value={scoreDisplay}
                onChange={event => handleInputChange(index, 'score', event.target.value)}
                onBlur={() => handleInputBlur(index, 'score')}
                className="h-6 w-full rounded border border-slate-200 bg-white px-1 text-center text-[11px] font-semibold tabular-nums text-slate-900 outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={() => handleRemoveDimension(index)}
                disabled={rows.length <= 3}
                aria-label={`移除${row.label}`}
                className="flex h-6 w-[18px] items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-25"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={handleAddDimension}
          disabled={rows.length >= 8}
          className="inline-flex items-center gap-0.5 rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition-colors hover:border-sky-400 hover:text-sky-700 disabled:opacity-40"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>加一育({rows.length}/8)</span>
        </button>
        <span className="text-[10px] text-slate-400">可填负分</span>
      </div>

      <p className="mb-0 mt-1.5 text-[10px] leading-relaxed text-slate-400">
        仅用于本地效果预览，不改变真实数据。
      </p>
    </section>
  );
};

export default TermReportNebulaPreviewControls;
