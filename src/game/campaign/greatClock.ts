import { CAMPAIGN_SECTIONS } from './sections';

/**
 * The Great Clock, standing beside the Kiln on every section of the story: a clock tower with a
 * place for each of the story's parts. A part not yet home is a faint outline in its place; once
 * home it is there in brass, and its wheels turn. Every part has a place of its own, and no two
 * share one (greatClock.test.ts checks it). Plain data, so the rules never depend on the art.
 */

export type ClockShape =
  | 'gear'
  | 'wheel'
  | 'disc'
  | 'ring'
  | 'hand'
  | 'bar'
  | 'cone'
  | 'spring'
  | 'arch'
  | 'fan'
  | 'star'
  | 'gem'
  | 'key'
  | 'weights'
  | 'cam';

export interface ClockSlot {
  shape: ClockShape;
  /** Where on the Clock, in its own units: x across the front, y up, z out of the front. */
  x: number;
  y: number;
  z: number;
  /** Radius, length or width, by shape. */
  size: number;
  /** Turned about the facing axis, in radians. */
  angle?: number;
  colour?: string;
}

/** Seconds a part takes to fly up into its place on the Clock, at the home base. */
export const PART_FLIGHT = 1.3;
/**
 * Seconds between one part setting off and the next, when a day brings several home: they fly
 * together, a little apart (J4), so a big day is no longer a long wait.
 */
export const PART_STAGGER = 0.3;

const BRASS = '#d9aa4c';
const STEEL = '#b8c2cc';
const CREAM = '#f4ead2';
const DARK = '#3a2c1e';

/** Every part's place on the Clock, by treasure id. */
export const CLOCK_SLOTS: Readonly<Record<string, ClockSlot>> = {
  // The face, high on the front.
  'part-dial-plate': { shape: 'disc', x: 0, y: 5.6, z: 1.22, size: 1.5, colour: DARK },
  'part-great-dial': { shape: 'disc', x: 0, y: 5.6, z: 1.25, size: 1.25, colour: CREAM },
  'part-chapter-ring': { shape: 'ring', x: 0, y: 5.6, z: 1.28, size: 1.36, colour: DARK },
  'part-bezel': { shape: 'ring', x: 0, y: 5.6, z: 1.3, size: 1.6 },
  'part-moon-dial': { shape: 'disc', x: 0, y: 6.3, z: 1.29, size: 0.32, colour: '#3c5aa8' },
  'part-hour-hand': { shape: 'hand', x: 0, y: 5.6, z: 1.34, size: 0.75, angle: 2.1, colour: DARK },
  'part-minute-hand': {
    shape: 'hand',
    x: 0,
    y: 5.6,
    z: 1.36,
    size: 1.1,
    angle: -0.4,
    colour: DARK,
  },
  'part-sun-hand': {
    shape: 'hand',
    x: 0,
    y: 5.6,
    z: 1.38,
    size: 0.95,
    angle: 4.0,
    colour: '#e8b030',
  },
  'part-star-hand': { shape: 'hand', x: 0, y: 5.6, z: 1.4, size: 1.2, angle: 5.2, colour: STEEL },
  'part-centre-arbor': { shape: 'disc', x: 0, y: 5.6, z: 1.42, size: 0.16, colour: STEEL },
  'part-hand-nut': { shape: 'disc', x: 0, y: 5.6, z: 1.45, size: 0.09 },
  'part-moon-wheel': { shape: 'gear', x: -1.35, y: 6.95, z: 1.25, size: 0.3 },
  'part-equation-cam': { shape: 'cam', x: 1.35, y: 6.95, z: 1.25, size: 0.3, colour: STEEL },
  'part-winding-key': { shape: 'key', x: -1.55, y: 4.6, z: 1.25, size: 0.45 },
  // The works, behind a window low on the front: wheels left and right, the pendulum between.
  'part-mainspring': { shape: 'spring', x: -0.95, y: 3.75, z: 1.15, size: 0.34, colour: STEEL },
  'part-going-barrel': { shape: 'disc', x: -0.95, y: 3.0, z: 1.12, size: 0.34 },
  'part-fusee': { shape: 'cone', x: -0.5, y: 3.35, z: 1.15, size: 0.22 },
  'part-click-spring': { shape: 'spring', x: -0.95, y: 2.35, z: 1.15, size: 0.18, colour: STEEL },
  'part-motion-work': { shape: 'gear', x: -0.95, y: 1.8, z: 1.15, size: 0.26 },
  'part-crown-wheel': { shape: 'gear', x: 0.95, y: 3.85, z: 1.15, size: 0.3 },
  'part-third-wheel': { shape: 'gear', x: 0.95, y: 3.2, z: 1.15, size: 0.3, colour: '#c99640' },
  'part-pinion': { shape: 'gear', x: 0.58, y: 3.55, z: 1.18, size: 0.13, colour: STEEL },
  'part-balance-wheel': { shape: 'wheel', x: 0.95, y: 2.5, z: 1.15, size: 0.3 },
  'part-escapement': {
    shape: 'bar',
    x: 0.55,
    y: 2.95,
    z: 1.18,
    size: 0.42,
    angle: 0.6,
    colour: STEEL,
  },
  'part-pallet-fork': {
    shape: 'bar',
    x: 0.55,
    y: 2.2,
    z: 1.18,
    size: 0.32,
    angle: -0.5,
    colour: STEEL,
  },
  'part-hour-wheel': { shape: 'gear', x: 0.95, y: 1.8, z: 1.15, size: 0.25 },
  'part-cannon-pinion': { shape: 'gear', x: 0.5, y: 1.65, z: 1.18, size: 0.12, colour: STEEL },
  'part-rack-hook': {
    shape: 'bar',
    x: 0.45,
    y: 4.05,
    z: 1.18,
    size: 0.36,
    angle: 0.3,
    colour: STEEL,
  },
  'part-cock-bridge': { shape: 'bar', x: 0, y: 4.18, z: 1.12, size: 0.8 },
  'part-suspension-spring': { shape: 'spring', x: 0, y: 4.02, z: 1.16, size: 0.1, colour: STEEL },
  'part-crutch': {
    shape: 'bar',
    x: 0,
    y: 3.75,
    z: 1.14,
    size: 0.3,
    angle: Math.PI / 2,
    colour: STEEL,
  },
  'part-pendulum-rod': {
    shape: 'bar',
    x: 0,
    y: 2.9,
    z: 1.1,
    size: 1.9,
    angle: Math.PI / 2,
    colour: STEEL,
  },
  'part-regulator': { shape: 'disc', x: 0, y: 2.45, z: 1.14, size: 0.14, colour: STEEL },
  'part-pendulum': { shape: 'disc', x: 0, y: 1.8, z: 1.12, size: 0.32 },
  // The belfry on top.
  'part-bell-housing': { shape: 'arch', x: 0, y: 7.55, z: 0, size: 0.9 },
  'part-chime-hammer': {
    shape: 'bar',
    x: 0.62,
    y: 7.9,
    z: 0.2,
    size: 0.5,
    angle: 1.0,
    colour: STEEL,
  },
  'part-strike-train': { shape: 'gear', x: -0.95, y: 7.65, z: 0.9, size: 0.32 },
  'part-fly-fan': { shape: 'fan', x: 0.95, y: 7.65, z: 0.9, size: 0.32, colour: STEEL },
  'part-heart-of-the-clock': { shape: 'gem', x: 0, y: 8.1, z: 0.2, size: 0.32, colour: '#ffcf6a' },
  'part-star-wheel': { shape: 'star', x: 0, y: 9.15, z: 0, size: 0.42 },
  // The base.
  'part-seatboard': { shape: 'bar', x: 0, y: 1.42, z: 1.05, size: 3.0, colour: '#7a5232' },
  'part-weights': { shape: 'weights', x: 0, y: 0.75, z: 1.4, size: 0.9, colour: '#5a5a62' },
};

/** The colour of a part in brass, unless its place says otherwise. */
export function slotColour(slot: ClockSlot): string {
  return slot.colour ?? BRASS;
}

/** Every part in the story, in the order the sections give them. */
export function storyPartIds(): string[] {
  return CAMPAIGN_SECTIONS.flatMap((section) => section.parts);
}
