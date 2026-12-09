import type { Box } from '../navigation/NavGrid';
import { ecologyStep, gateAhead, onlyGateBetween, RAM_GATE_DAMAGE } from './ecology';
import { hurtWardensNear } from '../captain/captainSystem';
import { HARD } from '../core/difficulty';
import type { Entity } from '../core/ecs';
import { moveAgent, steerTo } from '../navigation/steering';
import type { Enemy, Transform } from '../simulation/components';
import type { Simulation } from '../simulation/Simulation';
import type { GateSpawn } from '../world/levelTypes';
import { killWorker, setIdle } from '../workers/squad';
import {
  spawnCarcass,
  spawnEnemy,
  spawnHazard,
  spawnPod,
  spawnSap,
  spawnTreasure,
} from '../world/spawn';
import { dropDewdrop } from '../workers/growth';
import { SPROUTS } from '../workers/sprouts';
import { beastBrain, flightHeight, nearWater, onBeastDefeated } from './beasts';
import { ENEMY, ENEMY_SPECS, HAZARDS, type EnemyKind, type EnemySpec } from './enemyKinds';

const dir = { x: 0, z: 0 };
/** The parent given to kin a boss calls to its side, which leave no carcass. */
const BROOD = -2;

/** Telegraph time, shorter on Hard. */
function windupOf(sim: Simulation, spec: EnemySpec): number {
  return spec.windup * (sim.hard ? HARD.windup : 1);
}
/** Pebbles thrown by a late-phase slam, and how far they scatter. */
const PEBBLES = 3;
const PEBBLE_SCATTER = 8;
const PEBBLE_STAGGER = 0.4;
/** A shaken-off worker never lands further than this, by foot, from the enemy that threw it. */
const SHAKE_REACH = 10;

function walk(
  sim: Simulation,
  enemy: Enemy,
  at: Transform,
  x: number,
  z: number,
  speed: number,
  dt: number,
): void {
  // A Pike Newt swims: it moves on the ground that includes the water.
  const nav = enemy.kind === 'newt' || enemy.kind === 'mirelord' ? sim.wadeNav : sim.nav;
  steerTo(nav, enemy.mover, at, x, z, dt, dir);
  moveAgent(nav, at, dir.x * speed * dt, dir.z * speed * dt);
  if (dir.x !== 0 || dir.z !== 0) at.facing = Math.atan2(dir.x, dir.z);
}

/** How much farther a beast notices prey this far below it (less far for prey above it). */
function sightBonus(rise: number): number {
  return 1 + 0.08 * Math.max(-3, Math.min(6, rise));
}

/**
 * Nearest prey the enemy will go after: the captain or a worker on the ground,
 * within aggro range and inside the enemy's territory. Null when there is none.
 */
function pickPrey(sim: Simulation, enemy: Enemy, spec: EnemySpec, at: Transform): Transform | null {
  let best: Transform | null = null;
  let bestDist = spec.aggroRange;
  const field = sim.terrain;
  const eye = field ? field.at(at.x, at.z) : 0;
  const consider = (prey: Transform): void => {
    let dist = Math.hypot(prey.x - at.x, prey.z - at.z);
    // On terrain, a beast on high ground notices from farther (and from low ground, less far),
    // and nothing behind a ridge at all.
    if (field) dist /= sightBonus(eye - field.at(prey.x, prey.z));
    if (dist >= bestDist) return;
    if (field && !sim.nav.seesOver(at.x, at.z, prey.x, prey.z)) return;
    if (Math.hypot(prey.x - enemy.homeX, prey.z - enemy.homeZ) > spec.territory) return;
    // A Pike Newt hunts only in the water or on its banks.
    if ((enemy.kind === 'newt' || enemy.kind === 'mirelord') && !nearWater(sim, prey.x, prey.z))
      return;
    best = prey;
    bestDist = dist;
  };
  consider(sim.captainTransform);
  // Escort's guest (J1a), once out on the road: the beasts go for them first.
  const guest = sim.guest;
  if (guest && guest.started && !guest.arrived && guest.hp > 0) {
    const dist = Math.hypot(guest.x - at.x, guest.z - at.z);
    if (
      dist < spec.aggroRange * 1.5 &&
      (!field || sim.nav.seesOver(at.x, at.z, guest.x, guest.z))
    ) {
      best = { x: guest.x, y: 0, z: guest.z, facing: guest.facing };
      bestDist = dist * 0.6;
    }
  }
  // Co-op: the second player's Warden is fair game too.
  const partner = sim.partnerWarden;
  if (partner) consider({ x: partner.x, y: 0, z: partner.z, facing: 0 });
  for (const [entity, worker] of sim.workers.entries()) {
    // A Spark Wasp does not bother with a Sparkling it cannot sting.
    if (enemy.kind === 'sparkwasp' && worker.kind === 'spark') continue;
    if (worker.state === 'thrown' || worker.state === 'attacking' || worker.state === 'planted')
      continue;
    consider(sim.transforms.require(entity));
  }
  return best;
}

/** The grounded worker with the most others close by, for a lobber that wants the biggest splash. */
function densestCluster(sim: Simulation, at: Transform, range: number): Transform | null {
  const grounded: Transform[] = [];
  for (const [entity, worker] of sim.workers.entries()) {
    if (worker.state === 'thrown' || worker.state === 'attacking' || worker.state === 'planted')
      continue;
    const spot = sim.transforms.require(entity);
    if (Math.hypot(spot.x - at.x, spot.z - at.z) <= range) grounded.push(spot);
  }
  let best: Transform | null = null;
  let bestCount = 0;
  for (const spot of grounded) {
    let count = 0;
    for (const other of grounded) if (Math.hypot(other.x - spot.x, other.z - spot.z) < 2) count++;
    if (count > bestCount) {
      best = spot;
      bestCount = count;
    }
  }
  const captain = sim.captainTransform;
  if (!best && Math.hypot(captain.x - at.x, captain.z - at.z) <= range) return captain;
  return best;
}

function wander(sim: Simulation, enemy: Enemy, at: Transform, dt: number): void {
  enemy.wanderTimer -= dt;
  if (enemy.wanderTimer <= 0) {
    enemy.wanderTimer = sim.rng.range(2, 5);
    const swims = enemy.kind === 'newt' || enemy.kind === 'mirelord';
    const spot = (swims ? sim.wadeNav : sim.nav).nearestWalkable(
      enemy.homeX + sim.rng.range(-ENEMY.wanderRange, ENEMY.wanderRange),
      enemy.homeZ + sim.rng.range(-ENEMY.wanderRange, ENEMY.wanderRange),
    );
    enemy.wanderX = spot.x;
    enemy.wanderZ = spot.z;
  }
  if (Math.hypot(enemy.wanderX - at.x, enemy.wanderZ - at.z) > 0.3) {
    walk(sim, enemy, at, enemy.wanderX, enemy.wanderZ, ENEMY.wanderSpeed, dt);
  }
}

function beginWindup(enemy: Enemy, at: Transform, windup: number, x: number, z: number): void {
  if (Math.hypot(x - at.x, z - at.z) > 1e-3) at.facing = Math.atan2(x - at.x, z - at.z);
  enemy.state = 'windup';
  enemy.timer = windup;
}

function aimCharge(enemy: Enemy, at: Transform, x: number, z: number): void {
  const dist = Math.hypot(x - at.x, z - at.z);
  enemy.aimX = dist > 1e-3 ? (x - at.x) / dist : Math.sin(at.facing);
  enemy.aimZ = dist > 1e-3 ? (z - at.z) / dist : Math.cos(at.facing);
}

/** Snaps at the ground in front of the enemy, eating workers and hurting the captain. */
function bite(sim: Simulation, enemy: Enemy, at: Transform): void {
  const mouthX = at.x + Math.sin(at.facing) * enemy.radius;
  const mouthZ = at.z + Math.cos(at.facing) * enemy.radius;
  let eaten = 0;
  for (const [entity, worker] of sim.workers.entries()) {
    if (eaten >= ENEMY_SPECS[enemy.kind].biteVictims) break;
    // A Spark Wasp's sting cannot hurt a Sparkling.
    if (enemy.kind === 'sparkwasp' && worker.kind === 'spark') continue;
    if (worker.state === 'thrown' || worker.state === 'attacking' || worker.state === 'planted')
      continue;
    const prey = sim.transforms.require(entity);
    if (Math.hypot(prey.x - mouthX, prey.z - mouthZ) <= ENEMY.biteRange) {
      // A Thornling bitten poisons the biter.
      if (SPROUTS[worker.kind].poison > 0) {
        enemy.hp -= SPROUTS[worker.kind].poison;
        sim.stats.poisoned++;
      }
      killWorker(sim, entity, worker, 'eaten');
      eaten++;
    }
  }
  hurtWardensNear(sim, mouthX, mouthZ, ENEMY.biteRange, at.x, at.z);
  sim.emit('bite', mouthX, mouthZ);
}

/** Runs one step of a charge: move, trample what is in the way. Returns 'wall', 'done' or null. */
function charge(
  sim: Simulation,
  enemy: Enemy,
  spec: EnemySpec,
  at: Transform,
  dt: number,
): 'wall' | 'done' | null {
  const step = spec.chargeSpeed * dt;
  const beforeX = at.x;
  const beforeZ = at.z;
  moveAgent(sim.nav, at, enemy.aimX * step, enemy.aimZ * step);
  const blocked = Math.hypot(at.x - beforeX, at.z - beforeZ) < step * 0.5;

  for (const [entity, worker] of sim.workers.entries()) {
    if (
      worker.state === 'thrown' ||
      worker.state === 'attacking' ||
      worker.state === 'planted' ||
      worker.stun > 0
    )
      continue;
    const prey = sim.transforms.require(entity);
    if (Math.hypot(prey.x - at.x, prey.z - at.z) > enemy.radius + 0.25) continue;
    if (enemy.trampled < spec.trampleKills) {
      killWorker(sim, entity, worker);
      enemy.trampled++;
    } else {
      // The rest are bowled over to the side rather than crushed.
      const side = (prey.x - at.x) * enemy.aimZ - (prey.z - at.z) * enemy.aimX >= 0 ? 1 : -1;
      prey.x += enemy.aimZ * side * 1.2;
      prey.z -= enemy.aimX * side * 1.2;
      setIdle(sim, entity, worker);
      worker.stun = ENEMY.shakeStun;
    }
  }
  hurtWardensNear(sim, at.x, at.z, enemy.radius + 0.5, at.x, at.z);
  enemy.timer -= dt;
  if (blocked) {
    // In the story a Ramhorn that runs into a gate breaks it, or near enough: lure one at it.
    if (sim.story && enemy.kind === 'ramhorn') {
      const gate = gateAhead(
        sim,
        at.x + enemy.aimX * (enemy.radius + 0.8),
        at.z + enemy.aimZ * (enemy.radius + 0.8),
      );
      if (gate) {
        gate.enemy.hp -= RAM_GATE_DAMAGE;
        sim.emit('slam', at.x, at.z);
      }
    }
    crackPillar(
      sim,
      at.x + enemy.aimX * (enemy.radius + 0.8),
      at.z + enemy.aimZ * (enemy.radius + 0.8),
    );
    return 'wall';
  }
  return enemy.timer <= 0 ? 'done' : null;
}

/** A charge that ends against an arena pillar cracks it: two and it comes down. */
function crackPillar(sim: Simulation, x: number, z: number): void {
  for (const [, gate] of sim.enemies.entries()) {
    const box = gate.shape as (Box & { style?: string }) | null;
    if (gate.kind !== 'gate' || box?.style !== 'pillar' || gate.hp <= 0) continue;
    if (Math.abs(x - box.x) <= box.w / 2 + 0.8 && Math.abs(z - box.z) <= box.d / 2 + 0.8) {
      gate.hp -= 1;
      sim.emit('crack', box.x, box.z);
      return;
    }
  }
}

/** Throws every clinging worker to the ground nearby and leaves them dazed. */
function shakeOff(sim: Simulation, enemy: Enemy, spec: EnemySpec, at: Transform): void {
  let firstX = at.x;
  let firstZ = at.z + 1;
  const shaken = [...enemy.latched];
  for (let i = 0; i < shaken.length; i++) {
    const worker = sim.workers.require(shaken[i]);
    const transform = sim.transforms.require(shaken[i]);
    const distance = enemy.radius + sim.rng.range(1, 2);
    transform.x = at.x + Math.sin(worker.slot) * distance;
    transform.z = at.z + Math.cos(worker.slot) * distance;
    // Never through a wall: if the nearest open ground is a long walk away, it is another room.
    const ground = sim.nav.nearestWalkable(transform.x, transform.z);
    const here = sim.kilnField.dist[sim.nav.cellIndexAt(at.x, at.z)];
    const there = sim.kilnField.dist[sim.nav.cellIndexAt(ground.x, ground.z)];
    if (!(Math.abs(there - here) < SHAKE_REACH)) {
      const near = sim.nav.nearestWalkable(at.x, at.z);
      transform.x = near.x;
      transform.z = near.z;
    }
    setIdle(sim, shaken[i], worker);
    worker.stun = ENEMY.shakeStun;
    if (i === 0) {
      firstX = transform.x;
      firstZ = transform.z;
    }
  }
  enemy.shake = 0;
  sim.emit('shake', at.x, at.z);
  // A biter turns straight on the dazed workers; whistle them clear or lose them.
  if (spec.attack === 'bite') {
    beginWindup(enemy, at, windupOf(sim, spec), firstX, firstZ);
    enemy.timer += ENEMY.shakePause;
  }
}

/** Takes a broken gate out of the world: paths, flow fields and the captain's collision. */
function breakGate(sim: Simulation, enemy: Enemy): void {
  const box = enemy.shape;
  if (!box) return;
  sim.removeWall(box);
  sim.emit('gateBroken', box.x, box.z);
  // A sluice broken open lets its lake down.
  const drains = (box as GateSpawn).drains;
  if (drains) sim.setLakeLevel(drains.lake, drains.to);
  // A jam broken free sets its belts running.
  const starts = (box as GateSpawn).starts;
  if (starts) sim.startBelts(starts);
  // A fuse box broken open puts its spark lines out.
  const cuts = (box as GateSpawn).cuts;
  if (cuts) sim.cutCoils(cuts);
}

/** A root-knot withers instead of dying, and grows back after a while. */
function wither(sim: Simulation, enemy: Enemy, at: Transform): void {
  for (const latched of [...enemy.latched]) setIdle(sim, latched, sim.workers.require(latched));
  enemy.hp = 0;
  enemy.state = 'recover';
  const core = sim.enemies.get(enemy.parent);
  enemy.timer =
    core && core.phase > 1
      ? ENEMY.knotRegrowLast
      : core && core.phase > 0
        ? ENEMY.knotRegrowLate
        : ENEMY.knotRegrow;
  const siblings = [...sim.enemies.entries()].filter(([, other]) => other.parent === enemy.parent);
  if (siblings.every(([, other]) => other.hp <= 0)) {
    // Every knot is down: the core is open for a while, then they all come back together.
    for (const [, knot] of siblings) knot.timer = ENEMY.coreOpen;
    const coreAt = sim.transforms.get(enemy.parent);
    if (coreAt) sim.emit('shieldDown', coreAt.x, coreAt.z);
  }
  sim.emit('enemyDefeated', at.x, at.z);
}

function defeat(sim: Simulation, entity: Entity, enemy: Enemy, at: Transform): void {
  const spec = ENEMY_SPECS[enemy.kind];
  for (const latched of [...enemy.latched]) setIdle(sim, latched, sim.workers.require(latched));
  const ground = sim.nav.nearestWalkable(at.x, at.z);
  if (enemy.kind === 'gate') {
    breakGate(sim, enemy);
  } else if (enemy.kind === 'mound') {
    if (enemy.reveals === 'pod') spawnPod(sim, ground, 200 + entity);
    if (enemy.reveals === 'sap') spawnSap(sim, ground, entity);
    if (enemy.buried) spawnTreasure(sim, { ...enemy.buried, x: ground.x, z: ground.z });
    sim.emit('dug', ground.x, ground.z);
  } else {
    if (spec.carcassYield > 0 && enemy.parent !== BROOD)
      spawnCarcass(sim, ground.x, ground.z, enemy.kind);
    dropDewdrop(sim, ground);
    sim.stats.enemiesDefeated++;
    if (!sim.stats.beatenKinds.includes(enemy.kind)) sim.stats.beatenKinds.push(enemy.kind);
    if (spec.boss) sim.stats.bossesDefeated.push(enemy.kind);
    sim.emit('enemyDefeated', ground.x, ground.z);
  }
  if (enemy.drop > 0) {
    const shard = sim.nav.nearestWalkable(ground.x + 1.5, ground.z);
    spawnTreasure(sim, { id: `${enemy.kind}-shard`, x: shard.x, z: shard.z, weight: enemy.drop });
  }
  if (enemy.kind === 'lanternroot') {
    for (const [knot, other] of [...sim.enemies.entries()]) {
      if (other.parent !== entity) continue;
      for (const latched of [...other.latched]) setIdle(sim, latched, sim.workers.require(latched));
      sim.ecs.destroy(knot);
    }
    for (let i = 0; i < 2; i++) {
      spawnPod(sim, sim.nav.nearestWalkable(ground.x - 1.5, ground.z + (i * 2 - 1) * 1.5), 100 + i);
    }
  }
  onBeastDefeated(sim, enemy, at);
  sim.ecs.destroy(entity);
  sim.entityVersion++;
}

/** Decides what an idle enemy does next: start its attack, close in, or wander. */
function roam(
  sim: Simulation,
  entity: Entity,
  enemy: Enemy,
  spec: EnemySpec,
  at: Transform,
  dt: number,
): void {
  if (spec.attack === 'spit' && spec.speed === 0) {
    // A rooted lobber aims at the biggest crowd in range.
    const target = densestCluster(sim, at, spec.aggroRange);
    enemy.alert = target !== null;
    if (target) beginWindup(enemy, at, windupOf(sim, spec), target.x, target.z);
    return;
  }
  const prey = pickPrey(sim, enemy, spec, at);
  enemy.alert = prey !== null;
  if (!prey) {
    // With nothing to hunt, a beast may be about its own business with the others (story).
    if (ecologyStep(sim, entity, enemy, at, dt)) return;
    if (spec.speed > 0) wander(sim, enemy, at, dt);
    return;
  }
  enemy.targetX = prey.x;
  enemy.targetZ = prey.z;
  const dist = Math.hypot(prey.x - at.x, prey.z - at.z);
  if (spec.attack === 'bite') {
    if (dist <= enemy.radius + ENEMY.biteRange * 0.6)
      beginWindup(enemy, at, windupOf(sim, spec), prey.x, prey.z);
    else walk(sim, enemy, at, prey.x, prey.z, spec.speed, dt);
  } else if (spec.attack === 'charge') {
    if (
      sim.nav.lineOfSight(at.x, at.z, prey.x, prey.z) ||
      (sim.story &&
        enemy.kind === 'ramhorn' &&
        dist < spec.aggroRange &&
        onlyGateBetween(sim, at.x, at.z, prey.x, prey.z))
    ) {
      beginWindup(enemy, at, windupOf(sim, spec), prey.x, prey.z);
      aimCharge(enemy, at, prey.x, prey.z);
      enemy.charges = 0;
      sim.emit('chargeWindup', at.x, at.z);
    } else {
      walk(sim, enemy, at, prey.x, prey.z, spec.speed, dt);
    }
  } else if (spec.attack === 'slam') {
    if (dist <= enemy.radius + ENEMY.slamReach) {
      beginWindup(enemy, at, windupOf(sim, spec), prey.x, prey.z);
      // The ring on the ground is the slam itself, landing when the windup ends.
      spawnHazard(sim, 'slam', at, at, windupOf(sim, spec));
      sim.emit('slamWindup', at.x, at.z);
    } else {
      walk(sim, enemy, at, prey.x, prey.z, spec.speed, dt);
    }
  } else if (spec.attack === 'spit') {
    beginWindup(enemy, at, windupOf(sim, spec), prey.x, prey.z);
  }
}

/** The windup has finished: land the bite, start the charge, launch the glob, or follow the slam. */
function strike(sim: Simulation, enemy: Enemy, spec: EnemySpec, at: Transform): void {
  enemy.state = 'recover';
  enemy.timer = spec.recover;
  if (spec.attack === 'bite') {
    bite(sim, enemy, at);
  } else if (spec.attack === 'charge') {
    enemy.state = 'charge';
    enemy.timer = spec.chargeTime;
    enemy.trampled = 0;
  } else if (spec.attack === 'slam' && enemy.kind === 'hollowwarden') {
    // Each slam leaves the hazard only this phase's kind can stand, scattered round it.
    const hazard = (['stomp', 'flame', 'wave', 'arc'] as const)[Math.min(enemy.phase, 3)];
    if (enemy.phase > 0) {
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + sim.rng.range(0, 1);
        const spot = sim.nav.nearestWalkable(
          at.x + Math.sin(angle) * 5,
          at.z + Math.cos(angle) * 5,
        );
        spawnHazard(sim, hazard, at, spot, HAZARDS[hazard].flight, i * 0.25);
      }
    }
  } else if (spec.attack === 'slam') {
    if (enemy.phase > 0) {
      for (let i = 0; i < PEBBLES; i++) {
        const spot = sim.nav.nearestWalkable(
          at.x + sim.rng.range(-PEBBLE_SCATTER, PEBBLE_SCATTER),
          at.z + sim.rng.range(-PEBBLE_SCATTER, PEBBLE_SCATTER),
        );
        spawnHazard(sim, 'pebble', at, spot, HAZARDS.pebble.flight, i * PEBBLE_STAGGER);
      }
    }
  } else if (spec.attack === 'spit') {
    const target =
      spec.speed === 0 ? densestCluster(sim, at, spec.aggroRange) : pickPrey(sim, enemy, spec, at);
    if (!target) {
      enemy.state = 'roam';
      return;
    }
    at.facing = Math.atan2(target.x - at.x, target.z - at.z);
    // The Mire Lord spits pond water rather than a glob.
    const spit = enemy.kind === 'mirelord' ? 'wave' : 'glob';
    spawnHazard(sim, spit, at, sim.wadeNav.nearestWalkable(target.x, target.z));
    if (enemy.kind === 'lanternroot' && enemy.phase > 0) {
      const second = sim.nav.nearestWalkable(
        target.x + sim.rng.range(-2, 2),
        target.z + sim.rng.range(-2, 2),
      );
      spawnHazard(sim, 'glob', at, second, HAZARDS.glob.flight, ENEMY.secondGlobDelay);
    }
    // The Mire Lord's later spits come with a wave that floors the bank round it.
    if (enemy.kind === 'mirelord' && enemy.phase > 0) {
      spawnHazard(sim, 'stomp', at, at);
      sim.emit('splash', at.x, at.z);
    }
    sim.emit('spit', at.x, at.z);
  }
}

/** A charge has ended. Late phases charge twice; only the last charge can leave it winded. */
function endCharge(
  sim: Simulation,
  enemy: Enemy,
  spec: EnemySpec,
  at: Transform,
  how: 'wall' | 'done',
): void {
  sim.emit('slam', at.x, at.z);
  enemy.charges++;
  if (enemy.kind === 'bellwether' && enemy.phase > 0 && enemy.charges < 2) {
    const prey = pickPrey(sim, enemy, spec, at) ?? sim.captainTransform;
    beginWindup(enemy, at, ENEMY.rechargeWindup * (sim.hard ? HARD.windup : 1), prey.x, prey.z);
    aimCharge(enemy, at, prey.x, prey.z);
    sim.emit('chargeWindup', at.x, at.z);
    return;
  }
  enemy.state = 'recover';
  enemy.timer = how === 'wall' ? spec.recover : spec.missRecover;
}

/** Raises the phase as health drops past each threshold. */
function updatePhase(sim: Simulation, enemy: Enemy, spec: EnemySpec, at: Transform): void {
  const fraction = enemy.hp / enemy.maxHp;
  const phase = spec.phases.filter((threshold) => fraction <= threshold).length;
  if (phase > enemy.phase) {
    const before = enemy.phase;
    enemy.phase = phase;
    sim.emit('phase', at.x, at.z);
    shiftArena(sim, enemy, before, phase);
    if (enemy.kind === 'snuffer') snuff(sim, at);
    if (phase >= 2) callBrood(sim, enemy, at);
  }
}

/** The boss's ground changes with its phase (C7): every shift from just past `before` to `now`. */
function shiftArena(sim: Simulation, enemy: Enemy, before: number, now: number): void {
  const shifts = sim.level.enemies[enemy.spawn]?.arena ?? [];
  for (const shift of shifts) {
    if (shift.phase <= before || shift.phase > now) continue;
    for (const { lake, by } of shift.lakes ?? []) {
      const now = sim.lakeLevels[lake];
      if (now !== undefined) sim.setLakeLevel(lake, now + by);
    }
    if (shift.starts) sim.startBelts(shift.starts);
    if (shift.cuts) sim.cutCoils(shift.cuts);
  }
}

/** A boss's last phase calls help: the Lanternroot's seeds sprout, the others call their kin. */
function callBrood(sim: Simulation, enemy: Enemy, at: Transform): void {
  const brood: Partial<Record<Enemy['kind'], Enemy['kind']>> = {
    lanternroot: 'spitter',
    galewing: 'moth',
    mirelord: 'newt',
  };
  const kind = brood[enemy.kind];
  if (!kind) return;
  for (let i = 0; i < 2; i++) {
    const angle = sim.rng.range(0, Math.PI * 2);
    const nav = kind === 'newt' ? sim.wadeNav : sim.nav;
    const spot = nav.nearestWalkable(at.x + Math.sin(angle) * 6, at.z + Math.cos(angle) * 6);
    // Kin called to the Galewing's or the Mire Lord's side leave no carcass: they are not part
    // of the field's tally. (The Lanternroot's sprouts are ordinary Bogspitters.)
    const kin = enemy.kind !== 'lanternroot';
    const called = spawnEnemy(sim, spot.x, spot.z, kind);
    if (kin) sim.enemies.require(called).parent = BROOD;
  }
  sim.emit('regrow', at.x, at.z);
}

/** The Gravelmaw's last phase: it goes under and comes up beneath the biggest crowd, rearing. */
function burrow(sim: Simulation, enemy: Enemy, spec: EnemySpec, at: Transform): void {
  const crowd = densestCluster(sim, at, spec.territory) ?? sim.captainTransform;
  if (Math.hypot(crowd.x - enemy.homeX, crowd.z - enemy.homeZ) > spec.territory) return;
  for (const latched of [...enemy.latched]) setIdle(sim, latched, sim.workers.require(latched));
  sim.emit('dug', at.x, at.z);
  const spot = sim.nav.nearestWalkable(crowd.x, crowd.z);
  at.x = spot.x;
  at.z = spot.z;
  beginWindup(enemy, at, windupOf(sim, spec), crowd.x, crowd.z);
  spawnHazard(sim, 'slam', at, at, windupOf(sim, spec));
  sim.emit('slamWindup', at.x, at.z);
}

/** The Snuffer's breath: nearby beacons go dark and Skitters crawl out of the walls. */
function snuff(sim: Simulation, at: Transform): void {
  for (const beacon of sim.beacons) {
    if (!beacon.lit || Math.hypot(beacon.x - at.x, beacon.z - at.z) > ENEMY.snuffRange) continue;
    beacon.lit = false;
    sim.emit('snuff', beacon.x, beacon.z);
  }
  for (let i = 0; i < ENEMY.snuffBrood; i++) {
    const angle = sim.rng.range(0, Math.PI * 2);
    const spot = sim.nav.nearestWalkable(at.x + Math.sin(angle) * 5, at.z + Math.cos(angle) * 5);
    spawnEnemy(sim, spot.x, spot.z, 'skitter');
  }
}

/** Runs enemy behaviour: hunt, attack, shake off attackers, change phase, die or wither. */
/** Beasts that never attack but still have ways of their own each step (see beasts.ts). */
const OWN_WAYS: ReadonlySet<EnemyKind> = new Set([
  'waspnest',
  'snatcher',
  'grazer',
  'bumble',
  'lugbeetle',
]);

export function updateEnemies(sim: Simulation, dt: number): void {
  for (const [entity, enemy] of sim.enemies.entries()) {
    const at = sim.transforms.require(entity);
    const spec = ENEMY_SPECS[enemy.kind];
    enemy.openCool = Math.max(0, enemy.openCool - dt);

    if (enemy.kind === 'rootknot') {
      if (enemy.state === 'recover') {
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.hp = enemy.maxHp;
          enemy.state = 'roam';
          sim.emit('regrow', at.x, at.z);
        }
      } else if (enemy.hp <= 0) {
        wither(sim, enemy, at);
      }
      continue;
    }
    if (enemy.hp <= 0) {
      defeat(sim, entity, enemy, at);
      continue;
    }
    if (spec.attack === 'none' && !OWN_WAYS.has(enemy.kind)) continue;
    updatePhase(sim, enemy, spec, at);
    // Beasts with a rule of their own may decide this step themselves (see beasts.ts).
    const own = beastBrain(sim, entity, enemy, spec, at, dt);

    if (enemy.latched.length > 0) {
      enemy.shake += dt;
      if (enemy.shake >= spec.shakeInterval && enemy.state === 'roam')
        shakeOff(sim, enemy, spec, at);
    } else {
      enemy.shake = Math.max(0, enemy.shake - dt * 2);
    }

    if (own) {
      // Decided above.
    } else if (enemy.state === 'roam') {
      roam(sim, entity, enemy, spec, at, dt);
    } else if (enemy.state === 'charge') {
      const ended = charge(sim, enemy, spec, at, dt);
      if (ended) endCharge(sim, enemy, spec, at, ended);
    } else {
      enemy.timer -= dt;
      if (enemy.timer <= 0) {
        if (enemy.state === 'windup') {
          strike(sim, enemy, spec, at);
        } else {
          enemy.state = 'roam';
          if (enemy.kind === 'gravelmaw' && enemy.phase > 1) burrow(sim, enemy, spec, at);
          // The Bellwether's last phase wakes with a stomp that floors the squad.
          if (enemy.kind === 'bellwether' && enemy.phase > 1) {
            spawnHazard(sim, 'stomp', at, at);
            sim.emit('stomp', at.x, at.z);
          }
        }
      }
    }

    for (const latched of enemy.latched) {
      const worker = sim.workers.require(latched);
      const transform = sim.transforms.require(latched);
      transform.x = at.x + Math.sin(worker.slot) * enemy.radius * 0.7;
      transform.z = at.z + Math.cos(worker.slot) * enemy.radius * 0.7;
      transform.y = 0.55 + flightHeight(enemy);
    }
  }
}
