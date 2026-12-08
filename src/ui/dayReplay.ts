/** The day's path to watch again (L6), as kept by the store at the day's end. */
export interface DayPath {
  track: readonly number[];
  /** Seconds between the track's points. */
  every: number;
  /** When each haul came home, in seconds into the day. */
  deliveries: readonly number[];
}

/** How long the whole day takes to watch, however long it was. */
export const REPLAY_SECONDS = 8;
/** How long a haul's flash lasts, as a share of the replay. */
export const FLASH_SHARE = 0.06;

/** One moment of the replay: the path so far, where the Warden is, and the hauls landing. */
export interface ReplayFrame {
  /** The path walked so far, as (x, z) pairs. */
  walked: readonly (readonly [number, number])[];
  at: readonly [number, number] | null;
  /** Hauls landing now, each 0 (just landed) to 1 (faded). */
  flashes: readonly number[];
  /** Hauls home so far. */
  home: number;
}

/** The replay at a share `t` (0 to 1) of the way through the day. */
export function replayFrame(path: DayPath, t: number): ReplayFrame {
  const points = path.track.length / 2;
  const length = Math.max(path.every, (points - 1) * path.every);
  const shown = Math.min(points, Math.floor(t * (points - 1)) + 1);
  const walked: [number, number][] = [];
  for (let i = 0; i < shown; i++) walked.push([path.track[i * 2], path.track[i * 2 + 1]]);
  const now = t * length;
  const flashes: number[] = [];
  let home = 0;
  for (const when of path.deliveries) {
    if (when > now) continue;
    home++;
    const age = (now - when) / length / FLASH_SHARE;
    if (age < 1) flashes.push(age);
  }
  return { walked, at: walked[walked.length - 1] ?? null, flashes, home };
}

/** The part of the field the replay shows: round the path and the Kiln, with a margin. */
export function replayView(
  path: DayPath,
  kiln: { x: number; z: number },
  margin = 12,
  least = 50,
): { x: number; z: number; w: number; d: number } {
  let minX = kiln.x;
  let maxX = kiln.x;
  let minZ = kiln.z;
  let maxZ = kiln.z;
  for (let i = 0; i < path.track.length; i += 2) {
    minX = Math.min(minX, path.track[i]);
    maxX = Math.max(maxX, path.track[i]);
    minZ = Math.min(minZ, path.track[i + 1]);
    maxZ = Math.max(maxZ, path.track[i + 1]);
  }
  const w = Math.max(least, maxX - minX + margin * 2);
  const d = Math.max(least, maxZ - minZ + margin * 2);
  return { x: (minX + maxX) / 2 - w / 2, z: (minZ + maxZ) / 2 - d / 2, w, d };
}
