import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import {
  applyA4ExportSelection,
  buildA4ExportSelectableItems,
  getDefaultA4ExportSelectedIds,
  planTermReportA4Pages,
  type A4ExportSelectableItem,
} from "../../../shared/termReportA4Layout";
import { setActiveA4PdfPreview } from "../../../shared/termReportA4PdfPreviewStore";
import { teacherBrandCssVariables } from "../../styles/teacherMobileTokens";
import {
  generateStudentReportA4Pdf,
  type GeneratedStudentReportA4Pdf,
  type StudentReportA4PdfPayload,
} from "../../utils/studentReportA4PdfExport";
import {
  generateStudentReportLongImages,
  type GeneratedStudentReportImage,
  type StudentReportExportCandidate,
  type StudentReportExportProgress,
  type StudentReportLongImagePayload,
} from "../../utils/studentReportLongImageExport";
import CompactSegmentedControl from "../ui/CompactSegmentedControl";
import MobileBottomSheet from "../ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../ui/MobileSunlitSheetHeader";
import "../report/ReportExportSheet.css";
import "./studentReport.css";

export type StudentReportExportScope = "current" | "class";
export type StudentReportExportFormat = "image" | "a4_pdf";

export interface StudentReportA4ExportConfig {
  /** 当前报告是否包含可导出的「学科明细报告」；为 true 时在 A4 预览页提供勾选开关 */
  supportsSubjectDetail?: boolean;
  /** 学科明细包含的学科数量（用于明确展示勾选后按每页最多 2 科预计增加的页数） */
  subjectDetailCount?: number;
  /** 默认导出格式（默认 image；家长端默认 a4_pdf，打开即进入 A4 预览） */
  defaultFormat?: StudentReportExportFormat;
  /** 构造单个学生的 A4 打印版 PDF 数据载荷 */
  buildA4Payload: (
    student: { id: string; name: string },
    options: { includeSubjectDetail: boolean },
  ) => StudentReportA4PdfPayload;
}

export interface StudentReportExportSheetProps {
  open: boolean;
  reportTitle: string;
  subtitle?: string;
  currentStudent: { id: string; name: string };
  classStudents?: ReadonlyArray<StudentReportExportCandidate>;
  buildStudentPayload: (student: { id: string; name: string }) => StudentReportLongImagePayload;
  /** 可选：启用 A4 打印版（PDF）先预览再导出工作台（教师端与家长端期末报告共用） */
  a4PdfConfig?: StudentReportA4ExportConfig;
  onClose: () => void;
  onToast?: (message: string) => void;
}

type ImageExportTask = { scope: StudentReportExportScope } & (
  | { stage: "generating"; progress: StudentReportExportProgress }
  | { stage: "failed" }
  | {
      stage: "ready";
      images: GeneratedStudentReportImage[];
      canShare: boolean;
    }
);

type A4PreviewState =
  | { stage: "idle" }
  | { stage: "loading"; progress: StudentReportExportProgress; previousPdf?: GeneratedStudentReportA4Pdf }
  | { stage: "ready"; pdf: GeneratedStudentReportA4Pdf; canShare: boolean }
  | { stage: "failed" };

const sheetThemeVariables = teacherBrandCssVariables as React.CSSProperties;

/**
 * 通用学生报告导出弹窗：
 * - 「导出长图」：紧凑底部弹窗，选择范围（当前学生 / 全班学生）→ 生成 → 预览或转发/保存相册；
 * - 「A4 打印版（PDF）」：直接展开全屏「先预览再导出」工作台（实时渲染 A4 分页效果 + 学科明细勾选 + 预留二期样式编辑工具条 → 确认满意后「打开 PDF」或「转发到微信」）。
 */
const StudentReportExportSheet: React.FC<StudentReportExportSheetProps> = ({
  open,
  reportTitle,
  currentStudent,
  classStudents,
  buildStudentPayload,
  a4PdfConfig,
  onClose,
  onToast,
}) => {
  const supportsA4Pdf = Boolean(a4PdfConfig);
  const [scope, setScope] = useState<StudentReportExportScope>("current");
  const [format, setFormat] = useState<StudentReportExportFormat>(
    a4PdfConfig?.defaultFormat ?? "image",
  );
  /** null 表示沿用当前报告默认勾选板块（封面 + 全部启用正文板块，不含学科明细） */
  const [customSelectedIds, setCustomSelectedIds] = useState<string[] | null>(null);
  const [sectionPickerOpen, setSectionPickerOpen] = useState(false);
  const [draftSelectedIds, setDraftSelectedIds] = useState<string[]>([]);
  const [imageTask, setImageTask] = useState<ImageExportTask | null>(null);
  const [imagePreviewOpen, setImagePreviewOpen] = useState(false);
  const [a4State, setA4State] = useState<A4PreviewState>({ stage: "idle" });
  const [sharing, setSharing] = useState(false);
  const [savingAlbumProgress, setSavingAlbumProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState("");
  const imageOperationRef = useRef<AbortController | null>(null);
  const a4OperationRef = useRef<AbortController | null>(null);
  const saveOperationRef = useRef<AbortController | null>(null);
  const a4ConfigRef = useRef(a4PdfConfig);
  a4ConfigRef.current = a4PdfConfig;
  const latestReadyPdfRef = useRef<GeneratedStudentReportA4Pdf | undefined>(undefined);
  const previewTitleRef = useRef<HTMLHeadingElement>(null);
  const wasOpenRef = useRef(false);

  const isA4Workspace = open && supportsA4Pdf && format === "a4_pdf";
  const isFullSize = isA4Workspace || imagePreviewOpen;

  const resolvedClassStudents = useMemo<StudentReportExportCandidate[]>(() => {
    if (classStudents && classStudents.length > 0) {
      const existsCurrent = classStudents.some(
        (item) => item.studentId === currentStudent.id,
      );
      if (existsCurrent) return [...classStudents];
      return [
        { studentId: currentStudent.id, studentName: currentStudent.name, hasReport: true },
        ...classStudents,
      ];
    }
    return [
      { studentId: currentStudent.id, studentName: currentStudent.name, hasReport: true },
    ];
  }, [classStudents, currentStudent.id, currentStudent.name]);

  const readyClassStudents = useMemo(
    () => resolvedClassStudents.filter((item) => item.hasReport !== false),
    [resolvedClassStudents],
  );

  const totalClassCount = resolvedClassStudents.length;
  const readyClassCount = readyClassStudents.length;
  const hasBatchOption = totalClassCount > 1;

  // 读取当前学生报告的基础 A4 板块快照，生成统一的「导出板块」可选清单
  const baseA4PayloadSnapshot = useMemo<StudentReportA4PdfPayload | null>(() => {
    if (!open || !supportsA4Pdf || !a4ConfigRef.current) return null;
    return a4ConfigRef.current.buildA4Payload(currentStudent, {
      includeSubjectDetail: Boolean(a4ConfigRef.current.supportsSubjectDetail),
    });
  }, [open, supportsA4Pdf, currentStudent]);

  const selectableA4Items = useMemo<A4ExportSelectableItem[]>(() => {
    if (!baseA4PayloadSnapshot) return [];
    return buildA4ExportSelectableItems({
      sections: baseA4PayloadSnapshot.sections,
      categoryOrder: baseA4PayloadSnapshot.categoryOrder,
      supportsSubjectDetail: Boolean(a4PdfConfig?.supportsSubjectDetail),
      subjectCount:
        baseA4PayloadSnapshot.subjectDetails?.length ?? a4PdfConfig?.subjectDetailCount,
    });
  }, [
    baseA4PayloadSnapshot,
    a4PdfConfig?.supportsSubjectDetail,
    a4PdfConfig?.subjectDetailCount,
  ]);

  const defaultSelectedIds = useMemo(
    () => getDefaultA4ExportSelectedIds(selectableA4Items),
    [selectableA4Items],
  );

  const effectiveSelectedIds = useMemo(() => {
    if (!customSelectedIds) return defaultSelectedIds;
    const validSet = new Set(selectableA4Items.map((item) => item.id));
    const filtered = customSelectedIds.filter((id) => validSet.has(id));
    return filtered.length > 0 ? filtered : defaultSelectedIds;
  }, [customSelectedIds, selectableA4Items, defaultSelectedIds]);

  const selectedIdsSignature = useMemo(
    () => effectiveSelectedIds.join("|"),
    [effectiveSelectedIds],
  );

  const draftLayoutPlan = useMemo(() => {
    if (!baseA4PayloadSnapshot || draftSelectedIds.length === 0) return null;
    const resolved = applyA4ExportSelection(
      baseA4PayloadSnapshot.sections,
      draftSelectedIds,
      Boolean(a4PdfConfig?.supportsSubjectDetail),
    );
    return planTermReportA4Pages({
      sections: resolved.filteredSections,
      categoryOrder: baseA4PayloadSnapshot.categoryOrder,
      categoryTitles: baseA4PayloadSnapshot.categoryTitles,
      includeCover: resolved.includeCover,
      includeSubjectDetail: resolved.includeSubjectDetail,
      subjectCount:
        baseA4PayloadSnapshot.subjectDetails?.length ?? a4PdfConfig?.subjectDetailCount,
    });
  }, [
    baseA4PayloadSnapshot,
    draftSelectedIds,
    a4PdfConfig?.supportsSubjectDetail,
    a4PdfConfig?.subjectDetailCount,
  ]);

  useEffect(() => {
    return () => {
      imageOperationRef.current?.abort();
      a4OperationRef.current?.abort();
      saveOperationRef.current?.abort();
      setActiveA4PdfPreview(null);
    };
  }, []);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setScope("current");
      setFormat(a4PdfConfig?.defaultFormat ?? "image");
      setCustomSelectedIds(null);
      setSectionPickerOpen(false);
      setImageTask(null);
      setImagePreviewOpen(false);
      setA4State({ stage: "idle" });
      latestReadyPdfRef.current = undefined;
      setSharing(false);
      setSavingAlbumProgress(null);
      setDeliveryNotice("");
    }
    if (!open && wasOpenRef.current) {
      imageOperationRef.current?.abort();
      a4OperationRef.current?.abort();
      saveOperationRef.current?.abort();
      setSectionPickerOpen(false);
      setActiveA4PdfPreview(null);
    }
    wasOpenRef.current = open;
  }, [open, a4PdfConfig?.defaultFormat]);

  const buildA4Preview = useCallback(
    async (selectedIds: readonly string[]) => {
      const config = a4ConfigRef.current;
      if (!config || selectedIds.length === 0) return;

      a4OperationRef.current?.abort();
      const controller = new AbortController();
      a4OperationRef.current = controller;
      setDeliveryNotice("");
      setA4State({
        stage: "loading",
        progress: { label: "正在排版 A4 预览", percent: 12 },
        previousPdf: latestReadyPdfRef.current,
      });

      try {
        const rawPayload = config.buildA4Payload(currentStudent, {
          includeSubjectDetail: Boolean(config.supportsSubjectDetail),
        });
        const resolved = applyA4ExportSelection(
          rawPayload.sections,
          selectedIds,
          Boolean(config.supportsSubjectDetail),
        );
        const pdf = await generateStudentReportA4Pdf({
          studentId: currentStudent.id,
          payload: {
            ...rawPayload,
            sections: resolved.filteredSections,
            includeCover: resolved.includeCover,
            includeSubjectDetail: resolved.includeSubjectDetail,
          },
          signal: controller.signal,
          onProgress: (progress) => {
            if (!controller.signal.aborted) {
              setA4State({
                stage: "loading",
                progress,
                previousPdf: latestReadyPdfRef.current,
              });
            }
          },
        });
        if (controller.signal.aborted) return;
        latestReadyPdfRef.current = pdf;
        const canShare =
          typeof navigator.share === "function" &&
          navigator.canShare?.({ files: [pdf.file] }) === true;
        setA4State({ stage: "ready", pdf, canShare });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("[学生报告导出] A4 预览生成失败", error);
        setA4State({ stage: "failed" });
      }
    },
    [currentStudent],
  );

  // 进入全屏 A4 预览工作台或确认更新「导出板块」后，自动实时刷新 A4 预览
  useEffect(() => {
    if (!isA4Workspace) {
      a4OperationRef.current?.abort();
      return;
    }
    const ids = selectedIdsSignature ? selectedIdsSignature.split("|") : [];
    if (ids.length === 0) return;
    void buildA4Preview(ids);
    return () => {
      a4OperationRef.current?.abort();
    };
  }, [isA4Workspace, selectedIdsSignature, buildA4Preview]);

  useEffect(() => {
    if (open && imagePreviewOpen) {
      previewTitleRef.current?.focus({ preventScroll: true });
    }
  }, [open, imagePreviewOpen]);

  const activeA4Pdf =
    a4State.stage === "ready"
      ? a4State.pdf
      : a4State.stage === "loading"
        ? a4State.previousPdf
        : undefined;

  // 处于 A4 预览工作台且 PDF 就绪时，同步到右侧外置预览控件卡片，方便一键下载真实 PDF 核验
  useEffect(() => {
    if (isA4Workspace && a4State.stage === "ready") {
      setActiveA4PdfPreview({
        file: a4State.pdf.file,
        fileName: a4State.pdf.fileName,
        pageCount: a4State.pdf.pageCount,
      });
    } else {
      setActiveA4PdfPreview(null);
    }
  }, [isA4Workspace, a4State]);

  const close = () => {
    if (imagePreviewOpen) {
      setImagePreviewOpen(false);
      return;
    }
    imageOperationRef.current?.abort();
    imageOperationRef.current = null;
    a4OperationRef.current?.abort();
    a4OperationRef.current = null;
    saveOperationRef.current?.abort();
    saveOperationRef.current = null;
    setImageTask(null);
    setA4State({ stage: "idle" });
    latestReadyPdfRef.current = undefined;
    setSharing(false);
    setSavingAlbumProgress(null);
    setDeliveryNotice("");
    setActiveA4PdfPreview(null);
    onClose();
  };

  const startGenerateImages = async (targetScope: StudentReportExportScope) => {
    if (imageTask?.stage === "generating") return;
    const targetStudents =
      targetScope === "class"
        ? readyClassStudents.map((item) => ({
            id: item.studentId,
            name: item.studentName,
          }))
        : [currentStudent];

    if (targetStudents.length === 0) return;

    imageOperationRef.current?.abort();
    const controller = new AbortController();
    imageOperationRef.current = controller;
    setDeliveryNotice("");

    setImageTask({
      scope: targetScope,
      stage: "generating",
      progress: {
        label:
          targetScope === "class"
            ? `正在生成全班长图（0 / ${targetStudents.length}）`
            : `正在生成 ${currentStudent.name} 的长图`,
        percent: 0,
      },
    });

    try {
      const images = await generateStudentReportLongImages({
        students: targetStudents,
        isBatch: targetScope === "class",
        buildPayload: buildStudentPayload,
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) {
            setImageTask({ scope: targetScope, stage: "generating", progress });
          }
        },
      });
      if (controller.signal.aborted) return;
      const firstFile = images[0]?.file;
      const canShare =
        targetScope === "current" &&
        Boolean(firstFile) &&
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [firstFile] }) === true;
      setImageTask({ scope: targetScope, stage: "ready", images, canShare });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("[学生报告导出] 长图生成失败", error);
      setImageTask({ scope: targetScope, stage: "failed" });
    }
  };

  const handleShareWechat = async (file: File, canShare: boolean, isPdf = false) => {
    if (sharing) return;
    if (!canShare) {
      setDeliveryNotice(
        isPdf
          ? `演示环境暂不调起微信，正式小程序将直接转发「${file.name}」到微信；当前可点「打开 PDF」查看文件。`
          : "演示环境暂不直接调起微信，正式环境将拉起微信转发面板；当前可点击「预览」查看长图。",
      );
      return;
    }
    setSharing(true);
    setDeliveryNotice("");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") {
        setDeliveryNotice(
          isPdf
            ? "未能打开转发面板，请重试或先点击「打开 PDF」查看。"
            : "未能打开转发面板，请重试或先点击「预览」查看长图。",
        );
      }
    } finally {
      setSharing(false);
    }
  };

  const handleOpenPdfDocument = (pdf: GeneratedStudentReportA4Pdf) => {
    setDeliveryNotice("");
    const objectUrl = URL.createObjectURL(pdf.file);
    const opened = window.open(objectUrl, "_blank", "noopener,noreferrer");
    if (!opened) {
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = pdf.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onToast?.(`已下载「${pdf.fileName}」`);
    }
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  };

  const handleSaveAllToAlbum = async (images: GeneratedStudentReportImage[]) => {
    if (savingAlbumProgress || images.length === 0) return;
    saveOperationRef.current?.abort();
    const controller = new AbortController();
    saveOperationRef.current = controller;
    setDeliveryNotice("");

    const total = images.length;
    for (let index = 0; index < total; index += 1) {
      if (controller.signal.aborted) return;
      setSavingAlbumProgress({ completed: index + 1, total });
      await new Promise((resolve) => setTimeout(resolve, total > 12 ? 35 : 70));
    }

    if (controller.signal.aborted) return;
    onToast?.(`已保存 ${total} 张图片到相册`);
    close();
  };

  const handleFormatChange = (nextFormat: StudentReportExportFormat) => {
    if (nextFormat === format) return;
    setDeliveryNotice("");
    setFormat(nextFormat);
    if (nextFormat === "a4_pdf") {
      setScope("current");
      setImagePreviewOpen(false);
    } else {
      a4OperationRef.current?.abort();
    }
  };

  const title = imagePreviewOpen
    ? "图片预览"
    : isA4Workspace
      ? `A4 预览${activeA4Pdf ? `（共 ${activeA4Pdf.pageCount} 页）` : ""}`
      : "导出报告";

  const classOptionTitle = `全班学生（${readyClassCount}/${totalClassCount}）`;
  const currentPreviewImage =
    imageTask?.stage === "ready" ? imageTask.images[0] : undefined;

  const openSectionPicker = () => {
    setDraftSelectedIds(effectiveSelectedIds);
    setSectionPickerOpen(true);
  };

  const toggleDraftItem = (itemId: string) => {
    setDraftSelectedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const isAllDraftChecked =
    selectableA4Items.length > 0 && draftSelectedIds.length === selectableA4Items.length;

  const handleConfirmSectionPicker = () => {
    if (draftSelectedIds.length === 0) return;
    // 按 selectableA4Items 原顺序规整保存，确保稳定签名
    const ordered = selectableA4Items
      .filter((item) => draftSelectedIds.includes(item.id))
      .map((item) => item.id);
    setCustomSelectedIds(ordered);
    setSectionPickerOpen(false);
  };

  const singleActionClass =
    "tm-report-export-actions tm-report-export-actions--single tm-bottom-action-safe-area";

  const a4Footer = isA4Workspace ? (
    <div>
      {selectableA4Items.length > 0 && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-text-primary)]">
            导出板块
          </span>
          <button
            type="button"
            onClick={openSectionPicker}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface-soft,#F3F6FA)] px-3 text-[length:var(--tm-font-size-meta,12px)] font-semibold text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-border-subtle,#EAEFF5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
          >
            <span>选择板块</span>
            <ChevronRight className="h-3.5 w-3.5 text-[var(--tm-text-secondary)]" aria-hidden="true" />
          </button>
        </div>
      )}

      {deliveryNotice && (
        <p role="alert" className="mb-2.5 mt-0 text-[length:var(--tm-font-size-meta,12px)] leading-[18px] text-[var(--tm-text-secondary)]">
          {deliveryNotice}
        </p>
      )}

      <div className="grid grid-cols-[minmax(108px,1fr)_minmax(0,2fr)] gap-2.5">
        <button
          type="button"
          disabled={a4State.stage !== "ready" || sharing}
          onClick={() => a4State.stage === "ready" && handleOpenPdfDocument(a4State.pdf)}
          className="inline-flex h-[var(--tm-sheet-action-height,44px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-gold-sheet-secondary-btn-bg)] px-4 text-[length:var(--tm-sheet-action-font-size,15px)] font-medium text-[var(--tm-text-primary)] transition-colors active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
        >
          打开 PDF
        </button>
        <button
          type="button"
          disabled={a4State.stage !== "ready" || sharing}
          onClick={() =>
            a4State.stage === "ready" &&
            handleShareWechat(a4State.pdf.file, a4State.canShare, true)
          }
          className="inline-flex h-[var(--tm-sheet-action-height,44px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size,15px)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
        >
          {a4State.stage === "loading" ? "准备中…" : "转发到微信"}
        </button>
      </div>
    </div>
  ) : undefined;

  const a4SubHeader = isA4Workspace ? (
    <div className="px-[var(--tm-sheet-inline,16px)] pb-3 pt-1">
      <CompactSegmentedControl<StudentReportExportFormat>
        value={format}
        fullWidth
        motion="sliding"
        shape="subtle"
        ariaLabel="选择导出形态"
        items={[
          { value: "image", label: "导出长图" },
          { value: "a4_pdf", label: "A4 打印版（PDF）" },
        ]}
        onChange={handleFormatChange}
      />
    </div>
  ) : undefined;

  return (
    <MobileBottomSheet
      sheetClassName="tm-gold-sheet"
      themeVariables={sheetThemeVariables}
      showHandle={false}
      contentInset="none"
      contentTone={isA4Workspace ? "plain" : "surface"}
      flushContentBottom={!isA4Workspace}
      open={open}
      title={title}
      header={
        <MobileSunlitSheetHeader
          title={title}
          titleContent={
            isFullSize ? (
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
          closeAriaLabel={imageTask?.stage === "generating" ? "取消生成报告" : undefined}
        />
      }
      subHeader={a4SubHeader}
      footer={a4Footer}
      footerTone="glass"
      footerSafeArea="device"
      onClose={close}
      size={isFullSize ? "full" : "content"}
      contentLayout={imagePreviewOpen ? "fill" : "scroll"}
    >
      {/* 模式 1：全屏 A4 先预览再导出工作台（完全复用 MobileBottomSheet 的 subHeader / scroll / glass footer 滚动阴影契约） */}
      {isA4Workspace ? (
        <div
          role="region"
          aria-label={`${currentStudent.name}报告 A4 预览`}
          className="relative px-4 pt-3.5"
        >
          {a4State.stage === "failed" ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <p role="alert" className="m-0 text-[length:var(--tm-font-size-compact,13px)] text-[var(--tm-text-secondary)]">
                A4 排版加载失败，请重试。
              </p>
              <button
                type="button"
                onClick={() => void buildA4Preview(effectiveSelectedIds)}
                className="inline-flex h-[var(--tm-sheet-action-height,44px)] items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-brand-primary)] px-5 text-[length:var(--tm-font-size-body,14px)] font-semibold text-[var(--tm-brand-primary-foreground)]"
              >
                重新加载预览
              </button>
            </div>
          ) : activeA4Pdf ? (
            <div className="space-y-3">
              {activeA4Pdf.pagePreviews.map((pageSrc, idx) => (
                <div
                  key={`${activeA4Pdf.pageCount}-${idx}`}
                  className={`overflow-hidden rounded-[var(--tm-radius-control,8px)] border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)] transition-opacity ${
                    a4State.stage === "loading" ? "opacity-60" : "opacity-100"
                  }`}
                >
                  <img
                    src={pageSrc}
                    alt={`${activeA4Pdf.studentName}${reportTitle}第${idx + 1}页`}
                    className="tm-sr-export-preview-img"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2.5 py-20 text-[var(--tm-text-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--tm-brand-primary-strong)]" aria-hidden="true" />
              <span className="text-[length:var(--tm-font-size-compact,13px)]">正在加载 A4 预览…</span>
            </div>
          )}

          {a4State.stage === "loading" && activeA4Pdf && (
            <div className="pointer-events-none fixed inset-x-0 top-1/2 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tm-text-primary)]/85 px-3.5 py-1.5 text-[length:var(--tm-font-size-meta,12px)] font-medium text-[var(--tm-text-inverse)] [box-shadow:var(--tm-shadow-card-raised)] backdrop-blur-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                正在更新分页…
              </span>
            </div>
          )}
        </div>
      ) : imagePreviewOpen && imageTask?.stage === "ready" && currentPreviewImage ? (
        /* 模式 2：长图全屏预览 */
        <div className="tm-sr-export-preview-shell">
          <div
            role="region"
            aria-label={`${currentPreviewImage.studentName}报告图片预览`}
            className="tm-sr-export-preview-scroll tm-bottom-action-safe-area"
          >
            <img
              src={currentPreviewImage.dataUrl}
              alt={`${currentPreviewImage.studentName}${reportTitle}图片`}
              className="tm-sr-export-preview-img"
            />
          </div>
        </div>
      ) : imageTask ? (
        /* 模式 3：长图生成中 / 完成交付态 */
        <div className="tm-gold-sheet-body tm-report-export-body">
          <div className="tm-report-export-delivery">
            {imageTask.stage === "generating" && (
              <div className="tm-bottom-action-safe-area">
                <p role="status" className="tm-report-export-status">
                  <span>{imageTask.progress.label}</span>
                  {imageTask.progress.percent !== undefined && (
                    <span aria-hidden="true">{imageTask.progress.percent}%</span>
                  )}
                </p>
                <div
                  role="progressbar"
                  aria-label={imageTask.progress.label}
                  aria-valuenow={imageTask.progress.percent}
                  className="tm-report-export-progress"
                >
                  <span
                    className={
                      imageTask.progress.percent === undefined ? "is-indeterminate" : undefined
                    }
                    style={
                      imageTask.progress.percent === undefined
                        ? undefined
                        : { width: `${imageTask.progress.percent}%` }
                    }
                  />
                </div>
              </div>
            )}

            {imageTask.stage === "failed" && (
              <>
                <p role="alert" className="tm-report-export-note">
                  生成长图失败，请重试。
                </p>
                <div className={singleActionClass}>
                  <button
                    type="button"
                    className="tm-report-export-btn tm-report-export-btn--primary"
                    onClick={() => startGenerateImages(imageTask.scope)}
                  >
                    重新生成
                  </button>
                </div>
              </>
            )}

            {imageTask.stage === "ready" && imageTask.scope === "current" && (
              <>
                <p className="tm-report-export-note">
                  报告已生成，请选择查看和转发方式。
                </p>
                {deliveryNotice && (
                  <p role="alert" className="tm-report-export-note">
                    {deliveryNotice}
                  </p>
                )}
                <div className="tm-report-export-actions tm-report-export-actions--delivery tm-bottom-action-safe-area">
                  <button
                    type="button"
                    disabled={sharing}
                    onClick={() => {
                      setDeliveryNotice("");
                      setImagePreviewOpen(true);
                    }}
                    className="tm-report-export-btn tm-report-export-btn--secondary"
                  >
                    预览
                  </button>
                  <button
                    type="button"
                    disabled={sharing}
                    onClick={() =>
                      imageTask.images[0] &&
                      handleShareWechat(imageTask.images[0].file, imageTask.canShare, false)
                    }
                    className="tm-report-export-btn tm-report-export-btn--primary"
                  >
                    转发微信
                  </button>
                </div>
              </>
            )}

            {imageTask.stage === "ready" && imageTask.scope === "class" && (
              <>
                {savingAlbumProgress ? (
                  <div className="tm-bottom-action-safe-area">
                    <p role="status" className="tm-report-export-status">
                      <span>
                        正在保存到相册（{savingAlbumProgress.completed} /{" "}
                        {savingAlbumProgress.total}）
                      </span>
                      <span aria-hidden="true">
                        {Math.round(
                          (savingAlbumProgress.completed / savingAlbumProgress.total) * 100,
                        )}
                        %
                      </span>
                    </p>
                    <div
                      role="progressbar"
                      aria-label="正在保存到手机相册"
                      aria-valuenow={Math.round(
                        (savingAlbumProgress.completed / savingAlbumProgress.total) * 100,
                      )}
                      className="tm-report-export-progress"
                    >
                      <span
                        style={{
                          width: `${Math.round(
                            (savingAlbumProgress.completed / savingAlbumProgress.total) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="tm-report-export-note">
                      报告已生成，是否保存到相册。
                    </p>
                    {deliveryNotice && (
                      <p role="status" className="tm-report-export-note">
                        {deliveryNotice}
                      </p>
                    )}
                    <div className={singleActionClass}>
                      <button
                        type="button"
                        onClick={() => handleSaveAllToAlbum(imageTask.images)}
                        className="tm-report-export-btn tm-report-export-btn--primary"
                      >
                        保存到相册
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* 模式 4：紧凑底部导出弹窗（长图模式） */
        <div className="tm-gold-sheet-body tm-report-export-body">
          {supportsA4Pdf && (
            <div className="mb-3.5">
              <CompactSegmentedControl<StudentReportExportFormat>
                value={format}
                fullWidth
                motion="sliding"
                shape="subtle"
                ariaLabel="选择导出形态"
                items={[
                  { value: "image", label: "导出长图" },
                  { value: "a4_pdf", label: "A4 打印版（PDF）" },
                ]}
                onChange={handleFormatChange}
              />
            </div>
          )}

          {(hasBatchOption || !supportsA4Pdf) && (
            <div
              role="radiogroup"
              aria-label="选择导出范围"
              className="tm-report-export-options"
            >
              <button
                type="button"
                role="radio"
                aria-checked={scope === "current"}
                onClick={() => setScope("current")}
                className={`tm-report-export-option tm-sr-export-scope-option ${
                  scope === "current" ? "is-checked" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`tm-sr-export-radio ${scope === "current" ? "is-checked" : ""}`}
                />
                <span className="tm-sr-export-scope-copy">
                  <span className="tm-report-export-option-title">
                    {currentStudent.name}
                  </span>
                  <span className="tm-sr-export-scope-desc">
                    导出图片，可一键转发到微信
                  </span>
                </span>
              </button>

              {hasBatchOption && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={scope === "class"}
                  disabled={readyClassCount === 0}
                  onClick={() => setScope("class")}
                  className={`tm-report-export-option tm-sr-export-scope-option ${
                    scope === "class" ? "is-checked" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`tm-sr-export-radio ${scope === "class" ? "is-checked" : ""}`}
                  />
                  <span className="tm-sr-export-scope-copy">
                    <span className="tm-report-export-option-title">{classOptionTitle}</span>
                    <span className="tm-sr-export-scope-desc">
                      批量导出图片，保存到手机相册
                    </span>
                  </span>
                </button>
              )}
            </div>
          )}

          <div className={singleActionClass}>
            <button
              type="button"
              disabled={scope === "class" && readyClassCount === 0}
              onClick={() => startGenerateImages(scope)}
              className="tm-report-export-btn tm-report-export-btn--primary"
            >
              {scope === "class"
                ? `批量导出图片（${readyClassCount}张）`
                : "导出图片"}
            </button>
          </div>
        </div>
      )}

      {/* A4 导出板块选择二级抽屉 */}
      {isA4Workspace && (
        <MobileBottomSheet
          sheetClassName="tm-gold-sheet"
          themeVariables={sheetThemeVariables}
          showHandle={false}
          contentInset="none"
          contentTone="surface"
          open={sectionPickerOpen}
          title="选择导出板块"
          header={
            <MobileSunlitSheetHeader
              title="选择导出板块"
              rightAction={
                <button
                  type="button"
                  onClick={() =>
                    setDraftSelectedIds(
                      isAllDraftChecked ? [] : selectableA4Items.map((item) => item.id),
                    )
                  }
                  className="inline-flex h-8 items-center px-2 text-[length:var(--tm-font-size-compact,13px)] font-semibold text-[var(--tm-text-link,#2486E8)] active:opacity-75"
                >
                  {isAllDraftChecked ? "清空" : "全选"}
                </button>
              }
              onClose={() => setSectionPickerOpen(false)}
            />
          }
          footer={
            <button
              type="button"
              disabled={draftSelectedIds.length === 0}
              onClick={handleConfirmSectionPicker}
              className="inline-flex h-[var(--tm-sheet-action-height,44px)] w-full items-center justify-center rounded-[var(--tm-sheet-action-radius,8px)] bg-[var(--tm-brand-primary)] px-4 text-[length:var(--tm-sheet-action-font-size,15px)] font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
            >
              {draftSelectedIds.length === 0
                ? "请至少选择 1 个板块"
                : `确认（共 ${draftLayoutPlan?.totalPageCount ?? 1} 页）`}
            </button>
          }
          footerTone="glass"
          footerSafeArea="device"
          onClose={() => setSectionPickerOpen(false)}
          size="tall"
          contentLayout="scroll"
        >
          <div className="space-y-2 px-[var(--tm-sheet-inline,16px)] py-3">
            {selectableA4Items.map((item) => {
              const checked = draftSelectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleDraftItem(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-[var(--tm-radius-control,8px)] border px-3.5 py-2.5 text-left transition-colors ${
                    checked
                      ? "border-[var(--tm-brand-primary-soft-strong,#FFF5C8)] bg-[var(--tm-brand-primary-soft,#FFFDF2)]"
                      : "border-[var(--tm-border-subtle,#EAEFF5)] bg-[var(--tm-bg-surface,#FFFFFF)]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`tm-report-export-checkbox ${checked ? "is-checked" : ""}`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                  </span>
                  <span className="truncate text-[length:var(--tm-font-size-body,14px)] font-medium text-[var(--tm-text-primary)]">
                    {item.title}
                  </span>
                </button>
              );
            })}
          </div>
        </MobileBottomSheet>
      )}
    </MobileBottomSheet>
  );
};

export default StudentReportExportSheet;
