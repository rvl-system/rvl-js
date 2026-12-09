import { Button, Container, Group, Stack, Text, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { openConfirmModal } from '@mantine/modals';
import { SelectField } from 'rvl-components';

import { HUE_BRIDGE_FILE } from '../common/hueLights.ts';
import { type State, type Theme, THEMES } from '../common/messages.ts';
import { rebootServer, setTheme } from './connection.ts';
import { UpdateHueLightsDrawer } from './UpdateHueLightsDrawer.tsx';
import { UpdateRvlLightsDrawer } from './UpdateRvlLightsDrawer.tsx';

const THEME_LABELS: Record<Theme, string> = {
  auto: 'Auto',
  light: 'Light',
  dark: 'Dark',
};

function askToRebootServer(): void {
  openConfirmModal({
    title: 'Reboot the server?',
    children: <Text size="sm">The app will briefly disconnect</Text>,
    labels: { confirm: 'Reboot', cancel: 'Cancel' },
    onConfirm: () => {
      void rebootServer();
    },
  });
}

export function SettingsTab({ state }: { state: State }) {
  const [updatingRvl, rvlDrawer] = useDisclosure();
  const [updatingHue, hueDrawer] = useDisclosure();
  return (
    <Container size="sm">
      <Stack>
        <Title order={2} size="h4">
          General
        </Title>
        <SelectField
          label="Theme"
          options={THEMES}
          value={state.settings.theme}
          formatOption={(theme) => THEME_LABELS[theme]}
          save={setTheme}
        />
        <Group>
          <Button variant="default" onClick={askToRebootServer}>
            Reboot server
          </Button>
        </Group>
        <Title order={2} size="h4" mt="md">
          Philips Hue
        </Title>
        {state.hueBridge === null ? (
          <Text size="sm" c="dimmed">
            No bridge is configured. The app reads one from {HUE_BRIDGE_FILE}{' '}
            when it starts.
          </Text>
        ) : (
          <Text>Bridge IP: {state.hueBridge.address}</Text>
        )}
        <Group>
          <Button variant="default" onClick={hueDrawer.open}>
            Update Lights
          </Button>
        </Group>
        <Title order={2} size="h4" mt="md">
          RVL
        </Title>
        <Group>
          <Button variant="default" onClick={rvlDrawer.open}>
            Update Lights
          </Button>
        </Group>
      </Stack>
      <UpdateHueLightsDrawer
        opened={updatingHue}
        onClose={hueDrawer.close}
        lights={state.lights}
        hueBridge={state.hueBridge}
      />
      <UpdateRvlLightsDrawer
        opened={updatingRvl}
        onClose={rvlDrawer.close}
        lights={state.lights}
        rvlEnabled={state.rvlEnabled}
      />
    </Container>
  );
}
