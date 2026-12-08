import { describe, expect, it } from 'vitest';
import { replayFrame, replayView } from './dayReplay';

describe('see your day afterwards (L6)', () => {
  const path = { track: [0, 0, 1, 0, 2, 0, 3, 0, 4, 0], every: 10, deliveries: [15, 30] };

  it('walks the Warden along the track and flashes each haul as it lands', () => {
    expect(replayFrame(path, 0)).toMatchObject({ at: [0, 0], home: 0, flashes: [] });
    const half = replayFrame(path, 0.5);
    expect(half.at).toEqual([2, 0]);
    expect(half.walked).toHaveLength(3);
    expect(half.home).toBe(1);
    // A haul just landed flashes; one landed long ago no longer does.
    expect(replayFrame(path, 0.4).flashes).toHaveLength(1);
    const end = replayFrame(path, 1);
    expect(end.at).toEqual([4, 0]);
    expect(end.home).toBe(2);
    expect(end.flashes).toHaveLength(0);
  });

  it('copes with a day too short to have a path', () => {
    expect(replayFrame({ track: [], every: 1, deliveries: [] }, 0.5).at).toBeNull();
  });

  it('frames the path and the Kiln, never smaller than a corner of the field', () => {
    expect(replayView(path, { x: 0, z: 0 })).toEqual({ x: -23, z: -25, w: 50, d: 50 });
    const far = replayView({ ...path, track: [0, 0, 100, 0] }, { x: 0, z: 0 });
    expect(far).toEqual({ x: -12, z: -25, w: 124, d: 50 });
  });
});
