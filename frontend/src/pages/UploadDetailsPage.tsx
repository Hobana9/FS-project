import { useEffect, useState } from 'react';
import { Alert, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { Link, useParams } from 'react-router-dom';
import { useSession } from '../entities/session/index.ts';
import { UploadPhoto, uploadStatusMeta } from '../entities/upload/index.ts';
import type { UploadRead } from '../entities/upload/index.ts';
import { UploadActions } from '../features/upload-photo/index.ts';
import type { ApiClient } from '../shared/api/index.ts';
import { formatDate } from '../shared/lib/index.ts';
import { DataState, MetaBadge } from '../shared/ui/index.ts';
import NotFoundPage from './NotFoundPage.tsx';

const STATUS_CHECK_INTERVAL_MS = 2_000;
const MAX_STATUS_CHECKS = 30;

type UploadDetailsProps = {
  api: ApiClient;
  uploadId: string;
  inspectorId: number | null;
};

function UploadDetails({ api, uploadId, inspectorId }: UploadDetailsProps) {
  const [upload, setUpload] = useState<UploadRead | null>(null);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timeout: number | undefined;
    let remainingChecks = MAX_STATUS_CHECKS;

    async function checkStatus() {
      try {
        const result = await api.json<UploadRead>(
          `/api/uploads/${uploadId}`,
          { signal: controller.signal, cache: 'no-store' },
        );
        if (controller.signal.aborted) return;

        setUpload(result);
        if (result.status !== 'processing') return;

        remainingChecks -= 1;
        if (remainingChecks === 0) {
          setCheckMessage('Снимок ещё обрабатывается. Проверьте статус чуть позже.');
          return;
        }

        timeout = window.setTimeout(() => void checkStatus(), STATUS_CHECK_INTERVAL_MS);
      } catch (error) {
        if (controller.signal.aborted) return;
        setCheckMessage(error instanceof Error ? error.message : 'Не удалось проверить статус снимка.');
      }
    }

    void checkStatus();
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [api, uploadId, attempt]);

  function retry() {
    setCheckMessage(null);
    setAttempt((current) => current + 1);
  }

  function handleAnalysisQueued() {
    setUpload((current) => current && { ...current, status: 'processing' });
    retry();
  }

  if (!upload) {
    return (
      <DataState
        status={checkMessage ? 'error' : 'loading'}
        errorMessage={checkMessage ?? undefined}
        isEmpty={false}
        emptyMessage=""
        onRetry={retry}
      >
        {null}
      </DataState>
    );
  }

  return (
    <Card withBorder maw={560}>
      <Stack gap="sm">
        <UploadPhoto
          key={upload.photo_url}
          api={api}
          photoUrl={upload.photo_url}
          alt={'Снимок участка ' + upload.street}
        />
        <Title order={3}>{upload.street}</Title>
        <Text>{upload.section}</Text>
        <Text size="sm">Дата съёмки: {formatDate(upload.captured_at)}</Text>
        <Text size="sm">Инспектор: {upload.uploaded_by}</Text>
        <Group gap="sm" role="status">
          <MetaBadge meta={uploadStatusMeta[upload.status]} />
          {upload.status === 'processed' && (
            <Text size="sm">Найдено дефектов: {upload.defect_count}</Text>
          )}
        </Group>
        {upload.owner_id !== null && upload.owner_id === inspectorId && (
          <UploadActions
            api={api}
            upload={upload}
            onUpdated={setUpload}
            onAnalysisQueued={handleAnalysisQueued}
          />
        )}
        {checkMessage && (
          <Alert color="yellow" title="Проверка статуса" role="alert">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{checkMessage}</Text>
              <Button variant="default" size="xs" onClick={retry}>
                Проверить снова
              </Button>
            </Stack>
          </Alert>
        )}
      </Stack>
    </Card>
  );
}

function UploadDetailsPage() {
  const { session } = useSession();
  const { uploadId } = useParams();
  if (!session) return null;

  if (!uploadId || !/^[1-9]\d*$/.test(uploadId) || !Number.isSafeInteger(Number(uploadId))) {
    return <NotFoundPage />;
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Снимок №{uploadId}</Title>
        <Button component={Link} to="/uploads" variant="default">
          К загрузкам
        </Button>
      </Group>
      <UploadDetails
        key={uploadId}
        api={session.api}
        uploadId={uploadId}
        inspectorId={session.user.role === 'inspector' ? session.user.id : null}
      />
    </Stack>
  );
}

export default UploadDetailsPage;