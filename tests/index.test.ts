import { vi } from 'vitest';
import { onMount, onDestroy } from 'svelte';
import InteractiveVideo, {
  type CdnCandidate,
  type MediaRequestContext,
  type PlayerProtectionConfig,
  type ProtectionEvent,
  type StreamTokenRefreshContext,
  buildPlayerConfig,
  clearProtectionHookRefs,
  createProtectionHookRefs,
  syncProtectionHookRefs,
} from '../src/lib/index';
import { IVLabsPlayer } from '@interactive-video-labs/core';
import type { DecisionAdapter, LiveSyncConfig } from '@interactive-video-labs/core';

// Mock svelte lifecycle functions
vi.mock('svelte', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    onMount: vi.fn(),
    onDestroy: vi.fn(),
  };
});

// Mock IVLabsPlayer
vi.mock('@interactive-video-labs/core', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    IVLabsPlayer: vi.fn(function () {
      return {
        destroy: vi.fn(),
        loadCues: vi.fn(),
        loadTranslations: vi.fn(),
        on: vi.fn(),
        onLiveSyncEvent: vi.fn(() => vi.fn()),
        onLiveSyncStatus: vi.fn(() => vi.fn()),
        syncToLive: vi.fn(),
      };
    }),
  };
});

describe('InteractiveVideo Svelte Action', () => {
  let mockNode: HTMLElement;

  beforeEach(() => {
    mockNode = document.createElement('div');
    mockNode.id = 'test-player-target';
    document.body.appendChild(mockNode);
    vi.clearAllMocks();
    (onMount as vi.Mock).mockImplementationOnce((fn) => fn());
    (onDestroy as vi.Mock).mockImplementationOnce(() => {});
  });

  afterEach(() => {
    document.body.removeChild(mockNode);
  });

  test('should initialize IVLabsPlayer on mount', () => {
    const props = {
      videoUrl: 'https://example.com/video.mp4',
      targetElementId: 'test-player-target',
    };

    InteractiveVideo(mockNode, props);

    expect(onMount).toHaveBeenCalledTimes(1);
    expect(IVLabsPlayer).toHaveBeenCalledTimes(1);
    expect(IVLabsPlayer).toHaveBeenCalledWith('test-player-target', expect.any(Object));
  });

  test('should destroy IVLabsPlayer on destroy', () => {
    const props = {
      videoUrl: 'https://example.com/video.mp4',
      targetElementId: 'test-player-target',
    };

    const { destroy } = InteractiveVideo(mockNode, props);

    destroy();

    expect(onDestroy).toHaveBeenCalledTimes(1);
    expect(IVLabsPlayer).toHaveBeenCalledTimes(1);
    expect(IVLabsPlayer.mock.results[0].value.destroy).toHaveBeenCalledTimes(1);
  });

  test('should call loadCues and loadTranslations on update', () => {
    const props = {
      videoUrl: 'https://example.com/video.mp4',
      targetElementId: 'test-player-target',
    };

    const { update } = InteractiveVideo(mockNode, props);

    const newProps = {
      ...props,
      cues: [{ time: 20, id: 'cue2' }],
      translations: { en: { pause: 'Pause' } },
    };

    update(newProps);

    expect(IVLabsPlayer.mock.results[0].value.loadCues).toHaveBeenLastCalledWith(newProps.cues);
    expect(IVLabsPlayer.mock.results[0].value.loadTranslations).toHaveBeenLastCalledWith(
      'en',
      newProps.translations,
    );
  });

  test('passes live sync and decision adapters without reinitializing on update', () => {
    const liveSync: LiveSyncConfig = {
      adapter: {
        connect: vi.fn(),
        send: vi.fn().mockResolvedValue(undefined),
        disconnect: vi.fn(),
      },
    };
    const decisionAdapter: DecisionAdapter = {
      saveDecision: vi.fn().mockResolvedValue(undefined),
      getDecisionHistory: vi.fn().mockResolvedValue([]),
      clearDecisionHistory: vi.fn().mockResolvedValue(undefined),
    };
    const props = {
      videoUrl: 'https://example.com/video.mp4',
      targetElementId: 'test-player-target',
      liveSync,
      decisionAdapter,
    };
    const action = InteractiveVideo(mockNode, props);

    expect(IVLabsPlayer).toHaveBeenCalledWith(
      'test-player-target',
      expect.objectContaining({ liveSync, decisionAdapter }),
    );

    action.update({ ...props, liveSync: undefined, decisionAdapter: undefined });
    expect(IVLabsPlayer).toHaveBeenCalledTimes(1);
  });

  test('passes protection, fallbackUrls, and recovery options without reinitializing on update', () => {
    const fallbackUrls: CdnCandidate[] = [
      { id: 'cdn-b', url: 'https://backup.cdn.example.com/video.m3u8', expiresAt: 123_456 },
    ];
    const protection: PlayerProtectionConfig = {
      preventContextMenu: true,
      disableDownloadAttribute: true,
      disablePictureInPicture: true,
      blockSaveShortcut: true,
      watermark: {
        enabled: true,
        text: 'viewer-123',
        opacity: 0.15,
      },
      expiresAt: Date.now() + 60_000,
      refreshBeforeExpiryMs: 15_000,
      prefetchLeadMs: 30_000,
      fallbackUrls,
      cdnCooldownMs: 10_000,
      maxUnauthorizedRetries: 2,
      onStreamTokenExpiring: vi.fn().mockResolvedValue({
        signedUrl: 'https://example.com/refreshed.m3u8',
        expiresAt: Date.now() + 120_000,
        fallbackUrls,
      }),
      resolveMediaRequest: vi.fn().mockReturnValue({
        headers: { Authorization: 'Bearer initial' },
        credentials: 'include' as const,
      }),
      onProtectionEvent: vi.fn(),
    };
    const props = {
      videoUrl: 'https://example.com/video.m3u8',
      targetElementId: 'test-player-target',
      protection,
    };
    const action = InteractiveVideo(mockNode, props);

    const passedConfig = vi.mocked(IVLabsPlayer).mock.calls[0][1];
    expect(passedConfig.protection).toEqual(
      expect.objectContaining({
        preventContextMenu: true,
        prefetchLeadMs: 30_000,
        fallbackUrls,
        cdnCooldownMs: 10_000,
        maxUnauthorizedRetries: 2,
        onStreamTokenExpiring: expect.any(Function),
        resolveMediaRequest: expect.any(Function),
        onProtectionEvent: expect.any(Function),
      }),
    );

    action.update({
      ...props,
      protection: { ...protection, watermark: { enabled: true, text: 'viewer-456' } },
    });
    expect(IVLabsPlayer).toHaveBeenCalledTimes(1);
  });

  test('syncs protection hook references on update() without recreating the player', async () => {
    const initialRefresh = vi.fn().mockResolvedValue('https://example.com/token-1.m3u8');
    const updatedRefresh = vi.fn().mockResolvedValue({
      signedUrl: 'https://example.com/token-2.m3u8',
      expiresAt: 999_999,
    });
    const initialResolve = vi.fn().mockReturnValue({ headers: { 'X-Token': '1' } });
    const updatedResolve = vi.fn().mockReturnValue({ headers: { 'X-Token': '2' } });
    const initialEvent = vi.fn();
    const updatedEvent = vi.fn();

    const props = {
      videoUrl: 'https://example.com/video.m3u8',
      targetElementId: 'test-player-target',
      protection: {
        onStreamTokenExpiring: initialRefresh,
        resolveMediaRequest: initialResolve,
        onProtectionEvent: initialEvent,
      } satisfies PlayerProtectionConfig,
    };

    const action = InteractiveVideo(mockNode, props);
    const passedProtection = vi.mocked(IVLabsPlayer).mock.calls[0][1]
      .protection as unknown as PlayerProtectionConfig;

    const refreshCtx: StreamTokenRefreshContext = {
      videoUrl: 'https://example.com/video.m3u8',
      expiresAt: 500_000,
      reason: 'prefetch',
      currentTime: 12,
    };
    const requestCtx: MediaRequestContext = {
      url: 'https://example.com/seg-1.ts',
      kind: 'segment',
      attempt: 1,
    };
    const protectionEvent: ProtectionEvent = {
      type: 'cdn_failover',
      detail: { from: 'primary', to: 'backup' },
    };

    await passedProtection.onStreamTokenExpiring!(refreshCtx);
    passedProtection.resolveMediaRequest!(requestCtx);
    passedProtection.onProtectionEvent!(protectionEvent);

    expect(initialRefresh).toHaveBeenCalledWith(refreshCtx);
    expect(initialResolve).toHaveBeenCalledWith(requestCtx);
    expect(initialEvent).toHaveBeenCalledWith(protectionEvent);

    action.update({
      ...props,
      protection: {
        onStreamTokenExpiring: updatedRefresh,
        resolveMediaRequest: updatedResolve,
        onProtectionEvent: updatedEvent,
      },
    });

    expect(IVLabsPlayer).toHaveBeenCalledTimes(1);

    await passedProtection.onStreamTokenExpiring!(refreshCtx);
    passedProtection.resolveMediaRequest!(requestCtx);
    passedProtection.onProtectionEvent!(protectionEvent);

    expect(initialRefresh).toHaveBeenCalledTimes(1);
    expect(initialResolve).toHaveBeenCalledTimes(1);
    expect(initialEvent).toHaveBeenCalledTimes(1);
    expect(updatedRefresh).toHaveBeenCalledWith(refreshCtx);
    expect(updatedResolve).toHaveBeenCalledWith(requestCtx);
    expect(updatedEvent).toHaveBeenCalledWith(protectionEvent);
  });

  test('clears protection hook references on destroy() so stale callbacks cannot fire', () => {
    const refresh = vi.fn().mockResolvedValue('https://example.com/token.m3u8');
    const resolve = vi.fn().mockReturnValue({ headers: { 'X-Token': '1' } });
    const onEvent = vi.fn();

    const action = InteractiveVideo(mockNode, {
      videoUrl: 'https://example.com/video.m3u8',
      targetElementId: 'test-player-target',
      protection: {
        onStreamTokenExpiring: refresh,
        resolveMediaRequest: resolve,
        onProtectionEvent: onEvent,
      },
    });

    const passedProtection = vi.mocked(IVLabsPlayer).mock.calls[0][1]
      .protection as unknown as PlayerProtectionConfig;

    action.destroy();

    expect(() =>
      passedProtection.onStreamTokenExpiring!({
        videoUrl: 'https://example.com/video.m3u8',
        reason: 'unauthorized',
        statusCode: 401,
      }),
    ).toThrow('protection.onStreamTokenExpiring was removed before the stream token expired.');
    expect(
      passedProtection.resolveMediaRequest!({
        url: 'https://example.com/seg.ts',
        kind: 'segment',
        attempt: 1,
      }),
    ).toBeUndefined();
    passedProtection.onProtectionEvent!({ type: 'auth_recovery_failed' });

    expect(refresh).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
    expect(onEvent).not.toHaveBeenCalled();
  });

  test('handles hook removal during update() cleanly', () => {
    const refresh = vi.fn().mockResolvedValue('https://example.com/token.m3u8');
    const resolve = vi.fn().mockReturnValue({ headers: { Authorization: 'Bearer a' } });
    const onEvent = vi.fn();

    const props = {
      videoUrl: 'https://example.com/video.m3u8',
      targetElementId: 'test-player-target',
      protection: {
        onStreamTokenExpiring: refresh,
        resolveMediaRequest: resolve,
        onProtectionEvent: onEvent,
      },
    };

    const action = InteractiveVideo(mockNode, props);
    const passedProtection = vi.mocked(IVLabsPlayer).mock.calls[0][1]
      .protection as unknown as PlayerProtectionConfig;

    action.update({ ...props, protection: undefined });

    expect(() =>
      passedProtection.onStreamTokenExpiring!({
        videoUrl: 'https://example.com/video.m3u8',
        reason: 'expiring',
      }),
    ).toThrow('protection.onStreamTokenExpiring was removed before the stream token expired.');
    expect(
      passedProtection.resolveMediaRequest!({
        url: 'https://example.com/master.m3u8',
        kind: 'manifest',
        attempt: 1,
      }),
    ).toBeUndefined();
    passedProtection.onProtectionEvent!({ type: 'token_refreshed' });

    expect(refresh).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
    expect(onEvent).not.toHaveBeenCalled();
  });

  test('forwards live and analytics events to updated callbacks and DOM events', () => {
    const onRoomStateChange = vi.fn();
    const onAnalyticsEvent = vi.fn();
    const updatedAnalyticsEvent = vi.fn();
    const onPlaybackSync = vi.fn();
    const onPollTally = vi.fn();
    const onDecisionSubmitted = vi.fn();
    const onAnalyticsUpdate = vi.fn();
    const onCueTriggered = vi.fn();
    const onNodeEntered = vi.fn();
    const onPresenceUpdate = vi.fn();
    const onSyncStateChange = vi.fn();
    const props = {
      videoUrl: 'https://example.com/video.mp4',
      targetElementId: 'test-player-target',
      onAnalyticsEvent,
      onRoomStateChange,
      onPlaybackSync,
      onPollTally,
      onDecisionSubmitted,
      onAnalyticsUpdate,
      onCueTriggered,
      onNodeEntered,
      onPresenceUpdate,
      onSyncStateChange,
    };
    const roomStateEvent = vi.fn();
    const liveSyncEvent = vi.fn();
    mockNode.addEventListener('roomStateChange', roomStateEvent);
    mockNode.addEventListener('liveSyncEvent', liveSyncEvent);

    const action = InteractiveVideo(mockNode, props);

    const player = vi.mocked(IVLabsPlayer).mock.results[0].value;
    const eventHandler = player.onLiveSyncEvent.mock.calls[0][0];
    const statusHandler = player.onLiveSyncStatus.mock.calls[0][0];
    const analyticsPayload = { value: 1 };
    player.on.mock.calls[0][1](analyticsPayload);

    action.update({ ...props, onAnalyticsEvent: updatedAnalyticsEvent });
    player.on.mock.calls[0][1](analyticsPayload);

    const roomState = { videoTimestamp: 12, serverTimestamp: 1000, isPlaying: true };
    const playback = {
      action: 'seek' as const,
      videoTimestamp: 14,
      serverTimestamp: 1200,
      isPlaying: true,
    };
    const tally = { cueId: 'poll-1', counts: { yes: 3 } };
    const decision = {
      decision: { cueId: 'cue-1', choice: 'yes', timestamp: 1200 },
      aggregateCounts: { yes: 3 },
    };
    const analytics = { data: { views: 5 } };
    const cue = { cueId: 'cue-1' };
    const node = { nodeId: 'node-1' };
    const presence = { participants: [{ id: 'viewer-1' }] };

    eventHandler({ type: 'room:state', payload: roomState });
    eventHandler({ type: 'playback:sync', payload: playback });
    eventHandler({ type: 'poll:tally', payload: tally });
    eventHandler({ type: 'decision:submitted', payload: decision });
    eventHandler({ type: 'analytics:updated', payload: analytics });
    eventHandler({ type: 'cue:triggered', payload: cue });
    eventHandler({ type: 'node:entered', payload: node });
    eventHandler({ type: 'presence:update', payload: presence });
    statusHandler({ status: 'connected' });

    expect(onRoomStateChange).toHaveBeenCalledWith(roomState);
    expect(onAnalyticsEvent).toHaveBeenCalledTimes(1);
    expect(onAnalyticsEvent).toHaveBeenCalledWith('PLAYER_LOADED', analyticsPayload);
    expect(updatedAnalyticsEvent).toHaveBeenCalledTimes(1);
    expect(updatedAnalyticsEvent).toHaveBeenCalledWith('PLAYER_LOADED', analyticsPayload);
    expect(onPlaybackSync).toHaveBeenCalledWith(playback);
    expect(onPollTally).toHaveBeenCalledWith(tally);
    expect(onDecisionSubmitted).toHaveBeenCalledWith(decision);
    expect(onAnalyticsUpdate).toHaveBeenCalledWith(analytics);
    expect(onCueTriggered).toHaveBeenCalledWith(cue);
    expect(onNodeEntered).toHaveBeenCalledWith(node);
    expect(onPresenceUpdate).toHaveBeenCalledWith(presence);
    expect(onSyncStateChange).toHaveBeenCalledWith({ status: 'connected' });
    expect(roomStateEvent.mock.calls[0][0].detail).toEqual(roomState);
    expect(liveSyncEvent.mock.calls[0][0].detail).toEqual({
      type: 'room:state',
      payload: roomState,
    });
  });

  test('exposes syncToLive and unsubscribes live and analytics listeners before destroying the player', () => {
    const onPlayerReady = vi.fn();
    const action = InteractiveVideo(mockNode, {
      videoUrl: 'https://example.com/video.mp4',
      targetElementId: 'test-player-target',
      onPlayerReady,
    });
    const player = vi.mocked(IVLabsPlayer).mock.results[0].value;
    const controls = onPlayerReady.mock.calls[0][1];
    const unsubscribeEvent = player.onLiveSyncEvent.mock.results[0].value;
    const unsubscribeStatus = player.onLiveSyncStatus.mock.results[0].value;

    controls.syncToLive();
    action.syncToLive();
    expect(player.syncToLive).toHaveBeenCalledTimes(2);

    action.destroy();
    action.destroy();
    expect(unsubscribeEvent).toHaveBeenCalledOnce();
    expect(unsubscribeStatus).toHaveBeenCalledOnce();
    expect(unsubscribeEvent.mock.invocationCallOrder[0]).toBeLessThan(
      player.destroy.mock.invocationCallOrder[0],
    );
    expect(unsubscribeStatus.mock.invocationCallOrder[0]).toBeLessThan(
      player.destroy.mock.invocationCallOrder[0],
    );
    expect(player.destroy).toHaveBeenCalledOnce();
  });

  test('cleans up player and hook refs when Svelte triggers onDestroy', () => {
    let destroyHook: (() => void) | undefined;
    (onDestroy as vi.Mock).mockReset();
    (onDestroy as vi.Mock).mockImplementationOnce((fn) => {
      destroyHook = fn;
    });

    const onEvent = vi.fn();
    InteractiveVideo(mockNode, {
      videoUrl: 'https://example.com/video.m3u8',
      targetElementId: 'test-player-target',
      protection: { onProtectionEvent: onEvent },
    });

    const player = vi.mocked(IVLabsPlayer).mock.results[0].value;
    const passedProtection = vi.mocked(IVLabsPlayer).mock.calls[0][1]
      .protection as unknown as PlayerProtectionConfig;

    destroyHook?.();

    expect(player.destroy).toHaveBeenCalledOnce();
    passedProtection.onProtectionEvent!({ type: 'deterrent_triggered' });
    expect(onEvent).not.toHaveBeenCalled();
  });
});

describe('Protection hook ref helpers', () => {
  test('create, sync, clear, and buildPlayerConfig work consistently', async () => {
    const initialRefresh = vi.fn().mockResolvedValue('https://a.example.com/v.m3u8');
    const nextRefresh = vi.fn().mockResolvedValue('https://b.example.com/v.m3u8');
    const refs = createProtectionHookRefs({ onStreamTokenExpiring: initialRefresh });
    const config = buildPlayerConfig(
      {
        videoUrl: 'https://example.com/v.m3u8',
        protection: {
          onStreamTokenExpiring: initialRefresh,
          fallbackUrls: [{ id: 'f1', url: 'https://f1.example.com/v.m3u8' }],
        },
      },
      refs,
    );

    const wrapped = (config.protection as unknown as PlayerProtectionConfig).onStreamTokenExpiring!;
    expect(await wrapped({ videoUrl: 'https://example.com/v.m3u8' })).toBe(
      'https://a.example.com/v.m3u8',
    );

    syncProtectionHookRefs(refs, { onStreamTokenExpiring: nextRefresh });
    expect(await wrapped({ videoUrl: 'https://example.com/v.m3u8' })).toBe(
      'https://b.example.com/v.m3u8',
    );

    clearProtectionHookRefs(refs);
    expect(() => wrapped({ videoUrl: 'https://example.com/v.m3u8' })).toThrow();
  });
});
