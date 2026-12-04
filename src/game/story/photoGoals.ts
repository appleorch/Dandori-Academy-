/** The photos worth taking of each beast. */
export const PHOTO_GOALS = ['portrait', 'close', 'action'] as const;
export type PhotoGoal = (typeof PHOTO_GOALS)[number];

/** A save's photos, read safely: each kind's known goals, in order. */
export function readPhotos(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== 'object') return {};
  const out: Record<string, string[]> = {};
  for (const [kind, goals] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(goals)) continue;
    const kept = PHOTO_GOALS.filter((goal) => goals.includes(goal));
    if (kept.length > 0) out[kind] = kept;
  }
  return out;
}

/** Folds a day's photos into the ones kept (by kind), each goal once, in the usual order. */
export function mergePhotos(
  kept: Readonly<Record<string, readonly string[]>>,
  day: Readonly<Record<string, readonly string[]>> | undefined,
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [kind, goals] of Object.entries(kept)) out[kind] = [...goals];
  for (const [kind, goals] of Object.entries(day ?? {})) {
    const all = new Set([...(out[kind] ?? []), ...goals]);
    out[kind] = PHOTO_GOALS.filter((goal) => all.has(goal));
  }
  return out;
}
