import { Button, Stack, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';

function NewUploadPage() {
  return (
    <Stack gap="md" align="flex-start">
      <Title order={2}>Новая загрузка</Title>
      <Text c="dimmed">Добавление снимков временно недоступно.</Text>
      <Button component={Link} to="/uploads" variant="default">
        К списку загрузок
      </Button>
    </Stack>
  );
}

export default NewUploadPage;