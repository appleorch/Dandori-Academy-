import { t } from '../i18n/i18n';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { InputController } from '../game/commands/input';
import { CAPTAIN } from '../game/core/config';
import { useGameStore } from '../game/core/gameStore';
import { fastAllowed } from '../game/commands/fastForward';

/** How far the joystick knob travels from the centre, in pixels. */
const STICK_TRAVEL = 44;
/** World units of aim per pixel dragged from the whistle button. */
const AIM_UNITS_PER_PIXEL = 0.07;

/**
 * On-screen controls for touch: a joystick to move, a whistle button that also
 * aims when dragged, charge and dismiss buttons, a Kind button (tap or swipe to step, hold for
 * the wheel) and a fast-forward button (a tap, offered only while everyone is busy). Throwing is done by touching the play field
 * itself; a touch on the Warden whistles or dismisses (see wardenGesture.ts).
 */
export function TouchControls({ input }: { input: InputController }) {
  const knob = useRef<HTMLDivElement>(null);
  const whistleOrigin = useRef({ x: 0, y: 0 });
  // Fast-forward is offered only while everyone out is busy (see fastForward.ts); a tap turns
  // it on, another off, and it lets go by itself when someone needs the player.
  const fastReady = useGameStore((state) => (state.hud ? fastAllowed(state.hud) : false));
  const [fastOn, setFastOn] = useState(false);
  useEffect(() => {
    if (!fastReady) setFastOn(false);
  }, [fastReady]);

  useEffect(() => () => input.releaseTouchControls(), [input]);

  const moveStick = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    if (length > STICK_TRAVEL) {
      dx *= STICK_TRAVEL / length;
      dy *= STICK_TRAVEL / length;
    }
    input.stickX = dx / STICK_TRAVEL;
    input.stickZ = dy / STICK_TRAVEL;
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const releaseStick = (): void => {
    input.stickX = 0;
    input.stickZ = 0;
    if (knob.current) knob.current.style.transform = '';
  };

  const aimWhistle = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    let x = (event.clientX - whistleOrigin.current.x) * AIM_UNITS_PER_PIXEL;
    let z = (event.clientY - whistleOrigin.current.y) * AIM_UNITS_PER_PIXEL;
    const length = Math.hypot(x, z);
    if (length > CAPTAIN.cursorRange) {
      x *= CAPTAIN.cursorRange / length;
      z *= CAPTAIN.cursorRange / length;
    }
    input.aimOffset = { x, z };
  };
  const releaseWhistle = (): void => {
    input.whistleButton = false;
    input.aimOffset = null;
  };

  return (
    <div className="touch-controls">
      <div
        className="stick"
        role="application"
        aria-label={t('ui.touchControls.moveJoystick')}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          moveStick(event);
        }}
        onPointerMove={moveStick}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
      >
        <div ref={knob} className="stick-knob" />
      </div>
      {fastReady && (
        <button
          type="button"
          className={fastOn ? 'touch-button fast on' : 'touch-button fast'}
          aria-label={t('ui.touchControls.fastForward')}
          aria-pressed={fastOn}
          onPointerDown={() => {
            input.fastButton = !input.fastButton;
            setFastOn(input.fastButton);
          }}
        >
          ▶▶
        </button>
      )}
      <div className="touch-buttons">
        <button
          type="button"
          className="touch-button dismiss"
          onPointerDown={() => input.queueDismiss()}
        >
          {t('ui.touchControls.dismiss')}
        </button>
        <button
          type="button"
          className="touch-button cycle"
          aria-label={t('ui.touchControls.nextKindOfSproutling')}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            input.kindDown(event.clientX, event.clientY);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              input.kindMove(event.clientX, event.clientY);
          }}
          onPointerUp={() => input.kindUp()}
          onPointerCancel={() => input.releaseTouchControls()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') input.queueCycle();
          }}
        >
          {t('ui.touchControls.kind')}
        </button>
        <button
          type="button"
          className="touch-button charge"
          onPointerDown={() => input.queueRush()}
        >
          {t('ui.touchControls.charge')}
        </button>
        <button
          type="button"
          className="touch-button whistle"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            whistleOrigin.current = { x: event.clientX, y: event.clientY };
            input.whistleButton = true;
            input.aimOffset = { x: 0, z: 0 };
          }}
          onPointerMove={aimWhistle}
          onPointerUp={releaseWhistle}
          onPointerCancel={releaseWhistle}
        >
          {t('ui.touchControls.whistle')}
          <small>{t('ui.touchControls.dragToAim')}</small>
        </button>
      </div>
    </div>
  );
}
