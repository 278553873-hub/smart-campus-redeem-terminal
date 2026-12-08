import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, FileSpreadsheet, FileText } from "lucide-react";
import { downloadReportFile } from "../../utils/reportFileDownload";
import MobileBottomSheet from "../ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../ui/MobileSunlitSheetHeader";
import ReportExportPreview, {
  type ReportExportDocument,
  type ReportExportFormat,
  type ReportExportProgress,
} from "./ReportExportPreview";
import "./ReportExportSheet.css";

export interface ReportExportOptionItem<K extends string = string> {
  key: K;
  title: string;
  hint?: string;
}

export interface ReportExportOptionGroup<K extends string = string> {
  id: string;
  title: string;
  items: ReadonlyArray<ReportExportOptionItem<K>>;
}

export interface ReportExportSheetProps<K extends string = string> {
  open: boolean;
  subtitle: string;
  sheetClassName: string;
  themeVariables: React.CSSProperties;
  defaultSections: Record<K, boolean>;
  /** 打开弹窗时是否重新按 defaultSections 复位勾选（例如按当前所在页签联动默认项）。 */
  resetSelectionOnOpen?: boolean;
  /** 平铺单组选项（适用于 3～5 项短列表）。 */
  options?: ReadonlyArray<ReportExportOptionItem<K>>;
  /** 分组选项（支持每组独立「全选 / 取消」快捷切换与独立滚动）。 */
  groups?: ReadonlyArray<ReportExportOptionGroup<K>>;
  logTag?: string;
  generateFile: (
    sections: Record<K, boolean>,
    format: ReportExportFormat,
    options: {
      signal: AbortSignal;
      onProgress: (progress: ReportExportProgress) => void;
    },
  ) => Promise<ReportExportDocument>;
  onClose: () => void;
}

type ExportTask = { format: ReportExportFormat } & (
  | { stage: "generating"; progress: ReportExportProgress }
  | { stage: "failed" }
  | ({ stage: "ready"; canShare: boolean } & ReportExportDocument)
);

function ReportExportSheet<K extends string = string>({
  open,
  subtitle,
  sheetClassName,
  themeVariables,
  defaultSections,
  resetSelectionOnOpen = false,
  options,
  groups,
  logTag = "报表导出",
  generateFile,
  onClose,
}: ReportExportSheetProps<K>) {
  const [sections, setSections] = useState<Record<K, boolean>>(defaultSections);
  const [task, setTask] = useState<ExportTask | null>(null);
  const [sharing, setSharing] = useState(false);
  const [deliveryError, setDeliveryError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const wasOpenRef = useRef(false);
  const operationRef = useRef<AbortController | null>(null);
  const deliveryRef = useRef<HTMLDivElement>(null);
  const previewTitleRef = useRef<HTMLHeadingElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);

  const isGrouped = Boolean(groups && groups.length > 0);
  const hasAnySelected = useMemo(
    () => Object.values(sections).some(Boolean),
    [sections],
  );
  const stage = task?.stage;
  const formatLabel = task?.format === "pdf" ? "PDF" : "Excel";
  const title = previewOpen
    ? `${formatLabel} 预览`
    : task
      ? `下载 ${formatLabel}`
      : "导出报表";

  useEffect(() => () => operationRef.current?.abort(), []);

  useEffect(() => {
    if (open && !wasOpenRef.current && resetSelectionOnOpen) {
      setSections(defaultSections);
    }
    wasOpenRef.current = open;
  }, [open, resetSelectionOnOpen, defaultSections]);

  useEffect(() => {
    if (!open) return;
    if (previewOpen) previewTitleRef.current?.focus({ preventScroll: true });
    else if (stage === "generating") deliveryRef.current?.focus({ preventScroll: true });
    else if (stage === "ready") saveButtonRef.current?.focus({ preventScroll: true });
  }, [stage, open, previewOpen]);

  const close = () => {
    if (previewOpen) {
      setPreviewOpen(false);
      return;
    }
    operationRef.current?.abort();
    operationRef.current = null;
    setTask(null);
    setSharing(false);
    setDeliveryError("");
    onClose();
  };

  const toggleItem = (key: K) => {
    setSections((current) => ({ ...current, [key]: !current[key] }));
  };

  const toggleGroup = (items: ReadonlyArray<ReportExportOptionItem<K>>) => {
    setSections((current) => {
      const allChecked = items.every((item) => current[item.key]);
      const next = { ...current };
      for (const item of items) {
        next[item.key] = !allChecked;
      }
      return next;
    });
  };

  const prepareFile = async (format: ReportExportFormat) => {
    if (!hasAnySelected || task?.stage === "generating") return;
    operationRef.current?.abort();
    const controller = new AbortController();
    operationRef.current = controller;
    setTask({ format, stage: "generating", progress: { label: "正在准备报表" } });

    try {
      const exported = await generateFile(sections, format, {
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) {
            setTask({ format, stage: "generating", progress });
          }
        },
      });
      if (controller.signal.aborted) return;
      const canShare =
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [exported.file] }) === true;
      setTask({ format, stage: "ready", ...exported, canShare });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(`[${logTag}] 文件生成失败`, format, error);
      setTask({ format, stage: "failed" });
    }
  };

  const saveFile = (file: File) => {
    setDeliveryError("");
    try {
      downloadReportFile(file);
      setPreviewOpen(true);
    } catch (error) {
      console.error(`[${logTag}] 无法下载文件`, error);
      setDeliveryError("未能下载，请重试。");
    }
  };

  const shareFile = async (file: File) => {
    const controller = operationRef.current;
    if (!controller || sharing) return;
    setSharing(true);
    setDeliveryError("");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!controller.signal.aborted && (error as DOMException)?.name !== "AbortError") {
        setDeliveryError("未能打开分享面板，请重试或保存后在微信中发送。");
      }
    } finally {
      if (!controller.signal.aborted) setSharing(false);
    }
  };

  const singleActionClass =
    "tm-report-export-actions tm-report-export-actions--single tm-bottom-action-safe-area";

  const renderOptionRow = (item: ReportExportOptionItem<K>) => {
    const checked = Boolean(sections[item.key]);
    return (
      <button
        key={item.key}
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => toggleItem(item.key)}
        className={`tm-report-export-option ${checked ? "is-checked" : ""}`}
      >
        <span
          aria-hidden="true"
          className={`tm-report-export-checkbox ${checked ? "is-checked" : ""}`}
        >
          {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
        </span>
        <span className="tm-report-export-option-label">
          <span className="tm-report-export-option-title">{item.title}</span>
          {item.hint && (
            <span className="tm-report-export-option-hint">{item.hint}</span>
          )}
        </span>
      </button>
    );
  };

  const renderFormatButtons = () => (
    <div className="tm-report-export-actions tm-bottom-action-safe-area">
      <button
        type="button"
        disabled={!hasAnySelected}
        onClick={() => prepareFile("excel")}
        className="tm-report-export-btn tm-report-export-btn--secondary"
      >
        <FileSpreadsheet className="h-4 w-4 shrink-0" strokeWidth={2.1} />
        <span>导出 Excel</span>
      </button>
      <button
        type="button"
        disabled={!hasAnySelected}
        onClick={() => prepareFile("pdf")}
        className="tm-report-export-btn tm-report-export-btn--primary"
      >
        <FileText className="h-4 w-4 shrink-0" strokeWidth={2.1} />
        <span>导出 PDF</span>
      </button>
    </div>
  );

  const sheetSize = previewOpen
    ? "full"
    : !task && isGrouped
      ? "tall"
      : "content";
  const contentLayout = previewOpen || (!task && isGrouped) ? "fill" : "scroll";

  return (
    <MobileBottomSheet
      sheetClassName={sheetClassName}
      themeVariables={themeVariables}
      showHandle={false}
      contentInset="none"
      flushContentBottom
      open={open}
      title={title}
      header={
        <MobileSunlitSheetHeader
          title={title}
          subtitle={task ? undefined : subtitle}
          titleContent={
            previewOpen ? (
              <h2
                ref={previewTitleRef}
                tabIndex={-1}
                className="tm-gold-sheet-title outline-none"
              >
                {title}
              </h2>
            ) : undefined
          }
          onClose={close}
          closeAriaLabel={task?.stage === "generating" ? "取消生成报表" : undefined}
        />
      }
      onClose={close}
      size={sheetSize}
      contentLayout={contentLayout}
    >
      {previewOpen && task?.stage === "ready" ? (
        <ReportExportPreview preview={task.preview} />
      ) : task ? (
        <div className="tm-gold-sheet-body tm-report-export-body">
          <div
            ref={deliveryRef}
            tabIndex={-1}
            className="tm-report-export-delivery outline-none"
          >
            {task.stage === "generating" && (
              <div className="tm-bottom-action-safe-area">
                <p role="status" className="tm-report-export-status">
                  {task.progress.label}
                  {task.progress.percent !== undefined && (
                    <span aria-hidden="true">{task.progress.percent}%</span>
                  )}
                </p>
                <div
                  role="progressbar"
                  aria-label={task.progress.label}
                  aria-valuenow={task.progress.percent}
                  className="tm-report-export-progress"
                >
                  <span
                    className={
                      task.progress.percent === undefined
                        ? "is-indeterminate"
                        : undefined
                    }
                    style={
                      task.progress.percent === undefined
                        ? undefined
                        : { width: `${task.progress.percent}%` }
                    }
                  />
                </div>
              </div>
            )}
            {task.stage === "failed" && (
              <>
                <p role="alert" className="tm-report-export-note">
                  生成报表失败，请重试。
                </p>
                <div className={singleActionClass}>
                  <button
                    type="button"
                    className="tm-report-export-btn tm-report-export-btn--primary"
                    onClick={() => prepareFile(task.format)}
                  >
                    重新生成
                  </button>
                </div>
              </>
            )}
            {task.stage === "ready" && (
              <>
                <p className="tm-report-export-note">请选择下载方式</p>
                {deliveryError && (
                  <p role="alert" className="tm-report-export-note">
                    {deliveryError}
                  </p>
                )}
                <div
                  className={
                    task.canShare
                      ? "tm-report-export-actions tm-bottom-action-safe-area"
                      : singleActionClass
                  }
                >
                  <button
                    ref={saveButtonRef}
                    type="button"
                    disabled={sharing}
                    onClick={() => saveFile(task.file)}
                    className={`tm-report-export-btn ${
                      task.canShare
                        ? "tm-report-export-btn--secondary"
                        : "tm-report-export-btn--primary"
                    }`}
                  >
                    保存到设备
                  </button>
                  {task.canShare && (
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={() => shareFile(task.file)}
                      className="tm-report-export-btn tm-report-export-btn--primary"
                    >
                      转发到微信
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : isGrouped && groups ? (
        <div className="tm-report-export-shell">
          <div
            role="group"
            aria-label="选择导出板块"
            className="tm-report-export-scroll no-scrollbar"
          >
            <div className="tm-report-export-groups">
              {groups.map((group) => {
                const allChecked = group.items.every(
                  (item) => sections[item.key],
                );
                return (
                  <section
                    key={group.id}
                    aria-label={group.title}
                    className="tm-report-export-group"
                  >
                    <div className="tm-report-export-group-head">
                      <h3 className="tm-report-export-group-title">
                        {group.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.items)}
                        className="tm-report-export-group-toggle"
                      >
                        {allChecked ? "取消全选" : "全选"}
                      </button>
                    </div>
                    <div className="tm-report-export-options">
                      {group.items.map(renderOptionRow)}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
          <div className="tm-report-export-footer">{renderFormatButtons()}</div>
        </div>
      ) : (
        <div className="tm-gold-sheet-body tm-report-export-body">
          <div
            role="group"
            aria-label="选择导出板块"
            className="tm-report-export-options"
          >
            {(options ?? []).map(renderOptionRow)}
          </div>
          {renderFormatButtons()}
        </div>
      )}
    </MobileBottomSheet>
  );
}

export default ReportExportSheet;
