import { Select, Stack } from '@mantine/core';
import { useState } from 'react';
import {
  ActionButton,
  DrawerFooter,
  FormDrawer,
  NameField,
} from 'rvl-components';

import {
  canKindUsePatternType,
  listKindsUsingPattern,
  SOLID_FOR_BULBS,
} from '../../common/lightKinds.ts';
import type { Light, Scene } from '../../common/messages.ts';
import type {
  EditablePattern,
  EditablePatternType,
  Pattern,
  PatternDraft,
} from '../../common/patterns.ts';
import { createPattern, updatePattern } from '../connection.ts';
import { PatternFields } from './PatternFields.tsx';
import {
  createDefaultFields,
  PATTERN_TYPE_LABELS,
  PATTERN_TYPES,
  type PatternFields as Fields,
} from './patternTypes.ts';

type Opening = {
  // The pattern being edited, or none for a new one
  id: number | undefined;
  defaultName: string | undefined;
  defaultFields: Fields;
};

// A new pattern starts as a solid red, with no name
function openPattern(pattern: EditablePattern | undefined): Opening {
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

// The types every light the pattern's scenes give it to can take, and why the
// others are missing, if any are
type TypeChoice = { types: EditablePatternType[]; note: string | undefined };

function chooseTypes(
  pattern: EditablePattern | undefined,
  scenes: Scene[],
  lights: Light[]
): TypeChoice {
  if (pattern === undefined) {
    return { types: [...PATTERN_TYPES], note: undefined };
  }
  const kinds = [...listKindsUsingPattern(pattern.id, scenes, lights)];
  const types = PATTERN_TYPES.filter((type) =>
    kinds.every((kind) => canKindUsePatternType(kind, type))
  );
  return {
    types,
    note:
      types.length < PATTERN_TYPES.length ? `${SOLID_FOR_BULBS}.` : undefined,
  };
}

type FormProps = Opening & {
  takenNames: string[];
  typeChoice: TypeChoice;
  onSaved: () => void;
};

// Mounted while the drawer is open, so it keeps the values it opened with
// and a pattern changed from another page doesn't change them under it
function PatternForm({
  id,
  defaultName,
  defaultFields,
  takenNames,
  typeChoice,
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
            from its defaults, and the name stays as typed. Why types are
            missing is a warning, under the selector in the warnings' yellow */}
        <Select
          label="Pattern type"
          description={typeChoice.note}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          descriptionProps={{ c: 'yellow' }}
          data={typeChoice.types.map((type) => ({
            value: type,
            label: PATTERN_TYPE_LABELS[type],
          }))}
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
  pattern: EditablePattern | undefined;
  patterns: Pattern[];
  scenes: Scene[];
  lights: Light[];
};

export function PatternDrawer({
  opened,
  onClose,
  pattern,
  patterns,
  scenes,
  lights,
}: Props) {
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
        typeChoice={chooseTypes(pattern, scenes, lights)}
        onSaved={onClose}
      />
    </FormDrawer>
  );
}
