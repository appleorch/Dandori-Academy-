import { useCallback, useEffect, useState } from 'react';
import { fetchBoard, type Board, type BoardEntry, type BoardMode } from '../game/leaderboard/board';
import { dailyKey, ensureDaily } from '../game/world/daily';
import type { RunEntry } from '../game/leaderboard/runCode';
import { levelById } from '../game/world/level';

/** The board is read at most this often while a screen that shows it is open. */
export const REFRESH_MS = 2 * 60 * 1000;

export interface BoardRead {
  entries: BoardEntry[];
  at: number;
  /** Only one of the two sources (the file and the relay) could be read. */
  partial: boolean;
  replays: Pick<Board, 'logs' | 'kept'>;
}

export type BoardLoad =
  | { state: 'idle' }
  | { state: 'loading' }
  | ({ state: 'ready' } & BoardRead)
  | { state: 'error'; message: string };

/**
 * Kept between screens, so flicking between the map picker and the full board does not read it
 * again.
 */
let cached: BoardRead | null = null;

/**
 * The Academy board, shared by the challenges' map picker and the full leaderboard: read on
 * opening (unless read in the last two minutes) and again on `refresh(true)`.
 */
export function useBoard(): { load: BoardLoad; refresh: (force: boolean) => void } {
  const [load, setLoad] = useState<BoardLoad>(() =>
    cached ? { state: 'ready', ...cached } : { state: 'idle' },
  );
  const refresh = useCallback((force: boolean) => {
    if (!force && cached && Date.now() - cached.at < REFRESH_MS) {
      setLoad({ state: 'ready', ...cached });
      return;
    }
    setLoad({ state: 'loading' });
    // Today's daily field is made (and checked) first, so its runs can be read.
    void ensureDaily(dailyKey(new Date()))
      .catch(() => null)
      .then(() => fetchBoard())
      .then((board) => {
        cached = {
          entries: board.entries,
          at: Date.now(),
          partial: !board.file || !board.relay,
          replays: { logs: board.logs, kept: board.kept },
        };
        setLoad({ state: 'ready', ...cached });
      })
      .catch((error: unknown) => {
        setLoad({
          state: 'error',
          message:
            error instanceof Error && error.message
              ? error.message
              : 'The board could not be read.',
        });
      });
  }, []);
  useEffect(() => refresh(false), [refresh]);
  return { load, refresh };
}

/**
 * The board and field the full leaderboard opens on, when it is opened from the map picker's
 * "Whole board"; read once by the leaderboard as it opens.
 */
export const boardFocus: { mode: BoardMode | null; level: string | null; coop: boolean } = {
  mode: null,
  level: null,
  coop: false,
};

/** A run's clear, or how far it got, as the board shows it. */
export function timeText(run: RunEntry): string {
  if (run.mode === 'lessons') return `${run.time.toFixed(2)}s`;
  if (run.mode === 'growing') return `${run.alive} at sunset`;
  // A Trial on its own field has no countdown: what it is judged by is who was lost.
  if (run.mode === 'trial' && levelById(run.level)?.untimed) {
    // Losses first; the clock that counted up breaks a tie.
    return run.shards === run.shardsTotal
      ? `${run.lost} lost, ${run.time.toFixed(1)}s`
      : `${run.shards}/${run.shardsTotal} shards`;
  }
  if (run.mode === 'mission' || run.mode === 'dandori' || run.mode === 'trial') {
    return run.everything
      ? `${run.time.toFixed(1)}s, all`
      : `${run.shards}/${run.shardsTotal} shards`;
  }
  const cleared = run.shards === run.shardsTotal;
  return cleared ? `${run.time.toFixed(1)}s` : `${run.shards}/${run.shardsTotal} shards`;
}
