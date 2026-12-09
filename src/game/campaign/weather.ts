import type { LevelSpec } from '../world/levelTypes';
import { harderWeather } from './afterClock';

/**
 * The day's weather (ROADMAP D3), told at the start of the day and part of the plan:
 *
 * - **Rain** raises the water: the shallows become deeps, so a ford may be a Dewling's alone
 *   today, and the drips fall faster.
 * - **Wind** fans the vents: they flare more often.
 * - **Frost** at dawn freezes the ponds over, too thin to walk and too hard to swim, until it
 *   thaws at midday.
 * - **Mist** hangs low over the ground; it changes nothing but the look of the day.
 *
 * Each section has its own sky. The first day out is always clear, and a day's weather is
 * fixed by its section and number, so it can be forecast the evening before.
 */

export type WeatherKind = 'clear' | 'rain' | 'wind' | 'frost' | 'mist';

/** Each section's skies, drawn from evenly. */
const SKIES: Readonly<Record<string, readonly WeatherKind[]>> = {
  quad: ['clear', 'clear', 'rain', 'mist'],
  orchard: ['clear', 'rain', 'rain', 'mist'],
  foundry: ['clear', 'clear', 'wind', 'wind'],
  observatory: ['clear', 'frost', 'frost', 'mist'],
  wilds: ['clear', 'rain', 'wind', 'mist'],
  icehouse: ['clear', 'frost', 'frost', 'mist'],
  rooftops: ['clear', 'wind', 'wind', 'mist'],
};

/** How much deeper rain makes every lake (where it is already wet). */
export const RAIN_RISE = 0.45;
/** Seconds into the day when the frost thaws. */
export const THAW_AT = 150;

/**
 * The weather on a day of the story (counting from 1) in a section. After the Clock (L9, `after`)
 * a clear or misty sky turns to the section's rough weather.
 */
export function weatherFor(section: string, day: number, after = false): WeatherKind {
  if (day <= 1) return 'clear';
  const skies = SKIES[section] ?? SKIES.quad;
  // A small integer hash of the section and the day, so neighbouring days differ.
  let h = day * 2654435761;
  for (let i = 0; i < section.length; i++) h = Math.imul(h ^ section.charCodeAt(i), 16777619);
  const weather = skies[(h >>> 0) % skies.length];
  return after ? harderWeather(weather, skies, day) : weather;
}

/** The day's field under its weather. */
export function withWeather<T extends LevelSpec>(spec: T, weather: WeatherKind): T {
  switch (weather) {
    case 'rain':
      return {
        ...spec,
        weather,
        waterRise: RAIN_RISE,
        drips: spec.drips?.map((drip) => ({ ...drip, period: Math.max(2, drip.period * 0.7) })),
      };
    case 'wind':
      return {
        ...spec,
        weather,
        vents: spec.vents?.map((vent) => ({ ...vent, period: Math.max(2, vent.period - 1) })),
        // On the rooftops the gusts come round sooner too.
        gusts: spec.gusts?.map((gust) => ({ ...gust, period: Math.max(5, gust.period - 2) })),
      };
    case 'frost':
      return { ...spec, weather, thawAt: (spec.lakes ?? []).length > 0 ? THAW_AT : undefined };
    default:
      return { ...spec, weather };
  }
}
