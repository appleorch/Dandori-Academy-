/** The main menu's icons: simple shapes drawn in the current text colour. */
export type MenuIconName =
  | 'story'
  | 'time'
  | 'challenges'
  | 'battles'
  | 'players'
  | 'extras'
  | 'settings'
  | 'back'
  | 'journal'
  | 'guide'
  | 'leaderboard'
  | 'achievements'
  | 'wardrobe'
  | 'credits'
  | 'secrets'
  | 'keyboard'
  | 'pad'
  | 'touch';

const PATHS: Record<MenuIconName, string> = {
  story: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14',
  time: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  challenges:
    'M8 3h8l-1 6a4 4 0 0 1-6 0zM12 13v3M8 21h8l-1-5H9zM6 4H3c0 3 2 5 4 5M18 4h3c0 3-2 5-4 5',
  battles:
    'M4 4l10 10M4 4h4M4 4v4M20 4L10 14M20 4h-4M20 4v4M7 17l-3 3M17 17l3 3M6 14l4 4M18 14l-4 4',
  players:
    'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 3-6 6-6s6 2 6 6M12 15c1-1 2-1 4-1 3 0 6 2 6 6',
  extras: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  back: 'M15 5l-7 7 7 7',
  journal: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M10 8h5M10 12h5',
  guide: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  leaderboard: 'M4 20V12h4v8M10 20V6h4v14M16 20v-6h4v6M3 20h18',
  achievements: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM9 14l-2 7 5-3 5 3-2-7',
  wardrobe: 'M9 3l3 2 3-2 5 3-2 4-2-1v12H8V9l-2 1-2-4z',
  credits: 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z',
  secrets: 'M12 3c-3 4-6 6-6 10a6 6 0 0 0 12 0c0-4-3-6-6-10zM12 17v-4',
  keyboard: 'M3 7h18v10H3zM6 10h1M9 10h1M12 10h1M15 10h1M18 10h0M7 14h10',
  pad: 'M7 8h10a5 5 0 0 1 4.6 7l-1 2a2.5 2.5 0 0 1-4.3.3L15 16H9l-1.3 1.3a2.5 2.5 0 0 1-4.3-.3l-1-2A5 5 0 0 1 7 8zM7 11v3M5.5 12.5h3M16 12h0M18 13h0',
  touch: 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 19h2',
};

export function MenuIcon({ name }: { name: MenuIconName }) {
  return (
    <svg className="menu-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={PATHS[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
