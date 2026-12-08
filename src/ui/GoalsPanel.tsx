import { t } from '../i18n/i18n';
import { useGameStore } from '../game/core/gameStore';
import { goalOptions, MAX_PINNED, pinnedGoals, togglePin, type Goal } from './goals';

/** A goal in a line: its picture, what it asks, and how far along it is. */
function GoalLine({ goal }: { goal: Goal }) {
  return (
    <>
      <span className="goal-icon" aria-hidden="true">
        {goal.icon}
      </span>
      <span className="goal-text">{goal.text}</span>
      {goal.progress && (
        <small className="goal-progress">
          {goal.progress[0]}/{goal.progress[1]}
        </small>
      )}
    </>
  );
}

/** The goals pinned (J7), in a short list: at the home base, and on a story day's field. */
export function PinnedGoals({ onOpen }: { onOpen?: () => void }) {
  const save = useGameStore((state) => state.save);
  const pinned = useGameStore((state) => state.settings.pinnedGoals);
  const goals = pinnedGoals(save, pinned);
  if (goals.length === 0) {
    return onOpen ? (
      <button type="button" className="chip pinned-goals-pick" onClick={onOpen}>
        📌 {t('goals.pick')}
      </button>
    ) : null;
  }
  const list = (
    <ul className="pinned-goals-list">
      {goals.map((goal) => (
        <li key={goal.id}>
          <GoalLine goal={goal} />
        </li>
      ))}
    </ul>
  );
  return onOpen ? (
    <button
      type="button"
      className="pinned-goals"
      onClick={onOpen}
      aria-label={t('goals.pinnedTitle')}
    >
      {list}
    </button>
  ) : (
    <div className="pinned-goals" role="group" aria-label={t('goals.pinnedTitle')}>
      {list}
    </div>
  );
}

/** Every goal there is now, each with a pin (J7). */
export function GoalsPanel({ onClose }: { onClose: () => void }) {
  const save = useGameStore((state) => state.save);
  const pinned = useGameStore((state) => state.settings.pinnedGoals);
  const updateSettings = useGameStore((state) => state.updateSettings);
  const options = goalOptions(save);
  return (
    <div className="screen overlay goals-overlay">
      <div className="panel goals-panel" role="dialog" aria-labelledby="goals-title">
        <h2 id="goals-title">📌 {t('goals.title')}</h2>
        <p className="note">{t('goals.help', { count: MAX_PINNED })}</p>
        {options.length === 0 ? (
          <p className="note">{t('goals.none')}</p>
        ) : (
          <ul className="goals-list">
            {options.map((goal) => {
              const on = pinned.includes(goal.id);
              return (
                <li key={goal.id} className={on ? 'pinned' : undefined}>
                  <GoalLine goal={goal} />
                  <button
                    type="button"
                    className={on ? 'small' : 'secondary small'}
                    aria-pressed={on}
                    onClick={() => updateSettings({ pinnedGoals: togglePin(pinned, goal.id) })}
                  >
                    {on ? t('goals.unpin') : t('goals.pin')}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="menu-actions">
          <button type="button" onClick={onClose} autoFocus>
            {t('hub.back')}
          </button>
        </div>
      </div>
    </div>
  );
}
