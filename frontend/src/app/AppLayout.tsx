import { useState } from 'react';
import { NavLink as RouterNavLink, Outlet, useLocation } from 'react-router-dom';
import { Alert, AppShell, Box, Burger, Button, Group, NavLink, Stack, Text, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { roleLabels, useSession } from '../entities/session/index.ts';

const navItems = [
  { to: '/uploads', label: 'Загрузки' },
  { to: '/uploads/new', label: 'Новая загрузка', inspectorOnly: true },
  { to: '/defects', label: 'Дефекты' },
  { to: '/tasks', label: 'Задания' },
];

function AppLayout() {
  const [menuOpened, { toggle: toggleMenu, close: closeMenu }] = useDisclosure(false);
  const { pathname } = useLocation();
  const { session, signOut } = useSession();
  const visibleNavItems = navItems.filter((item) => !item.inspectorOnly || session?.user.role === 'inspector');
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  async function handleSignOut() {
    if (signingOut) return;

    setSignOutError('');
    setSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Не удалось выйти из аккаунта.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: !menuOpened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" gap="sm">
          <Burger
            opened={menuOpened}
            onClick={toggleMenu}
            hiddenFrom="sm"
            size="sm"
            aria-label={menuOpened ? 'Закрыть меню' : 'Открыть меню'}
          />
          <Title order={4}>Контроль дорожной разметки</Title>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        {session && (
          <Stack gap="xs" mb="xs">
            <Box px="xs">
              <Text fw={600} truncate>{session.user.display_name}</Text>
              <Text size="sm" c="dimmed">{roleLabels[session.user.role]}</Text>
            </Box>
            <Button variant="default" onClick={() => void handleSignOut()} loading={signingOut}>
              Выйти
            </Button>
            {signOutError && (
              <Alert color="red" title="Не удалось выйти" role="alert">
                {signOutError}
              </Alert>
            )}
          </Stack>
        )}

        {visibleNavItems.map((item) => (
          <NavLink
            key={item.to}
            component={RouterNavLink}
            to={item.to}
            label={item.label}
            active={pathname === item.to || (item.to === '/uploads' && /^\/uploads\/\d+$/.test(pathname))}
            onClick={closeMenu}
          />
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}

export default AppLayout;