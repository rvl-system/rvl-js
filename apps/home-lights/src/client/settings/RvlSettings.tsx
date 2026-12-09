import { Button, Group, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';

import { type Light } from '../../common/messages.ts';
import { UpdateRvlLightsDrawer } from './UpdateRvlLightsDrawer.tsx';

type Props = { lights: Light[]; rvlEnabled: boolean };

// RVL's group in the Settings tab, and its drawer
export function RvlSettings({ lights, rvlEnabled }: Props) {
  const [updating, { open, close }] = useDisclosure();
  return (
    <>
      <Title order={2} size="h4" mt="md">
        RVL
      </Title>
      <Group>
        <Button variant="default" onClick={open}>
          Update Lights
        </Button>
      </Group>
      <UpdateRvlLightsDrawer
        opened={updating}
        onClose={close}
        lights={lights}
        rvlEnabled={rvlEnabled}
      />
    </>
  );
}
