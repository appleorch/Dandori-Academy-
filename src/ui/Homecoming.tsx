import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '../game/audio/audioManager';
import type { Homecoming } from '../game/campaign/campaign';
import { useGameStore } from '../game/core/gameStore';
import { PALETTE_SETS } from '../game/rendering/palette';
import { SPEAKER_NAMES, partScene } from '../game/story/scenes';
import { relicFor } from '../game/story/relics';
import { t } from '../i18n/i18n';
import { relicName } from '../i18n/gameText';
import { SPROUT_KINDS, type SproutKind } from '../game/workers/sprouts';
import type { BuildingId } from '../game/campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../game/campaign/sections';
import { PART_FLIGHT, PART_STAGGER } from '../game/campaign/greatClock';

/**
 * A day's haul arriving at the home base, after the day: each Clock part flies up into its place
 * on the Great Clock, the other relics go into the vault, and the new Sproutlings walk off to
 * their homes and to work. Any of it can be skipped; it plays once per day.
 */

export type HomecomingStage = 'parts' | 'vault' | 'sprouts' | 'done';

const NONE: readonly string[] = [];

/** Where things go on the grounds (the map's own units). */
export const KILN_AT = { x: 400, y: 350 };
export const VAULT_AT = { x: 560, y: 345 };

/** Most markers drawn flying at once: past this, a few stand for the many. */
const MAX_RELICS = 16;
const MAX_SPROUTS = 36;
const RELIC_STAGGER = 0.22;
const SPROUT_STAGGER = 0.07;
const FLIGHT = 1.1;
const WALK = 1.7;

const sproutTotal = (hc: Homecoming) =>
  SPROUT_KINDS.reduce((sum, kind) => sum + hc.sprouts[kind], 0);

function firstStage(hc: Homecoming | null): HomecomingStage {
  if (!hc) return 'done';
  if (hc.parts.length > 0) return 'parts';
  if (hc.relics.length > 0) return 'vault';
  if (sproutTotal(hc) > 0) return 'sprouts';
  return 'done';
}

function after(stage: HomecomingStage, hc: Homecoming): HomecomingStage {
  if (stage === 'parts' && hc.relics.length > 0) return 'vault';
  if ((stage === 'parts' || stage === 'vault') && sproutTotal(hc) > 0) return 'sprouts';
  return 'done';
}

/** Runs a homecoming: which part is flying, what is said, and when each stage is over. */
export function useHomecoming(hc: Homecoming | null, partsBefore: number, onDone: () => void) {
  const [stage, setStage] = useState<HomecomingStage>(() => firstStage(hc));
  const [landed, setLanded] = useState<ReadonlySet<string>>(new Set());
  const timer = useRef<number | null>(null);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    setStage('done');
    onDone();
  };
  const go = (next: HomecomingStage) => {
    if (!hc || next === 'done') finish();
    else {
      setStage(next);
    }
  };
  useEffect(() => {
    // A day that brought nothing home has nothing to show: it is seen at once.
    if (hc && firstStage(hc) === 'done') finish();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The day's parts fly up together, each a little after the one before (J4); each chimes as it
  // is in, and the vault follows the last.
  useEffect(() => {
    if (!hc || stage !== 'parts') return;
    const timers = hc.parts.map((part, i) =>
      window.setTimeout(
        () => {
          audio.sting('part');
          setLanded((before) => new Set([...before, part]));
        },
        (i * PART_STAGGER + PART_FLIGHT + 0.3) * 1000,
      ),
    );
    const last = (hc.parts.length - 1) * PART_STAGGER + PART_FLIGHT + 1.2;
    timer.current = window.setTimeout(() => go(after('parts', hc)), last * 1000);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, hc]);
  // The vault and the Sproutlings run on the clock, as long as their markers take.
  useEffect(() => {
    if (!hc || (stage !== 'vault' && stage !== 'sprouts')) return;
    const count =
      stage === 'vault'
        ? Math.min(MAX_RELICS, hc.relics.length)
        : Math.min(MAX_SPROUTS, sproutTotal(hc));
    const seconds =
      stage === 'vault'
        ? FLIGHT + count * RELIC_STAGGER + 0.6
        : WALK + count * SPROUT_STAGGER + 0.8;
    audio.play(stage === 'vault' ? 'logPlaced' : 'rescued');
    timer.current = window.setTimeout(() => go(after(stage, hc)), seconds * 1000);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, hc]);
  if (!hc || done.current)
    return { stage: 'done' as const, flying: NONE, caption: null, landed, skip: finish };
  const flying = stage === 'parts' ? hc.parts : NONE;

  let caption: { who: string; text: string; title: string } | null = null;
  const partName = (part: string) => {
    const owner = CAMPAIGN_SECTIONS.find((section) => section.parts.includes(part));
    return relicFor(owner?.level.id ?? '', part).name;
  };
  if (stage === 'parts' && hc.parts.length === 1) {
    const part = hc.parts[0];
    const name = partName(part);
    const line = partScene(partsBefore + 1, name, part).lines[1];
    caption = {
      title: t('home.partFitted', { name }),
      who: SPEAKER_NAMES[line.who],
      text: line.text,
    };
  } else if (stage === 'parts') {
    caption = {
      title: t('home.partsFitted', { count: hc.parts.length }),
      who: '',
      text: hc.parts.map(partName).join(', '),
    };
  } else if (stage === 'vault') {
    caption = {
      title:
        hc.relics.length === 1
          ? t('home.vaultOne')
          : t('home.vaultMany', { count: hc.relics.length }),
      who: '',
      text:
        hc.relics
          .slice(0, 4)
          .map((r) => relicName(relicFor(r.level, r.id)))
          .join(', ') + (hc.relics.length > 4 ? '…' : ''),
    };
  } else if (stage === 'sprouts') {
    const total = sproutTotal(hc);
    caption = {
      title: total === 1 ? t('home.sproutsOne') : t('home.sproutsMany', { count: total }),
      who: '',
      text: t('home.sproutsText'),
    };
  }
  return { stage, flying, caption, landed, skip: finish };
}

/** A marker that sets off from one spot and arrives at another, after a delay. */
function Flight({
  from,
  to,
  delay,
  seconds,
  arc,
  children,
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  delay: number;
  seconds: number;
  arc: boolean;
  children: ReactNode;
}) {
  const [there, setThere] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setThere(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const at = there ? to : from;
  return (
    <g
      className={arc ? 'hc-flight arc' : 'hc-flight'}
      style={{
        transform: `translate(${at.x}px, ${at.y}px)`,
        transition: `transform ${seconds}s cubic-bezier(.45,.05,.4,1) ${delay}s, opacity 0.3s ease ${delay + seconds}s`,
        opacity: there ? 0 : 1,
      }}
    >
      {children}
    </g>
  );
}

/** The markers on the grounds for the stage playing: relics to the vault, Sproutlings to homes. */
export function HomecomingMarkers({
  hc,
  stage,
  places,
}: {
  hc: Homecoming;
  stage: HomecomingStage;
  places: { id: BuildingId; x: number; y: number }[];
}) {
  const palette = useGameStore((state) => state.settings.palette);
  if (stage === 'vault') {
    return (
      <g aria-hidden="true">
        {hc.relics.slice(0, MAX_RELICS).map((relic, i) => (
          <Flight
            key={`${relic.level}:${relic.id}`}
            from={KILN_AT}
            to={VAULT_AT}
            delay={i * RELIC_STAGGER}
            seconds={FLIGHT}
            arc
          >
            <path d="M0 -9 L8 0 L0 9 L-8 0 Z" fill="#9ad0ff" stroke="#fff" strokeWidth={1.5} />
          </Flight>
        ))}
      </g>
    );
  }
  if (stage !== 'sprouts') return null;
  const kinds: SproutKind[] = SPROUT_KINDS.flatMap((kind): SproutKind[] =>
    Array.from({ length: hc.sprouts[kind] }, () => kind),
  ).slice(0, MAX_SPROUTS);
  const targets =
    places.length > 0
      ? places
      : [{ id: 'bunkhouse' as const, x: KILN_AT.x - 60, y: KILN_AT.y - 40 }];
  return (
    <g aria-hidden="true">
      {kinds.map((kind, i) => {
        const target = targets[i % targets.length];
        const jitter = ((i * 37) % 21) - 10;
        return (
          <Flight
            key={i}
            from={{ x: KILN_AT.x + jitter, y: KILN_AT.y + 10 }}
            to={{ x: target.x + jitter, y: target.y + 18 }}
            delay={i * SPROUT_STAGGER}
            seconds={WALK}
            arc={false}
          >
            <circle
              r={5}
              fill={PALETTE_SETS[palette].kinds[kind].body}
              stroke="#fff"
              strokeWidth={1.2}
            />
          </Flight>
        );
      })}
    </g>
  );
}
