import { PHOTO_GOALS } from '../game/story/photoGoals';
import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/en';

/**
 * A beast's photos from the field camera (E4): a frame for each photo worth taking (a portrait, a
 * close-up, one in action), developed once taken, empty until then.
 */
export function PhotoStrip({ photos }: { photos: readonly string[] }) {
  return (
    <div className="photo-strip" aria-label={t('photo.title')}>
      {PHOTO_GOALS.map((goal) => {
        const taken = photos.includes(goal);
        return (
          <span key={goal} className={taken ? 'photo-frame taken' : 'photo-frame'}>
            <span aria-hidden="true">{taken ? '📷' : '·'}</span>
            <small>{t(`photo.goal.${goal}` as MessageKey)}</small>
          </span>
        );
      })}
      {photos.length === 0 && <p className="note">{t('photo.none')}</p>}
    </div>
  );
}
