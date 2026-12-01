import { TextInput } from '@mantine/core';

import { ModalField } from './ModalField.tsx';
import { useAction } from './useAction.ts';

type Props = {
  label: string;
  value: string;
  placeholder?: string;
  maxLength: number;
  save: (value: string) => Promise<unknown>;
  disabled?: boolean;
  description?: string;
};

export function TextField({
  label,
  value,
  placeholder,
  maxLength,
  save,
  disabled,
  description,
}: Props) {
  const { pending, error, run } = useAction(save);
  return (
    <ModalField<string>
      label={label}
      display={value}
      placeholder={placeholder}
      disabled={disabled}
      description={description}
      initial={value}
      canSave={() => true}
      pending={pending}
      error={error}
      save={run}
    >
      {(draft, setDraft) => (
        <TextInput
          label={label}
          description={`Up to ${maxLength} characters`}
          maxLength={maxLength}
          value={draft}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
          }}
          data-autofocus
        />
      )}
    </ModalField>
  );
}
