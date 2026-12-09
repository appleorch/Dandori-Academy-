/**
 * The in-game manual's pages and the loading screens' tips: plain data, so every mechanic has a
 * page and a test can check none is left out.
 */

export type ManualPicture =
  | 'throw'
  | 'whistle'
  | 'kinds'
  | 'carry'
  | 'beasts'
  | 'gates'
  | 'day'
  | 'story'
  | 'wardens'
  | 'modes';

export interface ManualPage {
  id: string;
  title: string;
  picture: ManualPicture;
  lines: readonly string[];
}

export const MANUAL: readonly ManualPage[] = [
  {
    id: 'throw',
    title: 'Throwing',
    picture: 'throw',
    lines: [
      'Your squad follows the Warden. Aim with the mouse or the right stick and throw (left mouse, RT) to send the Sproutling at the head of the line where the cursor points.',
      'Hold to keep throwing. A Sproutling thrown at treasure picks it up; thrown at a beast, it clings on and fights.',
      'The throw picks its own arc. Aimed up onto a ledge or over a wall, it goes as a lob, high over the top, and the aim arc turns gold. Anywhere else it is thrown flat, with a low pale arc.',
      'Send a whole crew at once: double-click (or double-tap) a haul to send just enough to lift it, or hold still on it for a moment to send a full crew, the fastest. The squad’s nearest go, Dewlings if it is in the water.',
      'Charge (F, A) sends the whole squad running to the cursor at once, in a wedge with its point where you aim.',
    ],
  },
  {
    id: 'whistle',
    title: 'Whistling and dismissing',
    picture: 'whistle',
    lines: [
      'Whistle (right mouse, Space, LT) to call every Sproutling inside the ring back into the squad. Hold it and the ring grows.',
      'A Sproutling on fire or out of its depth can be saved by a whistle in time.',
      'Dismiss (Q, B) sets the squad down where it stands. Idle Sproutlings wait; the HUD counts them, and markers at the screen edge show where they are. Walk right past one later and it falls in behind you.',
      'Where a Sproutling is lost, a picture of what took it floats up for a moment: 🔥 fire, 💧 water, ⚡ a shock, 💥 a crushing blow, 🦷 a bite. The map marks it too, and the day’s card counts them.',
      'The HUD keeps calm: the squad shows the kind you throw and its total, and opens to each kind’s count when you change kind or tap it. Shards, coins and health open when they change, and the medal marks on the day bar show only as their time nears. More opens everything.',
      'On a phone, press and hold the Warden to whistle (drag to carry the ring out) and double-tap the Warden to dismiss.',
    ],
  },
  {
    id: 'kinds',
    title: 'The four kinds',
    picture: 'kinds',
    lines: [
      'Emberlings are fireproof and hit hard. Dewlings wade through water. Stonelings lift like two and crack crystal. Sparklings shrug off sparks and fly farthest.',
      'Each kind walks its own way (Emberlings bounce, Dewlings waddle, Stonelings stomp, Sparklings skitter, Thornlings march) and wears its own crown. Big kind crowns, in Settings, draws the crowns half as big again.',
      'Choose the kind to throw with 1 to 5 (6 throws whoever is nearest), cycle with X and C, or on a pad hold D-pad right and point the right stick at the kind wheel. On a phone, tap Kind for the next, swipe up or down on it to step through, or hold it for the wheel.',
    ],
  },
  {
    id: 'carry',
    title: 'Carrying home',
    picture: 'carry',
    lines: [
      'Every haul shows how many Sproutlings it needs. Once enough are lifting it, they carry it to the Kiln; more make it go faster.',
      'Pods grow new Sproutlings. Beasts beaten can be carried home too. Dewglass shatters if dropped, and Lodestones crawl away.',
    ],
  },
  {
    id: 'beasts',
    title: 'Beasts and bosses',
    picture: 'beasts',
    lines: [
      'Watch for the tell: a beast winds up before it bites or charges, and the ground it will hit flashes. Whistle your squad clear.',
      'Fights have a rhythm. Throw a Sproutling onto a beast’s back (from behind it) and it staggers, stars round its head. While a beast is open (staggered, winded after a charge or a slam, a beetle flipped, a grub surfaced) every Sproutling thrown at it lands twice as hard. A beast can only be staggered once every few seconds, so time your volleys.',
      'Bosses change as they are hurt. The bar under the name shows where each phase begins and what the boss is weak to now.',
    ],
  },
  {
    id: 'gates',
    title: 'Gates, bridges and beacons',
    picture: 'gates',
    lines: [
      'Throw Sproutlings at a gate to break it: bramble for anyone, crystal for Stonelings only. A cracked stretch of wall may hide a secret.',
      'Logs carried to a gap build a bridge. Beacons lit by Sparklings light the dark and, in the story, keep your squad safe at sunset.',
    ],
  },
  {
    id: 'day',
    title: 'The day',
    picture: 'day',
    lines: [
      'Every day has a clock. In Time Attack, bring every Sunshard home as fast as you can; in the story, everyone away from the Kiln and the lit beacons at sunset is lost.',
      'Carriers chant as they go, louder and higher the fuller the crew, but only near the Warden, so a busy field never turns to noise. Each kind of haul has its own jingle as it lands: a Clock part’s low bell, a relic’s music box, Dewglass ringing, a Lodestone’s clang.',
      'Listen as well as look: a bright two-note chime means a crew has lifted its haul, a falling note means a Sproutling has stood idle since its last job, and a sharp double beep means one is in danger. Each is heard from where it happens.',
      'On the day’s card, ▶ Watch the day plays your route over the map in a few seconds, with each haul flashing as it lands at the Kiln.',
      'Plan the day on the map: hold a finger still on a spot (or right-click it) to drop a numbered pin, up to three. They show faintly in the field, and each clears itself when the Warden gets there; tap one on the map to take it away.',
      'On the map the Sproutlings show as coloured blobs, one per crowd, and beasts you have seen as red rings.',
      'Keep your eyes open: once in a long while a Sproutling turns up golden, or a beast in a pale coat. Walk near enough to see one and the Field Guide notes it under Rare sights. They are only a look; they play like any other.',
      'A Sproutling left with nothing to do sits down with a “?” over it, big enough to spot from the map. The Idle count shows only while someone is idle.',
      'Hold Shift (View) to fast-forward while everyone is busy (on a phone, tap ▶▶ when it shows), Tab to look at idle Sproutlings and M for the full map. Zoom out as far as it goes and keep going (pinch, wheel or the D-pad) to jump out to the map of the whole field; there a tap or click sends the Warden walking. Zoom back in to come down again.',
    ],
  },
  {
    id: 'story',
    title: 'The story',
    picture: 'story',
    lines: [
      'A new story starts straight on the field. On the first morning a mint ring shows the next thing to do; if it is still not done after a while, a finger shows the move (on a phone), and only then does Ashwick say it. Skip the guide whenever you like.',
      'When the sun sets, the field shows who is safe: a mint ring under everyone inside the Kiln’s or a lit beacon’s circle, a red one under those left to the night. Nobody runs home on their own. Tap to go on.',
      'Each day you bring parts of the Great Clock home, and back at camp they all fly up to it together. What you break, build and beat stays that way. The Kiln keeps everyone who made it home.',
      'Pin up to three goals at the home base (tap the goal under the buttons): the story’s lead, the parts and relics still out, achievements under way. They show at home and on the field.',
      'Some bosses change their ground as they weaken: the Mire Lord’s pond rises at each phase, unless its sluice has let it down.',
      'Ivy creeps up the stopped Clock a little each day; every part brought home cuts some back.',
      'To go back where you were last, walk out through the gate in the south hedge, past the pond. Board the ship to choose anywhere else on the globe, or to pack supplies.',
      'Story scenes play while the day goes on: Tindle speaks in a bubble over your Warden, the others on the radio. Walk away to skip the rest.',
      'Halfway through the story, something takes back one of the places you have opened up. What is home stays home, but the paths there will need clearing again.',
      'Once the Clock is whole, every section has a second round: its beasts have moved, two last relics are out where its first Clock parts lay, and the weather is rougher.',
      'From day 6 you can go at dusk instead: a short, dim day with every beast beaten there back, glowing and fiercer, and every Glowcap worth double. At nightfall only the safe rings count, not following the Warden. Then it waits three days.',
      'Now and then a section you have been to before has an event for the day, told with the weather: a nectar shower, a migration of beasts, or a glowing fog full of Glowcaps. Some evenings a trader visits the base with supplies at half price.',
      'Once the Foundry is open, Warden Quill lives at the base by the notice board. Talk to Quill for a blunt word on how your squad did yesterday.',
      'On the last three Escort fields you see a person from the story along their way instead of a relic. Go to them to set them off, keep close or they wait, and keep the beasts off them: the hearts over their head are all they have.',
      'On an Expedition some floors have two ways down, each to a cave of its own: take whichever you stand by, and everyone comes back up the way they went. Seed pods and Sapdrops left by a stair go down with the squad, and a seed pod brought down grows Sproutlings even below.',
      'On the Bell Tower Rooftops the wind gusts in bursts along certain stretches of roof, pushing whoever stands there downwind, off the edge if the roof ends. Watch for the streaks before each burst, and wait it out.',
      'In the Ice House Grounds the crossings are pond ice: they bear only so much carried weight before they crack into open water. Cross quickly, carry light, or go round. They freeze again overnight.',
      'Parts brought home give the Clock’s gifts: a radar, a louder whistle, a bridge kit, a lantern for caves and more. At the base camp, plan who goes out and pin spots on the map.',
      'In build mode, moving a building is free, and Undo move puts the last one back.',
      'Talk to the people at home now and then: what they say moves on with the story, and they notice new buildings, new ways and friends brought home.',
      'Every relic comes home in a crate, and the spare parts pile up on the dock by the pier. Spend them on a bridge to the pond’s island, a lift up the hill or stairs up the Clock’s tower: the home grows, in any order you like.',
      'Each new place has a plot for a building of its own, one of two: on the island a fish weir or a boat shed, in the garden a beehive or an herb terrace, in the crown a clockmaker’s bench or a cradle loft. They cost spare parts only, help at home overnight, and the other can go up later instead.',
      'Each thing has one use: coins build the home base and buy supplies at the Trading Post, spare parts build the new places, Clock parts give the Clock’s gifts, and berries brew the sprays (the shop no longer sells them).',
      'Each new place has a little game: skip stones off Pond Island, guard the Hill Garden’s beds from the grazers, and ring the Clock’s bells back in tune. Each keeps your best, with medals and coins the first time.',
      'Three people are held by bosses in the story: Pip by the Quad’s, Wick by the Orchard’s and Hob by the Foundry’s. Beat the boss and walk up to them. They come home to live at the base: Pip sorts the crates so each relic brings more spare parts, Wick knows how to build the lift and Hob the stairs.',
    ],
  },
  {
    id: 'wardens',
    title: 'Two Wardens and sprays',
    picture: 'wardens',
    lines: [
      'With the Clock’s eighth gift Fern, a second Warden, joins you. With you both out, you throw a little further and Fern’s whistle reaches wider. H (or clicking in the right stick) switches between them, G (the left stick) sends half the squad over, and walking them together merges the squads. On a phone, tap the other Warden to switch, or flick from yours onto them to split.',
      'Berries carried home brew sprays: Emberbrew (B) makes the squad faster and fiercer; Stillwater (N) freezes beasts nearby.',
    ],
  },
  {
    id: 'modes',
    title: 'Ways to play',
    picture: 'modes',
    lines: [
      'Time Attack: the lessons, for medals against the clock and a ghost of your fastest run. Press R to restart at once.',
      'Challenges: five rules, each with fields of its own, scored to medals from Copper to Diamond. Battles: race a rival Academy on a field of your own.',
      'Expedition: the Kilns below grow nobody. The squad you take down is all you have, so grow it on the surface first.',
      'Escort: no beasts are out until the relic is lifted, so prepare the way first. Once it sets off, never let it lie unlifted for more than five seconds.',
      'Battles can be played online: host a room and Invite a friend sends them a link that joins it. A run on the Academy board can be shared too, as a link that opens its replay.',
      'The Challenges door opens a row of doors, one for each way to play. Behind a challenge’s door, point at a field (or tap it once) to see its medals and the Academy board’s best; click or tap again to play.',
    ],
  },
];

/** One of these shows while anything loads. */
export const TIPS: readonly string[] = [
  'Hold the whistle and its ring grows: one long call gathers a scattered squad.',
  'A haul goes faster with more hands. Throw a few extra at the heavy ones.',
  'Stonelings lift like two, and only they crack crystal gates.',
  'Watch a beast wind up before it bites. The ground it will hit flashes.',
  'In the story, sunset is the last minute of the day: be home or by a lit beacon.',
  'Press R in Time Attack to restart at once, straight back in.',
  'Your ghost runs beside you in Time Attack: the path of your fastest clear.',
  'Pin spots on the base camp map with a click, to plan the next day.',
  'A cracked stretch of wall is weaker than it looks.',
  'On a pad, hold D-pad right for the kind wheel and point the right stick.',
  'Pause and open the manual for a page on every mechanic.',
  'Hold M for the full map.',
];

/** A tip, chosen by the moment it is asked for. */
export function tipFor(now: number): string {
  return TIPS[Math.floor(now / 1000) % TIPS.length];
}
