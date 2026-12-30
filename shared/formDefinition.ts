export type FormLayoutMode = 'flat' | 'grouped';

export interface FormSection {
  id: string;
  label: string;
}

export type FormDateFormat = 'ymd' | 'ym' | 'year';
export type FormNumberFormat = 'integer' | 'decimal-1' | 'decimal-2';

export const DEFAULT_IMAGE_UPLOAD_MAX_COUNT = 1;
export const MIN_IMAGE_UPLOAD_COUNT = 1;
export const MAX_IMAGE_UPLOAD_COUNT = 9;

export type FormFieldType =
  | 'text'
  | 'short_text'
  | 'single'
  | 'multiple'
  | 'rating'
  | 'multi_fill'
  | 'number'
  | 'date'
  | 'image';

export interface FormFieldSettings {
  minSelections?: number;
  maxSelections?: number;
  ratingMin?: number;
  ratingMax?: number;
  dateFormat?: FormDateFormat;
  numberFormat?: FormNumberFormat;
  minValue?: number;
  maxValue?: number;
  maxImages?: number;
}

export interface FormSubField {
  id: string;
  label: string;
  required: boolean;
}

export interface ConfigurableFormField<TType extends string = string> {
  id: string;
  label: string;
  type: TType;
  required: boolean;
  options: string[];
  sectionId?: string;
  customAnswerOptions?: string[];
  subFields?: FormSubField[];
  settings?: FormFieldSettings;
}

export const normalizeFormFieldSettings = (
  type: string,
  settings: FormFieldSettings | undefined,
  options: string[] = [],
): FormFieldSettings => {
  if (type === 'multiple' || type === 'multiple-select') {
    const optionCount = Math.max(1, options.length);
    const minSelections = Math.max(1, Math.min(settings?.minSelections ?? 1, optionCount));
    const maxSelections = Math.max(minSelections, Math.min(settings?.maxSelections ?? optionCount, optionCount));
    return { ...settings, minSelections, maxSelections };
  }
  if (type === 'rating') {
    const optionValues = options.map(Number).filter(Number.isFinite);
    const fallbackMin = optionValues.length ? Math.min(...optionValues) : 1;
    const fallbackMax = optionValues.length ? Math.max(...optionValues) : 5;
    const ratingMin = Math.max(1, Math.min(settings?.ratingMin ?? fallbackMin, 9));
    const ratingMax = Math.max(ratingMin + 1, Math.min(settings?.ratingMax ?? fallbackMax, 10));
    return { ...settings, ratingMin, ratingMax };
  }
  if (type === 'date') return { ...settings, dateFormat: settings?.dateFormat ?? 'ymd' };
  if (type === 'number') return { ...settings, numberFormat: settings?.numberFormat ?? 'integer' };
  if (type === 'image') {
    const rawMax = settings?.maxImages ?? DEFAULT_IMAGE_UPLOAD_MAX_COUNT;
    const maxImages = Math.max(
      MIN_IMAGE_UPLOAD_COUNT,
      Math.min(Math.round(Number.isFinite(rawMax) ? rawMax : DEFAULT_IMAGE_UPLOAD_MAX_COUNT), MAX_IMAGE_UPLOAD_COUNT),
    );
    return { ...settings, maxImages };
  }
  return settings ? { ...settings } : {};
};

export const createFormSectionId = () => `form-section-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
export const createFormSubFieldId = () => `form-sub-field-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
