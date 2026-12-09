import { Button, Group, Text, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { HUE_BRIDGE_FILE } from '../../common/hueLights.ts';
import { type HueBridge, type Light } from '../../common/messages.ts';
import { UpdateHueLightsDrawer } from './UpdateHueLightsDrawer.tsx';

type Props = { lights: Light[]; hueBridge: HueBridge | null };

// Philips Hue's group in the Settings tab: the bridge, and its drawer
export function HueSettings({ lights, hueBridge }: Props) {
  const [updating, { open, close }] = useDisclosure();
  return (
    <>
      <Title order={2} size="h4" mt="md">
        Philips Hue
      </Title>
      {hueBridge === null ? (
        <Text size="sm" c="dimmed">
          No bridge is configured. The app reads one from {HUE_BRIDGE_FILE} when
          it starts.
        </Text>
      ) : (
        <Text>Bridge IP: {hueBridge.address}</Text>
      )}
      <Group>
        <Button variant="default" onClick={open}>
          Update Lights
        </Button>
      </Group>
      <UpdateHueLightsDrawer
        opened={updating}
        onClose={close}
        lights={lights}
        hueBridge={hueBridge}
      />
    </>
  );
}
