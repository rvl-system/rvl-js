import type { FastifyInstance } from 'fastify';
import { setAnimationParameters, setOff } from 'rvl-node';
import { PROPERTY_RANGES } from 'rvl-node/constants';
import { startFleetAndSetup } from 'rvl-setup/server';

import type { StripLight } from '../../../common/messages.ts';
import type { Pattern } from '../../../common/patterns.ts';
import {
  describeSharedChannel,
  type FleetBoard,
  hasRvlProblem,
  listSharedChannels,
  toRvlStaging,
} from '../../../common/rvlLights.ts';
import { type Picks, planCommit } from '../../../common/stagedLights.ts';
import { getLights, saveLightsCommit } from '../../lights.ts';
import type { LitLight } from '../refresh.ts';
import { buildPatternScene } from './patternScenes.ts';

type StartOptions = {
  server: FastifyInstance;
  // RVL is off without one
  networkInterface: string | undefined;
  onFleetError: (error: Error) => void;
};

let enabled = false;
// The boards Setup last handed over, kept through a leave of the fleet.
// Undefined until its first listing, and for good on a run with RVL off
let boards: FleetBoard[] | undefined;

// With RVL off, rvl-node is never started and nothing is sent on any network
export function startVendor({
  server,
  networkInterface,
  onFleetError,
}: StartOptions): void {
  if (networkInterface === undefined) {
    return;
  }
  enabled = true;
  startFleetAndSetup({
    server,
    networkInterface,
    onFleetError,
    onBoardsChange: (latest) => {
      boards = latest;
    },
  });
}

// Whether the app was started with an interface
export function getVendorState(): boolean {
  return enabled;
}

// Throws to refuse a commit, in words for the page. The lights' channels and
// names are read from the boards here, never from the request
export function commitVendorLights(picks: Picks): void {
  if (boards === undefined) {
    throw new Error('The boards have not been listed yet');
  }
  const { lights, devices } = toRvlStaging(getLights(), boards);
  const isKnown = (hardwareId: string) =>
    devices.some((board) => board.hardwareId === hardwareId) ||
    lights.some((light) => light.hardwareId === hardwareId);
  if (!picks.addHardwareIds.every(isKnown)) {
    throw new Error('A board to add is no longer listed');
  }
  const commit = planCommit(lights, devices, picks);
  if (hasRvlProblem(commit.result, devices)) {
    const shared = listSharedChannels(commit.result, devices);
    throw new Error(
      ['Not saved', ...shared.map(describeSharedChannel)].join('. ')
    );
  }
  saveLightsCommit(commit);
}

// Hands every RVL channel its scene, all eight, so a board left on a channel
// no light holds is turned off and not left showing its last scene. rvl-node
// drops a scene a channel already has. Its promises never reject, and
// waiting on them would hold the request's answer through a dissolve, so
// they are dropped
export function refreshVendorLights(lights: LitLight<StripLight>[]): void {
  // rvl-node is never started with RVL off, and every call to it throws
  if (!enabled) {
    return;
  }
  const lit = new Map<number, Pattern>();
  for (const { light, pattern } of lights) {
    if (pattern !== undefined) {
      lit.set(light.channel, pattern);
    }
  }
  const { min, max } = PROPERTY_RANGES.channel;
  for (let channel = min; channel <= max; channel++) {
    const pattern = lit.get(channel);
    void (pattern === undefined
      ? setOff(channel)
      : setAnimationParameters(channel, buildPatternScene(pattern)));
  }
}
