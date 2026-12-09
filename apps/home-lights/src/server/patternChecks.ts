import {
  canKindUsePatternType,
  listKindsUsingPattern,
  SOLID_FOR_BULBS,
} from '../common/lightKinds.ts';
import type { LightPattern } from '../common/messages.ts';
import type { PatternType } from '../common/patterns.ts';
import { formatLightName } from '../common/stagedLights.ts';
import { getLights } from './lights.ts';
import { getPatterns } from './patterns.ts';
import { getScenes } from './scenes.ts';

// Each throws to refuse the whole request, in words for the page. A row whose
// light or pattern is gone is refused by its key when it is written

export function refusePatternsLightsCantUse(
  lightPatterns: LightPattern[]
): void {
  const lights = getLights();
  const patterns = getPatterns();
  for (const { lightId, patternId } of lightPatterns) {
    const light = lights.find(({ id }) => id === lightId);
    const pattern = patterns.find(({ id }) => id === patternId);
    if (
      light !== undefined &&
      pattern !== undefined &&
      !canKindUsePatternType(light.kind, pattern.type)
    ) {
      throw new Error(
        `"${formatLightName(light.name)}" is a Philips Hue light, which takes only a solid pattern`
      );
    }
  }
}

export function refuseTypeLightsCantUse(
  patternId: number,
  type: PatternType
): void {
  const kinds = listKindsUsingPattern(patternId, getScenes(), getLights());
  if ([...kinds].some((kind) => !canKindUsePatternType(kind, type))) {
    throw new Error(SOLID_FOR_BULBS);
  }
}
