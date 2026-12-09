import type { Relic } from './relics';

/**
 * The last of the collectibles (ROADMAP L9): two relics in each section, out only once the Great
 * Clock is whole, in the second round. Keyed by their treasure id, `after-<section>-<n>`.
 */
export const AFTER_RELICS: Readonly<Record<string, Relic>> = {
  'after-quad-1': {
    id: 'after-quad-1',
    name: 'The Striking Hammer',
    shape: 'bell',
    material: 'iron',
    description:
      'It fell from the Clock’s bell the day it stopped. Now it rings, it can come home.',
  },
  'after-quad-2': {
    id: 'after-quad-2',
    name: 'The Lawn’s Sundial Gnomon',
    shape: 'compass',
    material: 'brass',
    description: 'For a hundred years it had nothing to check itself against. It agrees now.',
  },
  'after-orchard-1': {
    id: 'after-orchard-1',
    name: 'The Harvest Ledger’s Clasp',
    shape: 'key',
    material: 'silver',
    description: 'Every crop since the founding, written down. The last line is “Clock stopped”.',
  },
  'after-orchard-2': {
    id: 'after-orchard-2',
    name: 'The Cider Press Medal',
    shape: 'watch',
    material: 'gold',
    description: 'First prize, every year, to the only entrant. The orchard is proud of it.',
  },
  'after-foundry-1': {
    id: 'after-foundry-1',
    name: 'The Spare Escape Wheel',
    shape: 'gear',
    material: 'brass',
    description: 'Cast alongside the Clock’s own, in case. Nobody told the Clock about it.',
  },
  'after-foundry-2': {
    id: 'after-foundry-2',
    name: 'The Founder’s Tongs',
    shape: 'key',
    material: 'iron',
    description: 'Still warm, somehow, from the last pour before the fires went out.',
  },
  'after-observatory-1': {
    id: 'after-observatory-1',
    name: 'The Astronomer’s Last Chart',
    shape: 'orrery',
    material: 'silver',
    description: 'Marked with tonight’s stars, in ink a century old. It was right.',
  },
  'after-observatory-2': {
    id: 'after-observatory-2',
    name: 'The Lens Cap',
    shape: 'thimble',
    material: 'brass',
    description: 'Lost the night the telescope was left pointing at the Clock tower. Now found.',
  },
  'after-wilds-1': {
    id: 'after-wilds-1',
    name: 'The Hollow Warden’s Lantern',
    shape: 'lantern',
    material: 'glass',
    description: 'Put down at last. Whatever kept it lit has gone home too.',
  },
  'after-wilds-2': {
    id: 'after-wilds-2',
    name: 'The Gardener’s Seedling',
    shape: 'acorn',
    material: 'wood',
    description: 'The last seed, planted when it was all put right. It has come up.',
  },
  'after-rooftops-1': {
    id: 'after-rooftops-1',
    name: 'The Belfry Bell Rope',
    shape: 'bell',
    material: 'wood',
    description: 'Rung once more, now the Clock tells the hour again. The whole Academy heard.',
  },
  'after-rooftops-2': {
    id: 'after-rooftops-2',
    name: 'The Calm Weathervane',
    shape: 'compass',
    material: 'brass',
    description:
      'It points somewhere quietly at last. The wind has dropped since the Clock came right.',
  },
  'after-icehouse-1': {
    id: 'after-icehouse-1',
    name: 'The Thaw Bell',
    shape: 'bell',
    material: 'silver',
    description: 'Rung once a year when the canal ice broke. With the Clock going, it rings again.',
  },
  'after-icehouse-2': {
    id: 'after-icehouse-2',
    name: 'The Spring Snowdrop',
    shape: 'acorn',
    material: 'porcelain',
    description: 'The first flower through the snow, now the Clock has let it be spring here too.',
  },
};
