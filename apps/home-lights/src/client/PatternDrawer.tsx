import { Select, Stack } from '@mantine/core';
import { useState } from 'react';
import {
  ActionButton,
  DrawerFooter,
  FormDrawer,
  NameField,
} from 'rvl-components';

import { type Pattern, type PatternDraft } from '../common/patterns.ts';
import { createPattern, updatePattern } from './connection.ts';
import { PatternFields } from './PatternFields.tsx';
import {
  createDefaultFields,
  PATTERN_TYPE_LABELS,
  PATTERN_TYPES,
  type PatternFields as Fields,
} from './patternTypes.ts';

const TYPE_OPTIONS = PATTERN_TYPES.map((type) => ({
  value: type,
  label: PATTERN_TYPE_LABELS[type],
}));

type Opening = {
  // The pattern being edited, or none for a new one
  id: number | undefined;
  defaultName: string | undefined;
  defaultFields: Fields;
};

// A new pattern starts as a solid red, with no name
function openPattern(pattern: Pattern | undefined): Opening {
  if (pattern === undefined) {
    return {
      id: undefined,
      defaultName: undefined,
      defaultFields: createDefaultFields('solid'),
    };
  }
  const { id, name, ...fields } = pattern;
  return { id, defaultName: name, defaultFields: fields };
}

type FormProps = Opening & { takenNames: string[]; onSaved: () => void };

// Mounted while the drawer is open, so it keeps the values it opened with
// and a pattern changed from another page doesn't change them under it
function PatternForm({
  id,
  defaultName,
  defaultFields,
  takenNames,
  onSaved,
}: FormProps) {
  // The name to store, or nothing while the field has none
  const [name, setName] = useState(defaultName);
  const [fields, setFields] = useState(defaultFields);

  async function save(): Promise<void> {
    if (name === undefined) {
      return;
    }
    const draft: PatternDraft = { name, ...fields };
    const saved = await (id === undefined
      ? createPattern(draft)
      : updatePattern(id, draft));
    if (saved) {
      onSaved();
    }
  }

  return (
    <>
      <Stack flex={1}>
        <NameField
          label="Descriptive name for the pattern"
          placeholder="e.g. Purple Rainbow"
          defaultValue={defaultName}
          takenNames={takenNames}
          onChange={setName}
        />
        {/* A tap on the picked type keeps it. A new type starts its fields
            from its defaults, and the name stays as typed */}
        <Select
          label="Pattern type"
          data={TYPE_OPTIONS}
          value={fields.type}
          allowDeselect={false}
          onChange={(type) => {
            if (type !== null && type !== fields.type) {
              setFields(createDefaultFields(type));
            }
          }}
        />
        <PatternFields key={fields.type} fields={fields} onChange={setFields} />
      </Stack>
      <DrawerFooter>
        <ActionButton
          filled
          label={id === undefined ? 'Create Pattern' : 'Save pattern'}
          disabled={name === undefined}
          action={save}
        />
      </DrawerFooter>
    </>
  );
}

type Props = {
  opened: boolean;
  onClose: () => void;
  // The pattern to edit, or none to create one
  pattern: Pattern | undefined;
  patterns: Pattern[];
};

export function PatternDrawer({ opened, onClose, pattern, patterns }: Props) {
  return (
    <FormDrawer
      opened={opened}
      onClose={onClose}
      title={
        pattern === undefined ? 'Create Pattern' : `Edit "${pattern.name}"`
      }
    >
      <PatternForm
        key={pattern?.id ?? 'new'}
        {...openPattern(pattern)}
        takenNames={patterns
          .filter((other) => other.id !== pattern?.id)
          .map((other) => other.name)}
        onSaved={onClose}
      />
    </FormDrawer>
  );
}
