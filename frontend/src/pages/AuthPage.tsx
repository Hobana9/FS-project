import { Alert, Anchor, Card, Container, Stack, Text, Title } from '@mantine/core';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../entities/session/index.ts';
import { AuthForm } from '../features/auth/index.ts';
import type { AuthMode } from '../features/auth/index.ts';

export default function AuthPage({ mode }: { mode: AuthMode }) {
  const { session } = useSession();
  const { state } = useLocation();
  const registering = mode === 'register';
  const registeredUsername =
    !registering &&
    state &&
    typeof state === 'object' &&
    typeof state.registeredUsername === 'string'
      ? state.registeredUsername
      : '';

  if (session) {
    return <Navigate to="/uploads" replace />;
  }

  return (
    <Container size={440} py="xl">
      <Stack gap="md">
        <div>
          <Text size="sm" c="dimmed">Контроль дорожной разметки</Text>
          <Title order={1} size="h2">
            {registering ? 'Регистрация' : 'Вход'}
          </Title>
        </div>

        {registeredUsername && (
          <Alert color="teal" role="status">
            Аккаунт создан. Войди с паролем, указанным при регистрации.
          </Alert>
        )}

        <Card withBorder padding="lg">
          <AuthForm key={mode} mode={mode} initialUsername={registeredUsername} />
        </Card>

        <Text size="sm" ta="center">
          {registering ? 'Уже есть аккаунт? ' : 'Ещё нет аккаунта? '}
          <Anchor component={Link} to={registering ? '/login' : '/register'}>
            {registering ? 'Войти' : 'Зарегистрироваться'}
          </Anchor>
        </Text>
      </Stack>
    </Container>
  );
}