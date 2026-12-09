import { vi } from 'vitest';
import { onMount, onDestroy } from 'svelte';
import InteractiveVideo from '../src/lib/index';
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
    // Reset onMount and onDestroy mocks for each test
    (onMount as vi.Mock).mockImplementationOnce((fn) => fn());
    (onDestroy as vi.Mock).mockImplementationOnce(() => {}); // Do not call immediately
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

    // Manually call the destroy function returned by the action
    destroy();

    expect(onDestroy).toHaveBeenCalledTimes(1);
    expect(IVLabsPlayer).toHaveBeenCalledTimes(1); // Still called once for initialization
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

  test('passes protection options without reinitializing when props update', () => {
    const protection = {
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
      onStreamTokenExpiring: vi.fn().mockResolvedValue('https://example.com/refreshed.m3u8'),
    };
    const props = {
      videoUrl: 'https://example.com/video.m3u8',
      targetElementId: 'test-player-target',
      protection,
    };
    const action = InteractiveVideo(mockNode, props);

    expect(IVLabsPlayer).toHaveBeenCalledWith(
      'test-player-target',
      expect.objectContaining({ protection }),
    );

    action.update({
      ...props,
      protection: { ...protection, watermark: { enabled: true, text: 'viewer-456' } },
    });
    expect(IVLabsPlayer).toHaveBeenCalledTimes(1);
  });

  test('forwards live events to callbacks and DOM events', () => {
    const onRoomStateChange = vi.fn();
    const onAnalyticsEvent = vi.fn();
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

    InteractiveVideo(mockNode, props);

    const player = vi.mocked(IVLabsPlayer).mock.results[0].value;
    const eventHandler = player.onLiveSyncEvent.mock.calls[0][0];
    const statusHandler = player.onLiveSyncStatus.mock.calls[0][0];
    const analyticsPayload = { value: 1 };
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
    expect(onAnalyticsEvent).toHaveBeenCalledWith('PLAYER_LOADED', analyticsPayload);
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

  test('exposes syncToLive and unsubscribes live listeners before destroying the player', () => {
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
});
