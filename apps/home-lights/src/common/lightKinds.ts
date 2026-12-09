// Which pattern types each kind of light takes, the one rule the page's
// choices and the server's refusals both read

import { type Light, type Scene } from './messages.ts';
import { type PatternType } from './patterns.ts';

type LightKind = Light['kind'];

// A Philips Hue bulb shows one color at a time
export function canKindUsePatternType(
  kind: LightKind,
  type: PatternType
): boolean {
  return kind === 'rvl' || type === 'solid';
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
