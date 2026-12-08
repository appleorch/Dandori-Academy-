import { useEffect } from 'react';
import { useGameStore } from '../game/core/gameStore';
import { fetchLog } from '../game/leaderboard/board';
import { cleanRoomCode } from '../game/net/rtc';
import { t } from '../i18n/i18n';
import { pendingInvite, takeLink } from './share';

/**
 * A shared link, opened (J13): a board run's replay plays at once; an invite to an online room
 * opens the battles, where the room is joined.
 */
export function useOpenedLink(): void {
  useEffect(() => {
    const link = takeLink();
    if (!link) return;
    const store = useGameStore.getState();
    if ('join' in link) {
      const code = cleanRoomCode(link.join);
      if (!code) return;
      pendingInvite.code = code;
      store.leaveTitle();
      store.showScreen('battles');
      return;
    }
    void fetchLog(link.watch, { logs: new Map(), kept: new Set([link.watch]) }).then((log) => {
      if (!log) return;
      const state = useGameStore.getState();
      if (!state.titleDone) state.leaveTitle();
      state.watchReplay(log, t('share.sharedRun'));
    });
  }, []);
}
