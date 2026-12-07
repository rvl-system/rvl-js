import { Button, Stack, Text } from '@mantine/core';

import { useAction } from './useAction.ts';

type Props = {
  label: string;
  action: () => Promise<unknown>;
  disabled?: boolean;
  // The primary color, as a form's confirm button has it
  filled?: boolean;
};

export function ActionButton({ label, action, disabled, filled }: Props) {
  const { pending, error, run } = useAction(action);
  return (
    <Stack gap={4}>
      <Button
        variant={filled ? 'filled' : 'default'}
        loading={pending}
        disabled={disabled}
        onClick={() => {
          void run();
        }}
      >
        {label}
      </Button>
      {error !== undefined && (
        <Text size="xs" c="red">
          {error}
        </Text>
      )}
    </Stack>
  );
}
