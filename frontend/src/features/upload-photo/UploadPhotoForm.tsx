import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Alert,
  Button,
  FileInput,
  Group,
  Image,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { Link, useNavigate } from 'react-router-dom';
import type { UploadRead } from '../../entities/upload/index.ts';
import type { ApiClient } from '../../shared/api/index.ts';
import {
  createEmptyUploadForm,
  getLocalDate,
  MAX_PHOTO_SIZE_MB,
  PHOTO_ACCEPT,
  validateUploadForm,
} from './model.ts';
import type { UploadFormErrors, UploadFormValues } from './model.ts';
import { usePhotoPreview } from './usePhotoPreview.ts';

function UploadPhotoForm({ api }: { api: ApiClient }) {
  const navigate = useNavigate();
  const [values, setValues] = useState<UploadFormValues>(createEmptyUploadForm);
  const [errors, setErrors] = useState<UploadFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pendingRequest = useRef<AbortController | null>(null);
  const { photoUrl, error: photoError, isLoading } = usePhotoPreview(values.photo);

  useEffect(() => () => pendingRequest.current?.abort(), []);

  function updateField<K extends keyof UploadFormValues>(
    field: K,
    value: UploadFormValues[K],
  ) {
    setValues((currentValues) => ({ ...currentValues, [field]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [field]: undefined }));
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRequest.current || isLoading) return;

    const nextErrors = validateUploadForm(values);
    if (photoError) nextErrors.photo = photoError;

    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0 || !values.photo) return;

    const body = new FormData();
    body.set('street', values.street.trim());
    body.set('section', values.section.trim());
    body.set('captured_at', values.capturedAt);
    body.set('photo', values.photo);

    const controller = new AbortController();
    pendingRequest.current = controller;
    setIsSubmitting(true);

    try {
      const upload = await api.json<UploadRead>('/api/uploads', {
        method: 'POST',
        body,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        void navigate('/uploads/' + upload.id, { replace: true });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setSubmitError(error instanceof Error ? error.message : 'Не удалось загрузить снимок.');
      }
    } finally {
      pendingRequest.current = null;
      if (!controller.signal.aborted) setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="md">
        {submitError && (
          <Alert color="red" title="Не удалось загрузить снимок" role="alert">
            {submitError}
          </Alert>
        )}

        <FileInput
          label="Фотография участка"
          description={`JPEG или PNG, до ${MAX_PHOTO_SIZE_MB} МБ`}
          placeholder="Выберите файл"
          accept={PHOTO_ACCEPT}
          value={values.photo}
          onChange={(photo) => updateField('photo', photo)}
          error={photoError ?? errors.photo}
          disabled={isSubmitting}
          clearable
          clearButtonProps={{ 'aria-label': 'Убрать фотографию' }}
          required
        />

        {isLoading && (
          <Text size="sm" c="dimmed" role="status">
            Подготавливаем предпросмотр фотографии…
          </Text>
        )}

        {photoUrl && (
          <Image
            src={photoUrl}
            alt="Предпросмотр выбранного снимка участка"
            h={220}
            fit="contain"
            radius="sm"
          />
        )}

        <TextInput
          label="Улица"
          placeholder="проспект Ленина"
          value={values.street}
          onChange={(event) => updateField('street', event.currentTarget.value)}
          error={errors.street}
          disabled={isSubmitting}
          required
        />

        <TextInput
          label="Участок"
          placeholder="д. 42 — д. 56"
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

        <Group justify="flex-end" mt="xs">
          <Button component={Link} to="/uploads" variant="default">
            К загрузкам
          </Button>
          <Button type="submit" loading={isSubmitting} disabled={isLoading}>
            Загрузить снимок
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export default UploadPhotoForm;