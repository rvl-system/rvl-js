import { setAnimationParameters, setOff } from 'rvl-node';
import { PROPERTY_RANGES } from 'rvl-node/constants';

import { selectHueLights } from '../common/hueLights.ts';
import { type Light, type State } from '../common/messages.ts';
import { type Pattern } from '../common/patterns.ts';
import { selectRvlLights } from '../common/rvlLights.ts';
import { buildBulbState } from './bulbStates.ts';
import { setBulbStates } from './hue/index.ts';
import { buildPatternScene } from './patternScenes.ts';

// A light is lit when its zone is on and the zone's current scene gives it a
// pattern. Every other light is off, and so is one in no zone
function findLitPattern(
  light: Light,
  { zones, scenes, patterns }: State
): Pattern | undefined {
  const zone = zones.find(({ id }) => id === light.zoneId);
  if (zone === undefined || !zone.power) {
    return undefined;
  }
  const scene = scenes.find(({ id }) => id === zone.currentSceneId);
  const patternId = scene?.lightPatterns.find(
    ({ lightId }) => lightId === light.id
  )?.patternId;
  return patterns.find(({ id }) => id === patternId);
}

// Hands every RVL channel its scene, all eight, so a board left on a channel
// no light holds is turned off and not left showing its last scene. rvl-node
// drops a scene a channel already has. Its promises never reject, and
// waiting on them would hold the request's answer through a dissolve, so
// they are dropped
function refreshRvlLights(state: State): void {
  const lit = new Map<number, Pattern>();
  for (const light of selectRvlLights(state.lights)) {
    const pattern = findLitPattern(light, state);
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

// Every bulb added as a light, in one batch, so one in no zone is turned off
// too. Sent every time, changed or not, so a bulb switched on at the wall
// takes its state at the next change
function refreshBulbs(state: State): void {
  setBulbStates(
    selectHueLights(state.lights).map((light) => {
      const pattern = findLitPattern(light, state);
      return {
        lightId: light.bridgeLightId,
        name: light.name,
        state: pattern === undefined ? { on: false } : buildBulbState(pattern),
      };
    })
  );
}

// rvl-node is never started with RVL off, and every call to it throws. With
// no bridge file, no bridge is connected
export function refreshLights(state: State): void {
  if (state.rvlEnabled) {
    refreshRvlLights(state);
  }
  if (state.hueBridge !== null) {
    refreshBulbs(state);
  }
}
