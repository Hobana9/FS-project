import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import type { UploadRead } from '../../entities/upload/index.ts';
import type { ApiClient, ApiPath } from '../../shared/api/index.ts';
import { getLocalDate, validateUploadMetadata } from './model.ts';
import type { UploadMetadata, UploadMetadataErrors } from './model.ts';

type UploadAction = 'edit' | 'analyze' | 'delete';

const actionLabels: Record<UploadAction, string> = {
  edit: 'Редактировать снимок',
  analyze: 'Повторить анализ',
  delete: 'Удалить снимок',
};

type UploadActionsProps = {
  api: ApiClient;
  upload: UploadRead;
  onUpdated: (upload: UploadRead) => void;
  onAnalysisQueued: () => void;
};

function UploadActions({ api, upload, onUpdated, onAnalysisQueued }: UploadActionsProps) {
  const navigate = useNavigate();
  const [action, setAction] = useState<UploadAction | null>(null);
  const [values, setValues] = useState<UploadMetadata>({
    street: upload.street,
    section: upload.section,
    capturedAt: upload.captured_at,
  });
  const [errors, setErrors] = useState<UploadMetadataErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pendingRequest = useRef<AbortController | null>(null);
  const isProcessing = upload.status === 'processing';
  const path: ApiPath = `/api/uploads/${upload.id}`;

  useEffect(() => () => pendingRequest.current?.abort(), []);

  function openAction(nextAction: UploadAction) {
    setValues({
      street: upload.street,
      section: upload.section,
      capturedAt: upload.captured_at,
    });
    setErrors({});
    setMessage(null);
    setAction(nextAction);
  }

  function updateField(field: keyof UploadMetadata, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setMessage(null);
  }

  function closeAction() {
    if (!pendingRequest.current) setAction(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || pendingRequest.current || isProcessing) return;
    setMessage(null);

    if (action === 'edit') {
      const nextErrors = validateUploadMetadata(values);
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    pendingRequest.current = controller;
    setIsSubmitting(true);

    try {
      if (action === 'edit') {
        const updated = await api.json<UploadRead>(path, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            street: values.street.trim(),
            section: values.section.trim(),
            captured_at: values.capturedAt,
          }),
          signal,
        });
        if (!signal.aborted) onUpdated(updated);
      } else if (action === 'analyze') {
        await api.request(`/api/uploads/${upload.id}/analyze`, { method: 'POST', signal });
        if (!signal.aborted) onAnalysisQueued();
      } else {
        await api.request(path, { method: 'DELETE', signal });
        if (!signal.aborted) void navigate('/uploads', { replace: true });
      }

      if (!signal.aborted) setAction(null);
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
    <>
      <Group gap="xs">
        <Button variant="light" onClick={() => openAction('edit')} disabled={isProcessing}>
          Редактировать
        </Button>
        <Button variant="default" onClick={() => openAction('analyze')} disabled={isProcessing}>
          Повторить анализ
        </Button>
        <Button variant="light" color="red" onClick={() => openAction('delete')} disabled={isProcessing}>
          Удалить
        </Button>
      </Group>

      <Modal
        opened={action !== null}
        onClose={closeAction}
        title={action ? actionLabels[action] : undefined}
        closeOnClickOutside={!isSubmitting}
        closeOnEscape={!isSubmitting}
        withCloseButton={!isSubmitting}
      >
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="sm">
            {message && <Alert color="red" role="alert">{message}</Alert>}

            {action === 'edit' && (
              <>
                <TextInput
                  label="Улица"
                  value={values.street}
                  onChange={(event) => updateField('street', event.currentTarget.value)}
                  error={errors.street}
                  disabled={isSubmitting}
                  required
                />
                <TextInput
                  label="Участок"
                  value={values.section}
                  onChange={(event) => updateField('section', event.currentTarget.value)}
                  error={errors.section}
                  disabled={isSubmitting}
                  required
                />
                <TextInput
                  label="Дата съёмки"
                  type="date"
                  max={getLocalDate()}
                  value={values.capturedAt}
                  onChange={(event) => updateField('capturedAt', event.currentTarget.value)}
                  error={errors.capturedAt}
                  disabled={isSubmitting}
                  required
                />
              </>
            )}

            {action === 'analyze' && (
              <Text size="sm">
                Повторный анализ заменит прежние дефекты. Связанные с ними задания будут удалены.
              </Text>
            )}

            {action === 'delete' && (
              <Text size="sm">
                Снимок будет удалён вместе с его дефектами и связанными заданиями.
              </Text>
            )}

            <Group justify="flex-end" mt="xs">
              <Button variant="default" onClick={closeAction} disabled={isSubmitting}>
                Отмена
              </Button>
              <Button
                type="submit"
                color={action === 'delete' ? 'red' : undefined}
                loading={isSubmitting}
                disabled={isProcessing}
              >
                {action === 'edit' ? 'Сохранить' : action && actionLabels[action]}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}

export default UploadActions;