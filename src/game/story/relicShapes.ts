import type { Relic, RelicShape } from './relics';

/**
 * The shape each relic is modelled as, where the twelve it was written with do not fit: a
 * whistle as a whistle, a coin as a coin. relics.ts gives every relic one of the twelve (they
 * have built-in models for low graphics); the rest are modelled only in relic-parts.glb
 * (art/scripts/relics.py), and low graphics draws the nearest of the twelve instead.
 */
export type ModelShape =
  | RelicShape
  | 'ball'
  | 'coin'
  | 'heart'
  | 'lens'
  | 'spectacles'
  | 'tag'
  | 'pin'
  | 'scroll'
  | 'sextant'
  | 'pendulum'
  | 'dial'
  | 'globe'
  | 'pebble'
  | 'shears'
  | 'trowel'
  | 'whistle'
  | 'quill'
  | 'inkwell'
  | 'teapot'
  | 'tin'
  | 'boat'
  | 'spring'
  | 'candle'
  | 'fork'
  | 'hand'
  | 'ring'
  | 'crown'
  | 'spool'
  | 'book'
  | 'star'
  | 'horn'
  | 'hammer'
  | 'weight'
  | 'wheel'
  | 'vane';

/** For each modelled-only shape, the built-in one drawn in its place without the models. */
export const BASE_SHAPE: Record<Exclude<ModelShape, RelicShape>, RelicShape> = {
  ball: 'acorn',
  coin: 'watch',
  heart: 'acorn',
  lens: 'compass',
  spectacles: 'compass',
  tag: 'key',
  pin: 'key',
  scroll: 'key',
  sextant: 'compass',
  pendulum: 'key',
  dial: 'watch',
  globe: 'crystal',
  pebble: 'crystal',
  shears: 'key',
  trowel: 'key',
  whistle: 'musicbox',
  quill: 'key',
  inkwell: 'teacup',
  teapot: 'teacup',
  tin: 'teacup',
  boat: 'teacup',
  spring: 'gear',
  candle: 'lantern',
  fork: 'key',
  hand: 'key',
  ring: 'thimble',
  crown: 'thimble',
  spool: 'thimble',
  book: 'musicbox',
  star: 'crystal',
  horn: 'bell',
  hammer: 'bell',
  weight: 'bell',
  wheel: 'gear',
  vane: 'compass',
};

const MODELLED_AS: Readonly<Record<string, ModelShape>> = {
  'bellwether-clapper': 'hammer',
  'galewing-scale': 'quill',
  'golden-gear': 'spring',
  'gravelmaw-molar': 'pebble',
  'grounds-antler': 'horn',
  'grounds-anvil-horn': 'horn',
  'grounds-astrolabe-pin': 'pin',
  'grounds-ball-of-twine': 'spool',
  'grounds-bell-clapper': 'hammer',
  'grounds-bellows-nozzle': 'whistle',
  'grounds-bench-plaque': 'tag',
  'grounds-bonfire-tongs': 'shears',
  'grounds-botanist-lens': 'lens',
  'grounds-bowls-jack': 'ball',
  'grounds-candle-snuffer': 'candle',
  'grounds-cart-wheel': 'wheel',
  'grounds-casting-ladle': 'trowel',
  'grounds-cider-tap': 'whistle',
  'grounds-climbing-rope': 'ring',
  'grounds-coal-scuttle': 'ring',
  'grounds-comet-glass': 'star',
  'grounds-conker': 'ball',
  'grounds-crate-stencil': 'tag',
  'grounds-croquet-ball': 'ball',
  'grounds-crypt-ring': 'ring',
  'grounds-espalier-wire': 'ring',
  'grounds-fern-press': 'book',
  'grounds-firebrick': 'pebble',
  'grounds-flue-damper': 'coin',
  'grounds-founder-seal': 'coin',
  'grounds-frost-lens': 'lens',
  'grounds-fruit-scale': 'weight',
  'grounds-garden-label': 'tag',
  'grounds-glass-cloche': 'globe',
  'grounds-goggles': 'spectacles',
  'grounds-groundsman-whistle': 'whistle',
  'grounds-haha-stone': 'pebble',
  'grounds-hedge-clipper': 'shears',
  'grounds-hedge-shears': 'shears',
  'grounds-heron-feather': 'quill',
  'grounds-honey-dipper': 'trowel',
  'grounds-hunting-horn': 'whistle',
  'grounds-hymn-board': 'tag',
  'grounds-ice-pick': 'trowel',
  'grounds-ice-skate': 'hand',
  'grounds-jam-jar': 'tin',
  'grounds-lamp-wick': 'candle',
  'grounds-leaf-press': 'heart',
  'grounds-medlar': 'ball',
  'grounds-meteor': 'star',
  'grounds-mill-token': 'coin',
  'grounds-moon-map': 'scroll',
  'grounds-night-log': 'book',
  'grounds-oak-gall': 'ball',
  'grounds-planet-bead': 'ball',
  'grounds-pond-boat': 'boat',
  'grounds-press-screw': 'spring',
  'grounds-rake-tine': 'trowel',
  'grounds-reed-pipe': 'whistle',
  'grounds-reliquary': 'book',
  'grounds-ridge-flag': 'pin',
  'grounds-rivet-tin': 'tin',
  'grounds-rowlock': 'wheel',
  'grounds-seed-catalogue': 'book',
  'grounds-seed-tin': 'tin',
  'grounds-sextant': 'sextant',
  'grounds-shift-tally': 'tag',
  'grounds-snow-globe': 'globe',
  'grounds-star-chart': 'scroll',
  'grounds-sundial-gnomon': 'vane',
  'grounds-terrace-urn': 'tin',
  'grounds-thermometer': 'dial',
  'grounds-trowel': 'trowel',
  'grounds-tuning-fork': 'fork',
  'grounds-waterfall-pebble': 'pebble',
  'grounds-weather-vane': 'vane',
  'grounds-well-bucket': 'ring',
  'grounds-willow-whistle': 'whistle',
  'grounds-zodiac-coin': 'coin',
  'lanternroot-wick': 'candle',
  'mirelord-crown': 'crown',
  'part-balance-wheel': 'wheel',
  'part-chapter-ring': 'dial',
  'part-chime-hammer': 'hammer',
  'part-click-spring': 'spring',
  'part-crutch': 'fork',
  'part-dial-plate': 'dial',
  'part-fusee': 'spring',
  'part-going-barrel': 'spool',
  'part-great-dial': 'dial',
  'part-heart-of-the-clock': 'heart',
  'part-hour-hand': 'hand',
  'part-mainspring': 'spring',
  'part-minute-hand': 'hand',
  'part-moon-dial': 'dial',
  'part-pallet-fork': 'fork',
  'part-pendulum': 'pendulum',
  'part-pendulum-rod': 'pendulum',
  'part-regulator': 'pendulum',
  'part-star-hand': 'hand',
  'part-sun-hand': 'hand',
  'part-suspension-spring': 'spring',
  'part-weights': 'weight',
  'secret-observatory': 'star',
  'secret-orchard': 'ball',
  'secret-quad': 'spectacles',
  'set-crystal-2': 'pebble',
  'set-crystal-4': 'heart',
  'set-crystal-6': 'pebble',
  'set-crystal-7': 'pebble',
  'set-desk-1': 'inkwell',
  'set-desk-2': 'inkwell',
  'set-desk-3': 'coin',
  'set-desk-4': 'hand',
  'set-desk-5': 'weight',
  'set-desk-7': 'quill',
  'set-desk-8': 'book',
  'set-garden-1': 'trowel',
  'set-garden-2': 'trowel',
  'set-garden-5': 'spool',
  'set-garden-6': 'tag',
  'set-garden-7': 'trowel',
  'set-garden-8': 'ring',
  'set-lamps-1': 'shears',
  'set-lamps-3': 'candle',
  'set-lamps-4': 'tin',
  'set-lamps-5': 'ring',
  'set-lamps-6': 'globe',
  'set-lamps-7': 'coin',
  'set-lamps-8': 'lens',
  'set-music-1': 'fork',
  'set-music-2': 'weight',
  'set-music-4': 'whistle',
  'set-music-5': 'whistle',
  'set-music-6': 'hammer',
  'set-music-7': 'whistle',
  'set-music-8': 'hand',
  'set-orrery-1': 'ball',
  'set-orrery-2': 'hand',
  'set-orrery-4': 'pin',
  'set-orrery-6': 'wheel',
  'set-orrery-7': 'dial',
  'set-tea-1': 'teapot',
  'set-tea-3': 'teapot',
  'set-tea-4': 'shears',
  'set-tea-6': 'teapot',
  'set-tea-7': 'trowel',
  'set-voyage-2': 'pin',
  'set-voyage-3': 'lens',
  'set-voyage-4': 'sextant',
  'set-voyage-5': 'dial',
  'set-voyage-6': 'tag',
  'set-voyage-7': 'pin',
  'set-voyage-8': 'coin',
  'snuffer-candle': 'candle',
};

/** The shape a relic is drawn as. */
export const shapeOf = (relic: Relic): ModelShape => MODELLED_AS[relic.id] ?? relic.shape;

/** Every shape there is, for the shipped-models test. */
export const MODEL_SHAPES: readonly ModelShape[] = [
  ...new Set<ModelShape>([
    'watch',
    'acorn',
    'teacup',
    'gear',
    'bell',
    'key',
    'musicbox',
    'orrery',
    'lantern',
    'crystal',
    'compass',
    'thimble',
    ...(Object.keys(BASE_SHAPE) as ModelShape[]),
  ]),
];
