import React, { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  getStudentDetailIndicatorPreviewSnapshot,
  resetStudentDetailIndicatorPreview,
  setStudentDetailIndicatorPreviewItems,
  subscribeStudentDetailIndicatorPreview,
  type StudentDetailIndicatorPreviewItem,
} from '../shared/studentDetailIndicatorPreviewStore';

interface IndicatorPreset {
  id: string;
  label: string;
  items: StudentDetailIndicatorPreviewItem[] | null;
}

const MIN_INDICATORS = 1;
const MAX_INDICATORS = 10;
const MAX_INDICATOR_NAME_CHARS = 12;

const EXTRA_INDICATOR_CANDIDATES: readonly { name: string; demoNetScore: number }[] = [
  { name: '科创实践', demoNetScore: 34 },
  { name: '阳光心理', demoNetScore: 22 },
  { name: '国际视野', demoNetScore: 18 },
  { name: '书香阅读', demoNetScore: 41 },
  { name: '社会担当', demoNetScore: 15 },
  { name: '数字素养', demoNetScore: 28 },
  { name: '家校共育', demoNetScore: 12 },
  { name: '习惯养成', demoNetScore: 26 },
  { name: '综合拓展', demoNetScore: 16 },
  { name: '个性特长', demoNetScore: 20 },
];

const INDICATOR_PRESETS: readonly IndicatorPreset[] = [
  {
    id: 'default-two-char',
    label: '默认(2字)',
    items: null,
  },
  {
    id: 'four-char-five',
    label: '4字五育',
    items: [
      { id: 'preview-four-1', name: '德行合一', demoNetScore: 19 },
      { id: 'preview-four-2', name: '勤学乐创', demoNetScore: 190 },
      { id: 'preview-four-3', name: '健体润心', demoNetScore: 29 },
      { id: 'preview-four-4', name: '诗情雅趣', demoNetScore: 10 },
      { id: 'preview-four-5', name: '博观笃行', demoNetScore: 19 },
    ],
  },
  {
    id: 'four-char-six',
    label: '4字六育',
    items: [
      { id: 'preview-six-1', name: '德行合一', demoNetScore: 19 },
      { id: 'preview-six-2', name: '勤学乐创', demoNetScore: 190 },
      { id: 'preview-six-3', name: '健体润心', demoNetScore: 29 },
      { id: 'preview-six-4', name: '诗情雅趣', demoNetScore: 10 },
      { id: 'preview-six-5', name: '博观笃行', demoNetScore: 19 },
      { id: 'preview-six-6', name: '科创实践', demoNetScore: 34 },
    ],
  },
  {
    id: 'four-char-eight',
    label: '8项长指标',
    items: [
      { id: 'preview-eight-1', name: '德行合一', demoNetScore: 19 },
      { id: 'preview-eight-2', name: '勤学乐创', demoNetScore: 190 },
      { id: 'preview-eight-3', name: '健体润心', demoNetScore: 29 },
      { id: 'preview-eight-4', name: '诗情雅趣', demoNetScore: 10 },
      { id: 'preview-eight-5', name: '博观笃行', demoNetScore: 19 },
      { id: 'preview-eight-6', name: '科创实践', demoNetScore: 34 },
      { id: 'preview-eight-7', name: '阳光心理', demoNetScore: 22 },
      { id: 'preview-eight-8', name: '书香阅读', demoNetScore: 41 },
    ],
  },
];

const createNextIndicator = (existing: readonly StudentDetailIndicatorPreviewItem[]): StudentDetailIndicatorPreviewItem => {
  const usedNames = new Set(existing.map(item => item.name.trim()));
  const candidate = EXTRA_INDICATOR_CANDIDATES.find(item => !usedNames.has(item.name));
  const index = existing.length + 1;
  return {
    id: `preview-custom-${Date.now()}-${index}`,
    name: candidate?.name ?? `特色指标${index}`,
    demoNetScore: candidate?.demoNetScore ?? 16 + (index % 5) * 6,
  };
};

/**
 * 学生个人详情页「学校一级指标预览控件卡片」（挂载在手机壳右侧外侧，不影响手机端真实界面）。
 * 支持实时自定义学校有多少个一级指标、每个指标的名称与字数，并可一键套用 4 字五育 / 六育 / 八项等预设。
 */
const StudentDetailIndicatorPreviewControls: React.FC = () => {
  const [snapshot, setSnapshot] = useState(getStudentDetailIndicatorPreviewSnapshot);

  useEffect(() => subscribeStudentDetailIndicatorPreview(() => {
    setSnapshot(getStudentDetailIndicatorPreviewSnapshot());
  }), []);

  if (!snapshot.active) return null;

  const items = snapshot.overrideItems ?? snapshot.defaultItems;
  const isModified = snapshot.overrideItems !== null;

  const commitItems = (nextItems: StudentDetailIndicatorPreviewItem[] | null) => {
    setStudentDetailIndicatorPreviewItems(nextItems);
  };

  const handleCountDelta = (delta: -1 | 1) => {
    const nextCount = Math.max(MIN_INDICATORS, Math.min(MAX_INDICATORS, items.length + delta));
    if (nextCount === items.length) return;
    if (nextCount < items.length) {
      commitItems(items.slice(0, nextCount).map(item => ({ ...item })));
      return;
    }
    const nextItems = items.map(item => ({ ...item }));
    while (nextItems.length < nextCount) {
      nextItems.push(createNextIndicator(nextItems));
    }
    commitItems(nextItems);
  };

  const handleNameChange = (index: number, nextName: string) => {
    const trimmedMax = Array.from(nextName).slice(0, MAX_INDICATOR_NAME_CHARS).join('');
    const nextItems = items.map((item, idx) => (
      idx === index ? { ...item, name: trimmedMax } : { ...item }
    ));
    commitItems(nextItems);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= MIN_INDICATORS) return;
    commitItems(items.filter((_, idx) => idx !== index).map(item => ({ ...item })));
  };

  const handleAddItem = () => {
    if (items.length >= MAX_INDICATORS) return;
    commitItems([...items.map(item => ({ ...item })), createNextIndicator(items)]);
  };

  return (
    <section
      className="w-full shrink-0 self-start rounded-2xl border border-slate-200/85 bg-white/95 p-2.5 shadow-[0_12px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur-xl"
      aria-label="学生详情学校指标预览配置"
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-100 pb-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <h2 className="m-0 truncate text-[12px] font-bold text-slate-800">学校指标预览</h2>
        </div>
        <button
          type="button"
          onClick={() => resetStudentDetailIndicatorPreview()}
          disabled={!isModified}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-default disabled:opacity-40"
        >
          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
          <span>恢复</span>
        </button>
      </div>

      {/* 典型学校场景快捷切换 */}
      <div className="mt-2 grid grid-cols-2 gap-1">
        {INDICATOR_PRESETS.map(preset => (
          <button
            key={preset.id}
            type="button"
            onClick={() => commitItems(preset.items ? preset.items.map(item => ({ ...item })) : null)}
            className="truncate rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] font-medium text-slate-600 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
            title={preset.label}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* 学校一级指标数量调节 */}
      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50/90 px-2 py-1.5">
        <span className="text-[11px] font-semibold text-slate-600">指标数量</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleCountDelta(-1)}
            disabled={items.length <= MIN_INDICATORS}
            aria-label="减少一个指标"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-35"
          >
            <Minus className="h-3 w-3" aria-hidden="true" />
          </button>
          <span className="min-w-[24px] text-center text-[12px] font-bold tabular-nums text-slate-800">
            {items.length}
          </span>
          <button
            type="button"
            onClick={() => handleCountDelta(1)}
            disabled={items.length >= MAX_INDICATORS}
            aria-label="增加一个指标"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-35"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 每个指标名称逐项编辑（支持自由输入不同字数） */}
      <div className="mt-2 max-h-[220px] space-y-1 overflow-y-auto pr-0.5">
        {items.map((item, index) => (
          <div
            key={item.id}
            className="grid grid-cols-[18px_minmax(0,1fr)_20px] items-center gap-1 rounded-lg bg-slate-50/90 px-1.5 py-1"
          >
            <span className="text-center text-[10px] font-semibold tabular-nums text-slate-400">
              {index + 1}
            </span>
            <input
              type="text"
              aria-label={`第 ${index + 1} 个指标名称`}
              value={item.name}
              placeholder={`指标${index + 1}`}
              maxLength={MAX_INDICATOR_NAME_CHARS}
              onChange={event => handleNameChange(index, event.target.value)}
              className="h-6 w-full min-w-0 rounded border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-800 outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={() => handleRemoveItem(index)}
              disabled={items.length <= MIN_INDICATORS}
              aria-label={`删除指标${item.name || index + 1}`}
              className="flex h-6 w-5 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-25"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={handleAddItem}
          disabled={items.length >= MAX_INDICATORS}
          className="inline-flex items-center gap-0.5 rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition-colors hover:border-amber-400 hover:text-amber-800 disabled:opacity-40"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>新增指标({items.length}/{MAX_INDICATORS})</span>
        </button>
        <span className="text-[10px] text-slate-400">最多{MAX_INDICATOR_NAME_CHARS}字</span>
      </div>

      <p className="mb-0 mt-1.5 text-[10px] leading-relaxed text-slate-400">
        仅用于本地效果预览，不改变真实学校配置。
      </p>
    </section>
  );
};

export default StudentDetailIndicatorPreviewControls;
