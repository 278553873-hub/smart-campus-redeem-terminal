import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { calculateSubjectDetailA4PageCount } from "../../../shared/termReportA4Layout";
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
  /** 当前报告是否包含可导出的「学科明细报告」；为 true 时在导出 A4 时让用户自行勾选是否包含 */
  supportsSubjectDetail?: boolean;
  /** 学科明细包含的学科数量（用于向用户明确展示勾选后按每页最多 2 科预计增加的页数） */
  subjectDetailCount?: number;
  /** 默认导出格式（默认 image，家长端或打印入口可按需设为 a4_pdf） */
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
  /** 可选：启用 A4 打印版（PDF）导出能力（教师端与家长端期末报告共用） */
  a4PdfConfig?: StudentReportA4ExportConfig;
  onClose: () => void;
  onToast?: (message: string) => void;
}

type ExportTask = { scope: StudentReportExportScope; format: StudentReportExportFormat } & (
  | { stage: "generating"; progress: StudentReportExportProgress }
  | { stage: "failed" }
  | {
      stage: "ready";
      images?: GeneratedStudentReportImage[];
      pdf?: GeneratedStudentReportA4Pdf;
      pdfs?: GeneratedStudentReportA4Pdf[];
      canShare: boolean;
    }
);

const sheetThemeVariables = teacherBrandCssVariables as React.CSSProperties;

/**
 * 通用学生报告「导出长图」底部弹窗（初成像 / 月度报告 / 期末报告统一复用）：
 * - 第 1 步：选择导出范围（当前学生 / 全班学生，自动只统计已生成报告的学生）
 * - 第 2 步：同弹窗进度态（支持右上角随时取消）
 * - 第 3 步：按范围分化交付（当前学生：预览 + 转发微信；全班学生：预览 + 保存到相册）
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
  const [includeSubjectDetail, setIncludeSubjectDetail] = useState(false);
  const [task, setTask] = useState<ExportTask | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [savingAlbumProgress, setSavingAlbumProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState("");
  const operationRef = useRef<AbortController | null>(null);
  const saveOperationRef = useRef<AbortController | null>(null);
  const previewTitleRef = useRef<HTMLHeadingElement>(null);
  const wasOpenRef = useRef(false);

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

  useEffect(() => {
    return () => {
      operationRef.current?.abort();
      saveOperationRef.current?.abort();
      setActiveA4PdfPreview(null);
    };
  }, []);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setScope("current");
      setFormat(a4PdfConfig?.defaultFormat ?? "image");
      setIncludeSubjectDetail(false);
      setTask(null);
      setPreviewOpen(false);
      setSharing(false);
      setSavingAlbumProgress(null);
      setDeliveryNotice("");
    }
    wasOpenRef.current = open;
  }, [open, a4PdfConfig?.defaultFormat]);

  useEffect(() => {
    if (open && previewOpen) {
      previewTitleRef.current?.focus({ preventScroll: true });
    }
  }, [open, previewOpen]);

  const close = () => {
    if (previewOpen) {
      setPreviewOpen(false);
      return;
    }
    operationRef.current?.abort();
    operationRef.current = null;
    saveOperationRef.current?.abort();
    saveOperationRef.current = null;
    setTask(null);
    setSharing(false);
    setSavingAlbumProgress(null);
    setDeliveryNotice("");
    onClose();
  };

  const startGenerate = async (
    targetScope: StudentReportExportScope,
    targetFormat: StudentReportExportFormat = format,
  ) => {
    if (task?.stage === "generating") return;
    const effectiveScope: StudentReportExportScope =
      targetFormat === "a4_pdf" ? "current" : targetScope;
    const targetStudents =
      effectiveScope === "class"
        ? readyClassStudents.map((item) => ({
            id: item.studentId,
            name: item.studentName,
          }))
        : [currentStudent];

    if (targetStudents.length === 0) return;

    operationRef.current?.abort();
    const controller = new AbortController();
    operationRef.current = controller;
    setDeliveryNotice("");

    if (targetFormat === "a4_pdf" && a4PdfConfig) {
      setTask({
        scope: "current",
        format: "a4_pdf",
        stage: "generating",
        progress: {
          label: `正在生成 ${currentStudent.name} 的 A4 打印版（PDF）`,
          percent: 8,
        },
      });
      try {
        const pdf = await generateStudentReportA4Pdf({
          studentId: currentStudent.id,
          payload: a4PdfConfig.buildA4Payload(currentStudent, {
            includeSubjectDetail: Boolean(
              a4PdfConfig.supportsSubjectDetail && includeSubjectDetail,
            ),
          }),
          signal: controller.signal,
          onProgress: (progress) => {
            if (!controller.signal.aborted) {
              setTask({ scope: "current", format: "a4_pdf", stage: "generating", progress });
            }
          },
        });
        if (controller.signal.aborted) return;
        const canShare =
          typeof navigator.share === "function" &&
          navigator.canShare?.({ files: [pdf.file] }) === true;
        setTask({ scope: "current", format: "a4_pdf", stage: "ready", pdf, canShare });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("[学生报告导出] A4 PDF 生成失败", error);
        setTask({ scope: "current", format: "a4_pdf", stage: "failed" });
      }
      return;
    }

    setTask({
      scope: effectiveScope,
      format: "image",
      stage: "generating",
      progress: {
        label:
          effectiveScope === "class"
            ? `正在生成全班长图（0 / ${targetStudents.length}）`
            : `正在生成 ${currentStudent.name} 的长图`,
        percent: 0,
      },
    });

    try {
      const images = await generateStudentReportLongImages({
        students: targetStudents,
        isBatch: effectiveScope === "class",
        buildPayload: buildStudentPayload,
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) {
            setTask({ scope: effectiveScope, format: "image", stage: "generating", progress });
          }
        },
      });
      if (controller.signal.aborted) return;
      const firstFile = images[0]?.file;
      const canShare =
        effectiveScope === "current" &&
        Boolean(firstFile) &&
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [firstFile] }) === true;
      setTask({ scope: effectiveScope, format: "image", stage: "ready", images, canShare });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("[学生报告导出] 长图生成失败", error);
      setTask({ scope: effectiveScope, format: "image", stage: "failed" });
    }
  };

  const handleShareWechat = async (file: File, canShare: boolean, isPdf = false) => {
    const controller = operationRef.current;
    if (!controller || sharing) return;
    if (!canShare) {
      setDeliveryNotice(
        isPdf
          ? `演示环境暂不直接调起微信，正式微信小程序将直接转发「${file.name}」到微信；当前可点击「预览」查看 A4 分页效果。`
          : "演示环境暂不直接调起微信，正式环境将拉起微信转发面板；当前可点击「预览」查看长图。",
      );
      return;
    }
    setSharing(true);
    setDeliveryNotice("");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!controller.signal.aborted && (error as DOMException)?.name !== "AbortError") {
        setDeliveryNotice(
          isPdf
            ? "未能打开转发面板，请重试或先点击「预览」查看 PDF。"
            : "未能打开转发面板，请重试或先点击「预览」查看长图。",
        );
      }
    } finally {
      if (!controller.signal.aborted) setSharing(false);
    }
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

  const currentReadyPdf =
    task?.stage === "ready" ? task.pdf : undefined;

  // 打开 A4 PDF 预览时同步到右侧外部预览控件卡片，提供「下载 PDF」按钮便于查验实际文件
  useEffect(() => {
    if (open && previewOpen && task?.stage === "ready" && task.format === "a4_pdf" && currentReadyPdf) {
      setActiveA4PdfPreview({
        file: currentReadyPdf.file,
        fileName: currentReadyPdf.fileName,
        pageCount: currentReadyPdf.pageCount,
      });
    } else {
      setActiveA4PdfPreview(null);
    }
  }, [open, previewOpen, task, currentReadyPdf]);

  const title = previewOpen
    ? task?.format === "a4_pdf"
      ? `A4 预览${currentReadyPdf ? `（共 ${currentReadyPdf.pageCount} 页）` : ""}`
      : "图片预览"
    : "导出报告";

  const classOptionTitle = `全班学生（${readyClassCount}/${totalClassCount}）`;

  const currentPreviewImage =
    task?.stage === "ready" ? task.images?.[0] : undefined;
  const subjectDetailPageCount = calculateSubjectDetailA4PageCount(
    a4PdfConfig?.subjectDetailCount ?? 6,
  );

  const singleActionClass =
    "tm-report-export-actions tm-report-export-actions--single tm-bottom-action-safe-area";

  return (
    <MobileBottomSheet
      sheetClassName="tm-gold-sheet"
      themeVariables={sheetThemeVariables}
      showHandle={false}
      contentInset="none"
      flushContentBottom
      open={open}
      title={title}
      header={
        <MobileSunlitSheetHeader
          title={title}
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
          closeAriaLabel={task?.stage === "generating" ? "取消生成报告" : undefined}
        />
      }
      onClose={close}
      size={previewOpen ? "full" : "content"}
      contentLayout={previewOpen ? "fill" : "scroll"}
    >
      {previewOpen && task?.stage === "ready" && task.format === "a4_pdf" && currentReadyPdf ? (
        <div className="tm-sr-export-preview-shell">
          <div
            role="region"
            aria-label={`${currentReadyPdf.studentName}报告 A4 PDF 预览`}
            className="tm-sr-export-preview-scroll tm-bottom-action-safe-area space-y-3"
          >
            {currentReadyPdf.pagePreviews.map((pageSrc, idx) => (
              <div key={idx} className="overflow-hidden rounded-[8px] border border-[var(--tm-border-subtle)] bg-white shadow-sm">
                <img
                  src={pageSrc}
                  alt={`${currentReadyPdf.studentName}${reportTitle}第${idx + 1}页`}
                  className="tm-sr-export-preview-img"
                />
              </div>
            ))}
          </div>
        </div>
      ) : previewOpen && task?.stage === "ready" && currentPreviewImage ? (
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
      ) : task ? (
        <div className="tm-gold-sheet-body tm-report-export-body">
          <div className="tm-report-export-delivery">
            {task.stage === "generating" && (
              <div className="tm-bottom-action-safe-area">
                <p role="status" className="tm-report-export-status">
                  <span>{task.progress.label}</span>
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
                      task.progress.percent === undefined ? "is-indeterminate" : undefined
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
                  {task.format === "a4_pdf" ? "生成 A4 打印版失败，请重试。" : "生成长图失败，请重试。"}
                </p>
                <div className={singleActionClass}>
                  <button
                    type="button"
                    className="tm-report-export-btn tm-report-export-btn--primary"
                    onClick={() => startGenerate(task.scope, task.format)}
                  >
                    重新生成
                  </button>
                </div>
              </>
            )}

            {task.stage === "ready" && task.format === "a4_pdf" && currentReadyPdf && (
              <>
                <p className="tm-report-export-note">
                  A4 打印版（PDF，共 {currentReadyPdf.pageCount} 页）已生成，可直接转发到微信或打开预览。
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
                      setPreviewOpen(true);
                    }}
                    className="tm-report-export-btn tm-report-export-btn--secondary"
                  >
                    预览
                  </button>
                  <button
                    type="button"
                    disabled={sharing}
                    onClick={() =>
                      handleShareWechat(currentReadyPdf.file, task.canShare, true)
                    }
                    className="tm-report-export-btn tm-report-export-btn--primary"
                  >
                    转发到微信
                  </button>
                </div>
              </>
            )}

            {task.stage === "ready" && task.format === "image" && task.scope === "current" && task.images && (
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
                      setPreviewOpen(true);
                    }}
                    className="tm-report-export-btn tm-report-export-btn--secondary"
                  >
                    预览
                  </button>
                  <button
                    type="button"
                    disabled={sharing}
                    onClick={() =>
                      task.images?.[0] &&
                      handleShareWechat(task.images[0].file, task.canShare, false)
                    }
                    className="tm-report-export-btn tm-report-export-btn--primary"
                  >
                    转发微信
                  </button>
                </div>
              </>
            )}

            {task.stage === "ready" && task.format === "image" && task.scope === "class" && task.images && (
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
                        onClick={() => task.images && handleSaveAllToAlbum(task.images)}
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
                onChange={(nextFormat) => {
                  setFormat(nextFormat);
                  if (nextFormat === "a4_pdf") {
                    setScope("current");
                  }
                }}
              />
            </div>
          )}

          {supportsA4Pdf && format === "a4_pdf" && (
            <div className="mb-3 space-y-2.5">
              {a4PdfConfig?.supportsSubjectDetail ? (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={includeSubjectDetail}
                  onClick={() => setIncludeSubjectDetail((prev) => !prev)}
                  className={`tm-report-export-option py-2.5 ${
                    includeSubjectDetail ? "is-checked" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`tm-report-export-checkbox ${includeSubjectDetail ? "is-checked" : ""}`}
                  >
                    {includeSubjectDetail && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                  </span>
                  <span className="tm-sr-export-scope-copy">
                    <span className="tm-report-export-option-title">包含学科明细报告</span>
                    <span className="tm-sr-export-scope-desc">
                      独立另起新页，每页最多 2 科（预计增加 {subjectDetailPageCount} 页）
                    </span>
                  </span>
                </button>
              ) : (
                <p className="m-0 px-0.5 text-[12px] leading-[18px] text-[var(--tm-text-secondary)]">
                  按标准 A4 分页排版，生成后可直接转发微信打印或预览查看。
                </p>
              )}
            </div>
          )}

          {(format === "image" && (hasBatchOption || !supportsA4Pdf)) && (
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
              disabled={format === "image" && scope === "class" && readyClassCount === 0}
              onClick={() => startGenerate(scope, format)}
              className="tm-report-export-btn tm-report-export-btn--primary"
            >
              {format === "a4_pdf"
                ? "导出 A4 打印版（PDF）"
                : scope === "class"
                  ? `批量导出图片（${readyClassCount}张）`
                  : "导出图片"}
            </button>
          </div>
        </div>
      )}
    </MobileBottomSheet>
  );
};

export default StudentReportExportSheet;
