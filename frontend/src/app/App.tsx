import { Alert, Button, Center, Container, Loader, Stack, Text } from '@mantine/core';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { RepairTasksProvider } from '../entities/repair-task/index.ts';
import { useSession } from '../entities/session/index.ts';
import { UploadsProvider } from '../entities/upload/index.ts';
import AuthPage from '../pages/AuthPage.tsx';
import UploadsPage from '../pages/UploadsPage.tsx';
import NewUploadPage from '../pages/NewUploadPage.tsx';
import DefectsPage from '../pages/DefectsPage.tsx';
import TasksPage from '../pages/TasksPage.tsx';
import NotFoundPage from '../pages/NotFoundPage.tsx';
import AppLayout from './AppLayout.tsx';

function RequireSession() {
  const { session } = useSession();
  if (session === null) {
    return <Navigate to="/login" replace />;
  }

  return (
    <UploadsProvider>
      <RepairTasksProvider>
        <Outlet />
      </RepairTasksProvider>
    </UploadsProvider>
  );
}

function App() {
  const { startup, retrySession } = useSession();

  if (startup.status === 'checking') {
    return (
      <Center mih="100dvh">
        <Stack align="center" gap="sm" role="status">
          <Loader size="sm" aria-hidden="true" />
          <Text>Проверяем сессию…</Text>
        </Stack>
      </Center>
    );
  }

  if (startup.status === 'error') {
    return (
      <Container size={440} py="xl">
        <Stack gap="md" align="flex-start">
          <Alert color="red" title="Не удалось проверить сессию" role="alert">
            {startup.message}
          </Alert>
          <Button onClick={retrySession}>Повторить</Button>
        </Stack>
      </Container>
    );
  }

  return (
    <Routes>
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="register" element={<AuthPage mode="register" />} />

      <Route element={<RequireSession />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/uploads" replace />} />
          <Route path="uploads" element={<UploadsPage />} />
          <Route path="uploads/new" element={<NewUploadPage />} />
          <Route path="defects" element={<DefectsPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;