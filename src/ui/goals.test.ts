import { describe, expect, it } from 'vitest';
import { emptySave } from '../game/save/saveManager';
import { goalOptions, MAX_PINNED, pinnedGoals, togglePin } from './goals';

describe('goals the player picks (J7)', () => {
  it('pins up to the limit, dropping the oldest, and unpins', () => {
    let pinned: string[] = [];
    for (const id of ['a', 'b', 'c', 'd']) pinned = togglePin(pinned, id);
    expect(pinned).toHaveLength(MAX_PINNED);
    expect(pinned).toEqual(['b', 'c', 'd']);
    expect(togglePin(pinned, 'c')).toEqual(['b', 'd']);
  });

  it('offers the story’s parts from the start, and its lead once a day is done', () => {
    const fresh = emptySave();
    const ids = goalOptions(fresh).map((goal) => goal.id);
    expect(ids).toContain('story:parts');
    expect(ids).not.toContain('story:lead');
    const dayIn = { ...fresh, campaign: { ...fresh.campaign, day: 1 } };
    expect(goalOptions(dayIn).map((goal) => goal.id)[0]).toBe('story:lead');
  });

  it('shows only pinned goals still open, in the order pinned', () => {
    const save = { ...emptySave(), campaign: { ...emptySave().campaign, day: 1 } };
    const shown = pinnedGoals(save, ['story:parts', 'gone', 'story:lead']);
    expect(shown.map((goal) => goal.id)).toEqual(['story:parts', 'story:lead']);
  });
});
