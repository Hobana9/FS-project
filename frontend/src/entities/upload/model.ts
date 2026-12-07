import type { Meta } from '../../shared/lib/index.ts';

export type UploadStatus = 'processing' | 'processed' | 'failed';

/** Снимок в ответе API */
export type UploadRead = {
  id: number;
  street: string;
  section: string;
  captured_at: string;
  uploaded_by: string;
  owner_id: number | null;
  photo_url: string;
  status: UploadStatus;
  defect_count: number;
  created_at: string;
};

export const uploadStatusMeta: Record<UploadStatus, Meta> = {
  processing: { label: 'В обработке', color: 'blue' },
  processed: { label: 'Обработан', color: 'teal' },
  failed: { label: 'Ошибка обработки', color: 'red' },
};