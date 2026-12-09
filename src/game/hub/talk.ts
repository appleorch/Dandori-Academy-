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
import { CASTAWAYS, type CastawayId } from '../story/castaways';
import type { ExpansionId } from './expansions';
import { AREA_GATES, areaOpen, type ResidentId } from './layout';

/** Who the residents are, for the dialogue box. */
export const RESIDENT_NAMES: Record<ResidentId, string> = {
  tindle: 'Tindle',
  ashwick: 'Proctor Ashwick',
  sprocket: 'Headmaster Sprocket',
  quill: 'Warden Quill',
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
  lines.push(...noticed(state, who));
  lines.push(STAGE_LINES[who][storyStage(state)]);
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
  if (who === 'quill') {
    lines.push(
      state.rangeBest > 0
        ? `Your best at the throwing range is ${state.rangeBest}. Mine is higher. I will not say by how much.`
        : 'There is a throwing range behind the Kiln, if Sprocket ever builds it. I will be on it.',
    );
    lines.push(
      'The battle boards are pinned up here every morning. I read them first, before the weather. Priorities.',
    );
    lines.push(
      'A squad that stands about is a squad that is losing. Keep every Sproutling busy and the day comes to you.',
    );
  }
  const friend = state.rescued?.[state.rescued.length - 1];
  const news = state.homecoming?.day === state.day ? state.homecoming.found : undefined;
  if (friend && !news?.includes(friend)) lines.push(FRIEND_LINES[who][friend]);
  const way = state.grounds?.ways[state.grounds.ways.length - 1];
  if (way) lines.push(WAY_LINES[who][way]);
  return lines;
}

/** How far the story has come, for remarks that move on with it (K8). */
export type StoryStage = 'start' | 'early' | 'middle' | 'late' | 'whole';

export function storyStage(state: CampaignState): StoryStage {
  const home = allPartsHome(state);
  const total = totalParts();
  if (home >= total) return 'whole';
  if (home === 0) return 'start';
  return home < total / 3 ? 'early' : home < (total * 2) / 3 ? 'middle' : 'late';
}

/** Each resident's mood as the Clock fills (K8). */
const STAGE_LINES: Record<ResidentId, Record<StoryStage, string>> = {
  tindle: {
    start: 'Some mornings I wind it anyway. Nothing happens. It’s the principle.',
    early:
      'The pendulum moved by itself this morning. Only a little. I pretended not to notice, so as not to scare it.',
    middle:
      'Half a Clock, and the whole town sets its tea by it already. Mostly wrong. They don’t mind.',
    late: 'Hardly a gap left in it. I can hear where the last parts go: it hums there, like a missing tooth.',
    whole: 'Ten past, quarter past, twenty past. I never get tired of it. You shouldn’t either.',
  },
  ashwick: {
    start: 'A new crew, a new shore. I’ve seen worse beginnings, Warden. Not many.',
    early: 'The crew stand straighter on the gangplank now. They’ve seen what they can carry.',
    middle: 'They sing on the way home now. Badly. I’ve stopped telling them not to.',
    late: 'The far shores are the hard ones, and you’re out on them. I’d not have said that a season ago.',
    whole: 'The ship still wants sailing, Clock or no Clock. Every shore has something left on it.',
  },
  sprocket: {
    start:
      'A field school with no field, no school and a Clock that won’t go. Lovely! Plenty to build.',
    early:
      'Visitors! Well, one. He was lost. But he said the place looked busy, and I wrote that down.',
    middle:
      'I had the town measured. It’s grown a third since spring. I had it measured again to be sure.',
    late: 'People are asking to move here. I tell them to bring a hammer. Most of them do!',
    whole:
      'A whole Clock and a whole town. I’m having a plaque made. Then another for the first plaque.',
  },
  quill: {
    start: 'Quiet, is it not? It will not stay quiet. Nothing does once a Warden turns up.',
    early: 'You are quicker than when you came. Not quick. Quicker.',
    middle:
      'Half a Clock. I had meant to fix it myself, you know. I find I mind less than I expected.',
    late: 'Nearly there. When it strikes, I want to be standing next to it. So do you. We can share.',
    whole: 'It goes. We did that. Now: a race to the far gate and back. No? Tomorrow, then.',
  },
};

/**
 * What a resident has noticed since yesterday besides the day itself (K8): someone brought
 * home, and a new building, each in their own words.
 */
function noticed(state: CampaignState, who: ResidentId): string[] {
  const back = state.homecoming;
  if (!back || back.day !== state.day) return [];
  const lines: string[] = [];
  for (const id of back.found ?? []) lines.push(FOUND_LINES[who](CASTAWAYS[id].name));
  // Sprocket opens with the building already; the others notice it too.
  const built = back.built?.[0];
  if (built && who !== 'sprocket') {
    const name = BUILDINGS[built.id].name;
    lines.push(
      who === 'tindle'
        ? `There’s a new ${name} by the path. Sprocket walked me round it four times.`
        : `I saw the ${name} from the deck as we came in. The crew cheered it. So did I, quietly.`,
    );
  }
  return lines;
}

const FOUND_LINES: Record<ResidentId, (name: string) => string> = {
  tindle: (name) => `${name}’s home! I’ve set another cup out. The Clock ticked twice, I swear it.`,
  ashwick: (name) => `You brought ${name} back. I’d stopped saying the name aloud. I can again.`,
  sprocket: (name) => `${name}! A room, ${name} needs a room. I have three drawn already.`,
  quill: (name) => `${name}, home. Well done. I mean it. I would have been faster, but I mean it.`,
};

/** A standing remark about the friend most lately brought home. */
const FRIEND_LINES: Record<ResidentId, Record<CastawayId, string>> = {
  tindle: {
    pip: 'Pip asked me how many teeth a cog has. All of them, I said. Pip wrote that down.',
    wick: 'Wick and I argue about weights and pulleys over supper. It’s the best supper I’ve had in years.',
    hob: 'Hob rang the hour on a saucepan this morning. Close enough. The Clock didn’t mind.',
  },
  ashwick: {
    pip: 'Pip counts the crates off the ship with me now. Pip is faster. Don’t tell anyone.',
    wick: 'Wick says the cliff’s easier than a rope ladder. Wick has never seen my knees.',
    hob: 'Hob stands on the dock and listens for the ship’s bell. Hears it before I do.',
  },
  sprocket: {
    pip: 'Pip sorted my drawings by size. Then by colour. I’ve never been so organised!',
    wick: 'Wick knows how everything here was built the first time. I take notes. So many notes.',
    hob: 'Hob wants a bell tower. I said yes before Hob finished asking. Where shall we put it?',
  },
  quill: {
    pip: 'Pip timed me round the plaza. Then timed you. I am not telling you the results.',
    wick: 'Wick says I throw like a lift-cable snapping. I am choosing to take that well.',
    hob: 'Hob rings a bell when I come home first. Hob has not rung it for you yet.',
  },
};

/** A standing remark about the newest way out of the base. */
const WAY_LINES: Record<ResidentId, Record<ExpansionId, string>> = {
  tindle: {
    island:
      'I walk out to the island of an evening and listen to the Clock over the water. Sounds different. Better.',
    hill: 'You can see the Clock’s face from the Hill Garden. I check it from there. And from here. And from there.',
    tower: 'They let me up the tower. The works! From inside! I may never come down.',
  },
  ashwick: {
    island: 'The bridge holds. I tested it myself, with the whole crew on it. Don’t tell Sprocket.',
    hill: 'From up the hill I can see the ship and the field at once. A good lookout. I’ve taken to it.',
    tower: 'From the Crown I can see three shores. Next season, four.',
  },
  sprocket: {
    island:
      'A bridge, Warden! An actual bridge! I’ve been walking across it to see if it’s still there.',
    hill: 'The lift! The lift! I’ve been up and down eleven times. For inspection. Purely inspection.',
    tower: 'Stairs inside the Clock! We can sell tickets. We won’t. But we could.',
  },
  quill: {
    island: 'I swam to the island before the bridge was up. It is shorter by bridge. Not by much.',
    hill: 'The hill is good for sprints. Up the lift, down the steps. Twice before breakfast.',
    tower:
      'I have been up the Crown. You can see the whole field from there, and every mistake on it.',
  },
};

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
  if (who === 'quill') {
    const hauls = form?.hauls ?? 0;
    const idle = form?.idle ?? 0;
    if (idle > 0.4)
      return `Your squad stood about for ${Math.round(idle * 100)} in a hundred of yesterday. I counted. Somebody has to.`;
    return hauls > 0
      ? `${hauls.toFixed(1)} hauls a minute yesterday. Respectable. I manage more. Not many more.`
      : 'Nothing hauled yesterday? Then today you have nothing to lose.';
  }
  if (back.built && back.built.length > 0) {
    const first = BUILDINGS[back.built[0].id].name;
    return `The ${first} went up while you were out! Have you seen it? Go and see it. I’ll wait. No, I won’t, I’ll come with you.`;
  }
  return back.coins > 0
    ? `${back.coins} coins from yesterday’s haul! I’ve stacked them by size. Then by shine. Then by size again.`
    : 'Not a coin yesterday. Never mind! Tomorrow’s haul is always the big one. I read that somewhere.';
}

/**
 * What someone brought home makes of the base as it is now (K8): Pip of the dock, Wick and Hob
 * of the way each knows how to build.
 */
export function personRemark(state: CampaignState, id: CastawayId): string {
  const grounds = state.grounds;
  if (id === 'pip') {
    const spares = grounds?.spares ?? 0;
    return spares > 0
      ? `${spares} spare ${spares === 1 ? 'part' : 'parts'} on the dock, sorted. I sorted them twice to be sure.`
      : 'The dock’s empty. Bring me crates! I’ve nothing to sort and I’m sorting the pebbles.';
  }
  const way = id === 'wick' ? 'hill' : 'tower';
  const built = grounds?.ways.includes(way) ?? false;
  if (id === 'wick')
    return built
      ? 'The lift runs sweeter than it did in my day. Don’t tell the old one I said so.'
      : 'Every morning I look at that cliff and think: there should be a lift there. There was.';
  return built
    ? 'You can hear the bells from the stairs now. I go up and down just to hear them change.'
    : 'Those stairs are still under the plaster. I tap the wall as I go by, to let them know.';
}
