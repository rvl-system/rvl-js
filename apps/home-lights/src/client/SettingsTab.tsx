import { Container, Stack, Title } from '@mantine/core';
import { SelectField } from 'rvl-components';

import { type Settings, type Theme, THEMES } from '../common/messages.ts';
import { setTheme } from './connection.ts';

const THEME_LABELS: Record<Theme, string> = {
  auto: 'Auto',
  light: 'Light',
  dark: 'Dark',
};

export function SettingsTab({ settings }: { settings: Settings }) {
  return (
    <Container size="sm">
      <Stack>
        <Title order={2} size="h4">
          General
        </Title>
        <SelectField
          label="Theme"
          options={THEMES}
          value={settings.theme}
          formatOption={(theme) => THEME_LABELS[theme]}
          save={setTheme}
        />
      </Stack>
    </Container>
  );
}
