# Dandori Academy: style guide for screens

One look for kinds, resources, buttons, prompts and menus (ROADMAP K6), so a new screen matches
the old ones without anyone having to remember how they were done. The art in the field has its
own reference, `ART_DIRECTION.md`. This one is for everything drawn over it and around it.

When a screen and this guide disagree, change one of them on purpose.

## Where the style lives

| What                                 | Source                                                        |
| ------------------------------------ | ------------------------------------------------------------- |
| Type sizes, spacing, radii, timings  | `src/ui/ui.css`, the `:root` block                            |
| Panel, ink, accent and focus colours | `src/ui/ui.css`, the `:root` block                            |
| Kind, hazard and medal colours       | `src/game/rendering/palette.ts`                               |
| Kind colours as CSS                  | `--kind-<kind>`, `--kind-<kind>-text` (set by `applyPalette`) |
| A kind's glyph                       | `src/ui/KindGlyph.tsx`                                        |
| Causes of loss and their icons       | `src/game/workers/causes.ts` (`CAUSE_ICONS`)                  |
| A control's key or button            | `src/ui/Glyph.tsx` (`ActionPrompt`)                           |
| Every word on screen                 | `src/i18n/en.ts`, through `t()`                               |

Never write a colour, size or word into a component when one of these has it.

## Colours that mean something

Colour always means the same thing wherever it appears:

| Colour                     | Means                                                         |
| -------------------------- | ------------------------------------------------------------- |
| Accent orange (`--accent`) | The thing to do next: the main button, the story, headings    |
| Mint `#7fe0b0`             | Safe, or the guide pointing: the guide's ring, safe at sunset |
| Gold                       | A job: the ring round the haul a throw would join             |
| Amber `#f0c060`            | Kept, but only just: brought in all the same, a warning       |
| Red (`--danger`)           | Danger and loss: hazards landing, those left to the night     |
| A kind's colour            | That kind, and nothing else                                   |

A kind's colour comes only from `palette.ts`: `KIND_BODY` for anything drawn (the home base,
the menus, the manual's pictures), the CSS variables for text. The player's palette (two
colour-blind palettes besides the standard one) changes the CSS variables, so text in a kind's
colour follows it. Colour is never the only cue: each kind also has its glyph and head shape,
and every rule that styles the kinds by name lists all five (Emberling, Dewling, Stoneling,
Sparkling, Thornling).

## Resources

Each resource has one icon and one name, the same on every screen:

| Resource                | Icon           | Shown as                   |
| ----------------------- | -------------- | -------------------------- |
| Coins                   | 🪙             | `🪙 40 coins`              |
| Clock parts             | ⚙              | `Clock parts 3/12`         |
| Sunshards               | ✦              | `✦ 4/6` when folded        |
| Sproutlings             | 🌱             | the count, by kind's glyph |
| The day's lead          | 🧭             | the lead's sentence        |
| Achievements            | 🏆             | `🏆 Achievement: …`        |
| A gift, a new thing won | ★              | in the day's card          |
| Done                    | ✓              | a ticked row               |
| Lost, by cause          | 🔥 💧 ⚡ 💥 🦷 | `CAUSE_ICONS`              |

A new resource gets an icon here first. Counts read "got/of" with no spaces (`3/12`).

## Buttons

- **One main button per screen**: the plain `button`, filled with the accent. It is the thing
  most players want next ("Start day 3", "Sail for …").
- **Everything else is secondary**: `button.secondary`, outlined. Add `small` for a button
  inside a panel's text (`button.secondary.small`).
- **Extra choices fold away** behind a `More ▾` button rather than standing in a row.
- On a keyboard or pad, a button that has a key shows it with `ActionPrompt`; on a phone the
  glyph is not shown.
- Labels are verbs or places, sentence case, no full stop: "Undo move", "Home", "Tap to go on".

## Prompts in the field

- The one action button on a phone says what it will do and to what: "Kiln · 10 inside".
- A prompt is a glyph and a verb (`ActionPrompt`), never a sentence of instructions.
- The guide's hints are graded (J2): a mint ring first, then a finger, then words.
- Things in the world are shown in the world (K1): rings and counts on the ground, not chips on
  the HUD.

## Menus and panels

- Panels use `--panel` on the field and on the home base, with `--radius-lg` corners.
- A panel opens with a small uppercase eyebrow in the accent (`p.eyebrow`: "Story · The Wild
  Quad"), then the heading, then the content.
- Menu rows are `.front-item`; the main menu has three doors and no more.
- Text is plain words in short sentences. Numbers are digits.

## Type, spacing and motion

- Sizes come from `--text-xs` to `--text-hero`; space from `--space-1` (4px) to `--space-6`
  (32px). Nothing in between.
- Screens come in with `--screen-in` and `--ease-out`.
- Every animation has a `prefers-reduced-motion` rule that turns it off.
- Overlays in the field (the sunset count, the guide) sit at the top, clear of the thumbs.

## A new screen, before it ships

1. Words through `t()`; the pseudo-locale e2e shows nothing untranslated.
2. One main button; the rest secondary or folded.
3. Colours from the table above, kinds from `palette.ts`, all five kinds styled.
4. Resources with their icons from the table above.
5. Checked at a phone's size: nothing off screen, nothing overlapping.
