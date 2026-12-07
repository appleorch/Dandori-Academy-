/**
 * Fast-forward only while nothing needs the player (I5): every Sproutling out is at work, none
 * stands idle or waits in the squad to be thrown. The moment one does, fast-forward drops out
 * and stays off until asked again.
 */
export function fastAllowed(counts: { squad: number; idle: number; working: number }): boolean {
  return counts.working > 0 && counts.squad === 0 && counts.idle === 0;
}
