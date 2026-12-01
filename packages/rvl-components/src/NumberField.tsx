import { NumberInput } from '@mantine/core';

import { ModalField } from './ModalField.tsx';
import { useAction } from './useAction.ts';

type Props = {
  label: string;
  range: { min: number; max: number };
  unit?: string;
  value: number;
  save: (value: number) => Promise<unknown>;
  disabled?: boolean;
  description?: string;
};

export function NumberField({
  label,
  range: { min, max },
  unit,
  value,
  save,
  disabled,
  description,
}: Props) {
  const { pending, error, run } = useAction(save);
  const formatWithUnit = (count: number) =>
    unit === undefined ? String(count) : `${count} ${unit}`;
  const isValid = (draft: number | string): draft is number =>
    typeof draft === 'number' && draft >= min && draft <= max;
  return (
    <ModalField<number | string>
      label={label}
      display={formatWithUnit(value)}
      disabled={disabled}
      description={description}
      initial={value}
      canSave={isValid}
      pending={pending}
      error={error}
      save={(draft) => (isValid(draft) ? run(draft) : Promise.resolve(false))}
    >
      {(draft, setDraft) => (
        <NumberInput
          label={label}
          description={`${min} to ${formatWithUnit(max)}`}
          suffix={unit === undefined ? undefined : ` ${unit}`}
          min={min}
          max={max}
          allowDecimal={false}
          clampBehavior="blur"
          value={draft}
          onChange={setDraft}
          data-autofocus
        />
      )}
    </ModalField>
  );
}
