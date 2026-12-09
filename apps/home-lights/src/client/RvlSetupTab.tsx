import { Container, Stack, Text } from '@mantine/core';
import { FleetStatus, SetupPanel } from 'rvl-setup/client';

export function RvlSetupTab({ rvlEnabled }: { rvlEnabled: boolean }) {
  return (
    <Container size="lg">
      {rvlEnabled ? (
        <Stack>
          <FleetStatus />
          <SetupPanel />
        </Stack>
      ) : (
        <Text c="dimmed">
          RVL is off. Start the app with --interface to use it.
        </Text>
      )}
    </Container>
  );
}
