import { PAD } from '../../game/commands/bindings';
import { useInputDevice } from '../../game/commands/device';
import { t } from '../../i18n/i18n';
import { PadGlyph } from '../Glyph';

/**
 * The strip of button prompts along the foot of a menu, as a console game shows them: for the
 * pad when one is in use, for the keyboard otherwise. Nothing on touch, where everything is
 * tapped.
 */
export function PromptBar({ back = true, tabs = false }: { back?: boolean; tabs?: boolean }) {
  const device = useInputDevice((state) => state.device);
  if (device === 'touch') return null;
  const pad = device === 'pad';
  return (
    <div className="prompt-bar" aria-hidden="true">
      {tabs && (
        <span>
          {pad ? <PadGlyph button={PAD.lb} /> : <kbd>Q</kbd>}
          {pad ? <PadGlyph button={PAD.rb} /> : <kbd>E</kbd>}
          {t('front.prompt.tabs')}
        </span>
      )}
      <span>
        {pad ? <PadGlyph button={PAD.up} /> : <kbd>↑↓</kbd>}
        {t('front.prompt.move')}
      </span>
      <span>
        {pad ? <PadGlyph button={PAD.a} /> : <kbd>Enter</kbd>}
        {t('front.prompt.select')}
      </span>
      {back && (
        <span>
          {pad ? <PadGlyph button={PAD.b} /> : <kbd>Esc</kbd>}
          {t('front.prompt.back')}
        </span>
      )}
    </div>
  );
}
