import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';
import { dayLead, type DayLead } from '../game/campaign/dayLead';
import { currentSection, sectionProgress } from '../game/campaign/campaign';
import { ACHIEVEMENTS } from '../game/progression/achievements';
import type { SaveData } from '../game/save/saveManager';
import { sectionName } from '../i18n/gameText';

/**
 * Goals the player picks (J7): the next things worth doing, each of which can be pinned or
 * unpinned, so they take only the room the player wants. The story's lead for tomorrow, the
 * Clock parts still out where the story is, and the achievements under way.
 */
export interface Goal {
  id: string;
  icon: string;
  text: string;
  /** How far along it is, for those that count. */
  progress?: readonly [number, number];
}

/** At most this many goals are pinned at once: a short list, never a wall. */
export const MAX_PINNED = 3;

/** The story's lead first, as a new player is given it. */
export const DEFAULT_PINNED: readonly string[] = ['story:lead'];

/** The day's lead, its names in words. */
export function leadText(lead: DayLead): string {
  const vars = { ...lead.vars };
  if (typeof vars.gear === 'string') vars.gear = t(`gear.${vars.gear}.name` as MessageKey);
  if (typeof vars.gift === 'string') vars.gift = t(`gift.${vars.gift}.name` as MessageKey);
  if (typeof vars.dir === 'string') vars.dir = t(`compass.${vars.dir}` as MessageKey);
  return t(lead.key, vars);
}

/** Every goal there is to pick from now, the story's first. */
export function goalOptions(save: SaveData): Goal[] {
  const goals: Goal[] = [];
  const campaign = save.campaign;
  if (campaign.day > 0 && campaign.finished === null) {
    goals.push({ id: 'story:lead', icon: '🧭', text: leadText(dayLead(campaign)) });
  }
  const progress = sectionProgress(campaign);
  if (progress.partsTotal > progress.parts) {
    goals.push({
      id: 'story:parts',
      icon: '⚙',
      text: t('goals.parts', { section: sectionName(currentSection(campaign)) }),
      progress: [progress.parts, progress.partsTotal],
    });
  }
  if (progress.relicsTotal > progress.relics) {
    goals.push({
      id: 'story:relics',
      icon: '🏺',
      text: t('goals.relics', { section: sectionName(currentSection(campaign)) }),
      progress: [progress.relics, progress.relicsTotal],
    });
  }
  // Achievements under way, nearest to done first.
  const underway = ACHIEVEMENTS.filter(
    (achievement) => !achievement.secret && !(achievement.id in save.achievements),
  )
    .map((achievement) => ({ achievement, at: achievement.progress?.(save) }))
    .filter(
      (entry): entry is typeof entry & { at: readonly [number, number] } =>
        entry.at !== undefined && entry.at[0] > 0 && entry.at[0] < entry.at[1],
    )
    .sort((a, b) => b.at[0] / b.at[1] - a.at[0] / a.at[1]);
  for (const { achievement, at } of underway) {
    goals.push({
      id: `achievement:${achievement.id}`,
      icon: '🏅',
      text: `${achievement.name}: ${achievement.description}`,
      progress: at,
    });
  }
  return goals;
}

/** The goals pinned, in the order pinned, of those still open. */
export function pinnedGoals(save: SaveData, pinned: readonly string[]): Goal[] {
  const options = goalOptions(save);
  return pinned.flatMap((id) => options.filter((goal) => goal.id === id));
}

/** Pins a goal (dropping the oldest past the limit), or unpins it. */
export function togglePin(pinned: readonly string[], id: string): string[] {
  if (pinned.includes(id)) return pinned.filter((other) => other !== id);
  return [...pinned, id].slice(-MAX_PINNED);
}
