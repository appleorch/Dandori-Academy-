import { describe, expect, it } from 'vitest';
import { playPrint } from '../leaderboard/runCode';
import { CHALLENGE_LEVELS, defineLevel, LEVELS } from '../world/level';
import type { PropKind, Wall } from '../world/levelTypes';
import { KIT_LOOKS, propPieces, wallPieces } from './kit';
import { BufferGeometry } from 'three';
import { kitBatches } from './KitMeshes';

/** How far a piece may stand out of its wall's box: leaves and bricks bulge a little. */
const BULGE = 1.2;

const WALLS: Wall[] = [
  { x: 4, z: -3, w: 20, d: 2 },
  { x: -6, z: 5, w: 2, d: 14 },
  { x: 0, z: 0, w: 4, d: 4 },
];

describe('the kit', () => {
  it.each(KIT_LOOKS.flatMap((look) => WALLS.map((wall) => [look, wall] as const)))(
    '%s walls fill their box, and stand taller than the Warden',
    (look, wall) => {
      const pieces = wallPieces(wall, look);
      expect(pieces.length).toBeGreaterThan(0);
      let top = 0;
      for (const piece of pieces) {
        expect(Math.abs(piece.x - wall.x), look).toBeLessThanOrEqual(wall.w / 2 + BULGE);
        expect(Math.abs(piece.z - wall.z), look).toBeLessThanOrEqual(wall.d / 2 + BULGE);
        top = Math.max(top, piece.y + piece.sy / 2);
      }
      // The Warden is 1.2 tall; walls are thrown over, never seen over. A pit is a drop: flush.
      if (look === 'pit') expect(top, look).toBeLessThan(0.3);
      else expect(top, look).toBeGreaterThan(1.6);
    },
  );

  const PROP_KINDS: PropKind[] = [
    'flowerpot',
    'watering-can',
    'trowel',
    'glove',
    'croquet-hoop',
    'button',
    'teacup',
    'acorn-cap',
    'conker',
    'spool',
    'pocket-watch',
    'thimble',
    'coin',
    'candle',
    'book-stack',
    'plant-label',
    'lily-pad',
    'gear',
  ];
  it.each(PROP_KINDS)('builds a %s, placed, turned and scaled', (kind) => {
    const plain = propPieces({ kind, x: 0, z: 0 });
    expect(plain.length).toBeGreaterThan(0);
    const moved = propPieces({ kind, x: 10, z: -5, scale: 2, turn: 1 });
    expect(moved).toHaveLength(plain.length);
    expect(moved[0].sx).toBeCloseTo(plain[0].sx * 2);
    for (const piece of moved) expect(Math.hypot(piece.x - 10, piece.z + 5)).toBeLessThan(40);
  });

  it('draws a flowerpot whole from the garden model once it has loaded', () => {
    const level = LEVELS.find((one) => one.props?.some((prop) => prop.kind === 'flowerpot'));
    expect(level).toBeDefined();
    if (!level) return;
    const pots = level.props?.filter((prop) => prop.kind === 'flowerpot').length ?? 0;
    const model = { flowerpot: new BufferGeometry(), pot: new BufferGeometry() };
    const whole = kitBatches(level, 1, model).filter((batch) => batch.model === 'flowerpot');
    expect(whole).toHaveLength(1);
    expect(whole[0].pieces).toHaveLength(pots);
    // Without the model, the same field draws its pots from the kit's own pieces.
    expect(kitBatches(level).some((batch) => batch.model)).toBe(false);
  });

  it('draws a trowel from two model parts, its blade metal and its handle matte', () => {
    const level = {
      ...LEVELS[0],
      props: [{ kind: 'trowel' as const, x: 3, z: -4, turn: 0.5, scale: 2 }],
    };
    const model = { 'trowel-blade': new BufferGeometry(), 'trowel-handle': new BufferGeometry() };
    const whole = kitBatches(level, 1, model).filter((batch) => batch.model);
    expect(whole.map((batch) => `${batch.model}|${batch.finish}`).sort()).toEqual([
      'trowel-blade|metal',
      'trowel-handle|matte',
    ]);
    for (const batch of whole) {
      expect(batch.pieces).toEqual([expect.objectContaining({ x: 3, z: -4, ry: 0.5, sx: 2 })]);
    }
    // A model missing one of a prop's parts leaves the whole prop to the kit's own pieces.
    const half = kitBatches(level, 1, { 'trowel-blade': new BufferGeometry() });
    expect(half.some((batch) => batch.model)).toBe(false);
  });

  it('draws modelled wall parts in place of their unit shapes once the model has loaded', () => {
    const level = {
      ...LEVELS[0],
      obstacles: [{ x: 0, z: 0, w: 8, d: 1.2, look: 'brick' as const }],
      props: [],
    };
    const plain = kitBatches(level);
    expect(plain.some((batch) => batch.model)).toBe(false);
    const modelled = kitBatches(level, 1, { brick: new BufferGeometry() });
    const bricks = modelled.find((batch) => batch.model === 'brick');
    expect(bricks?.shape).toBe('box');
    // Every brick moves to the part; the mortar core stays a plain box.
    const count = (batches: typeof plain) =>
      batches.filter((batch) => batch.shape === 'box').reduce((n, b) => n + b.pieces.length, 0);
    expect(count(modelled)).toBe(count(plain));
    expect(bricks?.pieces.length).toBe(count(plain) - 1);
  });

  it("leaves out a gear wall's separate teeth and hub once the gear part has loaded", () => {
    const level = {
      ...LEVELS[0],
      obstacles: [{ x: 0, z: 0, w: 9, d: 1, look: 'gear' as const }],
      props: [],
    };
    const metal = (batches: ReturnType<typeof kitBatches>) =>
      batches
        .filter((batch) => batch.finish === 'metal' && !batch.model)
        .reduce((n, batch) => n + batch.pieces.length, 0);
    const plain = kitBatches(level);
    const modelled = kitBatches(level, 1, { gear: new BufferGeometry() });
    const gears = modelled.find((batch) => batch.model === 'gear');
    expect(gears?.pieces.length).toBeGreaterThan(0);
    // Only the gears themselves are left: one piece each, the teeth and hubs dropped.
    expect(metal(modelled)).toBe(0);
    expect(metal(plain)).toBeGreaterThan((gears?.pieces.length ?? 0) * 5);
  });

  it("keeps a modelled candle's flame from the kit, since the model has no glow", () => {
    const level = { ...LEVELS[0], obstacles: [], props: [{ kind: 'candle' as const, x: 2, z: 3 }] };
    const batches = kitBatches(level, 1, { candle: new BufferGeometry() });
    expect(batches.find((batch) => batch.model === 'candle')?.pieces).toHaveLength(1);
    expect(batches.filter((batch) => batch.finish === 'glow').length).toBe(1);
  });

  it('draws any field in a handful of instanced meshes', () => {
    for (const level of [...LEVELS, ...CHALLENGE_LEVELS]) {
      expect(kitBatches(level).length, level.id).toBeLessThanOrEqual(24);
    }
  });
});

describe('art-only data', () => {
  it('never changes a field’s fingerprint, so dressing a field never resets its board', () => {
    for (const level of [...LEVELS, ...CHALLENGE_LEVELS]) {
      const { props: _props, wallLook: _look, ...plain } = level;
      void _props;
      void _look;
      const bare = defineLevel({ ...plain });
      const dressed = defineLevel({
        ...plain,
        wallLook: 'hedge',
        props: [{ kind: 'teacup', x: 1, z: 2 }],
      });
      expect(playPrint(dressed), level.id).toBe(playPrint(bare));
    }
    // Lessons keep the fingerprints their closed boards had: see the 0.17.0 board fixture in
    // leaderboard.test.ts, which still accepts every run on the dressed Many Hands.
  });
});
