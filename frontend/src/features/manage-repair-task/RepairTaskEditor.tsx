import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Group, Modal, Select, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { defectSeverityMeta, defectTypeMeta } from '../../entities/defect/index.ts';
import type { DefectRead } from '../../entities/defect/index.ts';
import { taskStatusOptions } from '../../entities/repair-task/index.ts';
import type { RepairTaskRead, TaskStatus } from '../../entities/repair-task/index.ts';
import { ApiError } from '../../shared/api/index.ts';
import type { ApiClient, ApiPath } from '../../shared/api/index.ts';
import { MetaBadge } from '../../shared/ui/index.ts';
import {
  createEmptyRepairTaskForm,
  MAX_COMMENT_LENGTH,
  MAX_CREW_LENGTH,
  validateRepairTaskForm,
} from './model.ts';
import type { RepairTaskFormErrors, RepairTaskFormValues } from './model.ts';

export type RepairTaskAction =
  | { kind: 'create'; defect: DefectRead }
  | { kind: 'edit' | 'delete'; task: RepairTaskRead };

const titles = {
  create: 'Создать задание',
  edit: 'Редактировать задание',
  delete: 'Отменить задание',
};

type RepairTaskEditorProps = {
  api: ApiClient;
  action: RepairTaskAction;
  onClose: () => void;
  onSaved: (task: RepairTaskRead | null) => void;
  onStale: () => void;
};

export function RepairTaskEditor({ api, action, onClose, onSaved, onStale }: RepairTaskEditorProps) {
  const defect = action.kind === 'create' ? action.defect : action.task.defect;
  const task = action.kind === 'create' ? null : action.task;
  const [values, setValues] = useState<RepairTaskFormValues>(() => task ? {
    crew: task.crew,
    dueDate: task.due_date,
    comment: task.comment ?? '',
  } : createEmptyRepairTaskForm());
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'new');
  const [errors, setErrors] = useState<RepairTaskFormErrors>({});
  const [message, setMessage] = useState('');
  const [isStale, setIsStale] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pendingRequest = useRef<AbortController | null>(null);

  useEffect(() => () => pendingRequest.current?.abort(), []);

  function updateField(field: keyof RepairTaskFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (!isStale) setMessage('');
  }

  function closeEditor() {
    if (!pendingRequest.current) onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRequest.current || isStale) return;

    const nextErrors = action.kind === 'delete' ? {} : validateRepairTaskForm(values);
    setErrors(nextErrors);
    setMessage('');
    if (Object.keys(nextErrors).length > 0) return;

    const controller = new AbortController();
    const { signal } = controller;
    pendingRequest.current = controller;
    setIsSubmitting(true);

    try {
      if (action.kind === 'delete') {
        await api.request(`/api/tasks/${action.task.id}`, { method: 'DELETE', signal });
        if (!signal.aborted) onSaved(null);
      } else {
        const commonFields = {
          crew: values.crew.trim(),
          due_date: values.dueDate,
          comment: values.comment.trim() || null,
        };
        const isCreate = action.kind === 'create';
        const path: ApiPath = isCreate ? '/api/tasks' : `/api/tasks/${action.task.id}`;
        const fields = isCreate ? { ...commonFields, defect_id: action.defect.id } : { ...commonFields, status };
        const saved = await api.json<RepairTaskRead>(path, {
          method: isCreate ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields),
          signal,
        });
        if (!signal.aborted) onSaved(saved);
      }
    } catch (error) {
      if (signal.aborted) return;
      setMessage(error instanceof Error ? error.message : 'Не удалось сохранить изменение.');
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        setIsStale(true);
        onStale();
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
          <Text fw={500}>{defect.address}</Text>
          <Group gap="xs">
            <MetaBadge meta={defectTypeMeta[defect.type]} />
            <MetaBadge meta={defectSeverityMeta[defect.severity]} />
          </Group>

          {action.kind === 'delete' ? (
            <Text size="sm">
              Отменить задание для исполнителя «{action.task.crew}»?
              После отмены по этому дефекту можно будет создать новое задание.
            </Text>
          ) : (
            <>
              <TextInput
                label="Исполнитель"
                placeholder="Бригада №2"
                value={values.crew}
                onChange={(event) => updateField('crew', event.currentTarget.value)}
                error={errors.crew}
                maxLength={MAX_CREW_LENGTH}
                disabled={isSubmitting}
                required
                data-autofocus
              />
              <TextInput
                label="Срок выполнения"
                type="date"
                value={values.dueDate}
                onChange={(event) => updateField('dueDate', event.currentTarget.value)}
                error={errors.dueDate}
                disabled={isSubmitting}
                required
              />
              {action.kind === 'edit' && (
                <Select<TaskStatus>
                  label="Статус"
                  value={status}
                  data={taskStatusOptions}
                  onChange={(value) => value !== null && setStatus(value)}
                  comboboxProps={{ withinPortal: false }}
                  allowDeselect={false}
                  disabled={isSubmitting}
                />
              )}
              <Textarea
                label="Комментарий"
                placeholder="Что нужно выполнить на участке"
                value={values.comment}
                onChange={(event) => updateField('comment', event.currentTarget.value)}
                error={errors.comment}
                maxLength={MAX_COMMENT_LENGTH}
                disabled={isSubmitting}
                autosize
                minRows={3}
                maxRows={6}
              />
            </>
          )}

          <Group justify="flex-end" mt="xs">
            <Button type="button" variant="default" onClick={closeEditor} disabled={isSubmitting}>
              Закрыть
            </Button>
            <Button
              type="submit"
              color={action.kind === 'delete' ? 'red' : undefined}
              loading={isSubmitting}
              disabled={isStale}
            >
              {action.kind === 'edit' ? 'Сохранить' : titles[action.kind]}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}