import { Select } from '@mantine/core';

// The option for none. A thing's option is its ID, which is never a word
const NONE = 'none';

function formatOption(id: number | null): string {
  return id === null ? NONE : String(id);
}

function parseOption(option: string): number | null {
  return option === NONE ? null : Number(option);
}

type Props = {
  label: string;
  // The word for none, offered first
  noneLabel: string;
  choices: { id: number; name: string }[];
  defaultValue: number | null;
  onChange: (id: number | null) => void;
};

// A pick of one named thing by its ID, or none. It takes no typing, so a
// phone shows no keyboard, and a tap on the picked option keeps it
export function ChoiceField({
  label,
  noneLabel,
  choices,
  defaultValue,
  onChange,
}: Props) {
  return (
    <Select
      label={label}
      data={[
        { value: NONE, label: noneLabel },
        ...choices.map(({ id, name }) => ({
          value: formatOption(id),
          label: name,
        })),
      ]}
      defaultValue={formatOption(defaultValue)}
      allowDeselect={false}
      onChange={(option) => {
        if (option !== null) {
          onChange(parseOption(option));
        }
      }}
    />
  );
}
