import type { EnemySpawn, LevelSpec } from '../world/levelTypes';
import type { Scene } from '../story/scenes';

/**
 * A twist at the middle (ROADMAP L10). The night half the Great Clock's parts are home, the
 * Hollow Warden (the Academy's old clockwork Warden, still trying to keep the Clock its own way)
 * takes back the section the Warden has opened up most: its brambles grow back over the
 * paths, its beacons go dark, and the beasts beaten there all return. The next morning,
 * Sprocket and Ashwick say so on the radio. Parts and relics already home stay home.
 */

/** A section's own record of what is done there (see `SectionRecord`). */
export interface DoneRecord {
  done: string[];
  wear: Record<string, number>;
}

/** How opened up a section is: gates broken, beacons lit and beasts beaten there. */
export function openedUp(record: Pick<DoneRecord, 'done'>): number {
  return record.done.filter((key) => /^(gate|beacon|enemy):/.test(key)).length;
}

/**
 * The section's record taken back: every bramble gate stands again at full strength, every
 * beacon is dark, and every beast that can wander back (`returns`) is back.
 */
export function reclaim(
  record: DoneRecord,
  level: Pick<LevelSpec, 'gates' | 'beacons' | 'enemies'>,
  returns: (enemy: EnemySpawn) => boolean,
): DoneRecord {
  const back = new Set<string>();
  (level.gates ?? []).forEach((gate, index) => {
    if (!gate.style || gate.style === 'bramble') back.add(`gate:${index}`);
  });
  (level.beacons ?? []).forEach((_, index) => back.add(`beacon:${index}`));
  level.enemies.forEach((enemy, index) => {
    if (returns(enemy)) back.add(`enemy:${index}`);
  });
  return {
    done: record.done.filter((key) => !back.has(key)),
    wear: Object.fromEntries(
      Object.entries(record.wear).filter(
        ([key]) => !back.has(key) && !back.has(key.replace(/^gone:/, '')),
      ),
    ),
  };
}

/** The morning after: the news on the radio. */
export function twistScene(sectionName: string): Scene {
  return {
    id: 'twist',
    lines: [
      {
        who: 'ashwick',
        camera: 'wide',
        text: `Warden. Something went through ${sectionName} in the night. The brambles are back, the beacons are out, and the beasts with them.`,
      },
      {
        who: 'sprocket',
        text: 'Ah. That will be the old Warden. The clockwork one. It is not wicked, you understand. It thinks it is keeping the Clock. It has always been very loyal. To the wrong things.',
      },
      {
        who: 'ashwick',
        text: 'Half the Clock is home and it knows it. Take the place back when you can. The parts there are yours already.',
      },
      {
        who: 'tindle',
        camera: 'warden',
        text: 'It undid our brambles? Our lovely broken brambles? Right. RIGHT!',
      },
    ],
  };
}
