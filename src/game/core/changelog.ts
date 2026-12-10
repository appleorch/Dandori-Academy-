/**
 * Versions are major.minor.patch (see "Versioning" in CHANGELOG.md):
 * - major: the game's core play changes, so old habits, boards or saves do not carry over;
 * - minor: something new to play, see or use;
 * - patch: fixes, tuning, re-measured paces, speed and polish, with nothing new to learn.
 */
export interface Release {
  version: string;
  /** The number this release went out under, before the renumbering in 3.46.2. */
  was?: string;
  /** Release date, YYYY-MM-DD. */
  date: string;
  changes: readonly string[];
}

/** What each major version is about, for CHANGELOG.md. */
export const ERAS: Readonly<Record<number, { name: string; about: string }>> = {
  0: {
    name: 'The lessons',
    about:
      'The first playable game: thirty lessons played in order, then the first challenges, Hard mode, the leaderboard and touch controls.',
  },
  1: {
    name: 'The open story',
    about:
      'The story becomes an open expedition across the Academy grounds, with the lessons kept as Time Attack, alongside challenges, battles, co-op, the Great Clock and the home base.',
  },
  2: {
    name: 'New ground',
    about:
      'Ground and water with real depth, as rules: every section rebuilt on it, new beasts, weather, and the home base made a place to live in.',
  },
  3: {
    name: 'The whole-game review',
    about:
      'A review of the whole game: fewer menus and modes, a calm HUD, the story told while you play, puzzle caves, two new sections and challenge maps on the new kit.',
  },
};

/**
 * A change's main point, for the pop-up on the version number (J1): its first sentence,
 * without the roadmap's tag in brackets.
 */
export function mainPoint(change: string): string {
  const sentences = change.split(/(?<=[.!?])\s/);
  // A short opening ("Changed your mind?") runs on into the sentence that answers it.
  const first =
    sentences[0].length < 40 && sentences.length > 1
      ? `${sentences[0]} ${sentences[1]}`
      : sentences[0];
  return first.replace(/\s*\([A-L]\d+[a-z]?\)/g, '').trim();
}

/** The longest a release's headline runs in the version pop-up's history. */
const HEADLINE_MAX = 110;

/**
 * A release's headline for the version pop-up's history: its first change's main point,
 * cut back to its opening clause when that runs long.
 */
export function headline(release: Release): string {
  const point = mainPoint(release.changes[0]);
  if (point.length <= HEADLINE_MAX) return point;
  const stop = point.slice(8).search(/[:;.] /);
  if (stop >= 0 && stop + 8 <= HEADLINE_MAX) return `${point.slice(0, stop + 8)}.`;
  const comma = point.lastIndexOf(', ', HEADLINE_MAX);
  if (comma > 12) return `${point.slice(0, comma)}.`;
  return `${point.slice(0, point.lastIndexOf(' ', HEADLINE_MAX - 1))}…`;
}

/** One major version in the version pop-up's history. */
export interface Era {
  major: number;
  name: string;
  about: string;
  /** Date of its first and of its latest release, YYYY-MM-DD. */
  from: string;
  to: string;
  /** How many releases it had, patches included. */
  count: number;
  /** Its major and minor releases, newest first: patches are left out of the summary. */
  releases: readonly Release[];
}

/** Every major version, newest first, with its major and minor releases (J1). */
export function eras(changelog: readonly Release[] = CHANGELOG): Era[] {
  const out: Era[] = [];
  for (const r of changelog) {
    const [major, , patch] = r.version.split('.').map(Number);
    let era = out[out.length - 1];
    if (era?.major !== major) {
      era = { major, ...ERAS[major], from: r.date, to: r.date, count: 0, releases: [] };
      out.push(era);
    }
    era.from = r.date;
    era.count++;
    if (patch === 0) (era.releases as Release[]).push(r);
  }
  return out;
}

/** Every release, newest first. The first entry is the running version. */
export const CHANGELOG: readonly Release[] = [
  {
    version: '3.47.0',
    date: '2026-12-10',
    changes: [
      'The whole history is in the game (J1): tap the version number on the title screen or the main menu, and below what is new in this version is every version so far, one fold per major version, each with what it was about and a line for every release that brought something new.',
    ],
  },
  {
    version: '3.46.2',
    date: '2026-12-10',
    changes: [
      'Version numbers mean something now: a major number for a change to how the game is played at its core, a minor one for something new, and a patch for fixes and tuning. Every release so far has been renumbered that way (this one would have been 0.145.0), and the whole history is written out in CHANGELOG.md, grouped by major version.',
    ],
  },
  {
    version: '3.46.1',
    was: '0.144.0',
    date: '2026-12-09',
    changes: [
      'The test player learned to plan (C8): it can now start the long hauls first, weighing each haul’s way home against the walk to it, so every crew comes home at about the same time, as a strong player schedules a day. Two planning styles join the eight it already had.',
      'Fifteen fields beat their old times and are re-paced to match: Over the Wall 55 seconds, Long Haul 216, The Span 379, Graduation Day 506 and Crystal Conservatory 377; on the Hunt, The Clockworks 88, Drip Grotto 85, Night Market 119, The Sap Works 130, Herd and Harvest 126, Bailey and Keep 239, Clock Face 248 and The Spiral 300; on the Escort, Hob’s Errand 75 and Pip’s Gathering 120. Medal times on those fields move with them, and board runs on them from before no longer verify.',
    ],
  },
  {
    version: '3.46.0',
    was: '0.143.0',
    date: '2026-12-09',
    changes: [
      'More challenge maps on the new kit (J1a): Wasp Grove hangs two of its nests over rock shelves, with a drop to get a crew out of the swarm’s way; Mound Meadow’s Bogspitter watches from a rise at the far end; Beast Country has a high pasture behind its south wall where the best carcass grazes; The Old Mine’s quarry has two benches to climb, a shard on each; The Sap Works keeps two Sapdrops up in lofts with a drop towards the Kiln; The Crossroads’ relic waits on a dais, down the ramp the long way or off the drop towards the crossing; and Mound Field has an old barrow with a buried shard on top.',
      'Re-measured: Wasp Grove now asks for at most 1 loss, Mound Meadow 30 at sunset, Beast Country 37, The Sap Works 143 seconds and Mound Field 145. Board runs on the seven from before no longer verify.',
    ],
  },
  {
    version: '3.45.0',
    was: '0.142.0',
    date: '2026-12-09',
    changes: [
      'Challenge maps on the new kit, a first pass (J1a): raised ground where it serves the challenge. On the Sleeping Giants each giant sleeps up on a knoll, with a drop on the Kiln’s side to come down on it all at once; Bridge Watch’s far bank is a bluff, the Spitters watching from its lip; Orchard Ring’s outer beasts graze on corner mounds with a drop for bringing the carcass down; Herd and Harvest’s Spitter keeps a mound; and on Two Paths the beasts arrive on a high bank above the south road and come down at two drops.',
      'Those five fields are re-measured: Sleeping Giants and Bridge Watch now ask for at most 4 and 5 losses, Orchard Ring 36 at sunset, Herd and Harvest 165 seconds and Two Paths 101. Board runs on them from before no longer verify.',
    ],
  },
  {
    version: '3.44.0',
    was: '0.141.0',
    date: '2026-12-09',
    changes: [
      'Warden Quill comes to live at the base (F1) once the Foundry is open: lean, in a blue Warden’s coat and a long red scarf, with a quill in the hat. Quill strides up and back by the notice board tossing a pebble, stops to read the battle boards, and has plenty to say about your pace, your idle squad and the throwing range.',
      'The residents walk their own ways now: Ashwick his measured beat, Tindle hopping round the Clock’s doorstep, Sprocket a waddle along his, Quill quick strides. Each says hello aloud in their own voice as you come up.',
    ],
  },
  {
    version: '3.43.0',
    was: '0.140.0',
    date: '2026-12-09',
    changes: [
      'The Escort’s second form (J1a): three new Escort fields with a guest instead of a relic. Wick sounds the millstream, Pip gathers under the hedges, and Hob takes a new bell-rope through three walled yards to the tower. Go to them and they set off; they walk while you keep close, stop where they have work to do, and hide from any beast that comes near.',
      'Beasts come for a guest before anyone else, and more arrive as they go, so the way cannot be cleared ahead. A guest has six hearts; out of them, the day is lost. Scored like any Escort: by how far they came, and the time left once they are there.',
    ],
  },
  {
    version: '3.42.0',
    was: '0.139.0',
    date: '2026-12-09',
    changes: [
      'Expeditions get a choice of route (J1a): some floors fork, with a second stair down to a cave of its own. The Catacombs’ Ossuary has a side stair to the Charnel Niche, and Glowcap Grotto’s Fungus Caves a root-hole to the Spore Cellar. Whichever stair the Warden stands by is the one taken, and the squad comes back up the way it went.',
      'Supplies carried between floors (J1a): seed pods and Sapdrops left lying by a stair go down with the squad, and a seed pod brought down grows Sproutlings at the floor’s Kiln, the one way to add to a squad below. Runs on the Catacombs and Glowcap Grotto from before this change no longer verify, their fields having changed.',
    ],
  },
  {
    version: '3.41.0',
    was: '0.138.0',
    date: '2026-12-09',
    changes: [
      'A seventh section, the Bell Tower Rooftops (C6), opens once thirty-eight parts are home: the Academy’s own roofs, the story’s most vertical ground. The leads by the Kiln, two long pitched ranges, the belfry and its tower top, the walk behind the great clock face, a crystal-glazed skylight and a secret glade. No Clock here either, only thirty-odd finds of its own.',
      'Wind: gust lanes sweep the roofs in bursts, foretold by pale streaks a moment before. Whoever stands in one is pushed downwind, the Warden too, and off the roof’s edge where the lane runs to one; nobody is lost to the drop, but a haul blown off the ridge has to be fetched again. A throw through a gust drifts with it. On windy days the gusts come round sooner.',
      'A new beast, the Gargoyle: it squats on the roofs as still as the stonework until someone comes close, then rears and slams, and its stone turns most blows aside except while it lies winded. A Galewing roosts over the belfry and carries the Leaden Soles: with them gusts no longer move the Warden.',
      'The rooftops have a look and a tune of their own: slate and lead under a high blue sky, wind over the slates and pigeons on the ridge, and a quick, skipping variation on the Clock’s theme.',
    ],
  },
  {
    version: '3.40.0',
    was: '0.137.0',
    date: '2026-12-09',
    changes: [
      'A sixth section, the Ice House Grounds (C6), opens once thirty-four parts are home: the Academy’s winter garden, under snow, with a frozen canal, a skating pond, the brick ice store on its mound, a holly walk, a snowfield and a secret glade. No Clock here, only thirty-odd finds of its own.',
      'Pond ice: crossings over the canal and the ponds stand every morning, but carried weight strains them. They creak at half their strength and crack into open water past it (never under the Warden’s feet). A cracked crossing wants Span-logs, or wait: it freezes again overnight.',
      'A new boss, the Icebuck, a frost-white stag with antlers of clear ice that keeps the curling pond. It charges like a Bellwether, its charge strains the ice four times over, and an Icebuck that goes through the ice flounders on the bank, open to everyone. It carries the Hobnail Boots: with them the Warden walks on frozen ponds.',
      'The grounds have a look and a tune of their own: snow underfoot and falling, a low white sun, robins and settling ice in the quiet, and a slow, glassy variation on the Clock’s theme.',
    ],
  },
  {
    version: '3.39.0',
    was: '0.136.0',
    date: '2026-12-09',
    changes: [
      'The Crypt is rebuilt as a puzzle cave (C5), the last of the six: a bell loft up a ramp with only a drop off its far end, and a flooded sump only a Dewling can reach the bottom of until its sluice is broken, with the Snuffer between them. Every cave now has height and a puzzle of its own.',
    ],
  },
  {
    version: '3.38.0',
    was: '0.135.0',
    date: '2026-12-09',
    changes: [
      'The Star Vault is rebuilt as a puzzle cave (C5): the Hour Wheel lies in the walled chart room, its one door crossed by a spark line; break the fuse box up on the glass gallery to put the line out, or time a dash through it.',
    ],
  },
  {
    version: '3.37.0',
    was: '0.134.0',
    date: '2026-12-09',
    changes: [
      'The Flue is rebuilt as a puzzle cave (C5): the Crutch lies at the flue’s high mouth, two tiers of brickwork up, with only a drop back down; vents breathe in turn at the foot of the climb and where the drop lands.',
    ],
  },
  {
    version: '3.36.0',
    was: '0.133.0',
    date: '2026-12-09',
    changes: [
      'The Sunken Cistern is rebuilt as a puzzle cave (C5): a channel of black water runs down from its north wall. Dewlings swim it, everyone else goes the long way round or builds a bridge from the span-logs, and the Centre Arbor waits up on a brick walk by the east wall.',
    ],
  },
  {
    version: '3.35.0',
    was: '0.132.0',
    date: '2026-12-09',
    changes: [
      'The Root Cellar is rebuilt as a puzzle cave (C5): the Kiln stands on a shelf above the cellar, with a drop down in its middle and the only ramp back up at its south end; a wading pool among the roots slows whoever carries through it, and the Pallet Fork lies in a root-walled pocket behind a tangle to break.',
    ],
  },
  {
    version: '3.34.0',
    was: '0.131.0',
    date: '2026-12-09',
    changes: [
      'The Ice House is rebuilt as a puzzle cave (C5): the Moon Dial lies at the end of a raised gallery behind a wall of old ice, with only a drop back down at its far end, and a relic sits at the bottom of a melt pool that only a Dewling can swim until its sluice is broken.',
    ],
  },
  {
    version: '3.33.0',
    was: '0.130.0',
    date: '2026-12-09',
    changes: [
      'Boss arenas change between phases (C7): hurt, the Mire Lord calls the marsh in and its pond rises round it at each phase, the shallows going deep. Drain the pond by its sluice first and the water never reaches the shore.',
    ],
  },
  {
    version: '3.32.2',
    was: '0.129.0',
    date: '2026-12-09',
    changes: [
      'Performance budgets re-checked on low, medium and high (H2) and written down in docs-design/PERFORMANCE.md; a new browser test keeps a story field on low graphics within its draw-call and triangle budget.',
    ],
  },
  {
    version: '3.32.1',
    was: '0.128.0',
    date: '2026-12-09',
    changes: [
      'On a touch screen the home base’s buttons, and the globe’s Players switch, are a full 44 pixels tall (H1), so a thumb finds them first time.',
    ],
  },
  {
    version: '3.32.0',
    was: '0.127.0',
    date: '2026-12-09',
    changes: [
      'Every place in the story is now heard as a variation on the main theme (G1): once in every sixteen bars the Clock’s theme takes the tune, in the place’s own key, mode and instruments.',
    ],
  },
  {
    version: '3.31.0',
    was: '0.126.0',
    date: '2026-12-09',
    changes: [
      'Each Clock section has an ending scene (F2), the morning after its last part comes home: Ashwick and Quill move along their arcs, and Sprocket finds the Observatory’s end a weight off. Played while the day goes on, like every scene.',
    ],
  },
  {
    version: '3.30.0',
    was: '0.125.0',
    date: '2026-12-09',
    changes: [
      'The stopped Clock shows the days going by (F2): ivy creeps up its dais a little each day it stands unfinished, every part brought home cuts some back, and once it is whole the ivy is gone.',
    ],
  },
  {
    version: '3.29.0',
    was: '0.124.0',
    date: '2026-12-09',
    changes: [
      'Relics are themed by section (F2): each section deals its own finds first, so a coal-scuttle handle turns up in the Foundry, not the Orchard. Finds already made keep their place and may show a new name.',
    ],
  },
  {
    version: '3.28.0',
    was: '0.123.0',
    date: '2026-12-09',
    changes: [
      'The home base has a gate in its south hedge, past the pond (J2): walk out through it to set off for the place you went last, without the ship’s globe. Board the ship to go anywhere else or to pack supplies.',
    ],
  },
  {
    version: '3.27.2',
    was: '0.122.0',
    date: '2026-12-09',
    changes: [
      'When a Sproutling is lost, friends idle nearby bow their heads for a second (J5), as they cheer when a haul comes home. Never a pause.',
    ],
  },
  {
    version: '3.27.1',
    was: '0.121.0',
    date: '2026-12-09',
    changes: [
      'The phone’s back gesture works like Escape and a pad’s B (J11): it closes what is open, goes back a screen, and pauses a running day. Only from the main menu, with nothing open, does it leave the game.',
    ],
  },
  {
    version: '3.27.0',
    was: '0.120.0',
    date: '2026-12-09',
    changes: [
      'Story told while you play (J12): a story scene no longer stops the day. Tindle’s lines float over your Warden as a speech bubble, the radio’s (Ashwick, the Headmaster) along the bottom, above the controls on a phone. Walk away and the rest of the scene is skipped; a tap on a line still moves it on.',
    ],
  },
  {
    version: '3.26.0',
    was: '0.119.0',
    date: '2026-12-09',
    changes: [
      'Graded tips everywhere (J2): Ashwick’s tips about a place (Sproutlings left idle, one dazed by a beast, a winded boss, a cold beacon) now show first as a mint ring on the spot. Only if it still applies a few seconds later does he say it in words, and if you deal with it first, he says nothing.',
    ],
  },
  {
    version: '3.25.1',
    was: '0.118.0',
    date: '2026-12-09',
    changes: [
      'One art direction (L15): every outdoor section’s light now turns golden at the same moment, as the story’s sunset begins and the safe rings appear. The Orchard’s misty evening is warmer, and the Foundry’s sky goes orange before it goes violet, like the rest.',
    ],
  },
  {
    version: '3.25.0',
    was: '0.117.0',
    date: '2026-12-09',
    changes: [
      'A twist at the middle (L10): the night half the Great Clock is home, the Hollow Warden takes back the section you have opened up most. Its brambles grow back, its beacons go dark and the beasts beaten there return; the parts and relics already home stay home. Ashwick, the Headmaster and Tindle tell you about it on the radio the next morning, and the Warden’s log notes it.',
    ],
  },
  {
    version: '3.24.0',
    was: '0.116.0',
    date: '2026-12-09',
    changes: [
      'After the Clock (L9): once every part of the Great Clock is home, each section plays a second round. The beasts that wander back have moved to each other’s places, two last relics are out in each section (ten in all, where its first Clock parts lay), and a clear or misty sky gives way to the section’s rough weather. The globe says so. The Field Guide now counts 257 relics.',
      'The board is cleared of runs the game’s own browser tests posted by mistake (two-second Treasure Hunts by nine passing “Wardens”), and the tests no longer reach the relay.',
    ],
  },
  {
    version: '3.23.0',
    was: '0.115.0',
    date: '2026-12-09',
    changes: [
      'A dusk run, by choice (L8): from day 6, the globe offers to go at dusk instead (then not again for three days). It is a short day in low light: every small beast beaten there is back, glowing and as fierce as on Hard, with the Warden more fragile; every Glowcap is up from the start and worth double. At nightfall only the safe rings count: following the Warden does not keep a Sproutling safe, and Relaxed spares nobody.',
    ],
  },
  {
    version: '3.22.0',
    was: '0.114.0',
    date: '2026-12-09',
    changes: [
      'Field events on revisits (L7): now and then a section you have been to before has something on for the day, forecast the evening before with the weather. A nectar shower puts dew on every seed pod’s plant too; a migration brings every small beast beaten there back at once, without waiting; on a misty day, a glowing fog has every Glowcap up by dawn and lasting twice as long. And some evenings a trader visits the base with supplies at half price, even before the Trading Post is built.',
    ],
  },
  {
    version: '3.21.0',
    was: '0.113.0',
    date: '2026-12-09',
    changes: [
      'One use for each currency (L11): coins build the home base and buy supplies; spare parts build the new places and the buildings on them, which no longer cost coins as well (they ask for a few more parts instead); sprays are brewed from berries only, as the Trading Post no longer sells them. The full list of what comes from where is in docs-design/CURRENCIES.md.',
    ],
  },
  {
    version: '3.20.0',
    was: '0.112.0',
    date: '2026-12-09',
    changes: [
      'Fights with a rhythm (L4): a Sproutling thrown onto a beast’s back staggers it for a moment, with stars round its head and a bonk; it cannot be staggered again for a few seconds. While any beast is open (staggered, winded after a charge or a slam, flipped, surfaced or curled) a thrown Sproutling lands twice as hard. Bosses and the beasts with openings of their own keep their own rules. A charge now sends the squad in a wedge, its point where you aim. Runs posted before this version show as unchecked on the board, as fights now play differently.',
      'Every Platinum time and challenge pace was measured again for the new fights (C8). The two Bogspitters a Lanternroot sprouts in its last phase now count in what a field can grow, so a field with one asks for their Sproutlings in the rank too.',
    ],
  },
  {
    version: '3.19.0',
    was: '0.111.0',
    date: '2026-12-08',
    changes: [
      'A lob without a new input (L3): the throw picks its arc. Aimed up onto a ledge, over a wall or over a rise in the way, a Sproutling goes in a high lob; anywhere else it is thrown flat and low. Both land in the same time. The aim arc shows which is coming: tall, big and gold for a lob, low and pale for a flat throw.',
    ],
  },
  {
    version: '3.18.0',
    was: '0.110.0',
    date: '2026-12-08',
    changes: [
      'Send a crew in one gesture (L1): double-click or double-tap a haul to send just the crew it needs, or hold still on it for a moment to send a full crew (the fastest). The squad’s nearest go, Dewlings for a haul in the water, counting any already on it or flying to it. A single tap still throws one, and holding anywhere else still keeps throwing. Replays keep the crews sent.',
    ],
  },
  {
    version: '3.17.0',
    was: '0.109.0',
    date: '2026-12-08',
    changes: [
      'Rare sights (L12): once in a long while a Sproutling turns up golden (about 1 in 800), or a beast in a pale, silvery coat (about 1 in 60). Walk near enough to see one and the Headmaster says so, and the Field Guide notes it in a new Rare sights section. Only a look: they play like any other.',
    ],
  },
  {
    version: '3.16.0',
    was: '0.108.0',
    date: '2026-12-08',
    changes: [
      'Readable at every zoom (L14): on the map, Sproutlings draw as blobs in their kind’s colour, one per crowd and bigger the more there are, and beasts as red rings with a dark heart (a boss’s bigger), only where the Warden has seen. The full Sproutling models are not drawn on the map, which is lighter on a phone.',
      'A carry chant nearby (L13): the carriers’ heave is louder and higher the fuller the crew, still heard only near the Warden. Each kind of haul has its own short jingle home: Sunshards, Clock parts, relics, Dewglass, Lodestones and Glowcaps.',
    ],
  },
  {
    version: '3.15.0',
    was: '0.107.0',
    date: '2026-12-08',
    changes: [
      'See your day afterwards (L6): a story day’s card has ▶ Watch the day, which plays the Warden’s route over the section’s map in eight seconds, framed round where you went, with each haul flashing at the Kiln as it lands and the count going up. Only on a tap.',
    ],
  },
  {
    version: '3.14.0',
    was: '0.106.0',
    date: '2026-12-08',
    changes: [
      'Plan on the map (L5): in the map zoom, hold a press still (or right-click) to drop a numbered pin, up to three, the oldest going first. Pins show in the field as faint mint markers, clear themselves when the Warden reaches them, and a tap on one in the map takes it away.',
    ],
  },
  {
    version: '3.13.0',
    was: '0.105.0',
    date: '2026-12-08',
    changes: [
      'Idle you can see (L2): a Sproutling left idle sits down after a moment with a small “?” over it, which grows as the camera rises so it can be spotted from the map zoom. The Idle count on the HUD folds away while nobody is idle.',
    ],
  },
  {
    version: '3.12.1',
    was: '0.104.0',
    date: '2026-12-08',
    changes: [
      'One matching style (K6): each kind is the same colour everywhere, in the field, at the home base, on the menus and in the manual, all from the player’s palette. Thornlings’ names and glyphs now show in their own colour on the HUD and in the roster, like the other kinds. A short style guide (docs-design/STYLE_GUIDE.md) sets out the colours, icons, buttons and panels for new screens.',
    ],
  },
  {
    version: '3.12.0',
    was: '0.103.0',
    date: '2026-12-08',
    changes: [
      'Sunset shown in the field (K3): when the story’s day ends, a ring pops up under every Sproutling still out, mint for the safe and red for those left to the night, with the count over the field. A tap goes straight on. The day’s card no longer repeats the count.',
    ],
  },
  {
    version: '3.11.0',
    was: '0.102.0',
    date: '2026-12-08',
    changes: [
      'Residents who notice (K8): Tindle, Ashwick and Sprocket each have a remark that moves on with the story, and they notice a new building, the newest way out of the base and every friend brought home. Pip, Wick and Hob notice too: the dock, the lift and the stairs.',
    ],
  },
  {
    version: '3.10.0',
    was: '0.101.0',
    date: '2026-12-08',
    changes: [
      'Sound as information (K2): a crew lifting its haul, a Sproutling left standing idle after a job, and one in danger each have their own short cue, heard from where it happens, so fewer things need watching on screen.',
    ],
  },
  {
    version: '3.9.0',
    was: '0.100.0',
    date: '2026-12-08',
    changes: [
      'Shown in the world (K1): a gold ring round the haul or beast a throw at the cursor would join, and a haul’s crew count (2/4) only while it is being staffed, gone once it moves.',
      'Free moves at home (K4): moving a building never cost anything, and now the last move can be undone (Undo move, in build mode), so trying a layout is free.',
    ],
  },
  {
    version: '3.8.0',
    was: '0.99.0',
    date: '2026-12-08',
    changes: [
      'More character in the Sproutlings (J10): each kind walks its own way. Emberlings bounce, Dewlings waddle, Stonelings stomp, Sparklings skitter, Thornlings march upright.',
      'Big kind crowns, a new Accessibility setting, draws each kind’s crown (flame, droplet, cap, bolt, burr) half as big again, to tell the kinds apart by shape.',
    ],
  },
  {
    version: '3.7.0',
    was: '0.98.0',
    date: '2026-12-08',
    changes: [
      'Sharing (J13). Hosting an online room, Invite a friend sends a link that opens the game and joins the room: on a phone through the share sheet, elsewhere copied.',
      'A run kept on the Academy board has a Share button beside Watch: the link opens the game straight into that run’s replay.',
    ],
  },
  {
    version: '3.6.0',
    was: '0.97.0',
    date: '2026-12-08',
    changes: [
      'Losses you can read, without stopping (J6). Where a Sproutling is lost, a small picture of what got it floats up and fades: 🔥 fire, 💧 water, ⚡ a shock, 💥 a crushing blow, 🦷 a beast’s bite. Nothing pauses.',
      'The map marks each loss of the last few seconds the same way, so you can see where the trouble is, and the day’s card counts the day’s losses by what took them.',
      'Goals you pick (J7). At the home base, tap the goal under the buttons to see what is worth doing next (the story’s lead, the Clock parts and relics still out, the achievements under way) and pin up to three. Pinned goals show at the home base and on a story day’s field; on a phone, behind More.',
    ],
  },
  {
    version: '3.5.0',
    was: '0.96.0',
    date: '2026-12-08',
    changes: [
      'A new story is played, not read (J2): Begin the story goes straight onto the field and its opening scene, and no story day opens on a briefing any more. Set off from the ship and you are in.',
      'The guided morning’s hints come at your own pace. First a ring on the thing to do (and, on a phone, a glow on the stick or the button); still not done after a while, a finger shows the move; only then does Ashwick say it. Do it and the hint goes at once.',
      'The Briefings setting is now for Time Attack only.',
    ],
  },
  {
    version: '3.4.0',
    was: '0.95.0',
    date: '2026-12-08',
    changes: [
      'A calm HUD (J3). The squad chip shows the kind you throw and your total; changing kind (or tapping it) opens each kind’s count for a moment, then it folds back.',
      'The shard count opens on a delivery, coins show when earned, and health shows when it changes or runs low; the rest of the time they fold away. A boss’s bar shows only in a fight, and the medal marks on the day bar only as their time nears.',
      'More, at the top, opens everything at once and keeps it open.',
    ],
  },
  {
    version: '3.3.1',
    was: '0.94.0',
    date: '2026-12-08',
    changes: [
      'Ceremonies are kept for the big moments (J4). Back at camp, the day’s Clock parts fly up together, each just after the one before, instead of one at a time.',
      'Results after a challenge, a Time Attack lesson or a battle come up at once: the medal, the stamp and the tally are there straight away, so another try is one tap off. A story day keeps its full ceremony.',
    ],
  },
  {
    version: '3.3.0',
    was: '0.93.0',
    date: '2026-12-08',
    changes: [
      'The Escort is rebuilt (J1a). Each day starts quiet, to prepare: no beast is out until you lift the relic, so break the gates and build the bridges first. Once it moves, the beasts come in waves.',
      'Let the relic lie unlifted for five seconds once it has set off and the day is lost. The HUD shows how far home it has come, and counts down when it is down.',
      'An Escort is scored by how far home the relic came (10 points a percent), and once it is home, the time left. Platinum paces were measured again; old Escort scores and board runs are cleared.',
      'Expeditions play apart from Time Attack now: the Kilns below take treasure but grow nobody, so the squad you take down is all you have until you come up. Grow it on the surface first. Platinum headcounts were measured again, and old Expedition scores and board runs are cleared.',
    ],
  },
  {
    version: '3.2.0',
    was: '0.92.0',
    date: '2026-12-07',
    changes: [
      'The Mission and the Dandori Challenge are now part of the Treasure Hunt (J1a). They were the same day scored three ways; now there is one rule (treasure, survivors and time left) and 36 fields to play it on, in order of the test player’s pace.',
      'A medal you won on a Mission or Dandori field is kept as that field’s Treasure Hunt medal. Scores and board runs from the old rules are cleared, as their points no longer compare.',
      'The achievements and the Field Agent outfit that asked for Mission or Dandori medals now ask for Treasure Hunt ones.',
    ],
  },
  {
    version: '3.1.0',
    was: '0.91.0',
    date: '2026-12-07',
    changes: [
      'Challenges open on a row of doors alike (J1): one for each challenge, and Time Attack and Battles among them. Back from anything behind a door comes to the doors again.',
      'Behind a challenge’s door, its twelve fields are pictures drawn from their own layout, with the rules on top. Point at one (or tap it once) and its card shows what Platinum asks, your best, and the Academy board’s top five; click, A or a second tap plays it.',
      'The leaderboard is no longer a tab of its own: “Whole board” on a field’s card opens it on that field.',
    ],
  },
  {
    version: '3.0.0',
    was: '0.90.0',
    date: '2026-12-07',
    changes: [
      'The front menu has three doors now (J1): the story, the challenges and the settings. Time Attack, Battles and the leaderboards are tabs behind Challenges, and joining for two is the P2 chip at the top right, as before.',
      'The Journal, the Field Guide and your trophies live at home now, in your cottage: the journal on the bookcase, the guide open on the desk, the trophies by the hearth, and an odd drawer for whatever secrets you have found. Back takes you home to where you stood.',
      'Settings come in three tabs: Controls, Picture & play, and Accessibility. LB and RB (or Q and E) move between them.',
      'Tap the version number, on the title or the menu, for a short list of what is new. The full changelog and the Credits screen have gone from the menus; the credits still roll at the story’s end.',
    ],
  },
  {
    version: '2.30.0',
    was: '0.89.0',
    date: '2026-12-07',
    changes: [
      'Each new place has a plot for a building of its own (I3), one of two, for coins and spare parts. Pond Island: a fish weir (+15 coins with every homecoming) or a boat shed (+1 spare part). The Hill Garden: a beehive (2 more of the smallest grow overnight) or an herb terrace (1 more of the day’s lost finds the way back). The Clock’s crown: a clockmaker’s bench (+2 spare parts with each Clock part home) or a cradle loft (the Nursery raises 1 more a night).',
      'Changed your mind? The other can go up in its place later, for its own price. None of them changes how a day plays: they work at home, overnight.',
    ],
  },
  {
    version: '2.29.0',
    was: '0.88.0',
    date: '2026-12-07',
    changes: [
      'Each new place has a little game of its own (I3), with a best score, medals and coins the first time each is won. On Pond Island, skip stones: throw as the meter nears the top, then tap each time the stone touches the water, just as its ring closes. In the Clock’s crown, four coloured bells play a tune; ring it back, a note longer every round.',
      'The Hill Garden’s grazers are a fight now, not a show: they come up out of the fog for the beds, and a Sproutling thrown at one twice sends it off. Keep a bed or more and the garden is safe. After that they still try at dusk, and guarding the beds is the garden’s game.',
    ],
  },
  {
    version: '2.28.0',
    was: '0.87.0',
    date: '2026-12-07',
    changes: [
      'The second Warden is Fern (I8): a slate-blue coat with brass, a hood, a little taller and quicker on her feet. Whichever Warden you are playing, each looks like themself, and the one standing aside is drawn in full.',
      'Each Warden has a knack on days with both out: you throw a little further, and Fern’s whistle reaches wider. A day with one Warden plays exactly as before.',
      'Each Warden has a voice: a low hum or Fern’s bright chirp when you switch to them, and the HUD names who you are playing and their knack.',
      'People to rescue (I8): Pip, Wick and Hob are held by the Quad’s, the Orchard’s and the Foundry’s bosses, waving from a cage with a light over their heads. Beat the boss, walk up, and they are safe.',
      'The rescued come home and live at the base, where you can walk up and talk to them. Pip sorts the dock, so every two relics bring one more spare part; Wick knows how to build the lift up the hill and Hob the stairs up the tower, which no longer wait on the Clock’s parts.',
      'The Clock’s eighth gift now has its name and its words; it showed none before.',
      'The simulation’s version moves to 3 for the knacks: replays and board runs recorded before this show as unchecked. Solo times are not affected.',
    ],
  },
  {
    version: '2.27.0',
    was: '0.86.0',
    date: '2026-12-07',
    changes: [
      'The home grows (I3). Every relic you bring home comes in a crate, and the spare parts (🔩) pile up on the dock by the pier. A story already under way finds a crate on the dock for every relic it has home.',
      'Three new places, reached by building the way there with spare parts, in any order: a bridge over the pond to Pond Island, a lift up the hill to the Hill Garden above the fog, and stairs up the Clock’s tower to its crown. The lift wants 6 parts of the Clock home first, the stairs 12.',
      'Each new place needs making safe the first time: clear the brambles off the island, shoo the grazers out of the garden, free the great bell. Then each has its own things to do and see.',
      'The way out of a place says “Back to the grounds” instead of “Step outside”.',
    ],
  },
  {
    version: '2.26.0',
    was: '0.85.0',
    date: '2026-12-07',
    changes: [
      'Every building has its own thing to do (I2). Walk up to it and press the button: ring for breakfast in the Bunkhouse and the sleepers bounce awake; water the seedlings in the Nursery; trim the lamp in the Rest Ward; fill the nectar trough; ring for a bout in the Sparring Ring; start a haul in the Carry Yard; stoke the green kiln; and in each kind’s hall fan the coal, stir the pool, lift the stone, open the jar or prune the briar.',
      'The Sproutlings in the room come over to watch, cheer or join in, with a burst of sparks, water, dust, petals or glow and a sound of its own, then go back to what they were doing.',
      'The E key badge on a room’s button shows only when you play on a keyboard.',
    ],
  },
  {
    version: '2.25.0',
    was: '0.84.0',
    date: '2026-12-07',
    changes: [
      'Controls made for each device (I7). Thornlings get their own number key, 5, like the other four kinds; throwing whoever stands nearest moves to 6. Saved controls that still had the old 5 move along by themselves; a key you chose is kept.',
      'On a pad, clicking in the right stick switches Wardens and clicking in the left sends half the squad to the other one, so a pad no longer needs Settings for two Wardens.',
      'The home base’s first hint names only the controls you are holding: tap the ground on a phone, the left stick on a pad, WASD or a click on a keyboard. The Map button says (M) only on a keyboard.',
      'On a phone the home base’s buttons sit in a tidy row, one line each, instead of squeezed three words high.',
    ],
  },
  {
    version: '2.24.0',
    was: '0.83.0',
    date: '2026-12-07',
    changes: [
      'Fewer buttons, more gestures on a phone (I5). Press and hold the Warden to whistle: the ring starts under your finger and grows, and dragging carries it out over the field. Double-tap the Warden to dismiss. With two Wardens, tap the other one to switch, or flick from yours onto them to split the squad.',
      'The Kind button: tap for the next kind, swipe up or down on it to step through the kinds, or hold it for the kind wheel and slide onto the kind you want.',
      'The kind wheel has a slice for every kind. With five kinds it used to break when opened (on a pad or the keyboard too), and Thornlings could not be picked from it.',
      'One action button on a phone: whatever is at hand (going down or up, plucking sprouts, the Kiln, the telescope, a knock, a photo) shows as one big button above your thumb instead of a row of chips.',
      'The Kiln’s panel no longer pops up whenever the Warden walks by, even over the map. A small “Kiln” chip (the action button on a phone) opens it, and × or walking away closes it.',
      'Stragglers fall in: a Sproutling that has stood idle a few seconds with nothing to do joins the squad when the Warden walks right past it. Ones you have just dismissed stay put until you have walked away and come back.',
      'Fast-forward only runs while everyone out is busy, with nobody idle or waiting to be thrown, and stops by itself when someone needs you. On a phone the ▶▶ button appears only then, and a tap turns it on or off.',
      'Phones that can buzz (Android) give a light tap for a throw and a firmer one when the Warden is hurt. Vibration can be turned off in Settings, under Comfort.',
      'Build mode at the home base (I2, I2a). Tap Build and the camera rises over the grounds: drag to look round, pinch to zoom. A tray along the bottom holds every building, as a picture with its cost or rank; hold one to read what it does. Tap one (or tap a building on the grounds) to pick it up: it sits in the middle of the view on a pad, green where it fits and red where it won’t, and moves as you drag the grounds under it. ↻ turns it a quarter at a time, its door turning with it. Set it down anywhere on open ground; a blueprint (a building not built yet) is paid for and built where you set it. Nothing can be set on the plaza round the Kiln, the pier, a district still closed, or where it would wall off a door.',
      'Trees and flowers make way for a building set down somewhere new. On a keyboard, the movement keys pan, R turns and Enter sets down.',
      'Moving a building is now done in build mode, so the “trade places” list in a building’s panel is gone (buildings already moved that way stay where they are).',
      'Less text everywhere (I6). The results open on the medal, the stamp and three numbers at most, each with a picture (the clear time, Sunshards home and the squad; a challenge’s score; a story day’s new Clock parts, Sproutlings home and coins), with one line under them: your fastest yet, the next medal, what opened. Everything else, the Headmaster’s word, the full tally, splits, graphs, the replay and the journal, is behind More.',
      'Briefings likewise: the field’s name, what the day holds as pictures (Sunshards, the squad by kind, the clock) and one line. Proctor Ashwick’s word, the rules and the medals are behind More, below the Begin button so it never moves.',
      'The guided first morning says each step in one short line, and on a phone a ghost finger does the move once where it is done: it drags the stick, taps the shining relic, taps the action button by the Kiln, and holds the Warden while the whistle ring grows. The phone lines now match the new gestures (hold the Warden to whistle, the action button at the Kiln).',
      'The minimap no longer draws over the results and pause screens.',
      'The simulation’s version moves to 2 for the stragglers rule: replays and board runs recorded before this show as unchecked rather than verified. Platinum times and challenge paces were measured again with the new rule.',
    ],
  },
  {
    version: '2.23.1',
    was: '0.82.0',
    date: '2026-12-07',
    changes: [
      'Press and hold works on every phone (I5a). A long press anywhere in the game, on a button, a card, the home base’s ground or the field, no longer selects text, pops up the copy menu or the link callout, or starts dragging a picture. Text boxes still work as before, and an online room’s code can still be selected to copy.',
      'Buttons answer a tap at once, with no wait for the browser’s double-tap zoom.',
    ],
  },
  {
    version: '2.23.0',
    was: '0.81.0',
    date: '2026-12-07',
    changes: [
      'The map is reached by zooming out (I4). Pinch out (or turn the wheel, or hold zoom out on the keys or the D-pad) as far as the view goes and keep going, and the camera jumps out to the map of the whole field with a whoosh. Zoom back in past the map’s nearest and it drops back down to the Warden.',
      'Play zoom now always stops short of the map, so on a small field you can no longer zoom out further than the map shows: the map is always the bigger view.',
      'The Map button and the V key are gone. On the map a tap or click still sends the Warden walking there, the other Warden still keeps walking when you switch, and a drag still pans. A pad keeps Y as a shortcut straight to the map and back, and a key for it can still be set in Controls.',
    ],
  },
  {
    version: '2.22.0',
    was: '0.80.0',
    date: '2026-12-07',
    changes: [
      'Building at home shows the work (I1). A building site’s scaffold rises from its footings when you pay, a crane turns over it with a crate swinging from its hook, and Sproutlings stand on the boards hammering away: walk close and you hear them.',
      'When you come home, the tour of what was built shows each site one last time, then the building springs up in its new look with a puff of dust and a fanfare. The tour now waits for the grounds to be on screen, so on a slow phone it is no longer over before you see it, and the camera stands back far enough to see the whole building.',
      'Inside a building that is being raised, its button greys out and reads “Building…” instead of offering to upgrade it again.',
      'On a phone, the bar at the foot of a building (its name, Upgrade and Step outside) is one short row, and the zoom buttons, a thing’s card and the “Use …” prompt stack above it instead of covering its buttons.',
    ],
  },
  {
    version: '2.21.0',
    was: '0.79.0',
    date: '2026-12-04',
    changes: [
      'Ranks re-tiered (C8). A new expert test player throws on the move from full range and sends full crews (twice a haul’s weight carries it nearly twice as fast). Every lesson and timed challenge is measured with it and the old player, eight styles in all, and Platinum is now the fastest clear among them: about where Diamond used to be. Diamond asks for 85% of that, beyond any of the bots.',
      'The ranks below Platinum are spread out. Gold is a clear within 1.3 times the Platinum time, Silver a clear within 1.8 times it (or nearly everything home on a short day), and Bronze half the treasure home with the squad alive: a first goal for a new player, a fair test for an experienced one, and a real fight at the top.',
      'The Lean Squad Trial is about the squad: every field’s squad is cut to about three-fifths and locked (nothing grows), and beasts guard the way, a few more on every field. There is no countdown: the clock counts up, and the board shows losses first and time second, so speedrunners can still race. Medals go by losses all the way down: Silver for every Sunshard home, Gold for a few more losses than Platinum allows, Platinum for the test player’s losses, and Diamond for nobody lost.',
      'The map view (V, or the Map button) is a map of its own. It opens fitted to the whole field on any screen, the Warden stands still while it is open, and movement, a drag or the stick look round it while the wheel, a pinch or the zoom keys go in and out. Tap or click a place and the Warden walks there by themself, a gold ring marking where. With two Wardens, switch while one is walking and they keep going, their squad behind them (a blue ring), so you can play the other in the meantime.',
      'The leaderboard is wiped where the re-tier calls for it: runs ranked by the old targets, including the twelve kept from 0.17.0, are retired.',
    ],
  },
  {
    version: '2.20.0',
    was: '0.78.0',
    date: '2026-12-04',
    changes: [
      'The Frostglass Observatory rebuilt (C3). Fuse boxes feed its spark lines: break one open and the lines it feeds go dark for good. One stands at the end of the dome’s new gantry, one by the Orrery’s rings. Sparklings, or a Warden in the Insulated Boots, can get past live lines to reach them first.',
      'Under the dome, a brass gantry runs along the great instruments, two and a half above the floor, with a stair at each end and a step off into the ring. The Heart of the Clock waits up there, over the Hollow Warden. The telescope stands on a deck of its own, up a stair, and the Orrery Lawn is sunk like a bowl so its rings are seen whole.',
      'The Autumn Wilds rebuilt (C4). The Ridge has real cliffs: step off anywhere (a long fall costs a heart; there is a step down at its south-west), climb it by its paths, or climb any face with the Grapple Vine. A waterfall pours off it into the pool at its foot, and behind the falling water there is a find.',
      'The ha-ha is built as the old gardeners built it: a sheer wall on the garden side, a grassy slope on the park side. Drop in from the garden and walk up into the Deer Park, but there is no climbing out (except with the Vine), so the park’s finds still go home the long way round. A low mound lifts the maze’s gazebo, and Crow’s Rock on the Leaf Drifts holds a find for a Sparkling’s throw.',
      'In the dodge practice and the throwing range on a phone, the Back button now stays on screen, and the ring fills the space above it.',
      'Lesson and challenge Platinum times are re-measured. A recent speed-up changed how stragglers find their way back to the Warden, and some lessons’ times had drifted: seven lessons and nine challenges have new times, faster or slower. Leaderboard runs on those fields stand as they were.',
    ],
  },
  {
    version: '2.19.0',
    was: '0.77.0',
    date: '2026-12-04',
    changes: [
      'The globe’s places are table-top models: pick a place and its card shows the whole section as a little diorama turning on its stand, with its hills, river valleys, ponds and walls. A Map button still shows the plan.',
      'The model comes back to life as the section does: grey and still while little of it is found, greener and bluer as you restore it, ponds let down where a sluice was broken, jammed belts crawling again once freed, and beacons glowing once lit. Gold pins stand over every part of the Clock still out there.',
      'Things in a hollow now stand on its floor: the Warden, Sproutlings, beasts and hauls in a sunken garden, a ditch or a drained pond were drawn floating at ground level over it.',
    ],
  },
  {
    version: '2.18.1',
    was: '0.76.1',
    date: '2026-12-04',
    changes: [
      'The new beasts are placed where they have work: the Quad’s Snatchwhisker now prowls by two of the Bowling Green’s finds, the Foundry’s Lugbeetles wait by its berry bushes (they had been set down by the old map and had nothing near), and the Deer Park’s Duskprowler hunts anywhere in its patch, so it finds its quarry.',
      'The Lugbeetle’s back is a proper oval load bed set into its shell (it stuck out like a board), and the Mossgrazer’s moss grows in clumps rather than one flat mat.',
    ],
  },
  {
    version: '2.18.0',
    was: '0.76.0',
    date: '2026-12-04',
    changes: [
      'The field camera: on a story day, when a beast is in view a camera button appears (U on a keyboard). Each kind of beast has three photos worth taking, a portrait, a close-up and one of it in action, and they fill its panel in the vault and its page in the field guide.',
      'A photo counts as meeting a beast: the gentle ones you would rather not fight (the Mossgrazer, the Glowbumble, the Lugbeetle) get their habitat in the vault and their page in the field guide from a photo alone.',
    ],
  },
  {
    version: '2.17.0',
    was: '0.75.0',
    date: '2026-12-04',
    changes: [
      'A new beast: the Duskprowler, a lean, dark hunter with glowing amber eyes. It preys on the other beasts of its patch, the grazers, beetles, Snatchwhiskers and Mossbacks, and leaves what it brings down as a carcass to haul home. It leaves the squad alone until struck, then bites like any beast and doesn’t forget. One stalks the Wilds’ Deer Park, one the Observatory’s Mossback ground. With it the five new kinds of beast (a scavenger, a grazer, a pollinator, a hauler and a predator) are all in the field and the field guide.',
    ],
  },
  {
    version: '2.16.0',
    was: '0.74.0',
    date: '2026-12-04',
    changes: [
      'A new beast: the Lugbeetle, broad and slow with a back flat as a cart bed, that never fights. Bring it a berry, carried to it or set down beside it, and it eats it, then carries the nearest loose hauls home to the Kiln by itself, three for one berry. A berry spent on it is a spray you won’t have, so it is a choice. Two wait by the Foundry’s berry bushes and one by the Wilds’ Hedge Maze.',
      'The vault’s habitat garden now arranges itself to fit however many kinds of beast you have met, roomiest first.',
    ],
  },
  {
    version: '2.15.0',
    was: '0.73.0',
    date: '2026-12-04',
    changes: [
      'A new beast: the Glowbumble, a round, fuzzy pollinator with a glowing tail that never stings. Where a Glowcap wilted before anyone lifted it, a Glowbumble nearby settles on the spot until the Glowcap grows back, a few times a day. Two hum about the Orchard and two the Observatory.',
      'The vault’s habitats sit a little snugger as more kinds of beast arrive, so every one still fits the garden.',
    ],
  },
  {
    version: '2.14.0',
    was: '0.72.0',
    date: '2026-12-04',
    changes: [
      'A new beast: the Mossgrazer, big, mild and mossy-backed, that never fights back. It shies away from the Warden, so walking at it herds it, and it settles wherever it is driven. Herd one onto the pasture round the Kiln and it leaves a Glowcap behind every so often as it grazes, for more Sproutlings. Two graze by the Wilds’ Gatehouse, one in the Deer Park and one in the Wild Quad’s middle field.',
    ],
  },
  {
    version: '2.13.0',
    was: '0.71.0',
    date: '2026-12-04',
    changes: [
      'A new beast: the Snatchwhisker, a scavenger that never bites. It sniffs out any haul lying or carried in its patch (but never one close to the Kiln), chases the carriers off and drags the find back to its den. Grab the haul back with Sproutlings, or strike it, and it lets go and slinks off for a moment. Two prowl the Orchard and one the Wild Quad, and it has a habitat in the vault once beaten.',
      'The vault’s habitat garden curves in at its corners, so the habitats along its walls sit less in a line.',
    ],
  },
  {
    version: '2.12.0',
    was: '0.70.0',
    date: '2026-12-04',
    changes: [
      'Weather in the story. Every day after the first has its own sky, told on the morning’s briefing, on the globe for each place, and the evening before at the end of the day. Rain runs the water deeper, so shallows you waded yesterday may be a Dewling’s alone today, and the drips fall faster; wind fans the Foundry’s vents into flaring more often; frost at the Observatory freezes the ponds over until midday, too thin to walk and too hard to swim; mist hangs low over the ground.',
      'Rain falls and wind blows across the field, the sky dulls under rain and mist, and frozen ponds wear a sheet of ice that breaks up at the thaw.',
    ],
  },
  {
    version: '2.11.0',
    was: '0.69.0',
    date: '2026-12-04',
    changes: [
      'Every relic in the vault stands on a little diorama of where it was found: a disc of its section’s ground with a puddle from the Orchard, a cog from the Foundry, a frost crystal from the Observatory, a fallen leaf from the Wilds, and a rock arch over the ones that came up from a cave.',
    ],
  },
  {
    version: '2.10.0',
    was: '0.68.0',
    date: '2026-12-04',
    changes: [
      'Practise dodging in the vault: stand by any beast you have beaten and tap “Practise dodging”. It winds up its own attack at you, with its real tell and timing (a bite’s ring, a charge’s lane, a spit’s landing spot, a slam all round), and you step clear before it lands. Eight at a time, with slow motion while you learn the tells.',
    ],
  },
  {
    version: '2.9.0',
    was: '0.67.0',
    date: '2026-12-04',
    changes: [
      'The end of every story day now gives a lead for tomorrow: a thin Kiln to fill, a sluice still holding water back or a belt still jammed, the nearest Clock part still out (which way from the Kiln, and how far), a boss still carrying its gear, or ground nobody has walked yet.',
    ],
  },
  {
    version: '2.8.0',
    was: '0.66.0',
    date: '2026-12-04',
    changes: [
      'The Frostglass Observatory’s spark lines are strung between instruments beside the finds they guard, and its skating pond and comet pond lie on real ground: shallow at the margins, deep in the middle.',
      'The Autumn Wilds’ stream runs in a real bed, deep but for the ford upstream (shallow enough to wade) and its bridge; the waterfall pool and the Leaf Drifts pond have shallows and deeps too.',
      'Every hazard in the story, in every section and cave, now guards a find, lies on a way home, or closes a passage.',
    ],
  },
  {
    version: '2.7.0',
    was: '0.65.0',
    date: '2026-12-04',
    changes: [
      'The Clockwork Foundry, reworked: a brick partition now runs across the Bell Hall with three gaps, two flues in each, firing in turn from west to east. Time the wave, or take the long way round by the west door.',
      'The belts have stopped: the mine-cart belt home along the Coal Yard and the Bell Hall’s casting belt are each jammed by a great cog wedged in the drive. Break the cog free and the belt runs again, for good.',
      'Every vent in the Foundry now has a purpose: the stray ones stand beside finds. Slag rises roll across the Coal Yard.',
    ],
  },
  {
    version: '2.6.0',
    was: '0.64.0',
    date: '2026-12-04',
    changes: [
      'The Sunken Orchard is rebuilt on real ground. Watering Can Island rises out of a deep ring channel; the drains are narrow deep slots; the millrace is a real race; the marsh ponds have shallow margins you can wade and deep middles only Dewlings swim; the overflow channel through the hedge is shallow enough for anyone to wade, slowly.',
      'The burst Cistern in the Cider Press yard is held back by a sluice. Break it and the water falls into the millrace, uncovering the old orchard floor and a find that lay under it.',
      'The Mire Lord’s pond has shallows round a deep middle, a hummock on the west shore to stand on, and a sluice to the south: break it before the fight and the pond falls to a small deep pool, so the Mire Lord can only reach whoever comes close.',
      'Every drip in the Orchard now hangs over a find. Lakes over the ground burble again, in the Quad as well as the Orchard.',
    ],
  },
  {
    version: '2.5.0',
    was: '0.63.0',
    date: '2026-12-04',
    changes: [
      'The pod garden beside your cottage: plant a cutting from any kind in the Kiln, and two days later pick the pod for a new Sproutling of that kind. Three beds, and one more for every level of the Nursery.',
      'The town changes as the story goes: bunting after the first days out, a flower cart for the first Clock parts, a trophy board for ten beasts beaten, a market awning at 500 coins earned, lanterns round the plaza at ten parts, a picnic on the green after ten days, kites at half the Clock, and a statue by the Clock for every section restored.',
    ],
  },
  {
    version: '2.4.0',
    was: '0.62.0',
    date: '2026-12-04',
    changes: [
      'A throwing range: use the practice target in your cottage, or the range in the Drill Yard. Ten throws at three swinging targets; a Sproutling takes a moment to land, so lead them. Bronze, silver and gold medals, and coins the first time each is won.',
      'The residents are modelled after their portraits, each with a habit of their own: Tindle bounces about with a cog that never stops turning and hops when you come over; Proctor Ashwick paces up and back and checks his pocket watch; Headmaster Sprocket rocks on his heels under a top hat with a ticking clock, and waves when you are near.',
    ],
  },
  {
    version: '2.3.1',
    was: '0.61.0',
    date: '2026-12-04',
    changes: [
      'Building is easy to find on a phone: an empty plot says “Build the … here” and opens its page straight away, and inside every building an Upgrade button shows what the next level costs.',
      'The invisible wall round the Kiln is gone: it was much bigger than the Kiln itself. The benches round the plaza no longer snag either, and the notice board stands a step further out.',
      'Zoom buttons at home and indoors, and the camera zooms out much further. On a tall phone screen the camera stands further back, and indoors it looks into the room rather than out of the door.',
      'The story map view is clear: the haze keeps its distance as the camera rises, and the ground you have not explored yet lies under cloud.',
      'Cleared fields grow back: Sproutling pods regrow two days after they are used, and the small beasts wander back after three (bosses never), so an old field is a place to rebuild the squad after a hard day.',
      'The vault’s Hall of Beasts is a garden now, not a grid: a path winds through a lawn, and along it every kind of beast has an oval habitat of its own, sized to it and edged with stones and planting, with shrubs and trees between. The bosses have the largest, spaced among the rest.',
      'Indoors the Sproutlings are alive: each kind’s hall has only its own kind, and every building has some wandering about, stopping to chat, taking breaks from their work, rolling over in their sleep, and hopping to greet the Warden. Each has its own size and pace.',
    ],
  },
  {
    version: '2.3.0',
    was: '0.60.0',
    date: '2026-12-04',
    changes: [
      'Beasts get on with each other on story days. Two Ramhorns, Hedgehogs or Shellbacks near each other square up and spar, head to head, a few clashes and then a rest. Spitters come to cover a Mossback or Ramhorn that is after the squad, and Skitters run with their own. Mossbacks, Shellbacks and Slugs graze as a herd. Every beast backs away from a flaring vent.',
      'A charging Ramhorn that runs into a bramble gate breaks it (story only): lure one to open a gate for you.',
      'Beasts only start these things near the Warden, where you can see them. Lessons and challenges are unchanged.',
      'Quick travel at home: the notice board lists every place in town; pick one to go straight to its door and in.',
      'The residents talk about the day just gone, each in their own way: Tindle about the parts for the Clock, Proctor Ashwick about who came home, Headmaster Sprocket about coins and what went up.',
      'The home base camera pulls back and looks ahead while you walk the paths, and comes in close at a door or a resident.',
    ],
  },
  {
    version: '2.2.0',
    was: '0.59.0',
    date: '2026-12-03',
    changes: [
      'The vault’s Hall of Beasts is a menagerie now: every kind of beast has its own fenced habitat, dressed after the place it comes from (a lawn, a marsh with a pool, the foundry floor, frost, autumn leaves), and the beasts you have beaten live in it, wandering, pausing and turning to watch you go by. Bosses have the big pens along the back.',
      'The home base camera zooms: pinch on a phone, scroll on a desktop. Closer in it drops low and looks along the paths; further out it rises over the town. Indoors too.',
      'Hold a finger (or the mouse) on the ground and drag: the Warden follows it, at home and inside every building.',
      'The leaderboard runs without a server of its own, and the game is hosted on GitHub Pages only.',
    ],
  },
  {
    version: '2.1.0',
    was: '0.58.0',
    date: '2026-12-03',
    changes: [
      'Bosses carry the Warden’s gear, kept for good once they are beaten: the Gravelmaw in the Quad the Insulated Boots (spark arcs no longer hurt the Warden), the Mire Lord the Diving Bell (the Warden walks through deep water), the Galewing the Ember Mantle (flame vents no longer burn the Warden) and the Bellwether the Grapple Vine (the Warden climbs cliffs and ledges). Gear protects the Warden alone: the squad still needs its kinds. It shows beside the Warden’s hearts.',
      'The rebuilt Wild Quad runs about four times faster: walking about it no longer stutters.',
      'Rush Hour: the drip by the wall’s gap now drips beside the shard it guards, so it is no longer walked round. Platinum is 313 s; older Rush Hour runs are off the board.',
    ],
  },
  {
    version: '2.0.0',
    was: '0.57.0',
    date: '2026-12-03',
    changes: [
      'The ground has depth now, and it is part of the rules: hills, valleys, cliffs and slopes. Cliffs cannot be climbed, low ones can be jumped down (a long drop costs the Warden a heart), uphill is slower, throws fall short of ledges too high for the kind (Sparklings reach highest) and stop against ridges, and beasts see farther from high ground and not at all over a ridge.',
      'Water has depth: shallows anyone can wade, slowly, and deeps that are a Dewling’s alone. Lakes can be lowered: break a sluice and the water drains away.',
      'The Wild Quad rebuilt on the new ground: a real river valley with deep pools and a ford, a lily pond held back by a sluice (break it, and the Pendulum in the middle can be lifted by anyone), a sunken hedge garden and lane, the high terrace a sheer cliff climbed by a stair along its face, and a boating lake with beaches round its island.',
      'Every hazard has a source and a reason: braziers, a garden incinerator by the Winding Key, a snapped lamp-wire across the garden wall’s gap, a willow dripping over the ford, sprinkler pipes across the glasshouse aisles. Each guards something or closes a way you have to cross.',
      'Drips and the Mire Lord’s spit hurt the Warden too.',
    ],
  },
  {
    version: '1.37.0',
    was: '0.56.0',
    date: '2026-12-03',
    changes: [
      'Walk into every building: each has a real room to wander, with its own furniture, stations to use, and the Sproutlings who live there. The camera comes in close, and stepping out of the door brings you back where you went in.',
      'The vault is a museum now: every relic found stands on its own plinth, wing by wing for each section, with a placard to read up close, and a Hall of Beasts with a statue for every kind met and how many were beaten.',
      'Sproutlings go about their day round the town: in and out of their halls and gardens, stopping at the Kiln, the notice board, the plaza’s benches and the well.',
      'A plaza and a town round the buildings: houses, market stalls, a well, gardens and washing lines. The Drill Yard, Sparring Ring and Carry Yard have their own huts.',
      'Thirty-five new relic shapes, so every relic in the vault has a model of its own.',
      'Menus remember where you were when you back out. Rooms and the town draw much faster (a tenth of the work in the museum), and the grounds outside are not drawn while you are indoors.',
    ],
  },
  {
    version: '1.36.0',
    was: '0.55.0',
    date: '2026-12-01',
    changes: [
      'The home base is a place now: walk the grounds by the lake (keys, a stick, or tap where to go), with the Great Clock’s tower in the middle, Sprout Row, the Yards, the Hall Terrace, Thorn Glen and the Banner Green. Press M for a map of it all.',
      'Buildings stand as they are: run-down ruins, cleared lots waiting, building sites in scaffolding, and buildings that grow a storey, a chimney, a turret and a vane as they are raised. What is paid for is built while you are out, and shown finished when you come home.',
      'Walk into the buildings: build and raise them from inside, shop at the Trading Post’s counter, change clothes in your cottage, and see every relic found on its plinth in the vault.',
      'The day starts at the ship: its globe shows every section and how much of it is found. Hover or tap once for its numbers, map and what is still out; tap again to set off.',
      'Supplies, one day’s use each, few at a time: Lantern Oil, Nectar Flask, Survey Map and Seed Pouch, packed in the ship’s hold. A new building, the Ship’s Hold, makes room for more.',
      'Tindle, Proctor Ashwick and Headmaster Sprocket live at the base and have things to say; banners rise on the green as sections are finished; the Hall Terrace and Thorn Glen open as Clock parts come home. The old camp screen is the Ledger.',
    ],
  },
  {
    version: '1.35.0',
    was: '0.54.0',
    date: '2026-12-01',
    changes: [
      'The Sunken Orchard, the Clockwork Foundry and the Frostglass Observatory have grown like the Wild Quad, each kept whole in a corner and thinned out: the Orchard’s Cider Press, Walled Kitchen Garden and Willow Marsh; the Foundry’s Coal Yard, Bell Hall and the Flue cave; the Observatory’s Orrery Lawn, Frost Terraces and the Star Vault cave.',
      'A fifth section, the Autumn Wilds, opens once thirty parts are home: no Clock here, only finds, a hedge maze, a ridge over a waterfall pool, a ruined chapel with a crypt, a deer park behind a ha-ha (throw over it, carry round it) kept by the Bellwether, and the Leaf Drifts.',
      'Dewling crews carry through the water to the nearest lit beacon, not only to the Kiln.',
      'Ninety-six new relics, the Grounds Collection: no name repeats anywhere in the story now. The Whole Collection means every relic; the old “all 150” achievement is Grand Cabinet. A new achievement for the Wilds, and an outfit for finding all of it.',
      'The home base and the homecoming can be translated like the rest of the game.',
    ],
  },
  {
    version: '1.34.0',
    was: '0.53.0',
    date: '2026-12-01',
    changes: [
      'The Great Clock now stands at the home base, and the working day is left alone: a part home gets a sting and a word. After each day the results lead Home, where the day’s haul arrives: each part flies up into its place on the Clock, relics go into the new Vault, and new Sproutlings walk off to the bunks, gardens and yards. Skip ends it.',
      'The HUD shows how many Sproutlings are out against the field’s limit, and the Kiln panel how much room is left.',
      'Calling the day from a cave brings everyone up first, so a Clock part found below is never lost.',
      'The base camp map marks what is still out (relics, beasts, and what is left below in each cave) and what is home, with a Still out list by name that says what each part still needs. No relic name repeats within a section.',
      'Crews carrying a haul get on a conveyor belt that runs their way, and keep off one that runs against them.',
      'The Wild Quad is nearly three times the size: the old Quad, thinned out, in its corner, and beyond it the Sunken Lane, the Greenhouse, the Bowling Green round a boating lake with an island, and the Ice House cave under the boathouse. Saved stories keep what they did; the map’s fog starts afresh.',
    ],
  },
  {
    version: '1.33.0',
    was: '0.52.0',
    date: '2026-12-01',
    changes: [
      'Story: each kind has its own coloured Kiln. New Sproutlings grown during a day are shot out of their kind’s Kiln and land as sprouts to pluck (a key press, held to sweep a patch, or a Pluck button on touch screens). Past the field’s limit they go straight into the Kiln.',
      'The Great Clock stands beside the Kiln with a place for all 42 parts: faint until home, brass after. A part home flies into its place on camera (still skippable).',
      'What comes home is money now. Between days, the new home base spends it on buildings: a bigger field, a Nursery, Rest Ward and Nectar Garden working overnight, training yards and kind halls, and a Trading Post with sprays, outfits, Kiln glazes, roof paints and Sproutling scarves. A new story starts weaker and smaller, and grows from there.',
      'A new kind for the story, raised at the home base’s Thornling Kiln: Thornlings tear through bramble and poison whatever bites them.',
      'The moth has left the Story: it hides, very small, on three menu pages. A Secrets menu leads back to each secret once found.',
      'Thirty-two new achievements: plucking, the home base, the whole Clock, the later sections, the endings, the Galewing, Mire Lord and Hollow Warden, co-op, online wins and the secrets.',
    ],
  },
  {
    version: '1.32.0',
    was: '0.51.0',
    date: '2026-11-29',
    changes: [
      'The moth has left the base camp page: it is in the Story’s fields now, very small, from the third day. Catch it three times.',
      'What the moth leads to is rebuilt from the ground up: a living hollow where Glimmers work, eat, sleep and grow, a Shrine to gather glow at, doctrines, rites and buildings to place, and real runs into four regions of the Gloomwood, each with a branching map, a weapon, a dodge roll, telegraphed foes, boons, cages to open and a keeper at the end.',
    ],
  },
  {
    version: '1.31.0',
    was: '0.50.0',
    date: '2026-11-29',
    changes: [
      'Story: every Sproutling you have waits in the Kiln each morning, every kind, with no choosing a party first.',
      'The Kiln panel calls out by kind: one, ten or all of each, as well as everyone at once. The action key calls ten of the kind in hand.',
      'Ways down into caves can now be taken with a tap, on touch screens: the button shows for every cave and Expedition floor.',
      'The moth at the base camp shows from the third day, and is easier to spot.',
    ],
  },
  {
    version: '1.30.0',
    was: '0.49.0',
    date: '2026-11-29',
    changes: [
      'Story: no more plucking. Each morning your Sproutlings wait inside the Kiln, and new ones go in there as it grows them. Stand at the Kiln to call them out (ten, all, or one of a kind) and to send the squad back in, from a panel of buttons that works on touch screens too. Those inside are safe at sunset.',
      'Something flutters about the base camp, from the third day of the Story.',
    ],
  },
  {
    version: '1.29.0',
    was: '0.48.0',
    date: '2026-11-27',
    changes: [
      'Twelve new Escort roads, each written by hand: a gated yard, a footbridge to build, flowerpot steps, a scullery belt, a crossroads, a lantern way, a moat, a labyrinth and more, all longer than before.',
      'Twelve new Expeditions, each with caves of its own: thirty floors, from a flooded cistern and an ossuary to a library’s stacks, the clock’s works, an ant hill’s larder and a Gravelmaw’s den.',
      'Battles now have arenas of their own, five for each: Four Corners, the Velodrome, Snakes and Ladders, Marble Run, Pinball Garden, the Village Fete, Lost Property, the Menagerie, Treasure Map, the Jumble Sale, Tug of War, the Colosseum, the Quarry, Two Rivers and Night Harvest.',
      'The daily challenge comes in six layouts now: open rocks, a cross, winding aisles, pens, a ring and a channel with fords.',
      'A bingo card never asks for the same relic twice.',
    ],
  },
  {
    version: '1.28.0',
    was: '0.47.0',
    date: '2026-11-27',
    changes: [
      'Sixty new challenge fields, every one written by hand around its own idea, and no two alike across any challenge: a sundial’s shadow-walls, a lake of stepping stones, library aisles with a secret panel, a scullery of moving belts, a hedge maze, a moated keep, a spiral, a night market of Glowcaps, a clock face; herds in pens, a Ramhorn run, a wasp orchard, moths over lanterns, a burrow of Grubs and four boss arenas; a river to bridge, sap works, a ring of gates, chasms to throw across, a bailey and keep, the clockworks; causeways over chasms, ember alcoves, a flooded crypt, sleeping giants; raised beds, pod islands, a kind garden, a far nursery of beacons, and more.',
      'Every field’s brief now names the trick it is built around.',
    ],
  },
  {
    version: '1.27.0',
    was: '0.46.0',
    date: '2026-11-26',
    changes: [
      'New fields for the Treasure Hunt, Mission, Dandori Challenge, Lean Squad Trial and Growing Season: sixty in all, each a set of six to twelve walled gardens with more than one way round. Break bramble gates, crack crystal doors with Stonelings, bridge streams with logs (or wade them with Dewlings), and plan a route past hoards, raised shelves, ponds, flame and coil nooks, beast dens, seed-pod gardens and, at the top, a Gravelmaw.',
      'Challenge days are longer and leaner: from about two minutes on the first field to ten on the last, with a smaller squad, so every throw counts.',
      'Every field’s brief now says what is in it: its shape, its ways through, and what stands out.',
    ],
  },
  {
    version: '1.26.0',
    was: '0.45.0',
    date: '2026-11-26',
    changes: [
      'The challenge fields have been reworked: the small ones are bigger, each challenge now runs from its easiest field to its hardest, and fields that score treasure have a Glowcap sprouting on the far side, worth points of its own but a detour that costs time. Medal times are measured afresh, so the challenge boards start over.',
      'Scrubbing back in a replay now plays on exactly as the day went, even with the Warden pressed against a wall.',
    ],
  },
  {
    version: '1.25.0',
    was: '0.44.0',
    date: '2026-11-25',
    changes: [
      'A new challenge, Expedition: no clock, and a way down at the far end of the field into two or three floors of caves, each deeper than the last. Bring every floor\u2019s treasure up. Twelve fields, five achievements and two outfits.',
      'Time Attack has an online board: every lesson and difficulty ranks clears by time, checked by replay.',
      'Co-op: the screen splits in two when the Wardens are far apart; co-op days are recorded for replays and go on co-op boards of their own.',
      'Squad control: throw whichever kind is nearest (5), and sort the squad behind you by kind (Y). A hint shows when the squad is ready to sort.',
      'A new kind\u2019s first day sets out a small puzzle for it to solve.',
      'Replays can be scrubbed back and forth at once.',
      'On Medium and High graphics the title screen is the Academy courtyard in 3D.',
      'Every screen can now be translated.',
    ],
  },
  {
    version: '1.24.0',
    was: '0.43.0',
    date: '2026-11-25',
    changes: [
      'Everything from the other lines of work, together: the Academy board has a home of its own, a small server that keeps every Warden\u2019s best run for good (the relay and the backup file remain as fallbacks, and runs are still verified by replay).',
      'Play anywhere: Windows and Linux desktop builds.',
      'Ready for 3D models: a glTF model of the Warden, with idle, walk and run animations, can replace the built-in one.',
      'The back room has a second door, behind the Warden\u2019s own chair. Push every chip in enough hands running and the Warden may get up and go to see where it leads.',
    ],
  },
  {
    version: '1.23.0',
    was: '0.42.0',
    date: '2026-11-25',
    changes: [
      'Story: every section now has three buried relics (watch for a faint sparkle on a mound) and a high ledge in a corner that only a thrown Sparkling can reach.',
      'Story: the Frostglass Observatory’s halls have drops, crossed by glass floors.',
      'The Field Guide has the Warden’s and the Headmaster’s notes on every Clock part and boss relic.',
      'Time Attack: practise from any Sunshard of your fastest clear, straight from the results. Practice runs are never kept.',
      'The Bellwether’s pillars now crumble after two of its charges.',
      'The last two Escort fields start you with sprays.',
      'Co-op: beasts now go for the second player’s Warden too.',
      'The test player gives up on a haul it cannot get at, instead of standing by it all day.',
    ],
  },
  {
    version: '1.22.0',
    was: '0.41.0',
    date: '2026-11-25',
    changes: [
      'Settings: keep your save synced to a file of your own as you play (in browsers that allow it). Put it in a cloud-drive folder to carry your progress between computers.',
      'The in-day HUD is now fully translatable.',
    ],
  },
  {
    version: '1.21.0',
    was: '0.40.0',
    date: '2026-11-25',
    changes: [
      'The daily challenge: a new Treasure Hunt field every day, the same for every Warden, with its own board.',
      'A new challenge, Escort: bring one slow, crawling Lodestone home through ambush after ambush. Twelve fields.',
      'The Field Guide now holds 150 relics, with eight themed sets to complete in the Escort fields and the daily challenge. Each completed set earns an outfit.',
      'Twenty new outfits, with new hats and capes for the Warden.',
      'Photo mode, from the pause menu: a free camera, filters, depth of field, and cheering Sproutlings. Save the picture.',
      'Forty-one new achievements, a few of them secret.',
    ],
  },
  {
    version: '1.20.0',
    was: '0.39.0',
    date: '2026-11-25',
    changes: [
      'Local co-op in the story and the challenges: a second player on a gamepad gets a Warden of their own and half the squad, on the same screen.',
      'Online battles: race a friend on another computer in Marble Race, Bingo Race or Dandori Duel. Host a room and read out its code; nothing but your inputs is sent, straight between your browsers.',
    ],
  },
  {
    version: '1.19.0',
    was: '0.38.0',
    date: '2026-11-25',
    changes: [
      'Replays: every Time Attack and challenge day is recorded. Watch it again from the results, or your best run on any field from the Leaderboard tab, from a quarter speed to eight times, scrubbing along the day, following the Warden or roaming free.',
      'Verified leaderboards: posted runs bring their replay, and the board replays each one to check it gives exactly the result claimed. Verified runs show a ✓.',
      'Ghost races: Watch or Race the top runs on the board. Racing sets their Warden’s path as a ghost on your next day on that field.',
    ],
  },
  {
    version: '1.18.0',
    was: '0.37.0',
    date: '2026-11-25',
    changes: [
      'Story: the first morning is guided. A fenced lawn round the Kiln, one step at a time, each waiting for you; bring the first Clock part home and the gate opens to the Quad. Returning players can skip it.',
      'Story: the first of each kind you bring in gets a short scene and something to try.',
      'Story: on the first day Ashwick warns you three minutes before sunset, rings show where your Sproutlings are safe, and nobody is lost that night. The rings show over the last minute of every day.',
      'Story: from the third day, the base camp suggests where to sharpen your dandori, by what your days show: idle hands, losses or slow hauls.',
      'Story: choose Relaxed, Normal or Hard when the story begins. It is kept with the story (the old relaxed setting moves into it).',
    ],
  },
  {
    version: '1.17.0',
    was: '0.36.0',
    date: '2026-11-25',
    changes: [
      'A title screen: the Academy courtyard at dusk, the Great Clock turning. Press any key.',
      'A new main menu: four big ways to play, and the Extras (Journal, Field Guide, Leaderboard, Achievements, Wardrobe, Settings) in a row of their own. The Wardrobe has its own screen.',
      'A tidier HUD: the essentials stay up, the rest folds behind More. The story’s clock is now a dial with sunset marked, and markers at the screen edge show where idle Sproutlings are.',
      'The kind wheel: on a pad hold D-pad right and point the right stick; on a keyboard hold Z and lean the mouse.',
      'Results show the day on two small charts, award your medal with a little ceremony, and can make a card to share.',
      'An illustrated manual, from the pause menu, with a page for every mechanic. Tips while loading.',
    ],
  },
  {
    version: '1.16.0',
    was: '0.35.0',
    date: '2026-11-25',
    changes: [
      'Story: every section hides a secret glade behind a cracked stretch of wall. Break through to find a relic found nowhere else.',
      'Story: the base camp map shows parts you have seen, and you can pin up to 12 spots on it with a click. Each section shows how much of it you have completed, and completing one earns an outfit.',
      'Hold M in play for a big map.',
    ],
  },
  {
    version: '1.15.0',
    was: '0.34.0',
    date: '2026-11-25',
    changes: [
      'Story: a second Warden, the Great Clock’s eighth gift. Switch between them with H, send half your squad to the other with G, and walk them together to merge.',
      'Story: berry bushes. Carry a berry home and it is brewed into a spray: Emberbrew makes your squad faster and fiercer for 20 seconds, Stillwater freezes nearby beasts for 8.',
      'Story: at the base camp, choose how many of each kind go out each morning, and watch the Kiln’s numbers on a graph.',
      'Everything outside the story plays exactly as before.',
    ],
  },
  {
    version: '1.14.0',
    was: '0.33.0',
    date: '2026-11-25',
    changes: [
      'Time Attack remastered: every clear earns a time medal from Bronze to Diamond, shown on the map, which also adds up your Academy time over every lesson.',
      'Ghost runs: the ghost of your fastest clear runs the lesson beside you. Turn it off in the settings.',
      'Press R to restart a lesson at once, even mid-day, straight back in without the briefing. Results show each Sunshard’s split against your fastest clear.',
      'The lessons are dressed for their settings. Nothing about how they play has changed.',
    ],
  },
  {
    version: '1.13.1',
    was: '0.32.0',
    date: '2026-11-25',
    changes: [
      'Every challenge field is now dressed for its setting, with walls and giant everyday objects round its edges. Nothing about how they play has changed.',
      'Mossback Meadow, the first Mission, teaches again: the Thornback Hedgehog that made it the hardest opener has moved to Bramble Fort, near the end. Both have new targets.',
    ],
  },
  {
    version: '1.13.0',
    was: '0.31.0',
    date: '2026-11-25',
    changes: [
      'Sound in space: everything you hear comes from where it happens round the Warden, and fades with distance.',
      'Every beast has its own voice: a call when it spots you, a yelp when hurt, a cry when it falls, and an attack warning of its own you can hear off screen, so a charge can be dodged by ear.',
      'Fields come alive with sound placed from their features: running water, rustling hedges, dripping caves, buzzing coils and crackling vents.',
      'Big hits ring on; a crowd of one sound is kept from becoming noise, but a threat’s warning always gets through. Menus tick under the pointer, typing clicks, and achievements chime.',
    ],
  },
  {
    version: '1.12.0',
    was: '0.30.0',
    date: '2026-11-25',
    changes: [
      'A new score: the music is played on real-sounding instruments (piano, pizzicato strings, harp, celesta, marimba, flute, clarinet and upright bass), made in the game itself, so nothing extra is downloaded.',
      'Leitmotifs: a theme for the Great Clock, heard on the menu and whenever a part comes home, and motifs for Ashwick, the Headmaster and the Sproutlings, woven into every area’s song.',
      'Every area’s music changes with the day: a gentle morning, the working day, and a slower, warmer sunset. Changes of mood now wait for the end of the bar.',
      'The music steps back when someone speaks and under big moments, and every sound now runs through its own channel.',
    ],
  },
  {
    version: '1.11.0',
    was: '0.29.1',
    date: '2026-11-25',
    changes: [
      'Shellback Beetles now appear in two challenge fields, Gravelmaw’s Den and Four Kinds, whose targets have been re-measured and whose leaderboards start afresh.',
      'Caves can lead further down: under the Orchard’s Root Cellar lies the Sunken Cistern, where one of the Clock’s parts now waits.',
    ],
  },
  {
    version: '1.10.0',
    was: '0.29.0',
    date: '2026-11-25',
    changes: [
      'The story’s characters come into the world: short scenes play at its beats (the first morning, each section’s first day, every Clock part coming home), with Headmaster Sprocket, Proctor Ashwick on the radio, Tindle the first Emberling, and a new face, Warden Quill. Click to move on, or skip.',
      'Characters speak in voices of their own, and so do the Headmaster’s remarks and Ashwick’s tips.',
      'The Warden’s log: every story day ends with a journal entry about what happened, kept in the Journal.',
      'The Field Guide’s beast entries open once you have beaten that beast, and every boss has a note from the Warden and one from the Headmaster. There is also a secret about why the Clock stopped.',
    ],
  },
  {
    version: '1.9.0',
    was: '0.28.0',
    date: '2026-11-25',
    changes: [
      'Two more story sections, completing the Great Clock’s 42 parts: the Clockwork Foundry, where conveyor belts carry hauls and Sproutlings where they run and the Galewing roosts on the bell tower; and the Frostglass Observatory, with spark coils, Lodestones and a great telescope that shows hidden relics when you look through it.',
      'The final boss, the Hollow Warden: in each of its four phases only one kind of Sproutling truly hurts it, and the boss bar tells you which.',
      'A finale: the Great Clock in the Academy courtyard, your ending, and the credits. Every section stays open afterwards.',
    ],
  },
  {
    version: '1.8.0',
    was: '0.27.0',
    date: '2026-11-25',
    changes: [
      'A new story section: the Sunken Orchard, an old fruit orchard half drowned by a burst cistern. It opens once six Clock parts are home.',
      'Ten more parts of the Great Clock to find, across the Crate Yard, Watering Can Island, the Root Cellar under the great tree, and the Mire Lord’s pond. Two of them need gifts from the Quad’s parts.',
      'Water everywhere: bring Dewlings. Bridges to build, a bramble door, a hidden store, a cave, and twenty-odd beasts including Pike Newts, Pollen Moths and a wasp nest.',
      'Treasure carried home in a story cave now counts for the section, and stays taken.',
    ],
  },
  {
    version: '1.7.0',
    was: '0.26.0',
    date: '2026-11-25',
    changes: [
      'The story is ready for more of the grounds: each section keeps its own progress, and the base camp lists them, opening each once enough Clock parts are home. Your story so far carries on as the Wild Quad’s.',
      'The Great Clock’s gifts: each of the first seven parts home grants a lasting ability, from a longer whistle and a quicker Kiln to a lantern for caves. Two parts in the Quad can only be reached once you have the right gift.',
      'Stakes: the Clock should strike for the first day of term, 30 days in. Three endings depend on how many parts are home and when. Turn on “Relaxed story” in the settings to take as long as you like.',
      'Fog of war: the base camp map and the minimap show only the ground you have explored. Clock parts still out appear on the map once the Clock can chime for them.',
    ],
  },
  {
    version: '1.6.0',
    was: '0.25.0',
    date: '2026-11-25',
    changes: [
      'Bosses are now set pieces: the first time you rouse one on a field, it gets an intro with its name and title (click to skip), and every boss fights in three phases, marked on its health bar.',
      'The Gravelmaw now burrows and comes up under your squad in its last phase; the Lanternroot sprouts Bogspitters and regrows its knots faster.',
      'Two new bosses, each with a new Mission: the Galewing in The High Wind, which dives from out of reach and then lies open on the ground, and the Mire Lord in The Mire, which spits waves of pond water that only Dewlings can swim through.',
      'Every boss drops a named relic of its own for the Field Guide, and boss music has its own key for each boss and quickens with each phase.',
      'The boss lessons’ arenas are dressed to match. Their Time Attack targets and the targets of a few challenge fields with bosses have been re-measured.',
    ],
  },
  {
    version: '1.5.0',
    was: '0.24.0',
    date: '2026-11-25',
    changes: [
      'Eight new beasts, each with a trick of its own: the Pollen Moth (flies out of reach of anyone on foot and carries Sproutlings off), the Burrow Grub (hides underground and erupts under hauls), the Shellback Beetle (flip it with Stonelings), the Sleeper Slug (beat it before it wakes), the Pike Newt (hunts in and beside water), the Thornback Hedgehog (spines, unless it is curled up), the Mimic Cap (a Glowcap that bites) and the Spark Wasp Nest (its wasps cannot sting Sparklings).',
      'All eight roam the Wild Quad in the story, and seven of them now appear in two challenge fields each. Those fields have new Platinum and Diamond targets, and their leaderboards start afresh.',
      'The Field Guide has a new Beasts section with a note on how to deal with each one.',
    ],
  },
  {
    version: '1.4.1',
    was: '0.23.1',
    date: '2026-11-25',
    changes: [
      'A lost Sproutling’s last moment now shows how it went: burned to ash, sinking under the water, jolted rigid by a spark, or flattened.',
      'Butterflies flutter over outdoor fields, and idle Sproutlings hop off after any that come close.',
    ],
  },
  {
    version: '1.4.0',
    was: '0.23.0',
    date: '2026-11-25',
    changes: [
      'Story: your Sproutlings now wait in the ground round the Kiln each morning. Pluck them with the interact key, or hold it to sweep up a whole patch.',
      'Story: Sproutlings grow from leaf to bud to bloom, by living through days or by drinking Dewdrops of nectar from plants and beaten beasts. Buds are 15% faster, blooms 30%, and you can see a bud or a flower on their heads. Your squad keeps its growth from day to day.',
      'Every kind has its own voice: Emberlings bright, Stonelings low, Dewlings bubbly and Sparklings buzzy. They call out when thrown, landing, lifting, plucked, rescued or in trouble, chant "heave-ho" in time while carrying, and cheer when a haul comes home. A big crowd is kept from turning into noise.',
      'A lost Sproutling’s spirit rises in its kind’s colour, with a soft bell.',
      'Idle Sproutlings fidget: they sit down for a rest, hop, wave at the Warden, cheer near the Kiln when something comes home, and cower when a beast is on the hunt nearby.',
      'Challenges, Time Attack and Battles play exactly as before.',
    ],
  },
  {
    version: '1.3.0',
    was: '0.22.0',
    date: '2026-11-25',
    changes: [
      'The ground comes alive: paths of bare soil worn from the Kiln to every treasure, soil round the feet of walls and along the water, and moss in the shade of walls.',
      'Meadow, marsh and dusk fields are ringed by giant grass and flowers that sway in the wind, with lily pads on the marsh water. Lower graphics settings draw fewer of them.',
      'New water: deeper in the middle, foam along the banks, and ripples round every Sproutling wading through it.',
      'In the story the sun now sets over the last 90 seconds of every day, so the light itself tells you it is time to gather your Sproutlings in.',
      'Mist over the marsh and at dusk, and shafts of light through the glass roof of the Terrarium.',
      'A new Comfort setting turns off the miniature blur at the top and bottom of the screen.',
    ],
  },
  {
    version: '1.2.0',
    was: '0.21.0',
    date: '2026-11-25',
    changes: [
      'A new look for the whole game: soft toon shading in three bands with a warm rim light on everything, and ink outlines round walls, creatures, Sproutlings and treasure on medium and high graphics.',
      'The garden at insect scale: walls can now be giant everyday things (clipped hedges, garden brick, flowerpots, picket fences, books, roof tiles, roots, greenhouse glass and clockwork gears), and fields are dressed with giant flowerpots, watering cans, trowels, gloves, teacups, pocket watches and more.',
      'Many Hands, Over the Wall, Seedbed and Pod Orchard are the first fields dressed this way. Nothing about how any field plays has changed, and no leaderboard was reset.',
    ],
  },
  {
    version: '1.1.1',
    was: '0.20.1',
    date: '2026-11-24',
    changes: [
      'Plays offline once opened, and installs to a home screen or desktop like an app, with its own icon.',
      'If your saved progress ever cannot be read, it is kept safe instead of being replaced, and offered to you as a download. Future changes to the save format upgrade old saves step by step.',
      'A crash in the 3D view now shows Try again and Back instead of a blank screen. Errors are noted on your device only (Settings, Error log) so you can copy them into a bug report.',
      'The Academy\u2019s test player no longer gets stuck on a haul or a beast it cannot reach to throw at, such as a Span-log behind a closed gate. Four challenge fields and Rush Hour have new Platinum targets measured with it (Spark Hedge, Bridge Builders, Gatekeepers, Masterwork); their Academy boards start afresh.',
      'A Language setting, and the groundwork for translations: the menus, the base camp, the challenge list and the pause menu read their text from translation tables, with a test language that shows anything not yet translated. Credits are on the menu.',
      'Behind the scenes: tests run in seconds (the whole-day test-player runs are separate), and every change is checked automatically, including playing every mode in a real browser.',
    ],
  },
  {
    version: '1.1.0',
    was: '0.20.0',
    date: '2026-11-24',
    changes: [
      'Gamepads: play the whole game on a controller. The left stick moves, the right stick aims (with aim assist that snaps onto a nearby job, which can be turned off), RT throws, LT whistles, A charges, B dismisses, X goes down or knocks, LB and RB step through the kinds, Y pulls out to the tactical view, View fast-forwards and Menu pauses. In menus the D-pad or left stick moves between buttons, A chooses and B goes back. Prompts on screen show the pad\u2019s buttons while a pad is in use.',
      'Every control can be rebound, in Settings under Controls: two keys or mouse buttons and a gamepad button for each action. A key already in use is moved rather than shared, and you are told what lost it. Esc and the pad\u2019s Menu button always pause. Proctor Ashwick\u2019s tips name the keys and buttons you actually have.',
      'Each kind of Sproutling now has its own head shape as well as its colour (Emberlings a flame tuft, Dewlings a droplet, Stonelings a square cap, Sparklings a zig-zag bolt), with matching icons on the HUD, so the kinds can be told apart in greyscale.',
      'Colour palettes for red-green and blue-yellow colour blindness recolour the kinds, the rings that warn of an attack landing and the medal colours, chosen so every pair stays far apart for those players.',
      'Comfort settings: text and menu size from 90% to 150%, reduced motion (no shake, punch or freeze-frames, calmer bursts, no pulsing menus; on by default if your system asks for less motion), a high-contrast HUD, whistle and fast-forward that toggle instead of being held, and a throw arc that always shows.',
      'Briefings, the pause menu and the results are announced as dialogs to screen readers, and the results say the outcome in one sentence. Every menu can be reached with the keyboard or a pad, with a visible focus ring. Esc goes back from any menu screen to the main menu.',
      'New keys: X steps back through the kinds, = and - zoom, and P pauses as well as Esc.',
    ],
  },
  {
    version: '1.0.1',
    was: '0.19.1',
    date: '2026-11-24',
    changes: [
      'Much faster to start: the first screen now loads about a tenth of what it did (190 KB instead of 2.2 MB, gzipped). The 3D scene and the physics engine load quietly in the background while you are on the menus, and a glowing Kiln shows if a day is ready before they are.',
      'Smoother on high graphics: ambient occlusion now works from the depth the scene already drew instead of drawing the whole scene a second time, and tiny parts no longer cast shadows nobody can see. The largest fields draw about half as much per frame.',
      'Press F3 during a day for a performance readout: frame rate, frame time, draw calls, triangles and the simulation\u2019s time.',
      'On a slow device, the first day measures how smoothly it runs and lowers the graphics once if it needs to, and says so. It never raises them, and never overrides a level you chose.',
    ],
  },
  {
    version: '1.0.0',
    was: '0.19.0',
    date: '2026-11-24',
    changes: [
      'A new Story, in the spirit of the first game of the genre: an open expedition into the Wild Quad beyond the Academy\u2019s east gate, to bring home the twelve parts of the stopped Great Clock. Go anywhere, in any order, over as many days as it takes. Everything you do stays done: relics brought home, beasts beaten, gates broken (or half broken), bridges built (or half built) and beacons lit are still that way the next day.',
      'Sunset matters in the story: whoever is not in your squad, or near the Kiln or a lit beacon, when the sun goes down is lost. The Headmaster calls it a minute before. The Sproutlings who make it home wait in the Kiln for tomorrow, and new kinds are found as seed pods out in the Quad. Plan each day from the base camp, with a map of the Quad, the Kiln\u2019s stock and the Clock\u2019s parts.',
      'The lesson run that was the story is now Time Attack: the same thirty lessons in order on the Academy map, every clear timed against your best and the Academy\u2019s own pace.',
      'Every challenge has twelve fields of its own, built for its rule, instead of reusing the lessons: pod orchards and Mossback pastures for the Growing Season, hoards of twins, Dewglass and Lodestones for the Treasure Hunt, herds, packs and the great beasts for the Mission, routing puzzles of gates, bridges, beacons and ledges for the Dandori Challenge, and careful hazard puzzles for the Lean Squad Trial. The first three of each are open; each one after opens with a medal on the one before.',
      'Each challenge follows its own rules. The Lean Squad Trial has no clock at all: the Kiln grows nothing, every Sunshard must come home, and medals go by how many Sproutlings you lose. A Growing Season\u2019s medals go by your headcount at sunset. Every field\u2019s Platinum is set by the Academy\u2019s test player playing it under that challenge\u2019s rules.',
      'Runs from challenges played on lessons in 0.18.0 stay on their lessons\u2019 boards, closed to new runs. Achievements that counted lessons with medals now count challenge fields, and three new ones follow the Great Clock.',
    ],
  },
  {
    version: '0.18.0',
    date: '2026-11-23',
    changes: [
      'Ways to play, in the spirit of the classics of the genre: the main menu now offers Story, Challenges and Battles.',
      'The story is played from an illustrated map of the Academy grounds: a region for each term round the Academy, the trail through every lesson, the Undercroft beneath, and caves beside the lessons that lead to them. The story keeps no score now: bring every Sunshard home to clear a lesson and open the next. It counts the days you take, and the results show what the day did.',
      'Five challenges, each with its own rule, medals and Academy board: Growing Season (your headcount at sunset), Treasure Hunt (treasure, survivors and time, with a Perfect Bloom for losing nobody), Mission (the time bonus only on a 100% clear), Dandori Challenge (weight home, and seconds once everything is collected) and the Lean Squad Trial (no new Sproutlings at all). The HUD shows your score so far and the next medal, and the day can be ended early from the pause menu.',
      'Collecting everything now matters: in the Mission, the Dandori Challenge and the Trial, Platinum and Diamond need every Sunshard, every beast and every carcass, at a pace measured for collecting everything.',
      'Glowcaps add to a challenge score on their own line but never count for a medal, so they can neither block one nor buy one.',
      'Three battles against a CPU rival working their own copy of the field, shown on a second map: Marble Race, Bingo Race and Dandori Duel, against Cadet Pell, Warden Quill or Proctor Ashwick.',
      'Twin pairs are easy to tell apart: each pair in a lesson has its own colour, marker shape and letter on the field, the minimap and the briefing, and once the first half is home the HUD counts down the seconds left to bring the other.',
      'Achievements reworked for the new modes, and 10 new ones: Perfect Bloom, a medal in every challenge, battle wins, beating Proctor Ashwick and more. Old saves keep their progress: lessons passed under the old ranks count as cleared, and their runs stay on the Classic board.',
      'Fix: on Hard, pausing could rebuild the day from the start.',
    ],
  },
  {
    version: '0.17.1',
    date: '2026-11-21',
    changes: [
      'Fix: Diamond was impossible on some lessons (The Guard among them) because Glowcaps counted towards the rank but sprout after the Diamond time. Glowcaps now add to your score but never to your rank, so Diamond never waits for one. Twin pairs and Dewglass, which are there from the start, still count.',
      'The results tally shows the ranked score, then the Glowcaps on top, then the total; the HUD and the briefing list Glowcaps as extras, apart from the bonus that counts.',
      'A test now checks that every lesson can reach Diamond at its Diamond time without a single Glowcap.',
      'Runs already on the Academy board from 0.17.0 stay there, checked against the rules they were played under. The board now only resets a lesson when its layout changes, never for new wording or rank targets.',
    ],
  },
  {
    version: '0.17.0',
    date: '2026-11-19',
    changes: [
      'The leaderboard is automatic: every new personal best is posted to the Academy board by itself, with your Warden name, and shows up at once. Set your name, or turn posting off, on the Leaderboard tab. There is still no server: runs travel through a free public relay and a scheduled GitHub Action keeps the board in the game\u2019s own repository.',
      'A clearer score. The results tally now separates required treasure (Sunshards, x of y) from optional bonus treasure (Glowcaps, twin pairs on time, Dewglass kept whole, x of y), and shows the Sproutlings you ended with, lost, and the most the lesson could end with.',
      'Under the tally, Next shows how far the next rank is and exactly where the day left points behind, biggest first: Sunshards left out, each kind of bonus missed, Sproutlings lost, then time. When nothing else was missed it says plainly that only time stands in the way.',
      'The HUD counts Sunshards and bonus treasure separately, and every briefing lists what is required and what is optional, and what the optional treasure is worth.',
      '39 new achievements, 66 in all: rank milestones up to twenty Diamonds, Full Basket and the other bonus feats, a feat for each kind\u2019s special job, rescues, growing, caves, flawless boss fights, photo finishes, chains, pacifist days, Hard feats, and the leaderboard.',
    ],
  },
  {
    version: '0.16.0',
    date: '2026-11-18',
    changes: [
      'Sproutlings: the Kiln now grows four kinds. Emberlings are fireproof and hit hard; Dewlings wade, carry straight through water and shrug off drips; Stonelings lift like two, hit like three and crack crystal; Sparklings are quick, thrown farthest and unharmed by sparks. Choose which kind to throw with 1 to 4, C, the kind chips or the Kind button.',
      'New hazards made for them: flame vents that burst on a beat, spark coils that arc between their pylons, and shards sunk in ponds and rivers. A Sproutling caught by a vent catches fire and one that lands in water flounders; whistle it within three seconds or it is lost.',
      'Seed pods grow their own kind, and anything else grows whichever kind carried it home; the Kiln never lets a kind of the day die out, so no job is ever shut for good. Each kind is introduced by Ashwick in its own lesson (Dewlings in 6, Stonelings in 8, Sparklings in 11), and every lesson after that has work for its squad. The briefing shows the day\u2019s squad, and the Field Guide describes all four.',
      'Every lesson is fuller: Glowcaps, Sapdrops, mounds, twins, Dewglass and Lodestones now appear from the first term on, alongside the new vents, coils, ponds and crystal vaults.',
      'The squad no longer dodges by itself: it follows the Warden into a charge lane or a slam ring, and dies there. Lead it out.',
      'Caves are part of the day now. Going down a way down pauses the surface, clock and all, takes the squad with you, and the same stair brings everyone back up to carry on. Relics found below go to the Field Guide.',
      'Six ranks: Copper, Bronze, Silver, Gold, Platinum and Diamond. Platinum is much harder: its time is now the test player\u2019s own clear time, and both Platinum and Diamond need every Sunshard home. Diamond asks for the day in 85% of the Platinum time. New achievement and outfit for Diamond.',
      'Leaderboard: your ten best runs on every lesson, and the Academy board, kept as issues on the game\u2019s GitHub repository with no server of its own. Post a run from the results screen; every entry is signed and checked against the lesson\u2019s rules before it is shown.',
    ],
  },
  {
    version: '0.15.0',
    date: '2026-11-17',
    changes: [
      'The Grand Curriculum: five final examinations (lessons 23 to 27) in the old Terrarium under the Academy, each at least three times the size of an early lesson. Terrace Gardens, The Long Drop, Crystal Conservatory, Clockwork Causeway and Restoration Day each add one routing idea of their own.',
      'Raised terraces with cliffs and stone stairways. Emberlings can be thrown up a cliff, but what they carry has to come down by the stairs or off a ledge.',
      'One-way ledges: hauls and the Warden can drop off them, and nobody can climb back up. They are the fast way home.',
      'Crystal gates seal off whole wings; outposts beyond them move your base forward once they are lit.',
      'The Relics of Harmony: every Sunshard is now set into a named relic, such as the Sun-Drenched Pocketwatch, the Gilded Acorn or the Porcelain Teacup, each modelled and announced by name as it comes home. The new Field Guide shows every relic you have recovered, turning on a stand.',
      'Headmaster Sprocket of the Grand Botanical & Clockwork Academy comments on your day: openings, chains, rare relics, disasters and milestones, and gives a verdict on the results screen. He can be turned off in Settings.',
      'Emberlings rebuilt: legs and feet that step with their speed, arms, woven baskets, and a leafy head-sprout on a spring. They lean into turns, look round and chat when idle, flip through the air with wind trails, squash on landing, heave together under a load, sweat under heavy ones, and leap back with wide eyes when danger comes.',
      'The Warden rebuilt too: stepping legs, swinging arms, a sprung hat and pack lamp, and flapping coat tails.',
      'The world is older: long walls are now ruined brickwork with moss on top, and the fields have broken pillars, stone arches, half-buried brass gears and fallen leaves. Grass parts round the Warden and the squad.',
      'V (or the Map button) pulls the camera out to a tactical view of the whole course. Markers at the edge of the screen point home and to the nearest relic nobody has lifted.',
      'Side lessons are renumbered 28 to 30. Two new achievements: Restorer and Curator.',
    ],
  },
  {
    version: '0.14.0',
    date: '2026-11-17',
    changes: [
      'Personal-best splits: every Sunshard you bring home is compared with the same shard on your fastest clear, shown at the Kiln and as a PB chip on the HUD. Results show your clear time against your best.',
      'Delivery chains: Sunshards and Glowcaps arriving within six seconds of each other build a chain, with a rising chime and a banner. It is for show, and the results show your longest chain.',
      'Big moments hit harder: a brief freeze and a camera punch when an enemy falls, a gate breaks, a shield drops, a bridge is finished or a boss changes phase.',
      'The camera leans a little toward where you aim, swoops down at the start of a day, and circles the whole map while the briefing is up. The briefing now sits to one side on wide screens so the map can be seen.',
      'The last thirty seconds pulse red at the edges of the screen.',
      'Results tally up line by line and the medal stamps down with its fanfare. On wide screens the medal and buttons sit beside the journal and targets, so nothing is scrolled out of view.',
      'Wardrobe: eight outfits for the Warden, earned with medals, boss wins, Hard mode and one less obvious place. Choose one under Wardrobe & settings.',
      'The lesson list opens with a title and a Continue button that takes you to the next lesson to pass.',
    ],
  },
  {
    version: '0.13.0',
    date: '2026-11-17',
    changes: [
      'The Depths: three new cave lessons under the Academy. The Cistern (a flooded hall to bridge), Skitter Warren (fifteen chambers of Skitters) and The Root Cellar (a Lanternroot in the dark).',
      'Each is reached by an old way down hidden in lessons 19, 20 and 21. Walk onto it to find the lesson for good; you can go straight down, or play it later from the lesson list.',
      'The back room: looking around is now smooth on phones (drag to look), it fits tall screens, and it is lighter to draw on phones.',
      'The back room has its own slow, dark jazz: walking bass, brushes, low chords and a tenor, over a crackling record.',
      'More sounds at the table: the regulars mutter when they speak, a chime when it is your turn, a swell for an all-in, chips raked to the winner and every card dealt.',
      'Sound now starts reliably on iPhone and iPad after the first tap.',
      'New achievement: Spelunker.',
    ],
  },
  {
    version: '0.12.0',
    date: '2026-11-17',
    changes: [
      'A story: four terms and an ending. Proctor Ashwick briefs you before every day, a journal fills in as lessons are passed, and the lessons are grouped by term.',
      'A dungeon lesson, The Undercroft (22): dark tunnels and rooms, a chasm to bridge, rubble to break, packs of Skitters, and a new boss, the Snuffer, which can only be hurt inside the glow of a lit beacon.',
      'Beacons: walk up to a cold beacon to light it. Hauls then go to the nearest light instead of all the way back to the Kiln, and new Emberlings hatch where their pod was delivered.',
      'Each term has its own setting: spring meadow, autumn, misty marsh, dusk, and the cave, with its own ground, trees, sky, weather in the air and music.',
      'New sound: effects are placed left and right by where they happen, with reverb to suit the setting, Emberling voices, footsteps, ambience (birds, wind, frogs, crickets, dripping rock) and a medal fanfare for each rank.',
      'New music: a tune for each term, the menus and boss fights. It adds drums when danger is close and speeds up for the last thirty seconds.',
      'Advice during a day from Proctor Ashwick: controls in the first lessons, then only what you seem to be missing. It can be turned off in Settings.',
      'Hold Shift to fast-forward, hold Tab to look at your idle Emberlings, and press R on the pause or results screen to restart.',
      'A boss far across a big map no longer shows its health bar until you meet it.',
      'Difficulty re-measured on every lesson with the test player (see BALANCE.md). Platinum is tighter on Gravelmaw\u2019s Pit, Rush Hour, The Bellwether and Graduation Day, and a little more forgiving on Final Exam and Glass River.',
      'Fix: an enemy shaking Emberlings off next to a thin wall could drop them on the far side of it.',
      'There is said to be a small door somewhere under the Academy. The Emberlings deny it.',
    ],
  },
  {
    version: '0.11.0',
    date: '2026-11-16',
    changes: [
      'Five new lessons (17 to 21) on much bigger, branching maps: a central hub with several ways home, rivers and optional side areas.',
      'New jobs: mounds that idle Emberlings dig up, and Span-logs that build a bridge when enough reach a riverbank.',
      'New hauls: Sapdrops speed every haul up for 30 seconds, twin shards pay a bonus when both arrive within 10 seconds, Dewglass cracks if its crew breaks up, and Lodestones crawl until fully crewed.',
      'Easier to see danger: a red bite zone, a "!" over hunting enemies with a line to their target, a hunting ring as you approach, a shake gauge, flashing workers who are about to be hit, and stars over dazed ones.',
      'A minimap, and red arrows at the screen edge pointing to Emberlings in danger off screen.',
      'More detailed creatures: Emberlings have arms and legs and lift their hauls; enemies walk on legs, have eyes and jaws, and flash when hit.',
      'Labels, health bars and score popups stay sharp on High graphics.',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-11-16',
    changes: [
      'Hard mode: switch between Normal and Hard on the lesson list. A lesson opens on Hard after Gold on Normal.',
      'On Hard, enemies have 25% more health and strike sooner, the Warden has two hearts, drips are deadly, each lost Emberling costs double and the day is 10% shorter.',
      'Hard keeps its own best rank and score for every lesson, and they count towards the academy total.',
      'Two new achievements for Hard mode.',
      'Fix: each dew drip fell twice, and a Glowcap could sprout twice.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-11-16',
    changes: [
      'Six new lessons (11 to 16), including three boss fights: the Gravelmaw, the Lanternroot and the Bellwether.',
      'Bosses are armoured or shielded. Each has a moment to strike, shown on its health bar across the top of the screen.',
      'Bramble gates block the way home until broken. Dew drips knock carriers off their haul. Glowcaps sprout mid-day for bonus score.',
      'Harder: Platinum times are 10% slower than a test player (30% on the first three lessons), and Gold needs 85% of par.',
      'New look: soft shadows, ambient occlusion, glow, a miniature depth-of-field blur, textured lawn, boulders and clay, wind in the grass, clover and mushrooms.',
      'Graphics setting (Low, Medium, High) replaces the shadows switch.',
      'Off-duty Emberlings scramble out of boss slam rings and charge lanes.',
      'Five new achievements.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-11-13',
    changes: [
      'Touch controls for phones and tablets: a joystick to move, touch the field to throw, and Whistle, Charge and Dismiss buttons.',
      'Hold the Whistle button and drag to move the call circle. Pinch with two fingers to zoom.',
      'The HUD is compact on small screens and keeps clear of notches, and tall screens start zoomed further out.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-11-13',
    changes: [
      'Enemies fight back. A Mossback shakes attackers off sooner and bites the dazed: whistle them clear in time.',
      'Two new enemies: the Ramhorn, which charges through the squad and then stands winded, and the Bogspitter, which lobs globs from range.',
      'Every attack is telegraphed, and a hit knocks the Warden back.',
      'Charge order (F or middle mouse) sends the whole squad at the cursor. Throws aimed near an enemy home in on it.',
      'Emberpods: light hauls that hatch into two new Emberlings.',
      'Sound effects and music, with volume sliders in Settings.',
      'Particles, camera shake, score popups, a throw arc, scenery, and light that turns to sunset as the day runs out.',
      'The HUD shows a day bar marked with the Gold and Platinum deadlines.',
      'Lessons 3 to 10 are rebalanced for the new enemies. Earlier best scores are kept.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-11-13',
    changes: [
      'Settings & save shows the game version and this revision history.',
      'Save files use a protected .dandori format. A file that has been edited or damaged is refused.',
      'Old .json save files can no longer be loaded. Download a new save file to keep a backup.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-11-13',
    changes: [
      'Platinum is reachable on every lesson. Lesson 1 used to need a finish at 0 seconds.',
      'Each lesson has a Platinum finish time; Gold and Silver need 80% and 55% of its score.',
      'The lesson list, pause menu and results screen show the score and time each rank needs.',
      'Leftover time rounds up, matching the on-screen clock.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-11-13',
    changes: [
      'Download progress as a save file, load it back, or erase all progress.',
      'Settings: shadows, carrier counts, health bars, pause when away and zoom speed.',
      'Esc opens a pause menu with resume, restart, settings and quit.',
      '15 achievements, announced on the results screen.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-11-13',
    changes: [
      'Five new lessons: Divide and Conquer, The Gauntlet, Growing Pains, Switchbacks and Final Exam.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-11-10',
    changes: [
      'Lesson select with five lessons. Silver or better unlocks the next one.',
      'Next lesson and quit buttons, and a best rank and score for every lesson.',
      'A day now ends when no Emberlings remain.',
      'Mossbacks bite and shake off attackers more slowly.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-11-10',
    changes: [
      'First playable version: throw, whistle and carry Sunshards to the Kiln before the day ends.',
      'One lesson, Mossbacks, and Bronze to Platinum ranks.',
    ],
  },
];

export const GAME_VERSION = CHANGELOG[0].version;
