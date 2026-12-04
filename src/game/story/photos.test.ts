import { beforeAll, describe, expect, it } from 'vitest';
import { newCampaign, parseCampaign } from '../campaign/campaign';
import { initPhysics } from '../simulation/physics';
import { Simulation } from '../simulation/Simulation';
import { LEVELS } from '../world/level';
import { mergePhotos, readPhotos } from './photoGoals';
import { photoTarget, takePhoto, PHOTO } from './photos';
import { NO_ENTITY } from '../core/ecs';
import { NO_INPUT } from '../commands/input';

beforeAll(async () => {
  await initPhysics();
});

const field = (captain: { x: number; z: number }) =>
  new Simulation({
    ...LEVELS[0],
    id: 'photo-field',
    width: 60,
    depth: 40,
    dayLength: 300,
    startingWorkers: 0,
    squad: {},
    captain,
    kiln: { x: -27, z: 17 },
    obstacles: [],
    treasures: [{ id: 'far', x: 25, z: 15, weight: 1 }],
    pods: [],
    enemies: [{ x: 0, z: 0, kind: 'grazer' }],
  });

describe('the field camera', () => {
  it('photographs the nearest beast in range, and nothing out of range', () => {
    expect(photoTarget(field({ x: -25, z: 15 }))).toBe(NO_ENTITY);
    const sim = field({ x: -8, z: 0 });
    expect(photoTarget(sim)).not.toBe(NO_ENTITY);
    expect(takePhoto(sim)).toEqual({ kind: 'grazer', goals: ['portrait'] });
    expect(sim.photos).toEqual({ grazer: ['portrait'] });
  });

  it('a close-up from near, each goal once, and the camera must wind on', () => {
    const sim = field({ x: -3.5, z: 0 });
    expect(takePhoto(sim)?.goals).toEqual(['portrait', 'close']);
    expect(takePhoto(sim)).toBeNull();
    sim.photoReadyAt = sim.elapsed - PHOTO.wind;
    expect(takePhoto(sim)?.goals).toEqual([]);
  });

  it('an in-action photo of a beast busy at its ways: a grazer shying from the Warden', () => {
    const sim = field({ x: -3, z: 0 });
    sim.step({ ...NO_INPUT, cursorX: -3, cursorZ: 0 });
    expect(takePhoto(sim)?.goals).toEqual(['portrait', 'close', 'action']);
  });

  it('keeps photos across days on the story, read back safely', () => {
    expect(mergePhotos({ grazer: ['close'] }, { grazer: ['portrait'], moth: ['action'] })).toEqual({
      grazer: ['portrait', 'close'],
      moth: ['action'],
    });
    expect(readPhotos({ grazer: ['portrait', 'nonsense', 4], moth: 'x', bumble: [] })).toEqual({
      grazer: ['portrait'],
    });
    const state = { ...newCampaign(), photos: { grazer: ['portrait'] } };
    expect(parseCampaign(JSON.parse(JSON.stringify(state)))?.photos).toEqual({
      grazer: ['portrait'],
    });
    expect(parseCampaign(JSON.parse(JSON.stringify(newCampaign())))?.photos).toBeUndefined();
  });
});
