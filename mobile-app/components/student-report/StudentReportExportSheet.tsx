import React, { useEffect, useMemo, useRef, useState } from "react";
import { teacherBrandCssVariables } from "../../styles/teacherMobileTokens";
import {
  generateStudentReportLongImages,
  type GeneratedStudentReportImage,
  type StudentReportExportCandidate,
  type StudentReportExportProgress,
  type StudentReportLongImagePayload,
} from "../../utils/studentReportLongImageExport";
import MobileBottomSheet from "../ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../ui/MobileSunlitSheetHeader";
import "../report/ReportExportSheet.css";
import "./studentReport.css";

export type StudentReportExportScope = "current" | "class";

export interface StudentReportExportSheetProps {
  open: boolean;
  reportTitle: string;
  subtitle?: string;
  currentStudent: { id: string; name: string };
  classStudents?: ReadonlyArray<StudentReportExportCandidate>;
  buildStudentPayload: (student: { id: string; name: string }) => StudentReportLongImagePayload;
  onClose: () => void;
  onToast?: (message: string) => void;
}

type ExportTask = { scope: StudentReportExportScope } & (
  | { stage: "generating"; progress: StudentReportExportProgress }
  | { stage: "failed" }
  | {
      stage: "ready";
      images: GeneratedStudentReportImage[];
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
  onClose,
  onToast,
}) => {
  const [scope, setScope] = useState<StudentReportExportScope>("current");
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
    };
  }, []);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setScope("current");
      setTask(null);
      setPreviewOpen(false);
      setSharing(false);
      setSavingAlbumProgress(null);
      setDeliveryNotice("");
    }
    wasOpenRef.current = open;
  }, [open]);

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

  const startGenerate = async (targetScope: StudentReportExportScope) => {
    if (task?.stage === "generating") return;
    const targetStudents =
      targetScope === "class"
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
    setTask({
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
            setTask({ scope: targetScope, stage: "generating", progress });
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
      setTask({ scope: targetScope, stage: "ready", images, canShare });
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("[学生报告导出] 长图生成失败", error);
      setTask({ scope: targetScope, stage: "failed" });
    }
  };

  const handleShareWechat = async (file: File, canShare: boolean) => {
    const controller = operationRef.current;
    if (!controller || sharing) return;
    if (!canShare) {
      setDeliveryNotice(
        "演示环境暂不直接调起微信，正式环境将拉起微信转发面板；当前可点击「预览」查看长图。",
      );
      return;
    }
    setSharing(true);
    setDeliveryNotice("");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!controller.signal.aborted && (error as DOMException)?.name !== "AbortError") {
        setDeliveryNotice("未能打开转发面板，请重试或先点击「预览」查看长图。");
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

  const title = previewOpen ? "图片预览" : "导出报告";

  const classOptionTitle = `全班学生（${readyClassCount}/${totalClassCount}）`;

  const currentPreviewImage =
    task?.stage === "ready" ? task.images[0] : undefined;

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
      {previewOpen && task?.stage === "ready" && currentPreviewImage ? (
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
                  生成长图失败，请重试。
                </p>
                <div className={singleActionClass}>
                  <button
                    type="button"
                    className="tm-report-export-btn tm-report-export-btn--primary"
                    onClick={() => startGenerate(task.scope)}
                  >
                    重新生成
                  </button>
                </div>
              </>
            )}

            {task.stage === "ready" && task.scope === "current" && (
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
                      task.images[0] &&
                      handleShareWechat(task.images[0].file, task.canShare)
                    }
                    className="tm-report-export-btn tm-report-export-btn--primary"
                  >
                    转发微信
                  </button>
                </div>
              </>
            )}

            {task.stage === "ready" && task.scope === "class" && (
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
                        onClick={() => handleSaveAllToAlbum(task.images)}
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

          <div className={singleActionClass}>
            <button
              type="button"
              disabled={scope === "class" && readyClassCount === 0}
              onClick={() => startGenerate(scope)}
              className="tm-report-export-btn tm-report-export-btn--primary"
            >
              {scope === "class"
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
