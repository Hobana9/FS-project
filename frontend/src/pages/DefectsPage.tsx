import { useState } from 'react';
import { Button, Group, Select, Stack, Table, Text, Title } from '@mantine/core';
import { defectSeverityMeta, defectTypeMeta } from '../entities/defect/index.ts';
import type { DefectRead, DefectSeverity, DefectType } from '../entities/defect/index.ts';
import { useSession } from '../entities/session/index.ts';
import { DefectEditor } from '../features/manage-defect/index.ts';
import type { DefectAction } from '../features/manage-defect/index.ts';
import { useApiList } from '../shared/api/index.ts';
import { DataState, MetaBadge } from '../shared/ui/index.ts';
import { ListPager } from '../shared/ui/ListPager.tsx';

type TypeFilter = DefectType | 'all';
type SeverityFilter = DefectSeverity | 'all';

function DefectsPage() {
  const { session } = useSession();
  const [page, setPage] = useState(0);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [action, setAction] = useState<DefectAction | null>(null);
  const [message, setMessage] = useState('');
  const canManage = session?.user.role === 'dispatcher';
  const filtersActive = typeFilter !== 'all' || severityFilter !== 'all';

  const filters = new URLSearchParams({ newest_first: 'true' });
  if (typeFilter !== 'all') filters.set('type', typeFilter);
  if (severityFilter !== 'all') filters.set('severity', severityFilter);

  const { data, status, hasNext, errorMessage, retry } = useApiList<DefectRead>(
    session?.api, '/api/defects', page, filters.toString(),
  );

  function openEditor(nextAction: DefectAction) {
    setMessage('');
    setAction(nextAction);
  }

  function handleSaved(defect: DefectRead | null) {
    if (!action) return;

    if (action.kind === 'create') {
      setTypeFilter('all');
      setSeverityFilter('all');
      setPage(0);
      setMessage('Дефект добавлен.');
    } else {
      const matchesFilters = defect !== null
        && (typeFilter === 'all' || typeFilter === defect.type)
        && (severityFilter === 'all' || severityFilter === defect.severity);
      if (!matchesFilters && page > 0 && data.length === 1) setPage(page - 1);
      setMessage(defect ? 'Изменения сохранены.' : 'Дефект удалён.');
    }

    setAction(null);
    retry();
  }

  const emptyMessage = page > 0
    ? 'На этой странице нет дефектов.'
    : filtersActive
      ? 'Нет дефектов, подходящих под выбранные фильтры.'
      : 'Дефектов пока нет. Они появятся после анализа снимков.';

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Дефекты</Title>
        {canManage && (
          <Button onClick={() => openEditor({ kind: 'create' })}>Добавить дефект</Button>
        )}
      </Group>
      {message && <Text size="sm" role="status">{message}</Text>}

      <Group align="flex-end" gap="sm">
        <Select<TypeFilter>
          label="Тип дефекта"
          w={220}
          value={typeFilter}
          onChange={(value) => {
            setTypeFilter(value ?? 'all');
            setPage(0);
          }}
          allowDeselect={false}
          data={[
            { value: 'all', label: 'Все типы' },
            { value: 'faded_line', label: defectTypeMeta.faded_line.label },
            { value: 'gap', label: defectTypeMeta.gap.label },
          ]}
        />
        <Select<SeverityFilter>
          label="Серьёзность"
          w={180}
          value={severityFilter}
          onChange={(value) => {
            setSeverityFilter(value ?? 'all');
            setPage(0);
          }}
          allowDeselect={false}
          data={[
            { value: 'all', label: 'Любая' },
            { value: 'high', label: defectSeverityMeta.high.label },
            { value: 'medium', label: defectSeverityMeta.medium.label },
            { value: 'low', label: defectSeverityMeta.low.label },
          ]}
        />
        <Button
          variant="default"
          disabled={!filtersActive}
          onClick={() => {
            setTypeFilter('all');
            setSeverityFilter('all');
            setPage(0);
          }}
        >
          Сбросить фильтры
        </Button>
      </Group>

      <DataState
        status={status}
        errorMessage={errorMessage}
        isEmpty={data.length === 0}
        emptyMessage={emptyMessage}
        onRetry={retry}
      >
        <Table.ScrollContainer minWidth={canManage ? 1000 : 760}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Адрес</Table.Th>
                <Table.Th>Тип</Table.Th>
                <Table.Th>Серьёзность</Table.Th>
                <Table.Th>Износ</Table.Th>
                <Table.Th>Длина</Table.Th>
                <Table.Th>Исполнитель</Table.Th>
                {canManage && <Table.Th>Действия</Table.Th>}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.map((defect) => (
                <Table.Tr key={defect.id}>
                  <Table.Td>{defect.address}</Table.Td>
                  <Table.Td><MetaBadge meta={defectTypeMeta[defect.type]} /></Table.Td>
                  <Table.Td><MetaBadge meta={defectSeverityMeta[defect.severity]} /></Table.Td>
                  <Table.Td>{defect.wear_percent}%</Table.Td>
                  <Table.Td>{defect.length_m} м</Table.Td>
                  <Table.Td>
                    {defect.task_crew ?? <Text size="sm" c="dimmed">Не назначено</Text>}
                  </Table.Td>
                  {canManage && (
                    <Table.Td>
                      <Group gap="xs" wrap="nowrap">
                        <Button
                          size="xs"
                          variant="light"
                          onClick={() => openEditor({ kind: 'edit', defect })}
                        >
                          Редактировать
                        </Button>
                        <Button
                          size="xs"
                          variant="light"
                          color="red"
                          onClick={() => openEditor({ kind: 'delete', defect })}
                        >
                          Удалить
                        </Button>
                      </Group>
                    </Table.Td>
                  )}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </DataState>

      {status !== 'loading' && (
        <ListPager page={page} hasNext={hasNext} onPageChange={setPage} />
      )}

      {session && canManage && action && (
        <DefectEditor
          api={session.api}
          action={action}
          onClose={() => setAction(null)}
          onSaved={handleSaved}
        />
      )}
    </Stack>
  );
}

export default DefectsPage;