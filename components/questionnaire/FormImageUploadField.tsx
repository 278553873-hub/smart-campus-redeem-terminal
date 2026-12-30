import React, { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { ImagePreview } from '../media/ImageGallery';
import { DEFAULT_IMAGE_UPLOAD_MAX_COUNT } from '../../shared/formDefinition';
import { compressImageFileToDataUrl } from '../../shared/imageUploadUtils';

const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/*';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const PREVIEW_TOP_INSET = 'max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))';

interface FormImageUploadFieldProps {
  images: string[];
  maxImages?: number;
  label: string;
  disabled?: boolean;
  radiusVariant?: 'default' | 'compact';
  onChange: (images: string[]) => void;
  onError?: (message: string) => void;
}

/** 通用表单图片上传组件：供家长端填写、老师逐生采集、学生成长档案共用。 */
export const FormImageUploadField: React.FC<FormImageUploadFieldProps> = ({
  images,
  maxImages = DEFAULT_IMAGE_UPLOAD_MAX_COUNT,
  label,
  disabled = false,
  radiusVariant = 'compact',
  onChange,
  onError,
}) => {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const radiusClass = radiusVariant === 'default'
    ? 'rounded-[var(--tm-radius-control)]'
    : 'rounded-[var(--tm-radius-control-compact)]';
  const remaining = Math.max(0, maxImages - images.length);

  const reportMessage = (message: string) => {
    setNotice(message);
    if (message) onError?.(message);
  };

  const handleSelectFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!selectedFiles.length || disabled) return;

    if (remaining <= 0) {
      reportMessage(`最多上传${maxImages}张图片`);
      return;
    }

    const acceptedFiles = selectedFiles.slice(0, remaining);
    const overflowNotice = selectedFiles.length > remaining
      ? `最多上传${maxImages}张图片，已为您保留前${remaining}张`
      : '';

    setUploading(true);
    setNotice('');
    try {
      const nextUrls: string[] = [];
      let firstError = '';
      for (const file of acceptedFiles) {
        try {
          const dataUrl = await compressImageFileToDataUrl(file, {
            maxDimension: 960,
            maxFileSizeBytes: MAX_IMAGE_BYTES,
            quality: 0.75,
            typeErrorMessage: '请选择 JPG、PNG 或 WebP 格式图片',
            sizeErrorMessage: '单张图片不能超过10MB',
          });
          nextUrls.push(dataUrl);
        } catch (error) {
          if (!firstError) {
            firstError = error instanceof Error ? error.message : '图片处理失败，请重试';
          }
        }
      }
      if (nextUrls.length > 0) {
        onChange([...images, ...nextUrls].slice(0, maxImages));
      }
      if (firstError) {
        reportMessage(firstError);
      } else if (overflowNotice) {
        reportMessage(overflowNotice);
      }
    } finally {
      setUploading(false);
    }
  };

  const removeImageAt = (index: number) => {
    if (disabled) return;
    const nextImages = images.filter((_, itemIndex) => itemIndex !== index);
    onChange(nextImages);
    setNotice('');
    if (nextImages.length === 0) {
      setPreviewIndex(null);
    } else if (previewIndex !== null) {
      setPreviewIndex(Math.min(previewIndex, nextImages.length - 1));
    }
  };

  return (
    <div>
      {disabled && images.length === 0 ? (
        <div className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
          未上传
        </div>
      ) : (
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={label}>
        {images.map((src, index) => (
          <div
            key={`${index}-${src.slice(0, 32)}`}
            className={`relative aspect-square overflow-hidden ${radiusClass} border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)]`}
          >
            <button
              type="button"
              onClick={() => setPreviewIndex(index)}
              aria-label={`查看${label}第${index + 1}张图片，共${images.length}张`}
              aria-haspopup="dialog"
              className="block h-full w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
            >
              <img src={src} alt={`${label}第${index + 1}张`} className="h-full w-full object-cover" loading="lazy" />
            </button>
            {!disabled && (
              <button
                type="button"
                onClick={() => removeImageAt(index)}
                aria-label={`删除${label}第${index + 1}张图片`}
                className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--tm-chart-tooltip,var(--tm-mask))] text-[var(--tm-text-inverse)]">
                  <X className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                </span>
              </button>
            )}
          </div>
        ))}

        {!disabled && images.length < maxImages && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            aria-label={`上传${label}，当前已上传${images.length}张，最多${maxImages}张`}
            className={`flex aspect-square min-h-[88px] flex-col items-center justify-center gap-1.5 ${radiusClass} border border-dashed border-[var(--tm-border-control)] bg-[var(--tm-bg-surface-soft)] px-2 text-center text-[var(--tm-text-secondary)] transition active:scale-[0.98] active:bg-[var(--tm-bg-surface-muted)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
          >
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[var(--tm-text-tertiary)]" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-5 w-5 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
            )}
            <span className="text-[length:var(--tm-font-size-meta)] font-semibold leading-none text-[var(--tm-text-secondary)]">
              {uploading ? '处理中' : '上传图片'}
            </span>
            {maxImages > 1 && (
              <span className="text-[length:var(--tm-font-size-badge)] font-medium tabular-nums leading-none text-[var(--tm-text-tertiary)]">
                {images.length}/{maxImages}
              </span>
            )}
          </button>
        )}
      </div>
      )}

      {!disabled && (
        <div className="mt-2 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
          {maxImages > 1 ? `最多上传 ${maxImages} 张，` : ''}支持 JPG、PNG、WebP，单张不超过 10MB
        </div>
      )}

      {notice && (
        <div role="alert" className="mt-2 text-[length:var(--tm-font-size-badge)] font-semibold text-[var(--tm-status-negative-strong)]">
          {notice}
        </div>
      )}

      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple={maxImages > 1}
        disabled={disabled || uploading}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={event => { void handleSelectFiles(event); }}
      />

      {previewIndex !== null && images.length > 0 && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={images}
          initialIndex={previewIndex}
          label={label}
          topInset={PREVIEW_TOP_INSET}
          onRemove={disabled ? undefined : removeImageAt}
          onClose={() => setPreviewIndex(null)}
        />
      )}
    </div>
  );
};

interface FormImageAnswerGalleryProps {
  images: string[];
  label?: string;
  emptyText?: string;
  maxVisible?: number;
  radiusVariant?: 'default' | 'compact';
  onSelect?: (index: number) => void;
}

/** 通用表单图片答卷展示网格：供答卷详情、采集数据统计、全部回答及档案只读复用。 */
export const FormImageAnswerGallery: React.FC<FormImageAnswerGalleryProps> = ({
  images,
  label = '上传图片',
  emptyText = '未上传',
  maxVisible,
  radiusVariant = 'compact',
  onSelect,
}) => {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const radiusClass = radiusVariant === 'default'
    ? 'rounded-[var(--tm-radius-control)]'
    : 'rounded-[var(--tm-radius-control-compact)]';

  if (images.length === 0) {
    return (
      <div className="text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
        {emptyText}
      </div>
    );
  }

  const visibleImages = maxVisible ? images.slice(0, maxVisible) : images;
  const hiddenCount = Math.max(0, images.length - visibleImages.length);

  const handleOpen = (index: number) => {
    if (onSelect) {
      onSelect(index);
      return;
    }
    setPreviewIndex(index);
  };

  return (
    <>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={label}>
        {visibleImages.map((src, index) => {
          const showMoreBadge = hiddenCount > 0 && index === visibleImages.length - 1;
          return (
            <button
              key={`${index}-${src.slice(0, 32)}`}
              type="button"
              onClick={() => handleOpen(index)}
              aria-label={`查看${label}第${index + 1}张，共${images.length}张`}
              aria-haspopup="dialog"
              className={`relative aspect-square min-h-11 overflow-hidden ${radiusClass} border border-[var(--tm-border-subtle)] bg-[var(--tm-bg-surface-soft)] transition active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
            >
              <img src={src} alt={`${label}第${index + 1}张`} className="h-full w-full object-cover" loading="lazy" />
              {showMoreBadge && (
                <span className="absolute inset-0 flex items-center justify-center bg-[var(--tm-mask)] text-[length:var(--tm-font-size-section-title)] font-bold tabular-nums text-[var(--tm-text-inverse)]">
                  +{hiddenCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!onSelect && previewIndex !== null && (
        <ImagePreview
          portalRootId="teacher-mobile-overlay-root"
          images={images}
          initialIndex={previewIndex}
          label={label}
          topInset={PREVIEW_TOP_INSET}
          onClose={() => setPreviewIndex(null)}
        />
      )}
    </>
  );
};
