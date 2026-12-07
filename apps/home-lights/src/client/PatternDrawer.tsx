import { Button, Stack } from '@mantine/core';
import { useState } from 'react';
import {
  ColorField,
  DrawerFooter,
  FormDrawer,
  NameField,
} from 'rvl-components';

import { type Pattern, type PatternDraft } from '../common/patterns.ts';
import { createPattern, updatePattern } from './connection.ts';

// Red, as a new pattern starts
const FIRST_COLOR: PatternDraft['color'] = {
  type: 'hueSaturation',
  hue: 0,
  saturation: 1,
};

type FormProps = {
  // The pattern being edited, or none for a new one
  pattern: Pattern | undefined;
  takenNames: string[];
  onSaved: () => void;
};

// Mounted while the drawer is open, so it keeps the values it opened with
// and a pattern changed from another page doesn't change them under it
function PatternForm({ pattern, takenNames, onSaved }: FormProps) {
  // The name to store, or nothing while the field has none
  const [name, setName] = useState(pattern?.name);
  const [color, setColor] = useState(pattern?.color ?? FIRST_COLOR);
  const [saving, setSaving] = useState(false);

  async function save(): Promise<void> {
    if (name === undefined) {
      return;
    }
    setSaving(true);
    const draft: PatternDraft = { name, type: 'solid', color };
    const saved = await (pattern === undefined
      ? createPattern(draft)
      : updatePattern(pattern.id, draft));
    setSaving(false);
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
          defaultValue={pattern?.name}
          takenNames={takenNames}
          onChange={setName}
        />
        <ColorField label="Color" defaultValue={color} onChange={setColor} />
      </Stack>
      <DrawerFooter>
        <Button
          fullWidth
          loading={saving}
          disabled={name === undefined}
          onClick={() => {
            void save();
          }}
        >
          {pattern === undefined ? 'Create Pattern' : 'Save pattern'}
        </Button>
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
        pattern={pattern}
        takenNames={patterns
          .filter((other) => other.id !== pattern?.id)
          .map((other) => other.name)}
        onSaved={onClose}
      />
    </FormDrawer>
  );
}
