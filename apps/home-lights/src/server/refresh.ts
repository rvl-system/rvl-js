import { convertColorToRgb, convertRgbToFirmwareColor } from 'rvl-color';
import {
  type AnimationLayer,
  createSolidColorAnimation,
  setAnimationParameters,
  setOff,
} from 'rvl-node';
import { PROPERTY_RANGES } from 'rvl-node/constants';

import { type State } from '../common/messages.ts';
import { type Pattern } from '../common/patterns.ts';

// A light that is on is at full brightness
const FULL_ALPHA = 255;

// The color the pattern's swatch shows, as near as a strip can show it
function buildSolidLayer(pattern: Pattern): AnimationLayer {
  const { hue, saturation } = convertRgbToFirmwareColor(
    convertColorToRgb(pattern.color)
  );
  return createSolidColorAnimation(hue, saturation, FULL_ALPHA);
}

// A light is lit when its zone is on and the zone's current scene gives it a
// pattern. Every other light is off, and so is one in no zone
function findLitChannels({
  zones,
  scenes,
  lights,
  patterns,
}: State): Map<number, Pattern> {
  const lit = new Map<number, Pattern>();
  for (const light of lights) {
    const zone = zones.find(({ id }) => id === light.zoneId);
    if (zone === undefined || !zone.power) {
      continue;
    }
    const scene = scenes.find(({ id }) => id === zone.currentSceneId);
    const patternId = scene?.lightPatterns.find(
      ({ lightId }) => lightId === light.id
    )?.patternId;
    const pattern = patterns.find(({ id }) => id === patternId);
    if (pattern !== undefined) {
      lit.set(light.channel, pattern);
    }
  }
  return lit;
}

// Hands every RVL channel its scene, all eight, so a board left on a channel
// no light holds is turned off and not left showing its last scene. rvl-node
// drops a scene a channel already has. Its promises never reject, and
// waiting on them would hold the request's answer through a dissolve, so
// they are dropped
export function refreshLights(state: State): void {
  // rvl-node is never started with RVL off, and every call to it throws
  if (!state.rvlEnabled) {
    return;
  }
  const lit = findLitChannels(state);
  const { min, max } = PROPERTY_RANGES.channel;
  for (let channel = min; channel <= max; channel++) {
    const pattern = lit.get(channel);
    void (pattern === undefined
      ? setOff(channel)
      : setAnimationParameters(channel, {
          animations: [buildSolidLayer(pattern)],
        }));
  }
}
