import { useEffect } from 'react';
import { useGameStore } from '../game/core/gameStore';
import { connectedPads } from '../game/commands/gamepad';
import { t } from '../i18n/i18n';
import { WhatsNew, whatsNewOpen } from './VersionInfo';

/**
 * The title: the logo over the Academy courtyard (the menu backdrop, drawn by the App behind
 * it). Any key, click, tap or pad button goes on to the menu.
 */
export function TitleScreen() {
  const leaveTitle = useGameStore((state) => state.leaveTitle);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.repeat || event.key === 'Tab' || whatsNewOpen.current) return;
      event.preventDefault();
      leaveTitle();
    };
    // Any pad button counts too, read every frame while the title is up; but only once every
    // button has been let go, so the B that came back here from the menu does not leave again.
    let frame = 0;
    let armed = false;
    const poll = (): void => {
      const down = connectedPads().some((pad) => pad.buttons.some((value) => value > 0.5));
      if (down && armed && !whatsNewOpen.current) {
        leaveTitle();
        return;
      }
      if (!down) armed = true;
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(frame);
    };
  }, [leaveTitle]);

  return (
    <main className="title-screen">
      <button type="button" className="title-start" onClick={leaveTitle} autoFocus>
        <span className="title-logo">{t('menu.title')}</span>
        <span className="title-tagline">{t('title.tagline')}</span>
        <span className="title-press">{t('title.press')}</span>
      </button>
      <p className="title-version">
        <WhatsNew />
      </p>
    </main>
  );
}
