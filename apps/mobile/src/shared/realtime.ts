import {
  HttpTransportType,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { z } from 'zod';
import { announcementsActions } from '../features/announcements/data/announcementsStore';
import { sessionEnd } from '../features/auth/data/sessionEnd';
import { challengesActions } from '../features/challenges/data/challengesStore';
import { kudosActions } from '../features/kudos/data/kudosStore';
import { notificationsActions } from '../features/notifications/data/notificationsStore';
import { rankingsActions } from '../features/rankings/data/rankingsStore';
import { hubUrl, sessionAccessToken } from './api';
import { publishCoinBalance } from './coins/coinBalance';
import { connectivity } from './network/connectivity';

/*
 * Live updates. While the app is open it keeps one WebSocket to the server's hub, and anything
 * an admin (or a colleague) changes shows up without a refresh: notifications, announcements,
 * challenges, kudos, rankings and the coin balance. Events carry ids only; each store fetches
 * what changed through the normal API, so every read still goes through authorization.
 * When the app goes to the background the socket closes and push takes over.
 */

const idPayload = z.object({ id: z.string().max(64) });
const kudosPayload = idPayload.extend({ hidden: z.boolean().optional() });
const balancePayload = z.object({ balance: z.number().int().nonnegative() });
const sessionPayload = z.object({
  reason: z.enum(['accountRemoved', 'signedOut', 'passwordReset']),
});

/** Runs `run` once per key after a quiet moment, so a burst of events costs one fetch. */
function debouncer(ms: number) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  return {
    run(key: string, run: () => void) {
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          run();
        }, ms),
      );
    },
    clear() {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    },
  };
}

/** After a reconnect, events may have been missed: reload whatever is loaded. */
function catchUp() {
  void notificationsActions.load(true);
  void announcementsActions.live();
  void challengesActions.live();
  void kudosActions.liveCreated();
  void rankingsActions.live();
}

const MAX_RETRY_MS = 60_000;

function useRealtime() {
  useEffect(() => {
    const soon = debouncer(400);
    const connection = new HubConnectionBuilder()
      .withUrl(hubUrl(), {
        // Straight to WebSockets: no negotiate round trip, and the token goes in a header.
        transport: HttpTransportType.WebSockets,
        skipNegotiation: true,
        accessTokenFactory: async () => (await sessionAccessToken()) ?? '',
      })
      // Keep trying while the app is open; never give up on a flaky connection.
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: ({ previousRetryCount }) =>
          Math.min(MAX_RETRY_MS, 1000 * 2 ** previousRetryCount),
      })
      .configureLogging(LogLevel.None)
      .build();

    connection.on('notification.created', () =>
      soon.run('notifications', () => void notificationsActions.load(true)),
    );
    connection.on('announcements.changed', () =>
      soon.run('announcements', () => void announcementsActions.live()),
    );
    connection.on('challenge.updated', (raw: unknown) => {
      const event = idPayload.safeParse(raw);
      const id = event.success ? event.data.id : undefined;
      soon.run(`challenge:${id ?? ''}`, () => void challengesActions.live(id));
    });
    connection.on('kudos.created', () => soon.run('kudos', () => void kudosActions.liveCreated()));
    connection.on('kudos.updated', (raw: unknown) => {
      const event = kudosPayload.safeParse(raw);
      if (!event.success) return;
      const { id, hidden = false } = event.data;
      soon.run(`kudos:${id}`, () => void kudosActions.liveUpdated(id, hidden));
    });
    connection.on('rankings.updated', () =>
      soon.run('rankings', () => void rankingsActions.live()),
    );
    connection.on('wallet.balance', (raw: unknown) => {
      const event = balancePayload.safeParse(raw);
      if (event.success) publishCoinBalance(event.data.balance);
    });
    // An admin removed the account, another phone signed this one out, or a password reset.
    connection.on('session.ended', (raw: unknown) => {
      const event = sessionPayload.safeParse(raw);
      sessionEnd.end(event.success ? event.data.reason : 'signedOut');
    });
    connection.onreconnected(catchUp);

    let alive = true;
    let everConnected = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const wanted = () => alive && AppState.currentState === 'active' && connectivity.isOnline();

    const start = async () => {
      clearTimeout(retry);
      if (!wanted() || connection.state !== HubConnectionState.Disconnected) return;
      try {
        await connection.start();
        attempt = 0;
        if (everConnected) catchUp();
        everConnected = true;
      } catch {
        // Server down or token refused: back off, up to a minute.
        retry = setTimeout(() => void start(), Math.min(MAX_RETRY_MS, 2000 * 2 ** attempt++));
      }
    };

    // Automatic reconnect gave up, or the server closed it: start again if still wanted.
    connection.onclose(() => {
      if (wanted()) retry = setTimeout(() => void start(), 2000);
    });

    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') void start();
      else if (next === 'background') {
        clearTimeout(retry);
        void connection.stop();
      }
    });
    const network = connectivity.subscribe(() => {
      if (connectivity.isOnline()) void start();
    });

    void start();

    return () => {
      alive = false;
      clearTimeout(retry);
      soon.clear();
      appState.remove();
      network();
      void connection.stop();
    };
  }, []);
}

/** Renders nothing; mounted only while signed in. */
export function RealtimeBridge() {
  useRealtime();
  return null;
}
