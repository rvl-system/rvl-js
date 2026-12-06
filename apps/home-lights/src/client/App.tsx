import {
  AppShell,
  Box,
  Center,
  Overlay,
  rem,
  Stack,
  Tabs,
  Text,
  useMantineColorScheme,
  useMantineTheme,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconBlur,
  IconBulb,
  IconCpu,
  IconHome,
  IconSettings,
} from '@tabler/icons-react';
import { useAtomValue } from 'jotai';
import { useEffect } from 'react';

import { type Theme } from '../common/messages.ts';
import { SettingsTab } from './SettingsTab.tsx';
import { SetupTab } from './SetupTab.tsx';
import { connectedAtom, stateAtom } from './state.ts';

const CONNECTING = 'Connecting to server...';

const TABS = [
  { value: 'zones', label: 'Zones', Icon: IconHome },
  { value: 'patterns', label: 'Patterns', Icon: IconBlur },
  { value: 'lights', label: 'Lights', Icon: IconBulb },
  { value: 'settings', label: 'Settings', Icon: IconSettings },
  { value: 'setup', label: 'RVL Setup', Icon: IconCpu },
];

const TAB_BAR_HEIGHT = rem(60);
const SIDE_BAR_WIDTH = rem(200);
// An iPhone's own bar, when the page runs from the home screen. Mantine's
// footer grows by it, and its main area doesn't clear that growth
const BOTTOM_INSET = 'env(safe-area-inset-bottom)';

function useServerTheme(theme: Theme | undefined): void {
  const { setColorScheme } = useMantineColorScheme();
  useEffect(() => {
    if (theme !== undefined) {
      setColorScheme(theme);
    }
  }, [theme, setColorScheme]);
}

// Wider than a phone, by Mantine's own line for one. Read before the first
// paint, so a wide page never shows the bottom bar first
function useIsWide(): boolean {
  const { breakpoints } = useMantineTheme();
  return useMediaQuery(`(min-width: ${breakpoints.sm})`, false, {
    getInitialValueInEffect: false,
  });
}

function BottomTabs() {
  return (
    <AppShell.Footer>
      <Tabs.List grow maw={rem(540)} mx="auto" h={TAB_BAR_HEIGHT}>
        {TABS.map(({ value, label, Icon }) => (
          <Tabs.Tab key={value} value={value} px={0}>
            <Stack gap={2} align="center">
              <Icon size={22} />
              <Text size="xs">{label}</Text>
            </Stack>
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </AppShell.Footer>
  );
}

function SideTabs() {
  return (
    <AppShell.Navbar>
      <Tabs.List>
        {TABS.map(({ value, label, Icon }) => (
          <Tabs.Tab key={value} value={value} leftSection={<Icon size={20} />}>
            {label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
    </AppShell.Navbar>
  );
}

export function App() {
  const state = useAtomValue(stateAtom);
  const connected = useAtomValue(connectedAtom);
  const wide = useIsWide();
  useServerTheme(state?.settings.theme);
  if (state === undefined) {
    return (
      <Center h="100dvh">
        <Text>{CONNECTING}</Text>
      </Center>
    );
  }
  return (
    <Tabs
      defaultValue="zones"
      orientation={wide ? 'vertical' : 'horizontal'}
      inverted={!wide}
    >
      {/* Its own width, since vertical tabs lay their children out in a row */}
      <AppShell
        w="100%"
        padding="md"
        navbar={wide ? { width: SIDE_BAR_WIDTH, breakpoint: 0 } : undefined}
        footer={wide ? undefined : { height: TAB_BAR_HEIGHT }}
      >
        <AppShell.Main>
          <Box pb={BOTTOM_INSET}>
            <Tabs.Panel value="settings">
              <SettingsTab settings={state.settings} />
            </Tabs.Panel>
            <Tabs.Panel value="setup">
              <SetupTab rvlEnabled={state.rvlEnabled} />
            </Tabs.Panel>
          </Box>
        </AppShell.Main>
        {wide ? <SideTabs /> : <BottomTabs />}
      </AppShell>
      {!connected && (
        <Overlay fixed center backgroundOpacity={0.7}>
          <Text c="white">{CONNECTING}</Text>
        </Overlay>
      )}
    </Tabs>
  );
}
