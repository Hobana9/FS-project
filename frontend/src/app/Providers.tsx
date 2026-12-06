import type { ReactNode } from 'react';
import { MantineProvider } from '@mantine/core';
import { BrowserRouter } from 'react-router-dom';
import { SessionProvider } from '../entities/session/index.ts';
import { theme } from './theme.ts';

type ProvidersProps = {
  children: ReactNode;
};

/** Оформление, маршрутизация и общее состояние приложения. */
function Providers({ children }: ProvidersProps) {
  return (
    <MantineProvider theme={theme}>
      <BrowserRouter>
        <SessionProvider>{children}</SessionProvider>
      </BrowserRouter>
    </MantineProvider>
  );
}

export default Providers;