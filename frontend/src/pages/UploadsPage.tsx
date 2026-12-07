import { useState } from 'react';
import { Anchor, Button, Group, Stack, Table, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { useSession } from '../entities/session/index.ts';
import { UploadPhoto, uploadStatusMeta } from '../entities/upload/index.ts';
import type { UploadRead } from '../entities/upload/index.ts';
import { useApiList } from '../shared/api/index.ts';
import { formatDate } from '../shared/lib/index.ts';
import { DataState, MetaBadge } from '../shared/ui/index.ts';
import { ListPager } from '../shared/ui/ListPager.tsx';

function UploadsPage() {
  const { session } = useSession();
  const [page, setPage] = useState(0);
  const api = session?.api;
  const { data, status, hasNext, errorMessage, retry } = useApiList<UploadRead>(
    api, '/api/uploads', page,
  );

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Загрузки</Title>
        {session?.user.role === 'inspector' && (
          <Button component={Link} to="/uploads/new">
            Загрузить снимок
          </Button>
        )}
      </Group>

      <DataState
        status={status}
        errorMessage={errorMessage}
        isEmpty={data.length === 0}
        emptyMessage={page > 0 ? 'На этой странице нет снимков.' : 'Снимков пока нет.'}
        onRetry={retry}
      >
        <Table.ScrollContainer minWidth={760}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Снимок</Table.Th>
                <Table.Th>Участок</Table.Th>
                <Table.Th>Дата съёмки</Table.Th>
                <Table.Th>Инспектор</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th>Дефектов</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.map((upload) => (
                <Table.Tr key={upload.id}>
                  <Table.Td>
                    <UploadPhoto
                      key={upload.photo_url}
                      api={api}
                      photoUrl={upload.photo_url}
                      alt={`Снимок участка ${upload.street}`}
                    />
                  </Table.Td>
                  <Table.Td>
                    <Anchor component={Link} to={`/uploads/${upload.id}`} fw={500}>
                      {upload.street}
                    </Anchor>
                    <Text size="sm" c="dimmed">{upload.section}</Text>
                  </Table.Td>
                  <Table.Td>{formatDate(upload.captured_at)}</Table.Td>
                  <Table.Td>{upload.uploaded_by}</Table.Td>
                  <Table.Td><MetaBadge meta={uploadStatusMeta[upload.status]} /></Table.Td>
                  <Table.Td>{upload.status === 'processed' ? upload.defect_count : '—'}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </DataState>

      {status !== 'loading' && (
        <ListPager page={page} hasNext={hasNext} onPageChange={setPage} />
      )}
    </Stack>
  );
}

export default UploadsPage;