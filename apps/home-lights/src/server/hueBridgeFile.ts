import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Type } from 'typebox';
import { Compile } from 'typebox/compile';

import { APP_FOLDER } from './database.ts';
import { type Bridge } from './hue/index.ts';

// Made by hand and never written by the app, so a fresh database keeps the
// bridge, and an address that changes is edited here
const HUE_BRIDGE_FILE = join(APP_FOLDER, 'hue-bridge.json');

// Closed, so a misspelled name is refused and not ignored
const HueBridgeFileSchema = Type.Object(
  {
    address: Type.String({ minLength: 1 }),
    bridgeId: Type.String({ minLength: 1 }),
    applicationKey: Type.String({ minLength: 1 }),
  },
  { additionalProperties: false }
);

const fileValidator = Compile(HueBridgeFileSchema);

// Read once, at start. No file means Philips Hue is off. A file that is there
// and doesn't fit throws, which stops the start. The key is never logged
export function readHueBridgeFile(): Bridge | undefined {
  if (!existsSync(HUE_BRIDGE_FILE)) {
    console.log(
      `No Philips Hue bridge file at ${HUE_BRIDGE_FILE}, so Philips Hue is off`
    );
    return undefined;
  }
  console.log(`Reading the Philips Hue bridge from ${HUE_BRIDGE_FILE}`);
  let parsed: unknown;
  // The parser's message quotes the text around a bad token, which can be the
  // key, so neither it nor the error is passed on
  try {
    parsed = JSON.parse(readFileSync(HUE_BRIDGE_FILE, 'utf8'));
  } catch {
    throw new Error(`${HUE_BRIDGE_FILE} is not valid JSON`);
  }
  if (!fileValidator.Check(parsed)) {
    throw new Error(
      `${HUE_BRIDGE_FILE} must hold "address", "bridgeId" and "applicationKey", each a string, and nothing else`
    );
  }
  const { address, bridgeId, applicationKey } = parsed;
  return { address, id: bridgeId, applicationKey };
}
