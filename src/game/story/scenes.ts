/**
 * The story's scenes: short moments played in the world at the story's beats, scripted as
 * data. Each line is spoken by a character with a portrait, while the camera looks where the
 * line says; the day waits while a scene plays, and any click, the whistle or the interact key
 * moves it on (the Skip button ends it). Who these people are, and where they are going, is in
 * docs-design/STORY_BIBLE.md.
 */

export type Speaker = 'sprocket' | 'ashwick' | 'tindle' | 'quill' | 'warden';

/** Where the camera looks while a line is spoken. */
export type SceneCamera = 'warden' | 'kiln' | 'wide' | { x: number; z: number };

export interface SceneLine {
  who: Speaker;
  text: string;
  camera?: SceneCamera;
  /** Seconds the line stays before the next, unless moved on sooner. */
  seconds?: number;
}

export interface Scene {
  id: string;
  lines: readonly SceneLine[];
  /** A Clock part fitted at the home base (see ui/Homecoming.tsx). */
  part?: string;
}

export const SPEAKER_NAMES: Record<Speaker, string> = {
  sprocket: 'Headmaster Sprocket',
  ashwick: 'Proctor Ashwick (on the radio)',
  tindle: 'Tindle',
  quill: 'Warden Quill',
  warden: 'You',
};

/** Seconds a line stays when it does not say. */
export const LINE_SECONDS = 4.5;

/** The first morning of the story, in the Wild Quad. */
const FIRST_MORNING: Scene = {
  id: 'first-morning',
  lines: [
    {
      who: 'sprocket',
      camera: 'wide',
      text: 'Ah. Yes. The Quad. It was a lawn once, you know. With a bench. I sat on the bench.',
    },
    {
      who: 'sprocket',
      camera: 'kiln',
      text: 'The Great Clock has stopped, Warden, and its parts have been carried off by every beast in the grounds. Term begins in thirty days. It would be nice if the Clock did too.',
    },
    {
      who: 'ashwick',
      text: 'Ashwick here. I am told I am “retired”. I am also told the radio still works. Your Sproutlings are waiting in the Kiln: call them out, then get to work.',
    },
    {
      who: 'tindle',
      camera: 'warden',
      text: 'Tindle! First up, first out. Point me at something heavy.',
    },
  ],
};

/** The first day in each section after the Quad. */
const OPENINGS: Record<string, Scene> = {
  orchard: {
    id: 'open-orchard',
    lines: [
      {
        who: 'sprocket',
        camera: 'wide',
        text: 'The old orchard. The cistern burst the year the Clock stopped. I had meant to mention that. I did not.',
      },
      {
        who: 'ashwick',
        text: 'Water everywhere. Dewlings swim, everyone else sinks. Plan accordingly.',
      },
      {
        who: 'tindle',
        camera: 'warden',
        text: 'I do not swim. I would like that on the record.',
      },
    ],
  },
  foundry: {
    id: 'open-foundry',
    lines: [
      {
        who: 'quill',
        camera: 'warden',
        text: 'Well, well. The Academy’s new Warden. Quill. You will have seen me on the battle boards, near the top.',
      },
      {
        who: 'quill',
        text: 'I came for the Clock too. Someone has to fix it properly. But the belts here do whatever they like, and so, it seems, do the fires.',
      },
      {
        who: 'sprocket',
        camera: 'wide',
        text: 'Quill! You came back. Good. Two Wardens are better than one, and considerably better than none.',
      },
      {
        who: 'ashwick',
        text: 'Mind the vents. Send Emberlings. And do not race Quill; you will both lose.',
      },
    ],
  },
  observatory: {
    id: 'open-observatory',
    lines: [
      {
        who: 'sprocket',
        camera: 'wide',
        text: 'The Observatory. I should tell you why the Clock stopped, Warden. I wound it, the night before term, a hundred years ago this autumn. I was in a hurry. I wound it the wrong way.',
      },
      {
        who: 'sprocket',
        text: 'The old clockwork Warden tried to set it right, and went wrong itself. It has been keeping the Clock’s heart ever since, waiting for someone to wind things properly.',
      },
      {
        who: 'ashwick',
        text: 'That is the first time he has said so out loud. Take every kind you have. You will need them all.',
      },
      {
        who: 'quill',
        camera: 'warden',
        text: 'I will hold the halls. You go under the dome. And Warden: wind it the right way round.',
      },
    ],
  },
  wilds: {
    id: 'open-wilds',
    lines: [
      {
        who: 'tindle',
        camera: 'wide',
        text: 'Through the back wall! I always wanted to see what was through the back wall. It is leaves. A great many leaves.',
      },
      {
        who: 'ashwick',
        text: 'The old botanic grounds. Nothing of the Clock out here, Warden: only what the founders lost, and a few beasts nobody has argued with in a century.',
      },
      {
        who: 'sprocket',
        text: 'Mind the ha-ha by the deer park. You can throw a Sproutling over it. You cannot carry anything back across it. I learned that the expensive way.',
      },
    ],
  },
  rooftops: {
    id: 'open-rooftops',
    lines: [
      {
        who: 'tindle',
        camera: 'wide',
        text: 'We are on the roof. We are on the actual roof. I can see my dormitory. I can see my sock on the windowsill.',
      },
      {
        who: 'quill',
        text: 'The leads, the two ranges and the belfry. I used to come up here to think. Mind the wind, Warden: it comes in bursts, and it does not care who is standing in it.',
      },
      {
        who: 'ashwick',
        text: 'Gusts push the squad off the ridges. Nobody falls far, but a haul blown off the roof has to be fetched again. Watch for the leaves streaming before each one, and wait it out.',
      },
      {
        who: 'sprocket',
        text: 'And the gargoyles. I would like it on record that I never trusted the gargoyles.',
      },
    ],
  },
  icehouse: {
    id: 'open-icehouse',
    lines: [
      {
        who: 'tindle',
        camera: 'wide',
        text: 'Snow! Real snow! Why is it only snowing here? Is it allowed to only snow here?',
      },
      {
        who: 'sprocket',
        text: 'The winter garden. When the Clock stopped at a quarter to winter, this corner never got the message. The ice house kept the whole Academy’s ice, once.',
      },
      {
        who: 'ashwick',
        text: 'The canal and the ponds freeze over every night. The ice will carry a crew, but not for long, and not a heavy load. Cross quickly, or go round.',
      },
      {
        who: 'sprocket',
        text: 'And do not race the Icebuck across the curling pond. It is heavier than it looks, and it looks very heavy.',
      },
    ],
  },
};

/** What is said as a part comes home: one line, by how many are home in all. */
const PART_LINES: readonly SceneLine[] = [
  {
    who: 'sprocket',
    text: 'One part home! The Clock gave a little shiver. I felt it from my office.',
  },
  { who: 'tindle', text: 'That one was heavy. I was magnificent.' },
  { who: 'ashwick', text: 'Good. Keep the squad together and the next one will come quicker.' },
  {
    who: 'sprocket',
    text: 'Another! At this rate the pigeons will have to find somewhere else to sit.',
  },
  { who: 'ashwick', text: 'Not bad, Warden. Not bad at all.' },
  { who: 'tindle', text: 'Do I get a medal? I would like a small one, on a ribbon.' },
  {
    who: 'sprocket',
    text: 'The hands moved! Only a little. Possibly the wind. I choose to believe it was not the wind.',
  },
  {
    who: 'ashwick',
    text: 'I trained a great many Wardens. You are, I am obliged to admit, one of the better ones.',
  },
  {
    who: 'sprocket',
    text: 'Half the Clock, and the courtyard sounds different already. Like a held breath.',
  },
  { who: 'tindle', text: 'I have bloomed! Look! A flower! On my head!' },
  { who: 'ashwick', text: 'I am proud of you, Warden. Do not tell the Headmaster I said so.' },
  { who: 'sprocket', text: 'Nearly there. I have polished the bell. Twice.' },
];

/**
 * Each Clock section's end (F2): played the next morning, wherever the Warden is, once all its
 * parts are home. Ashwick and Quill move a step along their arcs at each.
 */
const ENDINGS: Record<string, Scene> = {
  quad: {
    id: 'end-quad',
    lines: [
      {
        who: 'sprocket',
        camera: 'wide',
        text: 'Every part from the Quad, home! I walked past the bench this morning. Someone had mown round it. I choose to believe it was you.',
      },
      {
        who: 'ashwick',
        text: 'One section done. Do not get comfortable. The others will not be so polite.',
      },
      { who: 'tindle', camera: 'warden', text: 'We did the Quad! Next, everywhere else!' },
    ],
  },
  orchard: {
    id: 'end-orchard',
    lines: [
      {
        who: 'tindle',
        camera: 'warden',
        text: 'The Orchard is done and I only fell in the water twice! Once! Twice.',
      },
      {
        who: 'ashwick',
        text: 'You kept them out of the deep water. That is the whole job, most days. Well done.',
      },
      {
        who: 'sprocket',
        camera: 'wide',
        text: 'The cider press is turning again. Not for cider, sadly. For the Clock. Mostly for the Clock.',
      },
    ],
  },
  foundry: {
    id: 'end-foundry',
    lines: [
      {
        who: 'quill',
        camera: 'warden',
        text: 'The Foundry, finished. You were quicker than I was on the belts. I will not be saying that twice.',
      },
      {
        who: 'quill',
        text: 'Next time it gets hard, call me on the radio. I would rather fix this with you than watch you do it.',
      },
      {
        who: 'ashwick',
        text: 'Quill asked me for your frequency. I gave it. Do not make me regret it.',
      },
    ],
  },
  observatory: {
    id: 'end-observatory',
    lines: [
      {
        who: 'sprocket',
        camera: 'wide',
        text: 'The Observatory’s parts, all home. A hundred years I have carried that night about with me, Warden. It is lighter this morning.',
      },
      {
        who: 'quill',
        text: 'The halls held. They always were going to. Good work under the dome.',
      },
      {
        who: 'ashwick',
        text: 'I am proud of you, Warden. I said it on the radio. Everyone heard. I find I do not mind.',
      },
      {
        who: 'tindle',
        camera: 'warden',
        text: 'Everybody is being nice! It is very strange! I love it!',
      },
    ],
  },
};

/** A section's ending scene, once all its parts are home (none for the Wilds, which has none). */
export function endingScene(section: string): Scene | null {
  return ENDINGS[section] ?? null;
}

export function openingScene(section: string): Scene | null {
  if (section === 'quad') return FIRST_MORNING;
  return OPENINGS[section] ?? null;
}

/** The short scene as the `count`-th part comes home (1-based): the Kiln, and a line. */
export function partScene(count: number, partName: string, part?: string): Scene {
  const line = PART_LINES[(count - 1) % PART_LINES.length];
  return {
    id: `part-${count}`,
    part,
    lines: [{ who: 'warden', text: `${partName}, fitted.`, seconds: 3.4 }, line],
  };
}

/** The first of each kind brought into the story: a word from Tindle and Ashwick. */
export const KIND_SCENES: Record<'dew' | 'stone' | 'spark' | 'thorn', Scene> = {
  dew: {
    id: 'kind-dew',
    lines: [
      {
        who: 'tindle',
        camera: 'kiln',
        text: 'A Dewling! Look at it, all damp and pleased with itself.',
      },
      {
        who: 'ashwick',
        text: 'Dewlings wade where the rest of you drown. The pond is theirs. So are the drips.',
      },
    ],
  },
  stone: {
    id: 'kind-stone',
    lines: [
      { who: 'tindle', camera: 'kiln', text: 'That one is heavy. That one is a Stoneling.' },
      {
        who: 'ashwick',
        text: 'Stonelings lift like two, and they are the only ones who crack crystal. Mind the vault.',
      },
    ],
  },
  spark: {
    id: 'kind-spark',
    lines: [
      { who: 'tindle', camera: 'kiln', text: 'Ow. It bit me. It is crackling.' },
      {
        who: 'ashwick',
        text: 'A Sparkling. Sparks cannot hurt it, and it flies farthest when thrown. Use that.',
      },
    ],
  },
  thorn: {
    id: 'kind-thorn',
    lines: [
      {
        who: 'tindle',
        camera: 'kiln',
        text: 'This one is prickly. I am not hugging it. I am hugging it a little.',
      },
      {
        who: 'ashwick',
        text: 'A Thornling, raised at home. Bramble gives way to it, and anything that bites one learns better.',
      },
    ],
  },
};
