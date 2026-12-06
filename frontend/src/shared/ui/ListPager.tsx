import { Button, Group, Text } from '@mantine/core';

type ListPagerProps = {
  page: number;
  hasNext: boolean;
  onPageChange: (page: number) => void;
};

export function ListPager({ page, hasNext, onPageChange }: ListPagerProps) {
  if (page === 0 && !hasNext) return null;

  return (
    <Group gap="xs">
      <Button variant="default" disabled={page === 0} onClick={() => onPageChange(page - 1)}>
        Назад
      </Button>
      <Text size="sm">Страница {page + 1}</Text>
      <Button variant="default" disabled={!hasNext} onClick={() => onPageChange(page + 1)}>
        Далее
      </Button>
    </Group>
  );
}