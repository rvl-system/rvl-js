import { Button, Container, Group, Stack, Text, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { openConfirmModal } from '@mantine/modals';
import { SelectField } from 'rvl-components';

import { type State, type Theme, THEMES } from '../common/messages.ts';
import { rebootServer, setTheme } from './connection.ts';
import { UpdateLightsDrawer } from './UpdateLightsDrawer.tsx';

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
  const [updatingLights, { open, close }] = useDisclosure();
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
          RVL
        </Title>
        <Group>
          <Button variant="default" onClick={open}>
            Update Lights
          </Button>
        </Group>
      </Stack>
      <UpdateLightsDrawer
        opened={updatingLights}
        onClose={close}
        lights={state.lights}
        rvlEnabled={state.rvlEnabled}
      />
    </Container>
  );
}
