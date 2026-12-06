import type { Meta } from '../../shared/lib/index.ts';

export type DefectType = 'faded_line' | 'gap';

export type DefectSeverity = 'low' | 'medium' | 'high';

/** Дефект разметки, найденный на снимке */
export type Defect = {
  id: string;
  uploadId: string;
  type: DefectType;
  severity: DefectSeverity;
  wearPercent: number;
  lengthM: number;
};

export type DefectRead = {
  id: number;
  upload_id: number;
  type: DefectType;
  severity: DefectSeverity;
  wear_percent: number;
  length_m: number;
  address: string;
  task_id: number | null;
  task_crew: string | null;
};

export const defectTypeMeta: Record<DefectType, Meta> = {
  faded_line: { label: 'Стёртая линия', color: 'orange' },
  gap: { label: 'Пробел в разметке', color: 'grape' },
};

export const defectSeverityMeta: Record<DefectSeverity, Meta> = {
  low: { label: 'Низкая', color: 'gray' },
  medium: { label: 'Средняя', color: 'yellow' },
  high: { label: 'Высокая', color: 'red' },
};