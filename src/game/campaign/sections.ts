import { defineLevel } from '../world/level';
import type { LevelDefinition, LevelSpec } from '../world/levelTypes';
import { ORCHARD_DEEP, ORCHARD_PARTS, ORCHARD_ROOTS, SUNKEN_ORCHARD } from './orchard';
import { CLOCKWORK_FOUNDRY, FOUNDRY_FLUE, FOUNDRY_PARTS } from './foundry';
import { FROSTGLASS_OBSERVATORY, OBSERVATORY_PARTS, OBSERVATORY_VAULT } from './observatory';
import { QUAD_ICEHOUSE, QUAD_PARTS, WILD_QUAD } from './quad';
import { AUTUMN_WILDS, WILDS_CRYPT } from './wilds';
import { ICEHOUSE_GROUNDS } from './icehouse';
import { BELL_TOWER_ROOFTOPS } from './rooftops';
import type { Ability } from './upgrades';

/**
 * The story's open grounds, one section at a time. A section is one big field that is played
 * over many days: everything on it stays as the last day left it (see `campaign.ts`). Its
 * Great Clock parts are the story's goal; everything else on it is there to be found.
 */
export interface CampaignSection {
  id: string;
  name: string;
  /** A paragraph for the base camp. */
  brief: string;
  /** The field. Its id is `campaign-<section id>`, and its own day length is a story day. */
  level: LevelSpec;
  /** Ids of the treasures that are Great Clock parts, in the order the Clock lists them. */
  parts: readonly string[];
  /** Parts home, from all sections, before this section can be explored. 0 or absent: open. */
  opensAt?: number;
  /** Parts that cannot be reached without one of the Clock's gifts (a return trip later). */
  needs?: Readonly<Record<string, Ability>>;
  /** Caves reached by the section's way down; their treasure counts as the section's. */
  caves?: readonly LevelDefinition[];
}

export const CAMPAIGN_SECTIONS: readonly CampaignSection[] = [
  {
    id: 'quad',
    name: 'The Wild Quad',
    brief:
      'The quadrangle beyond the east gate has run wild since the Great Clock stopped. Its beasts carried off the twelve parts of the Clock’s movement, and scattered them over the lawn, the hedge garden, the lily pond and the old terraces across the river. Find them, in any order, over as many days as it takes.',
    level: WILD_QUAD,
    parts: QUAD_PARTS,
    caves: [defineLevel(QUAD_ICEHOUSE)],
    // Two parts need one of the Clock's own gifts first: come back for them.
    needs: { 'part-fusee': 'lantern', 'part-bell-housing': 'bridgekit' },
  },
  {
    id: 'orchard',
    name: 'The Sunken Orchard',
    brief:
      'Beyond the Quad’s south wall, an old fruit orchard lies half drowned by the burst cistern. Ten parts of the Clock’s striking train are scattered through the Crate Yard, round Watering Can Island, in the Root Cellar under the great tree, and beside the Mire Lord’s pond. Bring Dewlings: here the water is everywhere.',
    level: SUNKEN_ORCHARD,
    parts: ORCHARD_PARTS,
    opensAt: 6,
    needs: { 'part-going-barrel': 'bridgekit', 'part-centre-arbor': 'lantern' },
    caves: [defineLevel(ORCHARD_ROOTS), defineLevel(ORCHARD_DEEP)],
  },
  {
    id: 'foundry',
    name: 'The Clockwork Foundry',
    brief:
      'Up the hill from the Orchard stands the forge where the Great Clock was cast. Its furnaces still burn and its belts still run, carrying whatever lands on them. Ten parts of the Clock’s case and face lie across the casting floor, the pattern loft above it and the bell tower’s top, where the Galewing roosts. Bring Emberlings: the vents breathe fire everywhere.',
    level: CLOCKWORK_FOUNDRY,
    parts: FOUNDRY_PARTS,
    opensAt: 14,
    caves: [defineLevel(FOUNDRY_FLUE)],
  },
  {
    id: 'observatory',
    name: 'The Frostglass Observatory',
    brief:
      'The glasshouse dome on the hill, where the Clock’s time was set by the stars. Its star machines arc with sparks, its great telescope shows what no one else can see, and under the dome the Academy’s old clockwork Warden, wound wrong, keeps the Clock’s heart. Ten parts, the last of all. Bring Sparklings, and every kind besides.',
    level: FROSTGLASS_OBSERVATORY,
    parts: OBSERVATORY_PARTS,
    opensAt: 22,
    caves: [defineLevel(OBSERVATORY_VAULT)],
  },
  {
    id: 'wilds',
    name: 'The Autumn Wilds',
    brief:
      'Beyond the Academy’s back wall, the old botanic grounds have gone wild. No part of the Clock is out here: only the founders’ lost things, the most tangled ground in the story, and the Bellwether in the deer park. A hedge maze, a ruined chapel with a crypt beneath it, a ridge over a waterfall pool, and a ha-ha you can throw across but never carry over.',
    level: AUTUMN_WILDS,
    parts: [],
    opensAt: 30,
    caves: [defineLevel(WILDS_CRYPT)],
  },
  {
    id: 'icehouse',
    name: 'The Ice House Grounds',
    brief:
      'The Academy’s winter garden lies under snow, as it has since the Clock stopped. No part of the Clock is here either: only lost things, a frozen canal, a skating pond, the old brick ice store on its mound, and the Icebuck on the curling pond. The ice crossings stand every morning and hold only so much weight before they crack. They freeze again overnight.',
    level: ICEHOUSE_GROUNDS,
    parts: [],
    opensAt: 34,
  },
  {
    id: 'rooftops',
    name: 'The Bell Tower Rooftops',
    brief:
      'Up on the Academy’s own roofs: the leads, the long pitched ranges, the belfry where the Galewing roosts over the bells, and the walk behind the great clock face. No part of the Clock up here either, only lost things, gargoyles that are not as still as they look, and the wind. Gusts sweep the roofs in bursts and push whatever stands in them off the edge.',
    level: BELL_TOWER_ROOFTOPS,
    parts: [],
    opensAt: 38,
  },
];

/** Every cave the story's sections lead down to. */
export const STORY_CAVES: readonly LevelDefinition[] = CAMPAIGN_SECTIONS.flatMap(
  (section) => section.caves ?? [],
);

export function sectionById(id: string): CampaignSection | undefined {
  return CAMPAIGN_SECTIONS.find((section) => section.id === id);
}
