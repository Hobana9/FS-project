import { useState } from 'react';
import { Button, Card, Group, Select, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { defectSeverityMeta, defectTypeMeta } from '../entities/defect/index.ts';
import { taskStatusMeta, taskStatusOptions } from '../entities/repair-task/index.ts';
import type { RepairTaskRead, TaskStatus } from '../entities/repair-task/index.ts';
import { useSession } from '../entities/session/index.ts';
import { useApiList } from '../shared/api/index.ts';
import { formatDate } from '../shared/lib/index.ts';
import { DataState, MetaBadge } from '../shared/ui/index.ts';
import { ListPager } from '../shared/ui/ListPager.tsx';

type StatusFilter = TaskStatus | 'all';

function TasksPage() {
  const { session } = useSession();
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filters = new URLSearchParams();
  if (statusFilter !== 'all') filters.set('status', statusFilter);

  const { data, status, hasNext, errorMessage, retry } = useApiList<RepairTaskRead>(
    session?.api, '/api/tasks', page, filters.toString(),
  );

  function changeFilter(value: StatusFilter) {
    setStatusFilter(value);
    setPage(0);
  }

  const emptyMessage = page > 0
    ? 'На этой странице нет заданий.'
    : statusFilter === 'all'
      ? 'Заданий пока нет.'
      : 'Нет заданий с выбранным статусом.';

  return (
    <Stack gap="md">
      <Title order={2}>Задания на ремонт</Title>

      <Group align="flex-end" gap="sm">
        <Select<StatusFilter>
          label="Статус задания"
          w={220}
          value={statusFilter}
          onChange={(value) => changeFilter(value ?? 'all')}
          allowDeselect={false}
          data={[{ value: 'all', label: 'Все статусы' }, ...taskStatusOptions]}
        />
        <Button
          variant="default"
          disabled={statusFilter === 'all'}
          onClick={() => changeFilter('all')}
        >
          Сбросить фильтр
        </Button>
      </Group>

      <DataState
        status={status}
        errorMessage={errorMessage}
        isEmpty={data.length === 0}
        emptyMessage={emptyMessage}
        onRetry={retry}
      >
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {data.map((task) => (
            <Card key={task.id} withBorder padding="lg">
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text fw={500}>{task.crew}</Text>
                  <MetaBadge meta={taskStatusMeta[task.status]} />
                </Group>
                <Text size="sm">{task.defect.address}</Text>
                <Group gap="xs">
                  <MetaBadge meta={defectTypeMeta[task.defect.type]} />
                  <MetaBadge meta={defectSeverityMeta[task.defect.severity]} />
                  <Text size="sm" c="dimmed">{task.defect.length_m} м</Text>
                </Group>
                <Text size="sm" c="dimmed">Срок: {formatDate(task.due_date)}</Text>
                {task.comment && <Text size="sm">{task.comment}</Text>}
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      </DataState>

      {status !== 'loading' && (
        <ListPager page={page} hasNext={hasNext} onPageChange={setPage} />
      )}
    </Stack>
  );
}

export default TasksPage;