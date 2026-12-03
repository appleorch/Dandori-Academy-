import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTIONS, STORY_CAVES } from '../campaign/sections';
import { checkHazards } from './hazardLint';
import { BATTLE_LEVELS, CHALLENGE_LEVELS, defineLevel, LEVELS } from './level';
import type { LevelDefinition } from './levelTypes';

/**
 * The story's sections were laid out before the hazard rule, and are rebuilt one by one
 * (ROADMAP B1, C1–C5). Until a section is rebuilt it may keep at most this many hazards
 * without a purpose; the number only ever goes down, and a rebuilt section leaves the list.
 */
const PENDING_REBUILD: Readonly<Record<string, number>> = {
  'campaign-quad-icehouse': 2,
  'campaign-orchard': 7,
  'campaign-orchard-roots': 1,
  'campaign-orchard-deep': 1,
  'campaign-foundry': 12,
  'campaign-foundry-flue': 1,
  'campaign-observatory': 12,
  'campaign-observatory-vault': 1,
  'campaign-wilds': 3,
  'campaign-wilds-crypt': 1,
};

const purposeless = (level: LevelDefinition): string[] =>
  checkHazards(level)
    .filter((check) => check.purposes.length === 0)
    .map((check) => `${level.id} ${check.kind}#${check.index} at (${check.at.x}, ${check.at.z})`);

describe('every hazard guards a find, lies on a way home, or closes a passage', () => {
  it('in every lesson, challenge field and battle arena', () => {
    const all = [...LEVELS, ...CHALLENGE_LEVELS, ...BATTLE_LEVELS];
    expect(all.flatMap(purposeless)).toEqual([]);
  });

  it('in the story, no worse than before each section is rebuilt', () => {
    const story = [...CAMPAIGN_SECTIONS.map((s) => defineLevel(s.level)), ...STORY_CAVES];
    for (const level of story) {
      const bad = purposeless(level);
      expect(bad.length, bad.join('\n')).toBeLessThanOrEqual(PENDING_REBUILD[level.id] ?? 0);
    }
  });
});
