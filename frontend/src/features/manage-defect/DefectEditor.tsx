import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Group, Modal, NumberInput, Select, Stack, Text } from '@mantine/core';
import { defectSeverityMeta, defectTypeMeta } from '../../entities/defect/index.ts';
import type { DefectRead, DefectSeverity, DefectType } from '../../entities/defect/index.ts';
import type { UploadRead } from '../../entities/upload/index.ts';
import { useApiList } from '../../shared/api/index.ts';
import type { ApiClient, ApiPath } from '../../shared/api/index.ts';
import { formatDate } from '../../shared/lib/index.ts';
import { DataState } from '../../shared/ui/index.ts';
import { ListPager } from '../../shared/ui/ListPager.tsx';

export type DefectAction =
  | { kind: 'create' }
  | { kind: 'edit' | 'delete'; defect: DefectRead };

const titles = {
  create: 'Добавить дефект',
  edit: 'Редактировать дефект',
  delete: 'Удалить дефект',
};

const typeOptions: { value: DefectType; label: string }[] = [
  { value: 'faded_line', label: defectTypeMeta.faded_line.label },
  { value: 'gap', label: defectTypeMeta.gap.label },
];

const severityOptions: { value: DefectSeverity; label: string }[] = [
  { value: 'low', label: defectSeverityMeta.low.label },
  { value: 'medium', label: defectSeverityMeta.medium.label },
  { value: 'high', label: defectSeverityMeta.high.label },
];

type Field = 'uploadId' | 'wear' | 'length';
type FieldErrors = Partial<Record<Field, string>>;

type DefectEditorProps = {
  api: ApiClient;
  action: DefectAction;
  onClose: () => void;
  onSaved: (defect: DefectRead | null) => void;
};

export function DefectEditor({ api, action, onClose, onSaved }: DefectEditorProps) {
  const defect = action.kind === 'create' ? null : action.defect;
  const [uploadId, setUploadId] = useState<number | null>(null);
  const [uploadPage, setUploadPage] = useState(0);
  const [type, setType] = useState<DefectType>(defect?.type ?? 'faded_line');
  const [severity, setSeverity] = useState<DefectSeverity>(defect?.severity ?? 'low');
  const [wear, setWear] = useState<number | string>(defect?.wear_percent ?? '');
  const [length, setLength] = useState<number | string>(defect?.length_m ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pendingRequest = useRef<AbortController | null>(null);
  const uploads = useApiList<UploadRead>(
    action.kind === 'create' ? api : undefined, '/api/uploads', uploadPage,
  );

  useEffect(() => () => pendingRequest.current?.abort(), []);

  function clearError(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function selectUpload(id: number | null) {
    setUploadId(id);
    clearError('uploadId');
  }

  function closeEditor() {
    if (!pendingRequest.current) onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRequest.current) return;

    const wearPercent = wear === '' ? NaN : Number(wear);
    const lengthM = Number(length);
    const nextErrors: FieldErrors = {};

    if (action.kind !== 'delete') {
      if (action.kind === 'create' && uploadId === null) {
        nextErrors.uploadId = 'Выберите снимок.';
      }
      if (!Number.isInteger(wearPercent) || wearPercent < 0 || wearPercent > 100) {
        nextErrors.wear = 'Введите целое число от 0 до 100.';
      }
      if (!Number.isFinite(lengthM) || lengthM <= 0 || lengthM > 10_000) {
        nextErrors.length = 'Введите длину больше 0 и не более 10 000 м.';
      }
    }

    setErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length) return;

    const controller = new AbortController();
    const { signal } = controller;
    pendingRequest.current = controller;
    setIsSubmitting(true);

    try {
      if (action.kind === 'delete') {
        await api.request(`/api/defects/${action.defect.id}`, { method: 'DELETE', signal });
        if (!signal.aborted) onSaved(null);
      } else {
        const path: ApiPath = action.kind === 'create'
          ? `/api/uploads/${uploadId}/defects`
          : `/api/defects/${action.defect.id}`;
        const saved = await api.json<DefectRead>(path, {
          method: action.kind === 'create' ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, severity, wear_percent: wearPercent, length_m: lengthM }),
          signal,
        });
        if (!signal.aborted) onSaved(saved);
      }
    } catch (error) {
      if (!signal.aborted) {
        setMessage(error instanceof Error ? error.message : 'Не удалось выполнить действие.');
      }
    } finally {
      pendingRequest.current = null;
      if (!signal.aborted) setIsSubmitting(false);
    }
  }

  return (
    <Modal
      opened
      onClose={closeEditor}
      title={titles[action.kind]}
      closeOnClickOutside={!isSubmitting}
      closeOnEscape={!isSubmitting}
      withCloseButton={!isSubmitting}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          {message && <Alert color="red" role="alert">{message}</Alert>}
          {defect && <Text size="sm">{defect.address}</Text>}

          {action.kind === 'create' && (
            <>
              <DataState
                status={uploads.status}
                errorMessage={uploads.errorMessage}
                isEmpty={uploads.data.length === 0}
                emptyMessage="На этой странице нет снимков."
                onRetry={uploads.retry}
              >
                <Select<number>
                  label="Снимок"
                  value={uploadId}
                  onChange={selectUpload}
                  error={errors.uploadId}
                  disabled={isSubmitting}
                  comboboxProps={{ withinPortal: false }}
                  placeholder="Выберите снимок"
                  searchable
                  nothingFoundMessage="На этой странице совпадений нет."
                  data={uploads.data.map((upload) => ({
                    value: upload.id,
                    label: `№${upload.id} · ${upload.street}, ${upload.section} · ${formatDate(upload.captured_at)}`,
                  }))}
                  required
                />
              </DataState>
              {uploads.status !== 'loading' && !isSubmitting && (
                <ListPager
                  page={uploadPage}
                  hasNext={uploads.hasNext}
                  onPageChange={(page) => {
                    selectUpload(null);
                    setUploadPage(page);
                  }}
                />
              )}
            </>
          )}

          {action.kind === 'delete' ? (
            <Text size="sm">
              Дефект будет удалён. Если к нему привязано задание, оно тоже будет удалено.
            </Text>
          ) : (
            <>
              <Select<DefectType>
                label="Тип дефекта"
                value={type}
                onChange={(value) => setType(value ?? 'faded_line')}
                data={typeOptions}
                allowDeselect={false}
                disabled={isSubmitting}
                comboboxProps={{ withinPortal: false }}
              />
              <Select<DefectSeverity>
                label="Серьёзность"
                value={severity}
                onChange={(value) => setSeverity(value ?? 'low')}
                data={severityOptions}
                allowDeselect={false}
                disabled={isSubmitting}
                comboboxProps={{ withinPortal: false }}
              />
              <NumberInput
                label="Износ, %"
                value={wear}
                onChange={(value) => {
                  setWear(value);
                  clearError('wear');
                }}
                error={errors.wear}
                allowDecimal={false}
                allowNegative={false}
                clampBehavior="none"
                min={0}
                max={100}
                disabled={isSubmitting}
                required
              />
              <NumberInput
                label="Длина, м"
                value={length}
                onChange={(value) => {
                  setLength(value);
                  clearError('length');
                }}
                error={errors.length}
                decimalSeparator=","
                allowNegative={false}
                clampBehavior="none"
                min={0}
                max={10_000}
                step={0.1}
                disabled={isSubmitting}
                required
              />
            </>
          )}

          <Group justify="flex-end" mt="xs">
            <Button type="button" variant="default" disabled={isSubmitting} onClick={closeEditor}>
              Отмена
            </Button>
            <Button
              type="submit"
              loading={isSubmitting}
              disabled={action.kind === 'create' && (
                uploads.status !== 'ready' || uploads.data.length === 0
              )}
              color={action.kind === 'delete' ? 'red' : undefined}
            >
              {action.kind === 'delete' ? 'Удалить' : 'Сохранить'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}