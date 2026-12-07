import type { InputState } from '../commands/input';
import { WHISTLE } from '../core/config';
import type { Simulation } from '../simulation/Simulation';
import { UPGRADE_EFFECT } from '../campaign/upgrades';
import { joinSquad } from '../workers/squad';
import { whistleKnack } from '../captain/wardens';

/** While whistle is held, a growing circle at the cursor calls every worker inside to the squad. */
export function updateWhistle(sim: Simulation, input: InputState, dt: number): void {
  const state = sim.captainState;
  if (!input.whistleHeld) {
    state.whistleRadius = 0;
    return;
  }
  state.whistleRadius =
    state.whistleRadius === 0
      ? WHISTLE.startRadius
      : Math.min(
          WHISTLE.maxRadius *
            (sim.abilities.has('whistle') ? UPGRADE_EFFECT.whistleReach : 1) *
            // With both Wardens out, Fern's whistle reaches wider (I8).
            whistleKnack(sim),
          state.whistleRadius + WHISTLE.growth * dt,
        );

  for (const [entity, worker] of sim.workers.entries()) {
    // The whistle calls those on the field; it never reaches anyone in the ground.
    if (worker.state === 'follow' || worker.state === 'thrown' || worker.state === 'planted')
      continue;
    const at = sim.transforms.require(entity);
    if (Math.hypot(at.x - sim.cursor.x, at.z - sim.cursor.z) <= state.whistleRadius) {
      joinSquad(sim, entity, worker);
    }
  }
}
