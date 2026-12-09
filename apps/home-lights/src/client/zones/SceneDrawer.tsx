import { Stack, Text } from '@mantine/core';
import { useState } from 'react';
import {
  ActionButton,
  ChoiceField,
  DrawerFooter,
  FormDrawer,
  NameField,
} from 'rvl-components';

import { canKindUsePatternType } from '../../common/lightKinds.ts';
import { type Light, type Scene } from '../../common/messages.ts';
import { type Pattern } from '../../common/patterns.ts';
import { createScene, updateScene } from '../connection.ts';
import { LightName } from '../shared/LightName.tsx';

type FormProps = {
  zoneId: number;
  // The scene being edited, or none for a new one
  scene: Scene | undefined;
  takenNames: string[];
  // The zone's, as they are now
  lights: Light[];
  patterns: Pattern[];
  onSaved: () => void;
};

// Mounted while the drawer is open, so it keeps the name and the patterns it
// opened with. The lights follow the zone, and only those still in it are
// sent, so a light moved meanwhile doesn't make the save fail
function SceneForm({
  zoneId,
  scene,
  takenNames,
  lights,
  patterns,
  onSaved,
}: FormProps) {
  // The name to store, or nothing while the field has none
  const [name, setName] = useState(scene?.name);
  // By light ID. A light with none is off
  const [patternIds, setPatternIds] = useState(
    () =>
      new Map(
        scene?.lightPatterns.map(({ lightId, patternId }) => [
          lightId,
          patternId,
        ])
      )
  );

  function pickPattern(lightId: number, patternId: number | null): void {
    setPatternIds((picked) => {
      const next = new Map(picked);
      if (patternId === null) {
        next.delete(lightId);
      } else {
        next.set(lightId, patternId);
      }
      return next;
    });
  }

  async function save(): Promise<void> {
    if (name === undefined) {
      return;
    }
    const lightPatterns = lights.flatMap(({ id }) => {
      const patternId = patternIds.get(id);
      return patternId === undefined ? [] : [{ lightId: id, patternId }];
    });
    const saved = await (scene === undefined
      ? createScene(zoneId, name, lightPatterns)
      : updateScene(scene.id, name, lightPatterns));
    if (saved) {
      onSaved();
    }
  }

  return (
    <>
      <Stack flex={1}>
        <NameField
          label="Scene name"
          placeholder="e.g. Party Mode"
          defaultValue={scene?.name}
          takenNames={takenNames}
          onChange={setName}
        />
        {lights.length === 0 ? (
          <Text size="sm" c="dimmed">
            This zone has no lights yet.
          </Text>
        ) : (
          lights.map((light) => (
            <Stack key={light.id} gap={4}>
              <LightName name={light.name} />
              <ChoiceField
                label="Pattern"
                noneLabel="Off"
                choices={patterns.filter(({ type }) =>
                  canKindUsePatternType(light.kind, type)
                )}
                defaultValue={patternIds.get(light.id) ?? null}
                onChange={(patternId) => {
                  pickPattern(light.id, patternId);
                }}
              />
            </Stack>
          ))
        )}
      </Stack>
      <DrawerFooter>
        <ActionButton
          filled
          label={scene === undefined ? 'Create scene' : 'Save scene'}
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
  // Kept through the slide-out, so none only before the first open
  zoneId: number | undefined;
  // The scene to edit, or none to create one
  scene: Scene | undefined;
  scenes: Scene[];
  lights: Light[];
  patterns: Pattern[];
};

export function SceneDrawer({
  opened,
  onClose,
  zoneId,
  scene,
  scenes,
  lights,
  patterns,
}: Props) {
  return (
    <FormDrawer
      opened={opened}
      onClose={onClose}
      title={scene === undefined ? 'Create Scene' : `Edit "${scene.name}"`}
    >
      {zoneId !== undefined && (
        <SceneForm
          key={scene?.id ?? 'new'}
          zoneId={zoneId}
          scene={scene}
          takenNames={scenes
            .filter(
              (other) => other.zoneId === zoneId && other.id !== scene?.id
            )
            .map((other) => other.name)}
          lights={lights.filter((light) => light.zoneId === zoneId)}
          patterns={patterns}
          onSaved={onClose}
        />
      )}
    </FormDrawer>
  );
}
