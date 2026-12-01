import React from "react";
import type { ClassReportDirection } from "../../domain/classEvaluationReport";

export interface ClassEvaluationDirectionTabItem {
  value: ClassReportDirection;
  label: string;
  count: number;
}

interface ClassEvaluationDirectionTabsProps {
  value: ClassReportDirection;
  items: ReadonlyArray<ClassEvaluationDirectionTabItem>;
  onChange: (value: ClassReportDirection) => void;
  panelId: string;
  ariaLabel?: string;
}

// 一体化选中页签白色斜切底板：左右各用单条闭合矢量路径覆盖整个选中面与斜切弧，
// 配合 xMaxYMid/xMinYMid slice 锁定 1:1 弧形比例，从根源消除矩形与弧角拼接产生的中间细线。
const ACTIVE_TAB_PATH_LEFT =
  "M0,0 L1156,0 C1164,0 1167.5,6 1170.5,16 L1176.5,36 C1179.5,44 1182.5,48 1188,48 L0,48 Z";

const ACTIVE_TAB_PATH_RIGHT =
  "M1200,0 L44,0 C36,0 32.5,6 29.5,16 L23.5,36 C20.5,44 17.5,48 12,48 L1200,48 Z";

const ActiveTabSurface: React.FC<{ side: "left" | "right" }> = ({ side }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1200 48"
    preserveAspectRatio={side === "left" ? "xMaxYMid slice" : "xMinYMid slice"}
    className={`class-report-v2-tab-surface class-report-v2-tab-surface--${side}`}
  >
    <path
      d={side === "left" ? ACTIVE_TAB_PATH_LEFT : ACTIVE_TAB_PATH_RIGHT}
      fill="var(--tm-bg-surface)"
    />
  </svg>
);

const ClassEvaluationDirectionTabs: React.FC<
  ClassEvaluationDirectionTabsProps
> = ({ value, items, onChange, panelId, ariaLabel = "评价明细" }) => {
  const selectedIndex = items.findIndex((item) => item.value === value);
  const activeSide: "left" | "right" | null =
    selectedIndex === 0
      ? "left"
      : selectedIndex === items.length - 1 && selectedIndex > 0
        ? "right"
        : null;

  return (
    <div
      className="class-report-v2-direction-tabs"
      role="tablist"
      aria-label={ariaLabel}
    >
      {activeSide && <ActiveTabSurface side={activeSide} />}
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => {
              const next =
                event.key === "ArrowRight"
                  ? (index + 1) % items.length
                  : event.key === "ArrowLeft"
                    ? (index - 1 + items.length) % items.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? items.length - 1
                        : undefined;
              if (next === undefined) return;
              event.preventDefault();
              onChange(items[next].value);
              event.currentTarget.parentElement
                ?.querySelectorAll<HTMLButtonElement>('button[role="tab"]')
                [next]?.focus();
            }}
            className={`class-report-v2-direction-tab ${selected ? "is-selected" : ""}`}
          >
            <span className="class-report-v2-direction-tab-inner">
              {selected && (
                <span
                  aria-hidden="true"
                  className="class-report-v2-direction-tab-glow"
                />
              )}
              <span className="class-report-v2-direction-tab-label">
                {item.label}
              </span>
              <span className="class-report-v2-direction-tab-count tabular-nums">
                {item.count}条
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default ClassEvaluationDirectionTabs;
