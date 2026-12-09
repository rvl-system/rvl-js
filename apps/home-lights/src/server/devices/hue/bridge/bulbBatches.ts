import { setTimeout as wait } from 'node:timers/promises';

import type { Xy } from 'rvl-color';
import { Compile } from 'typebox/compile';

import { requestFromBridge } from './bridgeRequest.ts';
import { BatchAnswerSchema } from './schemas.ts';

// Signify asks for about ten commands a second to lights, and doesn't say
// whether a batch's items count as one each
const PAUSE_PER_BULB = 100;

export type BulbState =
  | { on: false }
  | { on: true; brightness: number; color: { xy: Xy } | { mirek: number } };

// A bulb by the bridge's ID for its light, and by its name for the log
type BulbSet = { lightId: string; name: string; state: BulbState };

const batchAnswer = Compile(BatchAnswerSchema);

// One batch is in flight, and the newest waits behind it
let sending = false;
let held: BulbSet[] | undefined;

function convertSetToLightPut({ lightId, state }: BulbSet): object {
  if (!state.on) {
    return { id: lightId, on: { on: false } };
  }
  const { brightness, color } = state;
  return {
    id: lightId,
    on: { on: true },
    dimming: { brightness },
    ...('xy' in color
      ? { color: { xy: color.xy } }
      : { color_temperature: { mirek: color.mirek } }),
  };
}

// Whatever its status, the bridge answers with an error for each part of the
// batch it didn't take, and takes the rest: a 207 for a light out of reach,
// and a 404 for an ID it doesn't have. A light out of reach is routine, as
// one switched off at the wall, so its errors are not logged. An error names
// its light only in its description
function logRefusals(sets: BulbSet[], status: number, body: unknown): void {
  if (!batchAnswer.Check(body)) {
    console.error(
      `The Philips Hue bridge answered the lights' states with ${String(status)}`
    );
    return;
  }
  for (const { description, error_code: code } of body.errors) {
    if (code === 'communication_error') {
      continue;
    }
    const set = sets.find(({ lightId }) => description.includes(lightId));
    console.error(
      set === undefined
        ? `Philips Hue: ${description}`
        : `Philips Hue light "${set.name}": ${description}`
    );
  }
}

async function sendBatches(first: BulbSet[]): Promise<void> {
  sending = true;
  let sets: BulbSet[] | undefined = first;
  while (sets !== undefined && sets.length > 0) {
    const started = performance.now();
    try {
      const { status, body } = await requestFromBridge(
        'PUT',
        '/clip/v2/resource/light',
        sets.map(convertSetToLightPut)
      );
      logRefusals(sets, status, body);
    } catch (error) {
      console.error(
        `Could not send the Philips Hue lights their states: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
    // Never below zero, which Node warns of
    await wait(
      Math.max(0, sets.length * PAUSE_PER_BULB - (performance.now() - started))
    );
    sets = held;
    held = undefined;
  }
  sending = false;
}

// Sends every bulb its state in one batch, without waiting. A batch that
// comes while one is in flight replaces any held before it
export function setBulbStates(sets: BulbSet[]): void {
  if (sending) {
    held = sets;
    return;
  }
  void sendBatches(sets);
}
