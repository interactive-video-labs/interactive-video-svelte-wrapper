import type {
  AnalyticsEvent,
  AnalyticsPayload,
  IVLabsPlayer,
  LiveSyncEvent,
} from '@interactive-video-labs/core';
import type { InteractiveVideoProps } from './types';

export const ANALYTICS_EVENTS: AnalyticsEvent[] = [
  'PLAYER_LOADED',
  'VIDEO_STARTED',
  'VIDEO_PAUSED',
  'VIDEO_ENDED',
  'CUE_TRIGGERED',
  'INTERACTION_COMPLETED',
  'ERROR',
];

type Unsubscribe = () => void;

type PlayerWithOptionalOff = IVLabsPlayer & {
  off?: (eventName: AnalyticsEvent, cb: (payload?: AnalyticsPayload) => void) => void;
};

/**
 * Registers analytics and LiveSync listeners on an `IVLabsPlayer` instance,
 * reading the latest callbacks via `getProps` and dispatching DOM events on
 * `node`. Returns a cleanup function that unsubscribes every listener.
 */
export function attachPlayerEventListeners(
  player: IVLabsPlayer,
  node: HTMLElement,
  getProps: () => InteractiveVideoProps,
): Unsubscribe {
  const unsubscribers: Unsubscribe[] = [];
  const dispatch = <T>(type: string, detail: T) => {
    node.dispatchEvent(new CustomEvent<T>(type, { detail, bubbles: true }));
  };

  ANALYTICS_EVENTS.forEach((event) => {
    const listener = (payload?: AnalyticsPayload) => {
      getProps().onAnalyticsEvent?.(event, payload);
      dispatch('analyticsEvent', { event, payload });
    };

    const maybeUnsubscribe = player.on(event, listener) as unknown;
    if (typeof maybeUnsubscribe === 'function') {
      unsubscribers.push(maybeUnsubscribe as Unsubscribe);
    } else {
      const playerWithOff = player as PlayerWithOptionalOff;
      if (typeof playerWithOff.off === 'function') {
        unsubscribers.push(() => playerWithOff.off?.(event, listener));
      }
    }
  });

  const handleLiveSyncEvent = (event: LiveSyncEvent) => {
    const props = getProps();
    props.onLiveSyncEvent?.(event);
    dispatch('liveSyncEvent', event);

    switch (event.type) {
      case 'room:state':
        props.onRoomStateChange?.(event.payload);
        dispatch('roomStateChange', event.payload);
        break;
      case 'playback:sync':
        props.onPlaybackSync?.(event.payload);
        dispatch('playbackSync', event.payload);
        break;
      case 'poll:tally':
        props.onPollTally?.(event.payload);
        dispatch('pollTally', event.payload);
        break;
      case 'decision:submitted':
        props.onDecisionSubmitted?.(event.payload);
        dispatch('decisionSubmitted', event.payload);
        break;
      case 'analytics:updated':
        props.onAnalyticsUpdate?.(event.payload);
        dispatch('analyticsUpdate', event.payload);
        break;
      case 'cue:triggered':
        props.onCueTriggered?.(event.payload);
        dispatch('cueTriggered', event.payload);
        break;
      case 'node:entered':
        props.onNodeEntered?.(event.payload);
        dispatch('nodeEntered', event.payload);
        break;
      case 'presence:update':
        props.onPresenceUpdate?.(event.payload);
        dispatch('presenceUpdate', event.payload);
        break;
    }
  };

  unsubscribers.push(
    player.onLiveSyncEvent(handleLiveSyncEvent),
    player.onLiveSyncStatus((status) => {
      getProps().onSyncStateChange?.(status);
      dispatch('syncStateChange', status);
    }),
  );

  return () => {
    unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
  };
}
