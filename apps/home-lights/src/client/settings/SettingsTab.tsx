import { Button, Container, Group, Stack, Text, Title } from '@mantine/core';
import { openConfirmModal } from '@mantine/modals';
import { SelectField } from 'rvl-components';

import { type State, type Theme, THEMES } from '../../common/messages.ts';
import { rebootServer, setTheme } from '../connection.ts';
import { HueProblems } from './HueProblems.tsx';
import { HueSettings } from './HueSettings.tsx';
import { RvlProblems } from './RvlProblems.tsx';
import { RvlSettings } from './RvlSettings.tsx';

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
  return (
    <Container size="sm">
      <Stack>
        {/* First, so they sit right under the banners they explain */}
        <RvlProblems lights={state.lights} />
        <HueProblems lights={state.lights} hueBridge={state.hueBridge} />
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
        <HueSettings lights={state.lights} hueBridge={state.hueBridge} />
        <RvlSettings lights={state.lights} rvlEnabled={state.rvlEnabled} />
      </Stack>
    </Container>
  );
}
