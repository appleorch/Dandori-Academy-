/**
 * Finish times measured from the test player (`src/game/world/testBot.ts`), rounded up to the
 * next second, as the story's Platinum times are. Checked by `src/game/modes/modes.test.ts`.
 */

/**
 * Platinum times for the Lean Squad Trial, collecting everything with the Kiln growing nothing.
 * Lessons the starting squad cannot finish on its own are not listed, and offer no trial.
 */
export const TRIAL_TIMES: Readonly<Record<string, number>> = {
  'many-hands': 21,
  'over-the-wall': 68,
  'divide-and-conquer': 103,
  'the-gauntlet': 162,
  switchbacks: 271,
  'final-exam': 432,
  'bramble-gate': 200,
  'drip-line': 205,
  'gravelmaws-pit': 166,
  'rush-hour': 342,
  'the-span': 560,
  'matched-pairs': 199,
  'glass-river': 419,
  'terrace-gardens': 577,
  'crystal-conservatory': 685,
  'the-cistern': 159,
};
