import { describe, expect, it } from 'vitest';
import { BLOB_CELL, gatherBlobs } from './MapBlobs';

describe('readable at every zoom (L14)', () => {
  it('draws a crowd as one blob in the colour most of it is, and a stray as its own', () => {
    const blobs = gatherBlobs([
      { x: 1, z: 1, kind: 'ember' },
      { x: 2, z: 1, kind: 'dew' },
      { x: 3, z: 2, kind: 'dew' },
      { x: BLOB_CELL * 5, z: 0, kind: 'stone' },
    ]);
    expect(blobs).toHaveLength(2);
    expect(blobs[0]).toEqual({ x: 2, z: 4 / 3, count: 3, kind: 'dew' });
    expect(blobs[1]).toMatchObject({ count: 1, kind: 'stone' });
  });
});
