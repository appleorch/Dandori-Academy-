import { useEffect, useState } from 'react';
import { t } from '../i18n/i18n';
import { CHANGELOG, GAME_VERSION, eras, headline, mainPoint } from '../game/core/changelog';
import { screenPad } from './usePadNavigation';

/** Whether the pop-up is open, for the title screen (any key there would leave it). */
export const whatsNewOpen = { current: false };

/** A release date as month and year, "Dec 2026". */
function month(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
}

/**
 * The version number, as a button (J1): tapped, it opens a small pop-up of the running
 * version's main points, a line each, and below them every version so far: one fold per
 * major version, each listing its minor releases by a headline apiece.
 */
export function WhatsNew({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const latest = CHANGELOG[0];
  useEffect(() => {
    whatsNewOpen.current = open;
    if (!open) return;
    const back = screenPad.back;
    screenPad.back = () => {
      setOpen(false);
      return true;
    };
    const onKey = (event: KeyboardEvent) => {
      // Enter and Space press the focused control: Back, or a major version's fold.
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      screenPad.back = back;
      whatsNewOpen.current = false;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        className={`whats-new-button ${className ?? ''}`}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
        aria-label={t('ui.versionInfo.whatsNew', { version: GAME_VERSION })}
      >
        v{GAME_VERSION}
      </button>
      {open && (
        <div className="whats-new-veil" onClick={() => setOpen(false)}>
          <aside
            className="whats-new"
            role="dialog"
            aria-labelledby="whats-new-heading"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="whats-new-heading">
              {t('ui.versionInfo.whatsNew', { version: GAME_VERSION })}
            </h2>
            <ul>
              {latest.changes.map((change) => (
                <li key={change}>{mainPoint(change)}</li>
              ))}
            </ul>
            <h3>{t('ui.versionInfo.earlier')}</h3>
            {eras().map((era) => (
              <details key={era.major} className="whats-new-era">
                <summary>
                  <strong>
                    {era.major}.x · {era.name}
                  </strong>
                  <small>
                    {month(era.from) === month(era.to)
                      ? t('ui.versionInfo.eraOneMonth', { count: era.count, from: month(era.from) })
                      : t('ui.versionInfo.era', {
                          count: era.count,
                          from: month(era.from),
                          to: month(era.to),
                        })}
                  </small>
                </summary>
                <p>{era.about}</p>
                <ol>
                  {era.releases.map((r) => (
                    <li key={r.version}>
                      <span className="whats-new-version">{r.version.replace(/\.0$/, '')}</span>
                      {headline(r)}
                    </li>
                  ))}
                </ol>
              </details>
            ))}
            <button type="button" className="primary" autoFocus onClick={() => setOpen(false)}>
              {t('hub.back')}
            </button>
          </aside>
        </div>
      )}
    </>
  );
}
