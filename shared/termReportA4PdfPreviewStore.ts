export interface ActiveA4PdfPreviewState {
  file: File;
  fileName: string;
  pageCount: number;
}

let activePreview: ActiveA4PdfPreviewState | null = null;
const listeners = new Set<() => void>();

const emit = () => {
  listeners.forEach(listener => listener());
};

export const getActiveA4PdfPreview = (): ActiveA4PdfPreviewState | null => activePreview;

export const setActiveA4PdfPreview = (next: ActiveA4PdfPreviewState | null): void => {
  if (activePreview === next) return;
  activePreview = next;
  emit();
};

export const subscribeActiveA4PdfPreview = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
