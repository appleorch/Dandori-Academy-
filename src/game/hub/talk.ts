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
        ? 'The Clock’s tower is up, and not much else! Bring me parts, Warden, and I’ll fit every one.'
        : home >= total
          ? 'Every part is in. Listen to it tick! I could listen all day. I might.'
          : `${home} parts of ${total} in the Clock. Every one makes the old thing a little more itself.`,
    );
    const gift = nextUpgrade(home);
    if (gift)
      lines.push(
        'The Clock gives something back now and then, when enough of it is whole. More parts, more gifts.',
      );
    const closed = (
      Object.entries(AREA_GATES) as [keyof typeof AREA_GATES, { parts: number }][]
    ).find(([area]) => !areaOpen(state, area));
    if (closed) {
      const [area, gate] = closed;
      lines.push(
        area === 'terrace'
          ? `The old wall up to the Hall Terrace fell in years ago. With ${gate.parts} parts home we’ll have the hands to clear it.`
          : `Thorn Glen is all bramble. Once ${gate.parts} parts are home, the Thornlings’ old kiln can be dug out.`,
      );
    }
    lines.push(
      'The vault’s by the Clock: everything you have found is kept on show in there. Go and look!',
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
        ? 'The ship is ready at the pier, Warden. The globe on deck shows where we can go. Choose, and we sail.'
        : `We last put in at ${here.name}. The globe on deck shows how much of each place is still out there.`,
    );
    if (left && left.left > 0.01) {
      lines.push(
        `Most is still to find in ${left.s.name}: about ${Math.round(left.left * 100)} parts in a hundred.`,
      );
    }
    lines.push(
      `The ship’s hold takes ${holdSlots(state.buildings)} ${holdSlots(state.buildings) === 1 ? 'supply' : 'supplies'} a day. The Trading Post sells them; pack them at the globe.`,
    );
    const locked = CAMPAIGN_SECTIONS.find((s) => !sectionOpen(state, s));
    if (locked)
      lines.push(`${locked.name} is out of reach until ${locked.opensAt ?? 0} parts are home.`);
  }
  if (who === 'sprocket') {
    const standing = baseStanding(state);
    const affordable = BUILDING_ORDER.filter((id) => cannotBuild(standing, id) === null);
    const sites = Object.keys(state.sites);
    lines.push(
      sites.length > 0
        ? `The builders are at work on ${sites.length === 1 ? 'one site' : `${sites.length} sites`}. It will all be up by the time you are home tomorrow.`
        : state.money > 0
          ? `${state.money} coins in the strongbox. Money does nothing in a box, Warden. Build!`
          : 'Coins come from what you bring home. Every find has its worth.',
    );
    if (affordable.length > 0) {
      const cheapest = [...affordable].sort(
        (a, b) =>
          BUILDINGS[a].levels[levelOf(state.buildings, a)].cost -
          BUILDINGS[b].levels[levelOf(state.buildings, b)].cost,
      )[0];
      lines.push(
        `You could put up the ${BUILDINGS[cheapest].name} today, for ${BUILDINGS[cheapest].levels[levelOf(state.buildings, cheapest)].cost} coins. Walk up to its plot.`,
      );
    }
    if (levelOf(state.buildings, 'tradingPost') === 0) {
      lines.push(
        'A Trading Post would sell sprays and supplies for the day. It is cheap, as buildings go.',
      );
    }
    lines.push('Sprawl is no plan, Warden. Every building here earns its keep out in the field.');
  }
  return lines;
}
