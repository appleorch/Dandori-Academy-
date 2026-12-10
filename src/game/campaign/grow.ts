/**
 * Growing a story section (1.34): the old field is kept whole and moved into a corner of the bigger
 * one, so the edges its secret glade and lawn use stay edges, and every old list keeps its order
 * (saves record what is done by place in these lists). New things are added after the old.
 */

/** Moves every point (anything with an `x` and a `z`) in a value by `(dx, dz)`, deep. */
export function shiftBy(dx: number, dz: number) {
  const shift = <T>(value: T): T => {
    if (Array.isArray(value)) return value.map((item) => shift(item)) as T;
    if (typeof value !== 'object' || value === null) return value;
    const out: Record<string, unknown> = {};
    const raw = value as Record<string, unknown>;
    for (const [key, item] of Object.entries(raw)) out[key] = shift(item);
    if (typeof raw.x === 'number' && typeof raw.z === 'number') {
      out.x = raw.x + dx;
      out.z = raw.z + dz;
    }
    return out as T;
  };
  return shift;
}
