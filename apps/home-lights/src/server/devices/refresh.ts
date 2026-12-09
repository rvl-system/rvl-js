import { selectHueLights } from '../../common/hueLights.ts';
import type { Light, State } from '../../common/messages.ts';
import type { Pattern } from '../../common/patterns.ts';
import { selectRvlLights } from '../../common/rvlLights.ts';
import { refreshVendorLights as refreshHueLights } from './hue/index.ts';
import { refreshVendorLights as refreshRvlLights } from './rvl/index.ts';

// A light with the pattern it is to show, or none when it is to be off, as
// the refresh hands each vendor its own lights
export type LitLight<Kind extends Light> = {
  light: Kind;
  pattern: Pattern | undefined;
};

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

function findLitPatterns<Kind extends Light>(
  lights: Kind[],
  state: State
): LitLight<Kind>[] {
  return lights.map((light) => ({
    light,
    pattern: findLitPattern(light, state),
  }));
}

// Hands each vendor its own lights, each with the pattern it is to show or
// none. A vendor that is off sends nothing
export function refreshLights(state: State): void {
  refreshRvlLights(findLitPatterns(selectRvlLights(state.lights), state));
  refreshHueLights(findLitPatterns(selectHueLights(state.lights), state));
}
