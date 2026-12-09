// Which pattern types each kind of light takes, the one rule the page's
// choices and the server's refusals both read

import type { Light, Scene } from './messages.ts';
import type { PatternType } from './patterns.ts';

type LightKind = Light['kind'];

// A bulb shows one color at a time, and an outlet can only switch
export function canKindUsePatternType(
  kind: LightKind,
  type: PatternType
): boolean {
  switch (kind) {
    case 'strip':
      return type !== 'on';
    case 'bulb':
      return type === 'solid';
    case 'outlet':
      return type === 'on';
  }
}

// Why a pattern a bulb uses can take no other type, in the page's words
export const SOLID_FOR_BULBS =
  'Philips Hue lights use this pattern, so it can only be Solid';

// The kinds of light that a scene gives the pattern to
export function listKindsUsingPattern(
  patternId: number,
  scenes: Scene[],
  lights: Light[]
): Set<LightKind> {
  const lightIds = new Set(
    scenes.flatMap(({ lightPatterns }) =>
      lightPatterns
        .filter((lightPattern) => lightPattern.patternId === patternId)
        .map(({ lightId }) => lightId)
    )
  );
  return new Set(
    lights.filter(({ id }) => lightIds.has(id)).map(({ kind }) => kind)
  );
}
