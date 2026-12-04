import type { LevelDefinition } from './levelTypes';
import { heightFieldOf } from './terrain';

type Ground = Pick<LevelDefinition, 'plateaus' | 'ramps'> &
  Partial<Pick<LevelDefinition, 'terrain' | 'width' | 'depth'>>;

/**
 * The height of the ground anywhere on a level: its terrain when it has one (which the rules
 * read too: see `terrain.ts`), otherwise plateau tops, ramp slopes, and zero everywhere else.
 * It is what lifts models, effects and the camera onto raised ground.
 */
export function heightAt(level: Ground, x: number, z: number): number {
  if (level.terrain && level.width !== undefined && level.depth !== undefined) {
    const field = heightFieldOf({ width: level.width, depth: level.depth, terrain: level.terrain });
    if (field) {
      // A plateau or ramp stands on the terrain; elsewhere the terrain is the ground, valleys
      // and hollows below zero included.
      const raised = legacyHeight(level, x, z);
      return raised === undefined ? field.at(x, z) : Math.max(raised, field.at(x, z));
    }
  }
  return legacyHeight(level, x, z) ?? 0;
}

/** Plateau tops and ramp slopes, or undefined where neither covers the point. */
function legacyHeight(level: Ground, x: number, z: number): number | undefined {
  // Ramps first: one may lie on top of a lower plateau.
  for (const ramp of level.ramps ?? []) {
    const ox = x - ramp.x;
    const oz = z - ramp.z;
    if (Math.abs(ox) > ramp.w / 2 || Math.abs(oz) > ramp.d / 2) continue;
    // 0 at the foot, 1 where it meets the plateau.
    const along = ramp.dx !== 0 ? (ox * ramp.dx) / ramp.w + 0.5 : (oz * ramp.dz) / ramp.d + 0.5;
    const base = ramp.base ?? 0;
    return base + (ramp.height - base) * Math.min(1, Math.max(0, along));
  }
  // Where plateaus overlap (a tier on a tier), the highest one is the ground.
  let height: number | undefined;
  for (const plateau of level.plateaus ?? []) {
    if (Math.abs(x - plateau.x) <= plateau.w / 2 && Math.abs(z - plateau.z) <= plateau.d / 2) {
      height = Math.max(height ?? 0, plateau.height);
    }
  }
  return height;
}
