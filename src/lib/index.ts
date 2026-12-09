import { onMount, onDestroy } from 'svelte';
import { IVLabsPlayer } from '@interactive-video-labs/core';
import type {
  AnalyticsEvent,
  AnalyticsPayload,
  CuePoint,
  LivePlaybackSync,
  LiveRoomState,
  LiveSyncEvent,
  LiveSyncStatusEvent,
  PlayerConfig,
  Translations,
} from '@interactive-video-labs/core';

export type {
  Decision,
  DecisionAdapter,
  LivePlaybackSync,
  LiveRoomState,
  LiveSyncAdapter,
  LiveSyncClientMessage,
  LiveSyncConfig,
  LiveSyncEvent,
  LiveSyncRole,
  LiveSyncStatus,
  LiveSyncStatusEvent,
  PlaybackProgress,
  PlayerConfig,
  PlayerProtectionConfig,
  RemoteApiDecisionAdapterOptions,
  RemoteApiSyncEvent,
  RemoteApiSyncOperation,
  StreamTokenRefreshResult,
  WebSocketSyncTransportOptions,
} from '@interactive-video-labs/core';

export interface InteractiveVideoControls {
  syncToLive(): void;
}

/**
 * Props for the InteractiveVideo action.
 */
export interface InteractiveVideoProps extends Omit<
  PlayerConfig,
  'videoUrl' | 'cues' | 'translations' | 'targetElementId'
> {
  videoUrl: string;
  cues?: CuePoint[];
  translations?: Translations;
  targetElementId?: string;
  onAnalyticsEvent?: (event: AnalyticsEvent, payload?: AnalyticsPayload) => void;
  onPlayerReady?: (player: IVLabsPlayer, controls: InteractiveVideoControls) => void;
  onLiveSyncEvent?: (event: LiveSyncEvent) => void;
  onRoomStateChange?: (state: LiveRoomState) => void;
  onSyncStateChange?: (status: LiveSyncStatusEvent) => void;
  onPlaybackSync?: (update: LivePlaybackSync) => void;
  onPollTally?: (payload: Extract<LiveSyncEvent, { type: 'poll:tally' }>['payload']) => void;
  onDecisionSubmitted?: (
    payload: Extract<LiveSyncEvent, { type: 'decision:submitted' }>['payload'],
  ) => void;
  onAnalyticsUpdate?: (
    payload: Extract<LiveSyncEvent, { type: 'analytics:updated' }>['payload'],
  ) => void;
  onCueTriggered?: (payload: Extract<LiveSyncEvent, { type: 'cue:triggered' }>['payload']) => void;
  onNodeEntered?: (payload: Extract<LiveSyncEvent, { type: 'node:entered' }>['payload']) => void;
  onPresenceUpdate?: (
    payload: Extract<LiveSyncEvent, { type: 'presence:update' }>['payload'],
  ) => void;
}

/**
 * Wraps IVLabsPlayer as a Svelte action. Live sync, decision adapters, and
 * protection settings are read during initialization without recreating the
 * player when props update.
 */
export default function InteractiveVideo(node: HTMLElement, initialProps: InteractiveVideoProps) {
  let player: IVLabsPlayer | null = null;
  let props = initialProps;
  let destroyed = false;
  const liveSyncUnsubscribers: Array<() => void> = [];
  const playerTargetId =
    props.targetElementId || `ivlabs-player-${Math.random().toString(36).substring(2, 11)}`;

  const controls: InteractiveVideoControls = {
    syncToLive() {
      player?.syncToLive();
    },
  };

  const dispatch = <T>(type: string, detail: T) => {
    node.dispatchEvent(new CustomEvent<T>(type, { detail, bubbles: true }));
  };

  const initializePlayer = () => {
    if (player || destroyed) {
      return;
    }

    if (!props.targetElementId) {
      node.id = playerTargetId;
    }
    const targetElement = document.getElementById(playerTargetId);
    if (!targetElement) {
      console.error(`IVLabsPlayer target element with ID '${playerTargetId}' not found.`);
      return;
    }

    const playerConfig: PlayerConfig = {
      videoUrl: props.videoUrl,
      cues: props.cues,
      subtitlesUrl: props.subtitlesUrl,
      autoplay: props.autoplay ?? false,
      loop: props.loop ?? false,
      locale: props.locale ?? 'en',
      debugger: props.debugger,
      analyticsOptions: props.analyticsOptions,
      interactions: props.interactions,
      initialState: props.initialState,
      decisionAdapterType: props.decisionAdapterType,
      decisionAdapter: props.decisionAdapter,
      liveSync: props.liveSync,
      protection: props.protection,
    };

    try {
      player = new IVLabsPlayer(playerTargetId, playerConfig);

      const eventsToRegister: AnalyticsEvent[] = [
        'PLAYER_LOADED',
        'VIDEO_STARTED',
        'VIDEO_PAUSED',
        'VIDEO_ENDED',
        'CUE_TRIGGERED',
        'INTERACTION_COMPLETED',
        'ERROR',
      ];

      eventsToRegister.forEach((event) => {
        player!.on(event, (payload?: AnalyticsPayload) => {
          props.onAnalyticsEvent?.(event, payload);
          dispatch('analyticsEvent', { event, payload });
        });
      });

      liveSyncUnsubscribers.push(
        player.onLiveSyncEvent((event) => {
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
        }),
        player.onLiveSyncStatus((status) => {
          props.onSyncStateChange?.(status);
          dispatch('syncStateChange', status);
        }),
      );

      props.onPlayerReady?.(player, controls);

      if (props.translations) {
        player.loadTranslations(props.locale ?? 'en', props.translations);
      }
    } catch (error) {
      console.error('Error initializing IVLabsPlayer:', error);
    }
  };

  const destroyPlayer = () => {
    if (!player) {
      return;
    }

    liveSyncUnsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
    player.destroy();
    player = null;
  };

  onMount(initializePlayer);
  onDestroy(() => {
    destroyed = true;
    destroyPlayer();
  });

  return {
    update(newProps: InteractiveVideoProps) {
      props = newProps;
      if (player) {
        if (newProps.cues) {
          player.loadCues(newProps.cues);
        }
        if (newProps.translations) {
          player.loadTranslations(newProps.locale ?? 'en', newProps.translations);
        }
      }
    },
    destroy() {
      destroyed = true;
      destroyPlayer();
    },
    syncToLive: controls.syncToLive,
    get player() {
      return player;
    },
  };
}
