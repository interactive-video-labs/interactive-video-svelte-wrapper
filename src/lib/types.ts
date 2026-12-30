import type {
  AnalyticsEvent,
  AnalyticsPayload,
  CuePoint,
  LivePlaybackSync,
  LiveRoomState,
  LiveSyncEvent,
  LiveSyncStatusEvent,
  PlayerConfig,
  PlayerProtectionConfig as CorePlayerProtectionConfig,
  StreamTokenRefreshResult as CoreStreamTokenRefreshResult,
  Translations,
} from '@interactive-video-labs/core';

export type {
  AnalyticsEvent,
  AnalyticsPayload,
  CuePoint,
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
  RemoteApiDecisionAdapterOptions,
  RemoteApiSyncEvent,
  RemoteApiSyncOperation,
  Translations,
  WebSocketSyncTransportOptions,
} from '@interactive-video-labs/core';

/**
 * Reason a signed stream URL refresh was triggered.
 */
export type RefreshReason = 'prefetch' | 'expiring' | 'unauthorized' | 'cdn_failover';

/**
 * Kind of media request intercepted by `resolveMediaRequest`.
 */
export type MediaRequestKind = 'manifest' | 'segment' | 'media' | 'subtitle';

/**
 * Alternate CDN stream source candidate for multi-CDN failover.
 */
export interface CdnCandidate {
  id: string;
  url: string;
  expiresAt?: number | Date;
}

/**
 * Context passed to `onStreamTokenExpiring` when refreshing a signed URL.
 */
export interface StreamTokenRefreshContext {
  videoUrl: string;
  expiresAt?: number;
  reason?: RefreshReason;
  currentTime?: number;
  failedUrl?: string;
  statusCode?: number;
}

/**
 * Return value accepted from `onStreamTokenExpiring`.
 */
export type StreamTokenRefreshResult =
  | CoreStreamTokenRefreshResult
  | {
      signedUrl: string;
      expiresAt?: number | Date;
      fallbackUrls?: CdnCandidate[];
    };

/**
 * Context passed to `resolveMediaRequest` before issuing a media request.
 */
export interface MediaRequestContext {
  url: string;
  kind: MediaRequestKind;
  attempt: number;
}

/**
 * Overrides returned from `resolveMediaRequest` for a media request.
 */
export interface MediaRequestOverride {
  url?: string;
  headers?: Record<string, string>;
  credentials?: RequestCredentials;
}

/**
 * Protection and delivery recovery lifecycle event types.
 */
export type ProtectionEventType =
  | 'prefetch_started'
  | 'prefetch_succeeded'
  | 'prefetch_failed'
  | 'token_refreshed'
  | 'cdn_failover'
  | 'auth_recovery_retry'
  | 'auth_recovery_failed'
  | 'deterrent_triggered';

/**
 * Event payload emitted to `onProtectionEvent`.
 */
export interface ProtectionEvent {
  type: ProtectionEventType;
  detail?: Record<string, unknown>;
}

/**
 * Dynamic watermark overlay configuration.
 */
export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  opacity?: number;
}

export type PlayerProtectionWatermarkConfig = WatermarkConfig;

type CoreProtectionBase = Omit<
  Partial<CorePlayerProtectionConfig>,
  'watermark' | 'onStreamTokenExpiring'
>;

/**
 * Content protection, signed-URL pre-refresh, multi-CDN failover, 401/403
 * recovery, and host-decoupled request hook configuration.
 */
export interface PlayerProtectionConfig extends CoreProtectionBase {
  preventContextMenu?: boolean;
  disableDownloadAttribute?: boolean;
  disablePictureInPicture?: boolean;
  blockSaveShortcut?: boolean;
  watermark?: WatermarkConfig;
  expiresAt?: number | Date;
  refreshBeforeExpiryMs?: number;
  onStreamTokenExpiring?: (
    context: StreamTokenRefreshContext,
  ) => string | StreamTokenRefreshResult | Promise<string | StreamTokenRefreshResult>;

  // Pre-fetch, multi-CDN & 401/403 recovery
  prefetchLeadMs?: number;
  fallbackUrls?: CdnCandidate[];
  cdnCooldownMs?: number;
  maxUnauthorizedRetries?: number;

  // Host-decoupled hooks
  resolveMediaRequest?: (
    context: MediaRequestContext,
  ) => MediaRequestOverride | void | Promise<MediaRequestOverride | void>;
  onProtectionEvent?: (event: ProtectionEvent) => void;
}

export type ProtectionConfig = PlayerProtectionConfig;

export type CueTriggeredPayload = Extract<LiveSyncEvent, { type: 'cue:triggered' }>['payload'];
export type NodeEnteredPayload = Extract<LiveSyncEvent, { type: 'node:entered' }>['payload'];
export type DecisionSubmittedPayload = Extract<
  LiveSyncEvent,
  { type: 'decision:submitted' }
>['payload'];
export type PollTallyPayload = Extract<LiveSyncEvent, { type: 'poll:tally' }>['payload'];
export type PresenceUpdatePayload = Extract<LiveSyncEvent, { type: 'presence:update' }>['payload'];

export interface InteractiveVideoControls {
  syncToLive(): void;
}

/**
 * Props for the InteractiveVideo Svelte action.
 */
export interface InteractiveVideoProps extends Omit<
  PlayerConfig,
  'videoUrl' | 'cues' | 'translations' | 'targetElementId' | 'protection'
> {
  videoUrl: string;
  cues?: CuePoint[];
  translations?: Translations;
  targetElementId?: string;
  protection?: PlayerProtectionConfig;
  onAnalyticsEvent?: (event: AnalyticsEvent, payload?: AnalyticsPayload) => void;
  onPlayerReady?: (player: unknown, controls: InteractiveVideoControls) => void;
  onLiveSyncEvent?: (event: LiveSyncEvent) => void;
  onRoomStateChange?: (state: LiveRoomState) => void;
  onSyncStateChange?: (status: LiveSyncStatusEvent) => void;
  onPlaybackSync?: (update: LivePlaybackSync) => void;
  onPollTally?: (payload: PollTallyPayload) => void;
  onDecisionSubmitted?: (payload: DecisionSubmittedPayload) => void;
  onAnalyticsUpdate?: (
    payload: Extract<LiveSyncEvent, { type: 'analytics:updated' }>['payload'],
  ) => void;
  onCueTriggered?: (payload: CueTriggeredPayload) => void;
  onNodeEntered?: (payload: NodeEnteredPayload) => void;
  onPresenceUpdate?: (payload: PresenceUpdatePayload) => void;
}
