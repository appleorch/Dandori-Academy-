import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTIONS, STORY_CAVES } from '../campaign/sections';
import { checkHazards } from './hazardLint';
import { BATTLE_LEVELS, CHALLENGE_LEVELS, defineLevel, LEVELS } from './level';
import type { LevelDefinition } from './levelTypes';

const purposeless = (level: LevelDefinition): string[] =>
  checkHazards(level)
    .filter((check) => check.purposes.length === 0)
    .map((check) => `${level.id} ${check.kind}#${check.index} at (${check.at.x}, ${check.at.z})`);

describe('every hazard guards a find, lies on a way home, or closes a passage', () => {
  it('in every lesson, challenge field and battle arena', () => {
    const all = [...LEVELS, ...CHALLENGE_LEVELS, ...BATTLE_LEVELS];
    expect(all.flatMap(purposeless)).toEqual([]);
  });

  it('in every story section and cave', () => {
    const story = [...CAMPAIGN_SECTIONS.map((s) => defineLevel(s.level)), ...STORY_CAVES];
    expect(story.flatMap(purposeless)).toEqual([]);
  });
});
