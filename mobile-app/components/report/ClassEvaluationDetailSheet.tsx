import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ImageOff } from "lucide-react";
import {
  getClassEvaluationScoreChange,
  type ClassEvaluationRecord,
} from "../../domain/classEvaluationAssistantV2";
import {
  formatClassReportClassName,
  type ClassReportClass,
} from "../../domain/classEvaluationReport";
import { teacherMobileYellowSheetVariables } from "../../styles/teacherMobileYellowTheme";
import MobileBottomSheet from "../ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../ui/MobileSunlitSheetHeader";

interface ClassEvaluationDetailSheetProps {
  open: boolean;
  resetKey: string;
  title: string;
  /** 抽象到标题下方的一、二级指标路径（如「美净班级 · 班级清洁」），不再在每条记录内重复展示。 */
  subtitle?: string;
  records: ReadonlyArray<ClassEvaluationRecord>;
  classes: ReadonlyArray<ClassReportClass>;
  /** 页面外层是否已锁定到单一年级（锁定后弹窗直接展示该年级下的班级筛选）。 */
  outerGradeLocked: boolean;
  onPreviewImages: (images: string[], index: number) => void;
  onClose: () => void;
}

const PAGE_SIZE = 40;
const zhCollator = new Intl.Collator("zh-CN", {
  numeric: true,
  sensitivity: "base",
});

const formatCompactClassLabel = (className: string, gradeName?: string) => {
  if (!gradeName || !className.startsWith(gradeName)) return className;
  const trimmed = className.slice(gradeName.length).trim();
  return trimmed || className;
};

const RecordThumb: React.FC<{
  src: string;
  alt: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}> = ({ src, alt, onClick }) => {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={alt}
      aria-haspopup="dialog"
      className="class-report-v2-record-thumb"
    >
      {failed ? (
        <span className="flex h-full w-full items-center justify-center text-[var(--tm-text-tertiary)]">
          <ImageOff className="h-4 w-4" aria-hidden="true" />
        </span>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </button>
  );
};

/**
 * 班评 2.0 评价明细弹窗（连续流水 + 微标签分层排版）：
 * - 指标归属收敛至标题副行；每条保持连续流水展示，无外框卡片；
 * - 顶行以浅晴空班名徽章 + 同行弱化日期 + 右上角固定纯分值建立清晰锚点，正文原因以 14px 主墨色作视觉主角；
 * - 底部居中 12px 微箭头提示收展，点击整条记录即可原地展开/收起（评价人 + 计分规则）。
 */
const ClassEvaluationDetailSheet: React.FC<ClassEvaluationDetailSheetProps> = ({
  open,
  resetKey,
  title,
  subtitle,
  records,
  classes,
  outerGradeLocked,
  onPreviewImages,
  onClose,
}) => {
  const [selectedGradeId, setSelectedGradeId] = useState<string>("all");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // 仅在重新打开弹窗或外部周期/方向/指标变化时重置，预览大图关闭后严格保留筛选与展开态
  useEffect(() => {
    if (!open) return;
    setSelectedGradeId("all");
    setSelectedClassId("all");
    setExpandedIds(new Set());
    setVisibleCount(PAGE_SIZE);
  }, [open, resetKey]);

  const { classMap, gradeOrderMap } = useMemo(() => {
    const map = new Map<string, ClassReportClass>();
    const order = new Map<string, number>();
    classes.forEach((item) => {
      map.set(item.id, item);
      if (!order.has(item.gradeId)) order.set(item.gradeId, order.size);
    });
    return { classMap: map, gradeOrderMap: order };
  }, [classes]);

  const availableGrades = useMemo(() => {
    const map = new Map<string, string>();
    for (const record of records) {
      const info = classMap.get(record.classId);
      if (info && !map.has(info.gradeId)) {
        map.set(info.gradeId, info.gradeName);
      }
    }
    return Array.from(map.entries())
      .sort(
        (a, b) =>
          (gradeOrderMap.get(a[0]) ?? 999) - (gradeOrderMap.get(b[0]) ?? 999),
      )
      .map(([id, name]) => ({ id, name }));
  }, [classMap, gradeOrderMap, records]);

  const showGradeFilter = !outerGradeLocked && availableGrades.length > 1;
  const activeGradeId =
    showGradeFilter &&
    selectedGradeId !== "all" &&
    availableGrades.some((item) => item.id === selectedGradeId)
      ? selectedGradeId
      : "all";

  const gradeFilteredRecords = useMemo(() => {
    if (activeGradeId === "all") return records;
    return records.filter(
      (record) => classMap.get(record.classId)?.gradeId === activeGradeId,
    );
  }, [activeGradeId, classMap, records]);

  const availableClasses = useMemo(() => {
    const map = new Map<
      string,
      { id: string; fullName: string; shortName: string }
    >();
    const stripGrade = outerGradeLocked || activeGradeId !== "all";
    for (const record of gradeFilteredRecords) {
      if (map.has(record.classId)) continue;
      const info = classMap.get(record.classId);
      const fullName = formatClassReportClassName(info, record.classId);
      map.set(record.classId, {
        id: record.classId,
        fullName,
        shortName: stripGrade
          ? formatCompactClassLabel(fullName, info?.gradeName)
          : fullName,
      });
    }
    return Array.from(map.values()).sort((a, b) =>
      zhCollator.compare(a.fullName, b.fullName),
    );
  }, [activeGradeId, classMap, gradeFilteredRecords, outerGradeLocked]);

  // 选定年级后（或外层已锁定单年级时）即使只有 1 个班级也展示班级筛选项，保持交互预期一致
  const showClassFilter =
    availableClasses.length >= 1 &&
    (!showGradeFilter || activeGradeId !== "all");

  const activeClassId =
    showClassFilter &&
    selectedClassId !== "all" &&
    availableClasses.some((item) => item.id === selectedClassId)
      ? selectedClassId
      : "all";

  const filteredRecords = useMemo(() => {
    if (activeClassId === "all") return gradeFilteredRecords;
    return gradeFilteredRecords.filter(
      (record) => record.classId === activeClassId,
    );
  }, [activeClassId, gradeFilteredRecords]);

  const visibleRecords = filteredRecords.slice(0, visibleCount);
  const remainingCount = filteredRecords.length - visibleRecords.length;

  const handleSelectGrade = (nextGradeId: string) => {
    if (nextGradeId === activeGradeId) return;
    setSelectedGradeId(nextGradeId);
    setSelectedClassId("all");
    setVisibleCount(PAGE_SIZE);
  };

  const handleSelectClass = (nextClassId: string) => {
    if (nextClassId === activeClassId) return;
    setSelectedClassId(nextClassId);
    setVisibleCount(PAGE_SIZE);
  };

  const toggleExpand = (recordId: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(recordId)) next.delete(recordId);
      else next.add(recordId);
      return next;
    });
  };

  return (
    <MobileBottomSheet
      sheetClassName="class-report-v2-sheet tm-gold-sheet"
      themeVariables={teacherMobileYellowSheetVariables as React.CSSProperties}
      showHandle={false}
      contentLayout="fill"
      contentInset="none"
      flushContentBottom
      open={open}
      title={title}
      header={
        <MobileSunlitSheetHeader
          title={title}
          subtitle={subtitle}
          onClose={onClose}
        />
      }
      onClose={onClose}
      size="tall"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {(showGradeFilter || showClassFilter) && (
          <div className="class-report-v2-detail-filters shrink-0">
            {showGradeFilter && (
              <div
                role="tablist"
                aria-label="按年级筛选明细"
                className="class-report-v2-detail-filter-row no-scrollbar"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeGradeId === "all"}
                  onClick={() => handleSelectGrade("all")}
                  className="class-report-v2-detail-chip"
                >
                  <span>全部年级</span>
                </button>
                {availableGrades.map((grade) => (
                  <button
                    key={grade.id}
                    type="button"
                    role="tab"
                    aria-selected={activeGradeId === grade.id}
                    onClick={() => handleSelectGrade(grade.id)}
                    className="class-report-v2-detail-chip"
                  >
                    <span>{grade.name}</span>
                  </button>
                ))}
              </div>
            )}

            {showClassFilter && (
              <div
                role="tablist"
                aria-label="按班级筛选明细"
                className="class-report-v2-detail-filter-row no-scrollbar"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeClassId === "all"}
                  onClick={() => handleSelectClass("all")}
                  className={`class-report-v2-detail-chip ${showGradeFilter ? "class-report-v2-detail-chip--sub" : ""}`}
                >
                  <span>{showGradeFilter ? "全部班级" : "全部"}</span>
                </button>
                {availableClasses.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={activeClassId === item.id}
                    onClick={() => handleSelectClass(item.id)}
                    className={`class-report-v2-detail-chip ${showGradeFilter ? "class-report-v2-detail-chip--sub" : ""}`}
                  >
                    <span>{item.shortName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="tm-gold-sheet-body tm-bottom-action-safe-area min-h-0 flex-1 overflow-y-auto no-scrollbar">
          {visibleRecords.length ? (
            <div className="class-report-v2-record-list">
              {visibleRecords.map((record) => {
                const score = getClassEvaluationScoreChange(record);
                const classInfo = classMap.get(record.classId);
                const displayClassName = formatClassReportClassName(
                  classInfo,
                  record.classId,
                );
                const expanded = expandedIds.has(record.id);
                const images = record.images ?? [];
                const evaluatorName = record.evaluator || "值周教师";

                return (
                  <article
                    key={record.id}
                    onClick={() => toggleExpand(record.id)}
                    className={`class-report-v2-record-item ${expanded ? "is-expanded" : ""}`}
                  >
                    <div className="class-report-v2-record-head">
                      <span className="class-report-v2-record-class-tag truncate">
                        {displayClassName}
                      </span>
                      <strong
                        className={`class-report-v2-record-score shrink-0 tabular-nums ${
                          score > 0
                            ? "text-[var(--tm-chart-positive-text)]"
                            : "text-[var(--tm-chart-negative-text)]"
                        }`}
                      >
                        {score > 0 ? "+" : ""}
                        {score}
                      </strong>
                    </div>

                    <p
                      className={`class-report-v2-record-finding ${expanded ? "" : "line-clamp-2"}`}
                    >
                      {record.finding}
                    </p>

                    {images.length > 0 && (
                      <div
                        className="class-report-v2-record-photos"
                        role="group"
                        aria-label={`${displayClassName}现场照片`}
                      >
                        {images.map((src, index) => (
                          <RecordThumb
                            key={`${record.id}-img-${index}`}
                            src={src}
                            alt={`查看${displayClassName}现场照片第 ${index + 1} 张`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onPreviewImages(images, index);
                            }}
                          />
                        ))}
                      </div>
                    )}

                    <div className="class-report-v2-record-foot">
                      <time
                        dateTime={record.date}
                        className="class-report-v2-record-date tabular-nums"
                      >
                        {record.date}
                      </time>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`${expanded ? "收起" : "展开"}${displayClassName}评价详情`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleExpand(record.id);
                        }}
                        className="class-report-v2-record-expand-btn"
                      >
                        <ChevronDown
                          aria-hidden="true"
                          className={`class-report-v2-record-chevron h-3.5 w-3.5 ${expanded ? "is-expanded" : ""}`}
                          strokeWidth={2.2}
                        />
                      </button>
                    </div>

                    {expanded && (
                      <dl className="class-report-v2-record-extra">
                        <div className="class-report-v2-record-extra-row">
                          <dt>评价人</dt>
                          <dd>{evaluatorName}</dd>
                        </div>
                        {record.rule && (
                          <div className="class-report-v2-record-extra-row">
                            <dt>计分规则</dt>
                            <dd>{record.rule}</dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </article>
                );
              })}

              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  className="class-report-v2-record-more"
                >
                  展开更多（剩余 {remainingCount} 条）
                </button>
              )}
            </div>
          ) : (
            <p className="py-12 text-center text-[14px] font-medium text-[var(--tm-text-secondary)]">
              当前筛选暂无评价记录
            </p>
          )}
        </div>
      </div>
    </MobileBottomSheet>
  );
};

export default ClassEvaluationDetailSheet;
