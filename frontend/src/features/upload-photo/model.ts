import { isValidDate } from '../../shared/lib/index.ts';

export const MAX_PHOTO_SIZE_MB = 5;

const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png'];

export const PHOTO_ACCEPT = ALLOWED_PHOTO_TYPES.join(',');

export type UploadMetadata = {
  street: string;
  section: string;
  capturedAt: string;
};

export type UploadMetadataErrors = Partial<Record<keyof UploadMetadata, string>>;

export type UploadFormValues = UploadMetadata & { photo: File | null };
export type UploadFormErrors = Partial<Record<keyof UploadFormValues, string>>;

export function createEmptyUploadForm(): UploadFormValues {
  return {
    photo: null,
    street: '',
    section: '',
    capturedAt: '',
  };
}

export function getLocalDate(date: Date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function validatePhoto(photo: File | null): string | undefined {
  if (!photo) {
    return 'Выберите фотографию участка';
  }

  if (!ALLOWED_PHOTO_TYPES.includes(photo.type)) {
    return 'Допустимы только изображения JPEG или PNG';
  }

  if (photo.size === 0) {
    return 'Выбранный файл пустой';
  }

  if (photo.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
    return `Размер файла не должен превышать ${MAX_PHOTO_SIZE_MB} МБ`;
  }

  return undefined;
}

function validateRequiredText(value: string, message: string): string | undefined {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return message;
  }

  if (trimmedValue.length > 200) {
    return 'Введите не более 200 символов';
  }

  return undefined;
}

export function validateUploadMetadata(values: UploadMetadata): UploadMetadataErrors {
  const errors: UploadMetadataErrors = {};

  const fieldErrors = {
    street: validateRequiredText(values.street, 'Укажите улицу'),
    section: validateRequiredText(values.section, 'Укажите участок'),
  };

  for (const [field, message] of Object.entries(fieldErrors)) {
    if (message) {
      errors[field as keyof typeof fieldErrors] = message;
    }
  }

  if (!values.capturedAt) {
    errors.capturedAt = 'Укажите дату съёмки';
  } else if (!isValidDate(values.capturedAt)) {
    errors.capturedAt = 'Укажите корректную дату';
  } else if (values.capturedAt > getLocalDate()) {
    errors.capturedAt = 'Дата съёмки не может быть в будущем';
  }

  return errors;
}

export function validateUploadForm(values: UploadFormValues): UploadFormErrors {
  const errors: UploadFormErrors = validateUploadMetadata(values);
  const photoError = validatePhoto(values.photo);
  if (photoError) errors.photo = photoError;
  return errors;
}