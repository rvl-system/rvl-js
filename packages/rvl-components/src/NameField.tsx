import { TextInput } from '@mantine/core';
import { useState } from 'react';

function findNameError(name: string, takenNames: string[]): string | undefined {
  if (name === '') {
    return 'A value is required';
  }
  if (takenNames.includes(name)) {
    return `"${name}" has already been taken`;
  }
  return undefined;
}

type Props = {
  label: string;
  placeholder: string;
  // A name already stored, which is taken as good. None for a new thing
  defaultValue?: string;
  // The names of the other things of its kind
  takenNames: string[];
  // Handed the name to store, or nothing while there is none
  onChange: (name: string | undefined) => void;
};

export function NameField({
  label,
  placeholder,
  defaultValue = '',
  takenNames,
  onChange,
}: Props) {
  const [text, setText] = useState(defaultValue);
  // Set on a change alone, so nothing is said about a name before it has
  // been typed in, and nothing judges it again once it is saved
  const [error, setError] = useState<string>();
  return (
    <TextInput
      label={label}
      placeholder={placeholder}
      value={text}
      error={error}
      onChange={(event) => {
        const typed = event.currentTarget.value;
        // The spaces at a name's ends are dropped from what is stored and
        // never from what is typed, which would eat the space between words
        const name = typed.trim();
        const problem = findNameError(name, takenNames);
        setText(typed);
        setError(problem);
        onChange(problem === undefined ? name : undefined);
      }}
    />
  );
}
