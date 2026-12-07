/**
 * The one action button on a phone (I5): whatever is at hand, in this order, instead of a chip
 * for each. Knocking at the secret door, the telescope, going down or up, plucking sprouts,
 * opening the Kiln, a photo.
 */
export type FieldAction = 'knock' | 'telescope' | 'goDown' | 'goUp' | 'pluck' | 'kiln' | 'photo';

export interface AtHand {
  secret: boolean;
  telescope: boolean;
  /** A way down is near. */
  below: boolean;
  ascent: boolean;
  sprouts: number;
  kiln: boolean;
  photo: boolean;
  /** A story scene is playing, or the map is open: only the ways down and up stay. */
  inScene: boolean;
  mapView: boolean;
}

export function fieldAction(at: AtHand): FieldAction | null {
  if (at.secret) return 'knock';
  if (at.telescope) return 'telescope';
  if (at.below) return 'goDown';
  if (at.ascent) return 'goUp';
  if (at.inScene) return null;
  if (at.sprouts > 0) return 'pluck';
  if (at.kiln && !at.mapView) return 'kiln';
  if (at.photo) return 'photo';
  return null;
}
