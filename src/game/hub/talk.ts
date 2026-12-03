import {
  allPartsHome,
  baseStanding,
  currentSection,
  sectionCompletion,
  sectionOpen,
  totalParts,
  type CampaignState,
} from '../campaign/campaign';
import { BUILDING_ORDER, BUILDINGS, cannotBuild, holdSlots, levelOf } from '../campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../campaign/sections';
import { nextUpgrade } from '../campaign/upgrades';
import { AREA_GATES, areaOpen, type ResidentId } from './layout';

/** Who the residents are, for the dialogue box. */
export const RESIDENT_NAMES: Record<ResidentId, string> = {
  tindle: 'Tindle',
  ashwick: 'Proctor Ashwick',
  sprocket: 'Headmaster Sprocket',
};

/**
 * What each resident has to say today, in order: the first line is news, the rest are what to
 * do next. Talking again goes on to the next line. Plain words from the story so far.
 */
export function residentLines(state: CampaignState, who: ResidentId): string[] {
  const home = allPartsHome(state);
  const total = totalParts();
  const lines: string[] = [];
  if (who === 'tindle') {
    lines.push(
      home === 0
        ? 'A tower, a face and no insides. It’s like keeping a cuckoo with no cuckoo. Bring me parts, Warden.'
        : home >= total
          ? 'Every part is in. Hear that? Not a single wrong tick. I’m going to sit here a while.'
          : `${home} of ${total}. Each one I fit, it ticks a little more like it remembers how.`,
    );
    const gift = nextUpgrade(home);
    if (gift)
      lines.push(
        'It pays you back, you know. Fill enough of it and it gives you a little something. Clocks are fair like that.',
      );
    const closed = (
      Object.entries(AREA_GATES) as [keyof typeof AREA_GATES, { parts: number }][]
    ).find(([area]) => !areaOpen(state, area));
    if (closed) {
      const [area, gate] = closed;
      lines.push(
        area === 'terrace'
          ? `The Terrace wall came down before my time. Get ${gate.parts} parts home and I’ll find the hands to shift it.`
          : `There’s a kiln under the brambles in Thorn Glen. Green clay. Bring ${gate.parts} parts home and we’ll dig it out.`,
      );
    }
    lines.push(
      'Have you been in the vault lately? Everything you’ve carried home is on a plinth, polished. Somebody should look at it.',
    );
  }
  if (who === 'ashwick') {
    const here = currentSection(state);
    const open = CAMPAIGN_SECTIONS.filter((s) => sectionOpen(state, s));
    const left = open
      .map((s) => ({ s, left: 1 - sectionCompletion(state, s.id) }))
      .sort((a, b) => b.left - a.left)[0];
    lines.push(
      state.day === 0
        ? 'She’s rigged and waiting, Warden. Put your finger on the globe, and we cast off.'
        : `We last tied up at ${here.name}. The globe will tell you what each shore is still keeping from us.`,
    );
    if (left && left.left > 0.01) {
      lines.push(
        `${left.s.name} is hiding the most. I’d guess ${Math.round(left.left * 100)} parts in a hundred still out.`,
      );
    }
    lines.push(
      `The hold takes ${holdSlots(state.buildings)} ${holdSlots(state.buildings) === 1 ? 'supply' : 'supplies'} a day, no more, or she rides low. Buy at the Trading Post and pack at the globe.`,
    );
    const locked = CAMPAIGN_SECTIONS.find((s) => !sectionOpen(state, s));
    if (locked)
      lines.push(
        `No chart for ${locked.name} yet. Get ${locked.opensAt ?? 0} parts home and I’ll find the way.`,
      );
  }
  if (who === 'sprocket') {
    const standing = baseStanding(state);
    const affordable = BUILDING_ORDER.filter((id) => cannotBuild(standing, id) === null);
    const sites = Object.keys(state.sites);
    lines.push(
      sites.length > 0
        ? `Hammers on ${sites.length === 1 ? 'one site' : `${sites.length} sites`}! Off you go. It will all be standing when you’re back, I promise. Mostly promise.`
        : state.money > 0
          ? `${state.money} coins, sitting in a box, doing nothing! Coins want to be bricks, Warden. Let them!`
          : 'Empty strongbox. Not to worry! Everything you carry home is worth something to somebody.',
    );
    if (affordable.length > 0) {
      const cheapest = [...affordable].sort(
        (a, b) =>
          BUILDINGS[a].levels[levelOf(state.buildings, a)].cost -
          BUILDINGS[b].levels[levelOf(state.buildings, b)].cost,
      )[0];
      lines.push(
        `The ${BUILDINGS[cheapest].name}! ${BUILDINGS[cheapest].levels[levelOf(state.buildings, cheapest)].cost} coins. You can afford it today. I’ve already drawn it. Twice.`,
      );
    }
    if (levelOf(state.buildings, 'tradingPost') === 0) {
      lines.push(
        'We have no shop! No shop, Warden! A Trading Post is cheap as buildings go, and I would very much like a hat.',
      );
    }
    lines.push(
      'Don’t build for the look of it. Well, a little for the look of it. But mostly for the field.',
    );
  }
  return lines;
}
