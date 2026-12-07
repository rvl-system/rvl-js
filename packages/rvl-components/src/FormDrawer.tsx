import { Drawer, Stack } from '@mantine/core';
import { type ReactNode } from 'react';

type Props = {
  opened: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

// A drawer on the right for a form that confirms once. Its body fills what
// the title leaves, so a DrawerFooter sits at the bottom of a short form too
export function FormDrawer({ opened, onClose, title, children }: Props) {
  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="right"
      size="md"
      title={title}
      styles={{
        content: { display: 'flex', flexDirection: 'column' },
        body: { flex: 1, display: 'flex', flexDirection: 'column' },
      }}
    >
      {children}
    </Drawer>
  );
}

// The last child of a FormDrawer, for its confirm button. It stays at the
// bottom while what is above it scrolls behind. The margin takes back the
// drawer body's own padding
export function DrawerFooter({ children }: { children: ReactNode }) {
  return (
    <Stack
      pos="sticky"
      bottom={0}
      gap="xs"
      py="md"
      mb="calc(var(--mantine-spacing-md) * -1)"
      bg="var(--mantine-color-body)"
    >
      {children}
    </Stack>
  );
}
