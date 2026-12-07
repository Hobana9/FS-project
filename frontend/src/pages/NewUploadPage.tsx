import { Alert, Button, Stack, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { useSession } from '../entities/session/index.ts';
import { UploadPhotoForm } from '../features/upload-photo/index.ts';

function NewUploadPage() {
  const { session } = useSession();
  if (!session) return null;

  return (
    <Stack gap="md" maw={560}>
      <Title order={2}>Новая загрузка</Title>
      {session.user.role === 'inspector' ? (
        <UploadPhotoForm api={session.api} />
      ) : (
        <>
          <Alert color="yellow" role="alert">
            Загружать снимки могут только инспекторы.
          </Alert>
          <Button component={Link} to="/uploads" variant="default" w="fit-content">
            К загрузкам
          </Button>
        </>
      )}
    </Stack>
  );
}

export default NewUploadPage;