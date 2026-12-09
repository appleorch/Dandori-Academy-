import { PhotoStrip } from '../PhotoStrip';
import { useState, type ReactNode } from 'react';
import {
  allPartsHome,
  baseStanding,
  buildAtBase,
  buyCosmetic,
  buySupply,
  campaignAbilities,
  equipCosmetic,
  partsOutOfReach,
  totalParts,
  type CampaignState,
} from '../../game/campaign/campaign';
import {
  BUILDINGS,
  cannotBuild,
  COSMETICS,
  levelOf,
  rankName,
  SHOP_OUTFITS,
  SUPPLIES,
  SUPPLY_IDS,
  type BuildingId,
  type CosmeticSlot,
} from '../../game/campaign/homeBase';
import { CAMPAIGN_SECTIONS } from '../../game/campaign/sections';
import { supplyPrice, traderVisits } from '../../game/campaign/fieldEvents';
import { CLOCK_UPGRADES, nextUpgrade, type Ability } from '../../game/campaign/upgrades';
import { adviceFor } from '../../game/campaign/advice';
import { audio } from '../../game/audio/audioManager';
import { useGameStore } from '../../game/core/gameStore';
import { OUTFITS } from '../../game/progression/outfits';
import { relicFor, type Relic } from '../../game/story/relics';
import { SPROUT_KINDS } from '../../game/workers/sprouts';
import { personRemark, residentLines, RESIDENT_NAMES } from '../../game/hub/talk';
import { type HubSpot, type HubTarget, type ResidentId } from '../../game/hub/layout';
import type { MessageKey } from '../../i18n/en';
import { t } from '../../i18n/i18n';
import { galleries, specimens } from '../../game/hub/museum';
import { canPractise } from '../../game/hub/practice';
import type { EnemyKind } from '../../game/enemies/enemyKinds';
import type { Station } from '../../game/hub/rooms';
import {
  buildWay,
  cannotBuildWay,
  EXPANSIONS,
  groundsOf,
  type ExpansionId,
} from '../../game/hub/expansions';
import { PLACE_NAMES, WAY_NAMES } from '../../game/hub/layout';
import {
  buildAtPlace,
  cannotBuildAtPlace,
  PLACE_BUILDINGS,
  PLACE_CHOICES,
  placeBuilding,
} from '../../game/hub/placeBuildings';
import { castawayFor, CASTAWAYS, type CastawayId } from '../../game/story/castaways';
import { kindPlural, relicDescription, relicName, sectionName } from '../../i18n/gameText';
import { KindGlyph } from '../KindGlyph';
import {
  cuttings,
  GARDEN_DAYS,
  gardenSize,
  pickBed,
  plantBed,
  ripeness,
} from '../../game/hub/garden';

const giftName = (ability: Ability) => t(`gift.${ability}.name` as MessageKey);
const giftText = (ability: Ability) => t(`gift.${ability}.text` as MessageKey);

type Change = (fn: (s: CampaignState) => CampaignState, sound?: 'logPlaced' | 'select') => void;

function useChange(): Change {
  const change = useGameStore((store) => store.changeCampaign);
  return (fn, sound = 'select') => {
    change(fn);
    audio.play(sound);
  };
}

/** Level pips for a building. */
function Pips({ level, of, site }: { level: number; of: number; site: number }) {
  return (
    <span className="hub-pips" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < level ? 'pip on' : i < site ? 'pip site' : 'pip'} />
      ))}
    </span>
  );
}

/** A building's own page: what it does, its level, and paying for the next. */
export function BuildingPanel({ state, id }: { state: CampaignState; id: BuildingId }) {
  const act = useChange();
  const spec = BUILDINGS[id];
  const level = levelOf(state.buildings, id);
  const site = state.sites[id] ?? 0;
  const next = spec.levels[level];
  const why = cannotBuild(baseStanding(state), id);
  return (
    <section className="hub-building">
      <p className="eyebrow">
        {level > 0 ? t('base.level', { level, of: spec.levels.length }) : t('base.notBuilt')}{' '}
        <Pips level={level} of={spec.levels.length} site={site} />
      </p>
      {level > 0 && <p className="hub-rank">{rankName(id, level)}</p>}
      <p>{spec.text}</p>
      {level > 0 && <p className="best">{t('base.now', { effect: spec.effect(level) })}</p>}
      {site > level ? (
        <p className="note hub-site">
          {t('hub.site', { rank: rankName(id, site), effect: spec.effect(site) })}
        </p>
      ) : next ? (
        <>
          <p>{t('base.next', { rank: rankName(id, level + 1), effect: spec.effect(level + 1) })}</p>
          <button
            type="button"
            className="primary"
            disabled={why !== null}
            onClick={() => act((s) => buildAtBase(s, id), 'logPlaced')}
          >
            {level === 0 ? t('base.build') : t('base.raise')} · 🪙 {next.cost}
          </button>
          {why && <p className="note warn">{why}.</p>}
          <p className="note">{t('hub.buildNote')}</p>
        </>
      ) : (
        <p className="note">{t('base.maxed')}</p>
      )}
    </section>
  );
}

/** The supplies for sale tonight, at the visiting trader's prices when one is here (L7). */
function SupplyWares({ state }: { state: CampaignState }) {
  const act = useChange();
  return (
    <div className="base-wares">
      {SUPPLY_IDS.map((id) => {
        const spec = SUPPLIES[id];
        const have = state.supplies[id] ?? 0;
        const price = supplyPrice(spec.price, state.day + 1);
        return (
          <button
            key={id}
            type="button"
            className="ware"
            disabled={state.money < price || have >= spec.max}
            onClick={() => act((s) => buySupply(s, id), 'logPlaced')}
            title={spec.text}
          >
            {spec.name}
            <small>
              {t('hub.have', { have, max: spec.max })} · 🪙 {price}
            </small>
            <small>{spec.text}</small>
          </button>
        );
      })}
    </div>
  );
}

/** The Trading Post's counter: supplies, sprays, paint and outfits. */
export function ShopPanel({ state }: { state: CampaignState }) {
  const act = useChange();
  const open = levelOf(state.buildings, 'tradingPost') > 0;
  const trader = traderVisits(state.day + 1);
  if (!open) {
    return (
      <>
        {trader && (
          <section className="base-shop">
            <h3>{t('hub.trader')}</h3>
            <p className="note">{t('hub.traderNote')}</p>
            <SupplyWares state={state} />
          </section>
        )}
        <BuildingPanel state={state} id="tradingPost" />
      </>
    );
  }
  return (
    <section className="base-shop">
      <h3>{t('hub.supplies')}</h3>
      <p className="note">{t('hub.suppliesNote')}</p>
      {trader && <p className="note">{t('event.trader')}</p>}
      <SupplyWares state={state} />
      <h3>{t('base.sprays')}</h3>
      <p className="note">
        {t('base.inHand', { ember: state.items.emberbrew, still: state.items.stillwater })}
      </p>
      <p className="note">{t('base.spraysBrewed')}</p>
      {(['kiln', 'home', 'sprout'] as const).map((slot) => (
        <div key={slot}>
          <h3>{t(`hub.slot.${slot}` as MessageKey)}</h3>
          <div className="base-wares">
            {COSMETICS.filter((c) => c.slot === slot).map((c) => {
              const owned = state.owned.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className="ware"
                  disabled={owned || state.money < c.price}
                  onClick={() => act((s) => buyCosmetic(s, c.id), 'logPlaced')}
                >
                  <span className="swatch" style={{ background: c.colour, borderColor: c.trim }} />
                  {c.name}
                  <small>{owned ? t('base.owned') : `🪙 ${c.price}`}</small>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <h3>{t('base.outfits')}</h3>
      <div className="base-wares">
        {SHOP_OUTFITS.map((look) => {
          const owned = state.owned.includes(look.id);
          return (
            <button
              key={look.id}
              type="button"
              className="ware"
              disabled={owned || state.money < look.price}
              onClick={() => act((s) => buyCosmetic(s, look.id), 'logPlaced')}
            >
              <span className="swatch" style={{ background: look.suit, borderColor: look.trim }} />
              {look.name}
              <small>{owned ? t('base.owned') : `🪙 ${look.price}`}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The Warden's cottage: the wardrobe, and the paint for the Kiln, roofs and scarves. */
export function WardrobePanel({ state }: { state: CampaignState }) {
  const act = useChange();
  const save = useGameStore((store) => store.save);
  const outfit = useGameStore((store) => store.settings.outfit);
  const updateSettings = useGameStore((store) => store.updateSettings);
  return (
    <section className="base-shop">
      <h3>{t('base.warden')}</h3>
      <div className="base-wares">
        {OUTFITS.filter((o) => o.unlocked(save)).map((o) => (
          <button
            key={o.id}
            type="button"
            className={outfit === o.id ? 'ware active' : 'ware'}
            onClick={() => {
              updateSettings({ outfit: o.id });
              audio.play('select');
            }}
          >
            <span className="swatch" style={{ background: o.suit, borderColor: o.trim }} />
            {o.name}
          </button>
        ))}
      </div>
      {(['kiln', 'home', 'sprout'] as CosmeticSlot[]).map((slot) => {
        const owned = COSMETICS.filter((c) => c.slot === slot && state.owned.includes(c.id));
        return (
          <div key={slot}>
            <h3>{t(`hub.slot.${slot}` as MessageKey)}</h3>
            <div className="base-wares">
              <button
                type="button"
                className={!state.looks[slot] ? 'ware active' : 'ware'}
                onClick={() => act((s) => equipCosmetic(s, slot, null))}
              >
                {t('base.plain')}
              </button>
              {owned.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={state.looks[slot] === c.id ? 'ware active' : 'ware'}
                  onClick={() => act((s) => equipCosmetic(s, slot, c.id))}
                >
                  <span className="swatch" style={{ background: c.colour, borderColor: c.trim }} />
                  {c.name}
                </button>
              ))}
              {owned.length === 0 && <p className="note">{t('base.noneOwned')}</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** The Great Clock: its parts, section by section, and the gifts it has given. */
export function ClockPanel({ state }: { state: CampaignState }) {
  const home = allPartsHome(state);
  const gifts = campaignAbilities(state);
  const next = nextUpgrade(home);
  const outOfReach = partsOutOfReach(state);
  return (
    <section className="camp-parts">
      <p className="best">{t('base.clock', { got: home, of: totalParts() })}</p>
      {CAMPAIGN_SECTIONS.filter((s) => s.parts.length > 0).map((section) => {
        const parts =
          section.id === state.section ? state.parts : (state.others[section.id]?.parts ?? {});
        return (
          <div key={section.id}>
            <h3>
              {sectionName(section)} ·{' '}
              {section.parts.filter((id) => parts[id] !== undefined).length}/{section.parts.length}
            </h3>
            <ol>
              {section.parts.map((id) => {
                const relic = relicFor(section.level.id, id);
                const day = parts[id];
                return (
                  <li key={id} className={day !== undefined ? 'home' : undefined}>
                    <strong>{day !== undefined ? relicName(relic) : t('camp.missingPart')}</strong>
                    {day !== undefined ? (
                      <small>{relicDescription(relic)}</small>
                    ) : section.id === state.section && outOfReach.has(id) ? (
                      <small>
                        {t('camp.needsGift', { gift: giftName(outOfReach.get(id) as Ability) })}
                      </small>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
      <h3>{t('camp.gifts')}</h3>
      <ol>
        {CLOCK_UPGRADES.filter((ability) => gifts.has(ability)).map((ability) => (
          <li key={ability} className="home">
            <strong>{giftName(ability)}</strong>
            <small>{giftText(ability)}</small>
          </li>
        ))}
      </ol>
      {next && <p className="note">{t('camp.giftNext', { name: giftName(next) })}</p>}
    </section>
  );
}

/** Every relic found in the story so far, with the place each came from. */
export function foundRelics(state: CampaignState): { relic: Relic; section: string }[] {
  const out: { relic: Relic; section: string }[] = [];
  for (const section of CAMPAIGN_SECTIONS) {
    const done = section.id === state.section ? state.done : (state.others[section.id]?.done ?? []);
    for (const key of done) {
      if (!key.startsWith('treasure:')) continue;
      const id = key.slice('treasure:'.length);
      if (section.parts.includes(id)) continue;
      const level = [section.level, ...(section.caves ?? [])].find((l) =>
        l.treasures.some((tr) => tr.id === id),
      );
      if (!level) continue;
      out.push({ relic: relicFor(level.id, id), section: section.id });
    }
  }
  return out;
}

/**
 * A card at the foot of the screen for whatever the Warden is standing by indoors: a relic on
 * its plinth (or the empty plinth waiting for it), a beast on its pedestal with how many have
 * been beaten and where, or a line about something in the room. The room stays in view.
 */
export function RoomPlacard({
  state,
  station,
  line,
  onNext,
  onPractice,
}: {
  state: CampaignState;
  station: Station;
  line: number;
  onNext: () => void;
  /** Opens telegraph practice against a beast already beaten. */
  onPractice?: (kind: EnemyKind) => void;
}) {
  const act = station.act;
  let body: ReactNode = null;
  if (act.kind === 'relic') {
    const gallery = galleries(state)[act.gallery];
    const exhibit = gallery?.exhibits[act.index];
    if (!exhibit) return null;
    body = exhibit.found ? (
      <>
        <p className="eyebrow">
          {exhibit.where === gallery.section.name
            ? sectionName(gallery.section)
            : `${t('hub.vault.from', { place: exhibit.where })} · ${sectionName(gallery.section)}`}
        </p>
        <h2>{relicName(exhibit.relic)}</h2>
        <p>{relicDescription(exhibit.relic)}</p>
      </>
    ) : (
      <>
        <p className="eyebrow">{sectionName(gallery.section)}</p>
        <h2>{t('hub.vault.emptyPlinth')}</h2>
        <p>{t('hub.vault.belongs', { place: exhibit.where })}</p>
      </>
    );
  } else if (act.kind === 'creature') {
    const beast = specimens(state).find((b) => b.kind === act.creature);
    if (!beast) return null;
    body = beast.met ? (
      <>
        <p className="eyebrow">{beast.boss ? t('hub.beast.boss') : t('hub.beast.eyebrow')}</p>
        <h2>{beast.name}</h2>
        <p>{t('hub.beast.count', { beaten: beast.beaten, total: beast.total })}</p>
        {beast.places.length > 0 && (
          <p className="note">{t('hub.beast.places', { places: beast.places.join(', ') })}</p>
        )}
        <PhotoStrip photos={beast.photos} />
        {onPractice && beast.beaten > 0 && canPractise(beast.kind) && (
          <button
            type="button"
            className="secondary small placard-next"
            onClick={() => onPractice(beast.kind)}
          >
            {t('hub.practice.button')}
          </button>
        )}
      </>
    ) : (
      <>
        <p className="eyebrow">{t('hub.beast.eyebrow')}</p>
        <h2>{t('hub.beast.unknown')}</h2>
        <p>{t('hub.beast.unmet', { total: beast.total })}</p>
      </>
    );
  } else if (act.kind === 'look') {
    const more = line < act.lines.length - 1;
    body = (
      <>
        <p className="eyebrow">{station.name}</p>
        <p>{act.lines[Math.min(line, act.lines.length - 1)]}</p>
        <button type="button" className="secondary small placard-next" onClick={onNext}>
          <kbd>E</kbd> {more ? t('hub.look.more') : t('hub.look.done')}
        </button>
      </>
    );
  }
  return (
    <aside className="hub-placard" role="status" aria-live="polite">
      <div className="placard-body">{body}</div>
    </aside>
  );
}

/** The Kiln: who is waiting inside for tomorrow, and what is in hand. */
export function KilnPanel({ state }: { state: CampaignState }) {
  const total = SPROUT_KINDS.reduce((sum, kind) => sum + state.stock[kind], 0);
  return (
    <section className="camp-stock">
      <p className="best">{t('hub.kiln.total', { count: total })}</p>
      <ul>
        {SPROUT_KINDS.filter((kind) => kind !== 'thorn' || state.stock.thorn > 0).map((kind) => (
          <li key={kind} className={state.stock[kind] > 0 ? kind : `${kind} none`}>
            <KindGlyph kind={kind} /> {state.stock[kind]} {kindPlural(kind)}
          </li>
        ))}
      </ul>
      <p className="note">{t('camp.kilnAll')}</p>
      <p className="note">
        {t('camp.items', { ember: state.items.emberbrew, still: state.items.stillwater })}
      </p>
      {SUPPLY_IDS.some((id) => (state.supplies[id] ?? 0) > 0) && (
        <p className="note">
          {t('hub.kiln.supplies', {
            list: SUPPLY_IDS.filter((id) => (state.supplies[id] ?? 0) > 0)
              .map((id) => `${SUPPLIES[id].name} ×${state.supplies[id]}`)
              .join(', '),
          })}
        </p>
      )}
    </section>
  );
}

/** The notice board: the Warden's log, advice, the ledger, and starting over. */
export function BoardPanel({
  state,
  onLedger,
  places = [],
  onTravel,
}: {
  state: CampaignState;
  onLedger: () => void;
  /** Where quick travel can take the Warden. */
  places?: readonly HubTarget[];
  onTravel?: (place: HubTarget) => void;
}) {
  const advice = adviceFor(state);
  const startDay = useGameStore((store) => store.startDay);
  const showScreen = useGameStore((store) => store.showScreen);
  const restart = useGameStore((store) => store.restartCampaign);
  const [confirming, setConfirming] = useState(false);
  return (
    <section className="hub-board">
      {advice && (
        <div className="camp-advice">
          <h3>{t('camp.advice.title')}</h3>
          <p>{t(`camp.advice.${advice.weakness}` as MessageKey)}</p>
          <button
            type="button"
            className="secondary small"
            onClick={() =>
              advice.lesson ? startDay(advice.lesson, 'lessons') : showScreen(advice.screen)
            }
          >
            {t('camp.advice.go')}
          </button>
        </div>
      )}
      {onTravel && places.length > 0 && (
        <>
          <h3>{t('hub.board.travel')}</h3>
          <div className="hub-travel">
            {places.map((place) => (
              <button
                key={place.name}
                type="button"
                className="secondary small"
                onClick={() => onTravel(place)}
              >
                {place.name}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>{t('hub.board.log')}</h3>
      {state.log.length === 0 ? (
        <p className="note">{t('hub.board.noLog')}</p>
      ) : (
        <ol className="hub-log">
          {state.log
            .slice(-4)
            .reverse()
            .map((entry) => (
              <li key={entry.day}>
                <strong>{t('camp.day', { day: entry.day })}</strong> {entry.text}
              </li>
            ))}
        </ol>
      )}
      <div className="menu-actions">
        <button type="button" className="secondary" onClick={onLedger}>
          {t('hub.ledger')}
        </button>
        <button type="button" className="secondary" onClick={() => showScreen('journal')}>
          {t('hub.board.journal')}
        </button>
      </div>
      {state.day > 0 && (
        <details className="how-to">
          <summary>{t('camp.startOver')}</summary>
          {confirming ? (
            <>
              <p className="note warn">{t('camp.startOverWarning')}</p>
              <button type="button" className="danger" onClick={() => restart()}>
                {t('camp.startOverConfirm')}
              </button>
              <button type="button" className="secondary" onClick={() => setConfirming(false)}>
                {t('camp.keepGoing')}
              </button>
            </>
          ) : (
            <button type="button" className="secondary" onClick={() => setConfirming(true)}>
              {t('camp.startOverAsk')}
            </button>
          )}
        </details>
      )}
    </section>
  );
}

/** A resident's words: one line at a time, on to the next with each tap. */
export function ResidentPanel({ state, id }: { state: CampaignState; id: ResidentId }) {
  const lines = residentLines(state, id);
  const [index, setIndex] = useState(0);
  return (
    <section className="hub-talk">
      <p className="hub-line">
        <em>{RESIDENT_NAMES[id]}: </em>
        {lines[index % lines.length]}
      </p>
      {lines.length > 1 && (
        <button
          type="button"
          className="secondary small"
          onClick={() => setIndex(index + 1)}
          autoFocus
        >
          {index + 1 < lines.length ? t('hub.talk.more') : t('hub.talk.again')}
        </button>
      )}
    </section>
  );
}

/** The heading for a place's panel. */
export function spotTitle(spot: HubSpot): string {
  switch (spot.kind) {
    case 'building':
      return BUILDINGS[spot.id].name;
    case 'resident':
      return RESIDENT_NAMES[spot.id];
    case 'way':
      return PLACE_NAMES[spot.id];
    case 'person':
      return CASTAWAYS[spot.id].name;
    default:
      return t(`hub.spot.${spot.kind}` as MessageKey);
  }
}

/** The pod garden: plant a cutting in an empty bed, pick a ripe pod for a new Sproutling. */
export function GardenPanel({ state }: { state: CampaignState }) {
  const act = useChange();
  const beds = gardenSize(state);
  const kinds = cuttings(state);
  return (
    <section className="hub-garden">
      <p>{t('hub.garden.text', { days: GARDEN_DAYS })}</p>
      <ol className="garden-beds">
        {Array.from({ length: beds }, (_, i) => {
          const bed = state.garden[i] ?? null;
          if (!bed)
            return (
              <li key={i}>
                <span className="note">{t('hub.garden.empty')}</span>
                <span className="garden-plant">
                  {kinds.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className="secondary small"
                      aria-label={t('hub.garden.plant', { kind: kindPlural(kind) })}
                      onClick={() => act((s) => plantBed(s, i, kind))}
                    >
                      <KindGlyph kind={kind} />
                    </button>
                  ))}
                </span>
              </li>
            );
          const grown = ripeness(state, bed);
          return (
            <li key={i}>
              <KindGlyph kind={bed.kind} />{' '}
              {grown >= 1 ? (
                <button
                  type="button"
                  className="primary small"
                  onClick={() => act((s) => pickBed(s, i), 'logPlaced')}
                >
                  {t('hub.garden.pick')}
                </button>
              ) : (
                <span className="note">
                  {t('hub.garden.growing', {
                    days: Math.max(1, GARDEN_DAYS - (state.day - bed.planted)),
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="note">{t('hub.garden.more')}</p>
    </section>
  );
}

/**
 * Someone found and brought home (I8): who they are, their story in a line or two, and what
 * they brought with them.
 */
export function PersonPanel({ state, id }: { state: CampaignState; id: CastawayId }) {
  const who = CASTAWAYS[id];
  return (
    <section className="hub-building">
      <p className="eyebrow">{who.title}</p>
      {who.lines.map((line) => (
        <p key={line}>“{line}”</p>
      ))}
      <p>“{personRemark(state, id)}”</p>
      <p className="note">
        {'way' in who.brings
          ? t('hub.person.way', { way: WAY_NAMES[who.brings.way] })
          : t('hub.person.sorting')}
      </p>
    </section>
  );
}

/** A section's name, by its id. */
function sectionTitle(id: string): string {
  const section = CAMPAIGN_SECTIONS.find((s) => s.id === id);
  return section ? sectionName(section) : id;
}

/**
 * The site of a way to a new place (I3): where it goes, what it takes in spare parts, who
 * knows how to build it (I8), and the button to build it, there and then.
 */
export function WayPanel({
  state,
  id,
  onBuilt,
}: {
  state: CampaignState;
  id: ExpansionId;
  onBuilt: () => void;
}) {
  const change = useGameStore((store) => store.changeCampaign);
  const spec = EXPANSIONS[id];
  const why = cannotBuildWay(state, id);
  const who = castawayFor(id);
  return (
    <section className="hub-building">
      <p className="eyebrow">{WAY_NAMES[id]}</p>
      <p>{t(`hub.way.${id}` as MessageKey)}</p>
      <p className="way-costs">
        <span className="camp-day">{t('hub.way.have', { count: groundsOf(state).spares })}</span>
        {who && (
          <span className="camp-day">
            {t('hub.way.knows', { name: CASTAWAYS[who].name })}{' '}
            {(state.rescued ?? []).includes(who) ? '✓' : ''}
          </span>
        )}
      </p>
      <button
        type="button"
        className="primary"
        disabled={why !== null}
        onClick={() => {
          change((s) => buildWay(s, id));
          onBuilt();
        }}
      >
        {t(`hub.way.build.${spec.way}` as MessageKey, { cost: spec.spares })}
      </button>
      {why && (
        <p className="note warn">
          {why.need === 'spares'
            ? t('hub.way.short.spares', { count: why.short })
            : t('hub.way.short.person', {
                name: CASTAWAYS[why.who].name,
                title: CASTAWAYS[why.who].title,
                where: sectionTitle(CASTAWAYS[why.who].section),
              })}
        </p>
      )}
    </section>
  );
}

/**
 * A place's plot (I3): its two buildings side by side, what each does and costs, and which is
 * up. Either can be built, and the other later in its place.
 */
export function PlotPanel({ state, place }: { state: CampaignState; place: ExpansionId }) {
  const act = useChange();
  const up = placeBuilding(state, place);
  return (
    <section className="hub-building">
      <p className="eyebrow">{PLACE_NAMES[place]}</p>
      <p>{t(up ? 'hub.plot.up' : 'hub.plot.empty')}</p>
      <p className="way-costs">
        <span className="camp-day">{t('hub.way.have', { count: groundsOf(state).spares })}</span>
      </p>
      {PLACE_CHOICES[place].map((id) => {
        const spec = PLACE_BUILDINGS[id];
        const why = cannotBuildAtPlace(state, id);
        return (
          <div key={id} className="plot-choice">
            <h3>
              {spec.name}
              {up === id && ' ✓'}
            </h3>
            <p>{spec.text}</p>
            <p className="best">{spec.effect}</p>
            {up !== id && (
              <>
                <button
                  type="button"
                  className="primary"
                  disabled={why !== null}
                  onClick={() => act((s) => buildAtPlace(s, id), 'logPlaced')}
                >
                  {t(up ? 'hub.plot.instead' : 'hub.plot.build')} · 🔩 {spec.spares}
                </button>
                {why === 'spares' && <p className="note warn">{t(`hub.plot.short.${why}`)}</p>}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
