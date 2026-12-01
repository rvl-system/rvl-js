import { Loader, NativeSelect } from '@mantine/core';

import { useAction } from './useAction.ts';

type Props<Option extends string | number> = {
  label: string;
  options: readonly Option[];
  value: Option;
  // An option's label. Without it an option shows as itself
  formatOption?: (option: Option) => string;
  save: (value: Option) => Promise<unknown>;
  disabled?: boolean;
  description?: string;
};

export function SelectField<Option extends string | number>({
  label,
  options,
  value,
  formatOption = String,
  save,
  disabled,
  description,
}: Props<Option>) {
  const { pending, error, run } = useAction(save);
  return (
    <NativeSelect
      label={label}
      description={description}
      data={options.map((option) => ({
        value: String(option),
        label: formatOption(option),
      }))}
      value={String(value)}
      disabled={disabled}
      error={error}
      rightSection={pending ? <Loader size="xs" /> : undefined}
      onChange={(event) => {
        const { value: picked } = event.currentTarget;
        const chosen = options.find((option) => String(option) === picked);
        if (chosen !== undefined) {
          void run(chosen);
        }
      }}
    />
  );
}
