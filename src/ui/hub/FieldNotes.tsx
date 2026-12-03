import { useState } from 'react';
import {
  allPartsHome,
  baseStanding,
  campaignAbilities,
  stockTotal,
  totalParts,
  type CampaignState,
} from '../../game/campaign/campaign';
import {
  BUILDING_ORDER,
  BUILDINGS,
  boostFor,
  cannotBuild,
  fieldLimitFor,
  HALLS,
  holdSlots,
  levelOf,
  NECTAR_GARDEN,
  NURSERY,
  rankName,
  REST_WARD,
  THORN_KILN_GIFT,
  TRAINING,
  type BuildingId,
} from '../../game/campaign/homeBase';
import { UPGRADE_EFFECT } from '../../game/campaign/upgrades';
import { CAPTAIN, CARRY, THROW, WORKER } from '../../game/core/config';
import {
  SPROUT_KINDS,
  SPROUTS,
  STAGE_SPEED,
  stageOf,
  type SproutKind,
} from '../../game/workers/sprouts';
import { kindPlural } from '../../i18n/gameText';
import type { MessageKey } from '../../i18n/en';
import { t } from '../../i18n/i18n';
import { KindGlyph } from '../KindGlyph';
import { foundRelics } from './HubPanels';

const one = (n: number) => n.toFixed(1);
const two = (n: number) => n.toFixed(2);
const times = (n: number) => `×${n.toFixed(2)}`;

/** What a building is doing tonight, in plain numbers, or why it is idle. */
function tonight(state: CampaignState, id: BuildingId): { status: string; work: string } {
  const level = levelOf(state.buildings, id);
  const site = state.sites[id] ?? 0;
  const hall = () => t('notes.work.hall', { x: times(HALLS[level]) });
  const status =
    site > level
      ? t('notes.status.site', { rank: rankName(id, site) })
      : level === 0
        ? (cannotBuild(baseStanding(state), id) ?? t('notes.status.lot'))
        : level === BUILDINGS[id].levels.length
          ? t('notes.status.done')
          : t('notes.status.working');
  if (level === 0) return { status, work: '—' };
  const work: Record<BuildingId, () => string> = {
    bunkhouse: () => t('notes.work.bunk', { n: fieldLimitFor(state.buildings) }),
    nursery: () => t('notes.work.nursery', { n: NURSERY[level] }),
    restWard: () => t('notes.work.rest', { p: Math.round(REST_WARD[level] * 100) }),
    nectarGarden: () => t('notes.work.nectar', { n: NECTAR_GARDEN[level] }),
    drillYard: () => t('notes.work.walk', { x: times(TRAINING[level]) }),
    sparringRing: () => t('notes.work.strike', { x: times(TRAINING[level]) }),
    carryYard: () => t('notes.work.carry', { x: times(TRAINING[level]) }),
    emberHall: hall,
    dewHall: hall,
    stoneHall: hall,
    sparkHall: hall,
    thornHall: hall,
    thornKiln: () => t('notes.work.thornKiln', { n: THORN_KILN_GIFT }),
    tradingPost: () => t('notes.work.shop'),
    shipHold: () => t('notes.work.hold', { n: holdSlots(state.buildings) }),
  };
  return { status, work: work[id]() };
}

type Tab = 'squad' | 'base' | 'story';

/**
 * Field notes: everything about the expedition in real units, for whoever wants to know how
 * fast a bud Stoneling walks. Metres, seconds, counts and multipliers, nothing rounded into words.
 */
export function FieldNotes({ state, onClose }: { state: CampaignState; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('squad');
  const boost = boostFor(state.buildings);
  const gifts = campaignAbilities(state);
  const keel = gifts.has('carry') ? UPGRADE_EFFECT.carrySpeed : 1;
  const kinds = SPROUT_KINDS.filter(
    (kind) =>
      kind !== 'thorn' || state.stock.thorn > 0 || levelOf(state.buildings, 'thornKiln') > 0,
  );
  const stageCount = (kind: SproutKind) => {
    const counts = { leaf: 0, bud: 0, bloom: 0 };
    for (const g of state.growth[kind] ?? []) counts[stageOf(g)]++;
    counts.leaf += Math.max(0, state.stock[kind] - (state.growth[kind]?.length ?? 0));
    return counts;
  };
  return (
    <aside className="hub-notes" role="dialog" aria-label={t('notes.title')}>
      <header>
        <h2>{t('notes.title')}</h2>
        <p className="note">{t('notes.lede')}</p>
        <div className="notes-tabs" role="tablist">
          {(['squad', 'base', 'story'] as Tab[]).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              autoFocus={id === 'squad'}
              className={tab === id ? 'secondary small active' : 'secondary small'}
              onClick={() => setTab(id)}
            >
              {t(`notes.tab.${id}` as MessageKey)}
            </button>
          ))}
        </div>
      </header>
      {tab === 'squad' && (
        <>
          <table className="notes-table">
            <caption>{t('notes.kinds')}</caption>
            <thead>
              <tr>
                <th />
                <th>{t('notes.col.walk')}</th>
                <th>{t('notes.col.strike')}</th>
                <th>{t('notes.col.throw')}</th>
                <th>{t('notes.col.lift')}</th>
                <th>{t('notes.col.carry')}</th>
              </tr>
            </thead>
            <tbody>
              {kinds.map((kind) => {
                const spec = SPROUTS[kind];
                const walk = WORKER.speed * spec.speed * boost.speed[kind];
                return (
                  <tr key={kind}>
                    <th scope="row">
                      <KindGlyph kind={kind} /> {kindPlural(kind)}
                    </th>
                    <td>
                      {one(walk * STAGE_SPEED.leaf)} / {one(walk * STAGE_SPEED.bud)} /{' '}
                      {one(walk * STAGE_SPEED.bloom)}
                    </td>
                    <td>{two(WORKER.attackDps * spec.attack * boost.attack[kind])}</td>
                    <td>
                      {one(WORKER.impactDamage * spec.impact)} · {one(spec.throwRange)} m
                    </td>
                    <td>{spec.strength}</td>
                    <td>{times(boost.carry[kind])}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="note">{t('notes.kindsKey')}</p>
          <dl className="notes-list">
            <dt>{t('notes.fieldLimit')}</dt>
            <dd>{fieldLimitFor(state.buildings)}</dd>
            <dt>{t('notes.haul')}</dt>
            <dd>
              {one(CARRY.baseSpeed * keel)}–{one((CARRY.baseSpeed + CARRY.bonusSpeed) * keel)} m/s
            </dd>
            <dt>{t('notes.warden')}</dt>
            <dd>{one(CAPTAIN.speed)} m/s</dd>
            <dt>{t('notes.throwSpeed')}</dt>
            <dd>
              {one(THROW.speed)} m/s · {two(THROW.cooldown)} s
            </dd>
          </dl>
          <table className="notes-table">
            <caption>{t('notes.kiln', { n: stockTotal(state.stock) })}</caption>
            <thead>
              <tr>
                <th />
                <th>{t('notes.col.leaf')}</th>
                <th>{t('notes.col.bud')}</th>
                <th>{t('notes.col.bloom')}</th>
                <th>{t('notes.col.total')}</th>
              </tr>
            </thead>
            <tbody>
              {kinds.map((kind) => {
                const c = stageCount(kind);
                return (
                  <tr key={kind}>
                    <th scope="row">
                      <KindGlyph kind={kind} /> {kindPlural(kind)}
                    </th>
                    <td>{c.leaf}</td>
                    <td>{c.bud}</td>
                    <td>{c.bloom}</td>
                    <td>{state.stock[kind]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
      {tab === 'base' && (
        <table className="notes-table notes-base">
          <thead>
            <tr>
              <th>{t('notes.col.building')}</th>
              <th>{t('notes.col.level')}</th>
              <th>{t('notes.col.status')}</th>
              <th>{t('notes.col.tonight')}</th>
            </tr>
          </thead>
          <tbody>
            {BUILDING_ORDER.map((id) => {
              const level = levelOf(state.buildings, id);
              const { status, work } = tonight(state, id);
              return (
                <tr key={id} className={level === 0 ? 'idle' : undefined}>
                  <th scope="row">{BUILDINGS[id].name}</th>
                  <td>
                    {level}/{BUILDINGS[id].levels.length}
                    <small>{rankName(id, level)}</small>
                  </td>
                  <td>{status}</td>
                  <td>{work}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {tab === 'story' && (
        <dl className="notes-list">
          <dt>{t('notes.day')}</dt>
          <dd>{state.day}</dd>
          <dt>{t('notes.coins')}</dt>
          <dd>
            {state.money} · {t('notes.earned', { n: state.earned })}
          </dd>
          <dt>{t('notes.parts')}</dt>
          <dd>
            {allPartsHome(state)} / {totalParts()}
          </dd>
          <dt>{t('notes.relics')}</dt>
          <dd>{foundRelics(state).length}</dd>
          <dt>{t('notes.grown')}</dt>
          <dd>{state.totals.grown}</dd>
          <dt>{t('notes.lost')}</dt>
          <dd>{state.totals.lost}</dd>
          <dt>{t('notes.leftBehind')}</dt>
          <dd>{state.totals.leftBehind}</dd>
          <dt>{t('notes.peak')}</dt>
          <dd>{Math.max(0, ...state.history)}</dd>
          <dt>{t('notes.gifts')}</dt>
          <dd>{gifts.size}</dd>
        </dl>
      )}
      <div className="menu-actions">
        <button type="button" className="primary" onClick={onClose}>
          {t('hub.back')}
        </button>
      </div>
    </aside>
  );
}
