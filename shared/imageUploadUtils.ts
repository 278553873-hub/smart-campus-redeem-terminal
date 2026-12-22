export interface ImageCompressionOptions {
  maxDimension?: number;
  maxFileSizeBytes?: number;
  quality?: number;
  allowedTypes?: readonly string[];
  typeErrorMessage?: string;
  sizeErrorMessage?: string;
}

const DEFAULT_MAX_DIMENSION = 1200;
const DEFAULT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const DEFAULT_QUALITY = 0.8;

const readAsRawDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('当前环境不支持读取图片，请重试。'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('图片读取失败，请重新选择。'));
      }
    };
    reader.onerror = () => reject(new Error('图片读取失败，请重新选择。'));
    reader.readAsDataURL(file);
  });

/**
 * 统一本地图片校验与等比压缩工具：
 * 限制大小并缩放至安全边长后输出 JPEG Data URL，便于在本地存储与移动端卡片中完整展示。
 */
export const compressImageFileToDataUrl = (
  file: File,
  options: ImageCompressionOptions = {},
): Promise<string> => {
  const {
    maxDimension = DEFAULT_MAX_DIMENSION,
    maxFileSizeBytes = DEFAULT_MAX_FILE_SIZE_BYTES,
    quality = DEFAULT_QUALITY,
    allowedTypes,
    typeErrorMessage = '请选择 JPG、PNG 或 WebP 格式图片。',
    sizeErrorMessage = '单张图片不能超过10MB。',
  } = options;

  return new Promise((resolve, reject) => {
    if (allowedTypes && allowedTypes.length > 0) {
      if (!allowedTypes.includes(file.type)) {
        reject(new Error(typeErrorMessage));
        return;
      }
    } else if (file.type && !file.type.startsWith('image/')) {
      reject(new Error(typeErrorMessage));
      return;
    }

    if (file.size > maxFileSizeBytes) {
      reject(new Error(sizeErrorMessage));
      return;
    }

    if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      void readAsRawDataUrl(file).then(resolve).catch(reject);
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const ratio = Math.min(1, maxDimension / Math.max(image.width || 1, image.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        const context = canvas.getContext('2d');
        if (!context) {
          throw new Error('图片读取失败，请重新选择。');
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        void readAsRawDataUrl(file).then(resolve).catch(reject);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败，请重新选择。'));
    };
    image.src = url;
  });
};
