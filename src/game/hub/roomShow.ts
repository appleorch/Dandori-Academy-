import type { SoundName } from '../audio/audioManager';

/**
 * Each building's one thing to do, shown and not written (I2): the Warden uses it and the
 * room's Sproutlings come running to do the building's work round it (gather and cheer, set
 * about it with a will, or tumble out of bed), with a burst over it in the building's colours.
 * The data a show carries, and the one show running now, shared by the room's Sproutlings.
 */

/** What the Sproutlings in the room do: gather and cheer, set about it, or wake and hop. */
export type ShowMotion = 'gather' | 'bop' | 'wake';
/** What bursts out of the thing: sparks, a splash, a puff of steam, petals or a glow. */
export type ShowBurst = 'sparks' | 'splash' | 'puff' | 'petals' | 'glow';

export interface Show {
  motion: ShowMotion;
  burst: ShowBurst;
  colour: string;
  sound: SoundName;
  /** Where the work is, in the room: what everyone gathers round. */
  tx: number;
  tz: number;
}

/** How long a show lasts, in seconds. */
export const SHOW_SECONDS = 3.4;
/** How far from the work everyone stands. */
export const GATHER_RADIUS = 1.4;

/** The show running in the room, if any: started at `started` seconds (performance time). */
export const roomShow: { show: Show | null; started: number } = { show: null, started: -1e9 };

function seconds(): number {
  return performance.now() / 1000;
}

export function startShow(show: Show, now = seconds()): void {
  roomShow.show = show;
  roomShow.started = now;
}

/** How far through the running show we are, 0 to 1, or null when none is running. */
export function showProgress(now = seconds()): number | null {
  if (!roomShow.show) return null;
  const t = (now - roomShow.started) / SHOW_SECONDS;
  return t >= 0 && t < 1 ? t : null;
}

/** Where the i-th of n Sproutlings stands round the work: evenly round a ring. */
export function gatherSpot(i: number, n: number, show: Show): { x: number; z: number } {
  const a = (i / Math.max(1, n)) * Math.PI * 2 + 0.4;
  return { x: show.tx + Math.sin(a) * GATHER_RADIUS, z: show.tz + Math.cos(a) * GATHER_RADIUS };
}
