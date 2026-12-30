import type { PlayerConfig } from '@interactive-video-labs/core';
import type {
  InteractiveVideoProps,
  MediaRequestContext,
  PlayerProtectionConfig,
  ProtectionEvent,
  StreamTokenRefreshContext,
} from './types';

/**
 * Mutable references to protection hooks so action `update()` calls can swap
 * callbacks in place without recreating `IVLabsPlayer`.
 */
export interface ProtectionHookRefs {
  onStreamTokenExpiring: PlayerProtectionConfig['onStreamTokenExpiring'];
  resolveMediaRequest: PlayerProtectionConfig['resolveMediaRequest'];
  onProtectionEvent: PlayerProtectionConfig['onProtectionEvent'];
}

/**
 * Initializes mutable hook references from an optional protection config.
 */
export function createProtectionHookRefs(protection?: PlayerProtectionConfig): ProtectionHookRefs {
  return {
    onStreamTokenExpiring: protection?.onStreamTokenExpiring,
    resolveMediaRequest: protection?.resolveMediaRequest,
    onProtectionEvent: protection?.onProtectionEvent,
  };
}

/**
 * Updates mutable protection hook references from the latest action props.
 */
export function syncProtectionHookRefs(
  refs: ProtectionHookRefs,
  protection?: PlayerProtectionConfig,
): void {
  refs.onStreamTokenExpiring = protection?.onStreamTokenExpiring;
  refs.resolveMediaRequest = protection?.resolveMediaRequest;
  refs.onProtectionEvent = protection?.onProtectionEvent;
}

/**
 * Clears all protection hook references on destroy so stale callbacks cannot
 * run after teardown.
 */
export function clearProtectionHookRefs(refs: ProtectionHookRefs): void {
  refs.onStreamTokenExpiring = undefined;
  refs.resolveMediaRequest = undefined;
  refs.onProtectionEvent = undefined;
}

/**
 * Builds the Core `PlayerConfig` while routing protection hooks through stable
 * wrapper functions backed by `hookRefs`.
 */
export function buildPlayerConfig(
  props: InteractiveVideoProps,
  hookRefs: ProtectionHookRefs,
): PlayerConfig {
  const protection = props.protection
    ? ({
        ...props.protection,
        ...(hookRefs.onStreamTokenExpiring || props.protection.onStreamTokenExpiring
          ? {
              onStreamTokenExpiring: (context: StreamTokenRefreshContext) => {
                const handler = hookRefs.onStreamTokenExpiring;
                if (!handler) {
                  throw new Error(
                    'protection.onStreamTokenExpiring was removed before the stream token expired.',
                  );
                }
                return handler(context);
              },
            }
          : {}),
        ...(hookRefs.resolveMediaRequest || props.protection.resolveMediaRequest
          ? {
              resolveMediaRequest: (context: MediaRequestContext) =>
                hookRefs.resolveMediaRequest?.(context),
            }
          : {}),
        ...(hookRefs.onProtectionEvent || props.protection.onProtectionEvent
          ? {
              onProtectionEvent: (event: ProtectionEvent) => hookRefs.onProtectionEvent?.(event),
            }
          : {}),
      } as PlayerConfig['protection'])
    : undefined;

  return {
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
    protection,
  };
}
