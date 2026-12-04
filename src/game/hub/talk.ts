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
  const said = lastDayLine(state, who);
  if (said) lines.push(said);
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

/**
 * What a resident makes of the day just gone, from the homecoming and the day's form: each has
 * their own concern (Tindle the Clock, Ashwick the crew, Sprocket the money and the building).
 */
export function lastDayLine(state: CampaignState, who: ResidentId): string | null {
  const back = state.homecoming;
  if (!back || back.day !== state.day) return null;
  const form = state.form[state.form.length - 1];
  const lost = form?.lost ?? 0;
  const grown = Object.values(back.sprouts).reduce((sum, n) => sum + n, 0);
  if (who === 'tindle') {
    if (back.parts.length >= 2)
      return `${back.parts.length} parts in one day! I had to sit down. Then I had to get up again, because they don’t fit themselves.`;
    if (back.parts.length === 1)
      return 'A part came home yesterday. I had it in before your boots were off. Listen: it’s already ticking.';
    return back.relics.length > 0
      ? 'No part yesterday, but the vault’s fuller. That counts for something. Not for the Clock, but for something.'
      : 'Nothing for the Clock yesterday. That’s all right. Clocks are patient. I’m less patient, but I manage.';
  }
  if (who === 'ashwick') {
    if (lost >= 5)
      return `We lost ${lost} out there yesterday. I counted them off the ship and I counted them back. Mind the beasts, Warden, and mind the dark.`;
    if (lost > 0)
      return `${lost === 1 ? 'One' : lost} didn’t come back yesterday. It happens. It shouldn’t happen often.`;
    return grown > 0
      ? `Everyone home yesterday, and ${grown} new ones in the Kiln besides. A good day’s sailing.`
      : 'Everyone home yesterday. That’s the first thing I check, and the last.';
  }
  if (back.built && back.built.length > 0) {
    const first = BUILDINGS[back.built[0].id].name;
    return `The ${first} went up while you were out! Have you seen it? Go and see it. I’ll wait. No, I won’t, I’ll come with you.`;
  }
  return back.coins > 0
    ? `${back.coins} coins from yesterday’s haul! I’ve stacked them by size. Then by shine. Then by size again.`
    : 'Not a coin yesterday. Never mind! Tomorrow’s haul is always the big one. I read that somewhere.';
}
