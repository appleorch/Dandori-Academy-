import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HUB_DECOR_PARTS } from '../../hub/Decor';
import { WARDEN_PARTS } from '../CaptainMesh';
import { CREATURE_PARTS } from '../EnemyMeshes';
import { gardenPartNames } from '../KitMeshes';
import { HAUL_PARTS } from '../CarryableMeshes';
import { RELIC_SHAPES } from './RelicModel';

/** The node names in a .glb file (its JSON chunk follows the 12-byte header and 8-byte chunk head). */
function nodeNames(path: string): string[] {
  const file = readFileSync(path);
  const length = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + length).toString('utf8')) as {
    nodes?: { name?: string }[];
  };
  return (json.nodes ?? []).map((node) => node.name ?? '');
}

describe('the shipped models', () => {
  // A part the game asks for that is missing (or exported as `name.001`) falls back to the
  // built-in shapes without a word, so check the names here.
  it('has every garden part the kit draws, by its exact name', () => {
    const names = nodeNames('src/assets/models/garden-props.glb');
    for (const part of gardenPartNames()) expect(names, part).toContain(part);
    // The ruins' parts (Architecture.tsx).
    for (const part of ['masonry', 'moss', 'rubble']) expect(names, part).toContain(part);
  });

  it('has every relic, each with its Sunshard', () => {
    const names = nodeNames('src/assets/models/relic-parts.glb');
    for (const shape of RELIC_SHAPES()) {
      expect(names, shape).toContain(`relic-${shape}-core`);
      const solid = ['body', 'trim', 'glass'].some((role) =>
        names.includes(`relic-${shape}-${role}`),
      );
      expect(solid, shape).toBe(true);
    }
  });

  it('has every field fixture and haul part', () => {
    const names = nodeNames('src/assets/models/field-parts.glb');
    const fixtures = ['kiln-legs', 'kiln-dome', 'kiln-chimney', 'beacon-pillar', 'beacon-bowl'];
    const more = ['beacon-detail', 'telescope-tripod', 'telescope-tube', 'telescope-trim'];
    const hazards = ['telescope-detail', 'coil-pylon', 'coil-wire', 'vent-grate'];
    for (const part of [...fixtures, ...more, ...hazards]) expect(names, part).toContain(part);
    for (const part of Object.values(HAUL_PARTS).flat())
      expect(names, part).toContain(`haul-${part}`);
  });

  it('has the home base: the Great Clock, its parts, the ship and the building pieces', () => {
    const names = nodeNames('src/assets/models/home-parts.glb');
    const clock = ['clock-case', 'clock-trim', 'clock-roof', 'clock-detail', 'clock-dais'];
    const shapes = ['gear', 'wheel', 'disc', 'ring', 'hand', 'bar', 'cone', 'spring', 'fan'];
    const more = ['star', 'key', 'cam', 'arch'].map((shape) => `clockpart-${shape}`);
    const ship = ['hull', 'deck', 'cabin', 'roof', 'mast', 'sail', 'flag', 'stand', 'detail'];
    const pieces = ['window-frame', 'window-glass', 'door', 'door-frame', 'door-iron', 'step'];
    const tops = ['roof', 'turret-cap', 'chimney', 'lantern', 'lantern-glass'];
    for (const part of [
      ...clock,
      ...shapes.map((shape) => `clockpart-${shape}`),
      ...more,
      ...ship.map((name) => `ship-${name}`),
      ...[...pieces, ...tops].map((name) => `bld-${name}`),
    ])
      expect(names, part).toContain(part);
  });

  it('has every Sproutling part, crowns included', () => {
    const names = nodeNames('src/assets/models/sproutling-parts.glb');
    const parts = ['body', 'eye', 'pupil', 'arm', 'leg', 'foot', 'stalk', 'leaf'];
    for (const part of [...parts, 'ember', 'dew', 'stone', 'spark', 'thorn']) {
      expect(names, part).toContain(part);
    }
  });

  it('has every modelled creature part', () => {
    const names = nodeNames('src/assets/models/creature-parts.glb');
    for (const creature of CREATURE_PARTS) {
      for (const part of Object.values(creature)) expect(names, part).toContain(part);
    }
  });

  it('has every home base decor part', () => {
    const names = nodeNames('src/assets/models/hub-decor.glb');
    for (const part of HUB_DECOR_PARTS) expect(names, part).toContain(part);
  });

  it('has every modelled Warden part', () => {
    const names = nodeNames('src/assets/models/warden-parts.glb');
    for (const part of WARDEN_PARTS) expect(names, part).toContain(part);
  });
});
