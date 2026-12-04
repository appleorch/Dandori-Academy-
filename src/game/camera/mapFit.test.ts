import { describe, expect, it } from 'vitest';
import { mapFit } from './CameraRig';

describe('the map view’s fit', () => {
  it('draws out further on a tall, narrow phone screen than on a wide one', () => {
    expect(mapFit(220, 180, 0.46)).toBeGreaterThan(mapFit(220, 180, 16 / 9));
  });

  it('shows the whole field across and along at the fitted distance', () => {
    const aspect = 16 / 9;
    const zoom = mapFit(220, 180, aspect);
    expect(zoom * 0.8 * aspect).toBeGreaterThanOrEqual(220 * 0.99);
    expect(zoom * 0.98).toBeGreaterThanOrEqual(180 * 0.99);
  });
});
