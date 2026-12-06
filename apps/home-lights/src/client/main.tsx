import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';

import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { theme } from 'rvl-components';

import { App } from './App.tsx';
import { connect } from './connection.ts';

const root = document.getElementById('root');
if (!root) {
  throw new Error('index.html has no #root element');
}

connect();
createRoot(root).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      {/* Mantine's own place is the bottom right, over the tab bar on a phone */}
      <Notifications position="top-center" />
      <ModalsProvider>
        <App />
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>
);
