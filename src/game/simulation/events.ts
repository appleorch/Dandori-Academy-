import type { SproutKind } from '../workers/sprouts';
import type { DeathCause } from '../workers/squad';

/** Things that happened during a step, for sound, particles and other feedback. */
export type SimEventType =
  | 'throw'
  | 'escortStart'
  | 'relicDown'
  | 'land'
  | 'latch'
  | 'grab'
  | 'deliver'
  | 'grow'
  | 'spawn'
  | 'workerLost'
  | 'bite'
  | 'shake'
  | 'enemyDefeated'
  | 'captainHurt'
  | 'chargeWindup'
  | 'slam'
  | 'spit'
  | 'splat'
  | 'rush'
  | 'dismiss'
  | 'splash'
  | 'slamWindup'
  | 'stomp'
  | 'phase'
  | 'gateBroken'
  | 'sparksOut'
  | 'shieldDown'
  | 'regrow'
  | 'bloom'
  | 'wilt'
  | 'dug'
  | 'crack'
  /** Pond ice groaning under a load: half its strength gone (C6). */
  | 'creak'
  /** A gust lane starts to blow (C6). */
  | 'gust'
  /** A beast staggered by a Sproutling thrown onto its back (L4). */
  | 'stagger'
  | 'sap'
  | 'twin'
  | 'logPlaced'
  | 'bridgeBuilt'
  | 'beaconLit'
  | 'chain'
  | 'rescued'
  | 'burned'
  | 'drowned'
  | 'ignite'
  | 'zap'
  | 'flare'
  | 'select'
  | 'snuff'
  /** Story: a Sproutling drank a Dewdrop (amount: its growth after). */
  | 'nectar'
  /** Story: the Warden plucked a sprout from the ground. */
  | 'pluck'
  /** Story: someone held by a boss was found (amount: their place in `castaways`). */
  | 'found';

export interface SimEvent {
  type: SimEventType;
  x: number;
  z: number;
  /** Event-specific number: score for `deliver`, workers for `grow`, otherwise 0. */
  amount: number;
  /** The Sproutling's kind, for events one Sproutling makes: its voice. */
  kind?: SproutKind;
  /** `workerLost` only: what took it, for the icon that floats up where it fell (J6). */
  cause?: DeathCause;
  /** `deliver` only: what came home, for its own short jingle (L13). */
  haul?: HaulJingle;
}

/** What a delivery was, by its jingle home (L13). */
export type HaulJingle = 'shard' | 'part' | 'relic' | 'dewglass' | 'lodestone' | 'bloom';
