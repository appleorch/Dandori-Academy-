import { useGameStore } from '../game/core/gameStore';
import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';
import { MenuNav } from './MenuNav';
import { MOTH_PAGES } from './MenuMoth';

/** The academy's three secrets, in the order they tend to be found. */
export const SECRETS = ['poker', 'squarehollow', 'lanternhollow'] as const;
export type Secret = (typeof SECRETS)[number];

/** Whether a secret has been found, by what the save remembers. */
export function secretFound(secrets: readonly string[], achievements: object, id: Secret): boolean {
  // The back room was found before the save kept secrets: its achievement says so.
  return secrets.includes(id) || (id === 'poker' && 'back-room' in achievements);
}

/**
 * The Secrets menu: a quick way back to each of the academy's hidden games once it has been
 * found, and a hint for each one still hidden.
 */
export function SecretsMenu() {
  const save = useGameStore((state) => state.save);
  const openPoker = useGameStore((state) => state.openPoker);
  const openSquare = useGameStore((state) => state.openSquare);
  const openHollow = useGameStore((state) => state.openHollow);
  const open: Record<Secret, () => void> = {
    poker: openPoker,
    squarehollow: openSquare,
    lanternhollow: openHollow,
  };
  const moths = MOTH_PAGES.filter((page) => save.secrets.includes(`moth:${page}`)).length;
  return (
    <main className="screen">
      <div className="panel wide">
        <MenuNav />
        <h1>{t('secrets.title')}</h1>
        <p className="note">{t('secrets.intro')}</p>
        <ul className="secrets-list">
          {SECRETS.map((id) => {
            const found = secretFound(save.secrets, save.achievements, id);
            return (
              <li key={id} className={found ? 'secret found' : 'secret'}>
                <div>
                  <strong>{found ? t(`secrets.${id}.name` as MessageKey) : '???'}</strong>
                  <p className="note">
                    {found
                      ? t(`secrets.${id}.text` as MessageKey)
                      : t(`secrets.${id}.hint` as MessageKey)}
                  </p>
                  {id === 'lanternhollow' && !found && moths > 0 && (
                    <p className="note">
                      {t('secrets.moths', { count: moths, of: MOTH_PAGES.length })}
                    </p>
                  )}
                </div>
                {found && (
                  <button type="button" className="primary" onClick={open[id]}>
                    {t('secrets.go')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
