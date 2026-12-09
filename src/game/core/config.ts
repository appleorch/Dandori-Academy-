/** Tuning values for the simulation. Distances are world units, times are seconds. */
export const SIM_DT = 1 / 60;

export const CAPTAIN = {
  speed: 7,
  radius: 0.45,
  maxHp: 3,
  invulnTime: 2.5,
  knockback: 2.5,
  cursorRange: 10,
} as const;

export const WORKER = {
  speed: 7.5,
  maxOnField: 100,
  separationRadius: 0.6,
  scanInterval: 0.3,
  scanRange: 3.5,
  attackDps: 2,
  impactDamage: 3,
  rushTimeout: 4,
  rushScanRange: 1.8,
  /** An idle Sproutling joins the squad when the Warden walks this close past it... */
  joinRange: 1.4,
  /** ...once the Warden has been this far away since it went idle (so a dismissal holds). */
  joinClear: 4,
  /** ...and it has stood idle this long, finding nothing to do. */
  strayAfter: 4,
} as const;

export const THROW = {
  cooldown: 0.14,
  pickupRange: 3.5,
  speed: 16,
  minDuration: 0.3,
  arcHeight: 3.5,
  scatter: 0.35,
  /** A throw aimed this close to an enemy homes in on it. */
  aimAssist: 2.2,
  /** A flat throw's arc (L3): low and quick to read. A lob keeps `arcHeight`. Either takes the
   * same time, so the choice is only how the throw looks and reads. */
  flatArc: 1.1,
  /** Ground this much higher than the Warden's, or a crest this high in the way, takes a lob. */
  lobRise: 0.6,
} as const;

export const WHISTLE = {
  startRadius: 1.2,
  maxRadius: 5,
  growth: 8,
} as const;

/** Score for delivering a Sunshard, per point of weight. */
export const SHARD_VALUE_PER_WEIGHT = 100;

/** Dewglass is worth this much more per weight while intact; a crack takes it away. */
export const DEWGLASS_BONUS_PER_WEIGHT = 50;
/** Score per point of weight for a Glowcap bloom. */
export const BLOOM_VALUE_PER_WEIGHT = 150;
/** A Lodestone crawls with a minimum crew and needs up to triple its weight to run. */
export const LODESTONE = { crew: 3, baseSpeed: 1, bonusSpeed: 2.8 } as const;
/**
 * Escort (J1a): seconds the relic may lie unlifted once it has set off before the day is lost,
 * and the points for each percent of the way home it comes.
 */
export const ESCORT = { dropGrace: 5, pointsPerPercent: 10 } as const;
/**
 * Escort's guest (J1a): walking pace; how near the Warden must keep for them to go on; how near
 * to come to set them off; hearts; seconds safe after a hit; a beast this close makes them cower.
 */
export const GUEST = { speed: 2.2, near: 9, start: 3, hp: 6, invuln: 1.2, cower: 3 } as const;
export const SAP = { weight: 1, maxCarriers: 2, radius: 0.4, seconds: 30, speedUp: 1.4 } as const;
export const LOG = { weight: 2, maxCarriers: 4, radius: 0.6 } as const;
/** Twins delivered this close together earn this fraction of both values as a bonus. */
export const TWIN = { window: 10, bonus: 0.5 } as const;
/** Deliveries this close together build a chain. It is shown, never scored. */
export const CHAIN = { window: 6 } as const;

export const CARRY = {
  baseSpeed: 2.2,
  bonusSpeed: 1.6,
  deliverRange: 1.5,
} as const;

/** A pod is a light haul that is worth new workers instead of score. */
export const POD = { weight: 1, maxCarriers: 2, workerYield: 2, radius: 0.45 } as const;

export const KILN = {
  spawnInterval: 0.25,
  spawnRing: 2.2,
} as const;

/**
 * A beacon is cold until the Warden walks up to it. Lit, it takes deliveries like the
 * Kiln, and its glow strips the Snuffer's armour.
 */
export const BEACON = { lightRange: 2.4, glow: 10 } as const;

/** Seconds a Sproutling lasts on fire, or out of its depth, before it is lost unless whistled. */
export const PERIL_SECONDS = 3;
