# @interactive-video-labs/svelte

<p align="center">
  <img src="https://interactive-video-labs.github.io/img/logo.svg" width="200px" alt="Interactive Video Labs Logo" />
</p>
<p align="center">
  <img src="https://img.shields.io/npm/v/@interactive-video-labs/svelte" alt="NPM Version" />
  <img src="https://img.shields.io/npm/l/@interactive-video-labs/svelte" alt="NPM License" />
  <img src="https://img.shields.io/npm/d18m/@interactive-video-labs/svelte?style=flat-square" alt="NPM Downloads" />
  <a href="https://github.com/interactive-video-labs/interactive-video-svelte-wrapper/actions">
    <img src="https://github.com/interactive-video-labs/interactive-video-svelte-wrapper/actions/workflows/release.yml/badge.svg" alt="Build Status" />
  </a>
  <a href="CODE_OF_CONDUCT.md">
    <img src="https://img.shields.io/badge/code_of_conduct-enforced-blue.svg" alt="Code of Conduct Enforced" />
  </a>
  <a href="SECURITY.md">
    <img src="https://img.shields.io/badge/security-policy-blue.svg" alt="Security Policy" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-svelte-wrapper/stargazers">
    <img src="https://img.shields.io/github/stars/interactive-video-labs/interactive-video-svelte-wrapper?style=social" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-svelte-wrapper/issues">
    <img src="https://img.shields.io/github/issues/interactive-video-labs/interactive-video-svelte-wrapper" alt="Open Issues" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-svelte-wrapper/commits">
    <img src="https://img.shields.io/github/last-commit/interactive-video-labs/interactive-video-svelte-wrapper" alt="Last Commit" />
  </a>
</p>

Welcome to `@interactive-video-labs/svelte` — a lightweight Svelte wrapper around the `@interactive-video-labs/core` engine for cue-driven interactive video experiences.

This wrapper enables seamless integration of interactive video players into Svelte applications using idiomatic action props and DOM events, while staying close to the underlying core engine API.

---

## Features

- **Declarative Props**: Pass player configuration to the Svelte action.
- **DOM Events**: Listen to player events on the element using the action.
- **Dynamic Content**: Update cue points and translations reactively.
- **Content Protection & Delivery Recovery**: Supports signed-URL pre-refresh, multi-CDN `fallbackUrls` failover, `401`/`403` recovery, and host-decoupled request/event hooks.
- **Leak-Free Lifecycle**: Protection hook references stay synced across action `update()` calls without recreating the player, and `destroy()` clears hook references, listeners, timers, and player state cleanly.
- **Direct Player Access**: Receive the core player and `syncToLive()` control through `onPlayerReady`.
- **TypeScript Support**: Fully typed with re-exported core, protection, failover, and hook types.

## Installation

Install the package and its peer dependencies:

```bash
# With pnpm
pnpm add @interactive-video-labs/svelte @interactive-video-labs/core svelte

# With npm
npm install @interactive-video-labs/svelte @interactive-video-labs/core svelte

# With yarn
yarn add @interactive-video-labs/svelte @interactive-video-labs/core svelte
```

## Examples

Runnable reference examples are included in the [`examples/`](./examples) directory:

- [`examples/basic.svelte`](./examples/basic.svelte) — Basic player setup with cues, translations, and analytics events.
- [`examples/live-sync.svelte`](./examples/live-sync.svelte) — Live session sync, room events, and decision persistence.
- [`examples/content-protection.svelte`](./examples/content-protection.svelte) — Signed-URL pre-refresh, multi-CDN `fallbackUrls`, `401`/`403` recovery, `resolveMediaRequest`, `onProtectionEvent`, and reactive hook updates.

## Basic Usage

Here’s a simple example of how to use the Svelte action in a Svelte app.

```svelte
<script lang="ts">
  import InteractiveVideo, { type InteractiveVideoProps } from '@interactive-video-labs/svelte';
  import '@interactive-video-labs/core/dist/style.css'; // Import styles

  const playerOptions: InteractiveVideoProps = {
    videoUrl: 'https://example.com/my-video.mp4',
    autoplay: true,
    onAnalyticsEvent: (event, payload) => console.log(event, payload),
  };
</script>

<div
  use:InteractiveVideo={playerOptions}
  on:analyticsEvent={(event) => console.log('Analytics event:', event.detail)}
/>
```

### Live session sync and decision persistence

The package exports a Svelte action. Attach it to the element that should host the
player, and pass Core's live-sync configuration and decision adapter as action props.
The adapters are read on initialization; updating them does not recreate the player.

```svelte
<script lang="ts">
  import InteractiveVideo, {
    type InteractiveVideoProps,
    type LiveSyncConfig,
  } from '@interactive-video-labs/svelte';
  import { RemoteApiDecisionAdapter, WebSocketSyncTransport } from '@interactive-video-labs/core';

  let syncToLive = () => {};
  const liveSync: LiveSyncConfig = {
    adapter: new WebSocketSyncTransport({
      url: 'wss://example.com/live',
      roomId: 'lesson-42',
    }),
    role: 'participant',
  };
  const decisionAdapter = new RemoteApiDecisionAdapter({
    baseUrl: 'https://example.com/api',
    sessionId: 'lesson-42',
    userId: 'student-7',
  });
  const playerOptions: InteractiveVideoProps = {
    videoUrl: 'https://example.com/lesson.mp4',
    liveSync,
    decisionAdapter,
    onPlayerReady: (_player, controls) => {
      syncToLive = controls.syncToLive;
    },
    onRoomStateChange: (state) => console.log('Room hydrated:', state),
    onSyncStateChange: (status) => console.log('Sync status:', status),
  };
</script>

<div
  use:InteractiveVideo={playerOptions}
  on:playbackSync={(event) => console.log('Playback update:', event.detail)}
  on:pollTally={(event) => console.log('Poll tally:', event.detail)}
  on:analyticsUpdate={(event) => console.log('Live analytics:', event.detail)}
  on:cueTriggered={(event) => console.log('Cue:', event.detail)}
  on:nodeEntered={(event) => console.log('Node:', event.detail)}
  on:presenceUpdate={(event) => console.log('Presence:', event.detail)}
/>
<button on:click={syncToLive}>Sync to live</button>
```

### Live sync options

- `liveSync`: `LiveSyncConfig` containing a `LiveSyncAdapter`, optional role, and drift tolerance.
- `decisionAdapter`: a Core `DecisionAdapter` implementation for decision persistence.
- `onPlayerReady(player, controls)`: receives the player and an imperative `syncToLive()` control.
- Live events are also dispatched from the action element as `liveSyncEvent`,
  `roomStateChange`, `syncStateChange`, `playbackSync`, `pollTally`, `decisionSubmitted`,
  `analyticsUpdate`, `cueTriggered`, `nodeEntered`, and `presenceUpdate`.

### Content protection, signed-URL pre-refresh, multi-CDN failover & request hooks

Pass `PlayerProtectionConfig` through the `protection` prop to enable client-side
download deterrents, proactive signed-URL pre-refresh, multi-CDN `fallbackUrls`,
`401`/`403` recovery, and host-decoupled media request hooks. These options are
deterrents and delivery helpers, not a substitute for server-side authorization or DRM.

Protection hook callbacks (`onStreamTokenExpiring`, `resolveMediaRequest`, and
`onProtectionEvent`) are routed through stable wrapper functions backed by mutable
refs. When the Svelte action's `update(options)` handler runs, the latest hook
references are synced immediately without recreating the player or leaking timers
and listeners. Calling `destroy()` (or unmounting the element) clears all hook
references, unsubscribes all listeners, and tears down the player instance.

```svelte
<script lang="ts">
  import InteractiveVideo, {
    type CdnCandidate,
    type InteractiveVideoProps,
    type MediaRequestContext,
    type MediaRequestOverride,
    type PlayerProtectionConfig,
    type ProtectionEvent,
    type StreamTokenRefreshContext,
    type StreamTokenRefreshResult,
  } from '@interactive-video-labs/svelte';

  const fallbackUrls: CdnCandidate[] = [
    {
      id: 'backup-cdn-us',
      url: 'https://backup-us.cdn.example.com/streams/lesson-1/master.m3u8?token=backup_token',
      expiresAt: Date.now() + 5 * 60 * 1000,
    },
  ];

  async function onStreamTokenExpiring(
    context: StreamTokenRefreshContext,
  ): Promise<StreamTokenRefreshResult> {
    const response = await fetch('/api/ivl/stream-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoUrl: context.videoUrl,
        reason: context.reason,
        failedUrl: context.failedUrl,
        statusCode: context.statusCode,
      }),
    });
    return response.json();
  }

  function resolveMediaRequest(context: MediaRequestContext): MediaRequestOverride {
    return {
      url: context.url,
      headers: { Authorization: 'Bearer session_token' },
      credentials: 'include',
    };
  }

  function onProtectionEvent(event: ProtectionEvent) {
    console.log('Protection event:', event.type, event.detail);
  }

  $: protection = {
    preventContextMenu: true,
    disableDownloadAttribute: true,
    disablePictureInPicture: true,
    blockSaveShortcut: true,
    watermark: {
      enabled: true,
      text: 'user_1042 • session_89a',
      opacity: 0.15,
    },
    expiresAt: Date.now() + 5 * 60 * 1000,
    refreshBeforeExpiryMs: 30_000,
    prefetchLeadMs: 60_000,
    fallbackUrls,
    cdnCooldownMs: 30_000,
    maxUnauthorizedRetries: 2,
    onStreamTokenExpiring,
    resolveMediaRequest,
    onProtectionEvent,
  } satisfies PlayerProtectionConfig;

  $: playerOptions = {
    videoUrl: 'https://primary.cdn.example.com/streams/lesson-1/master.m3u8?token=initial_token',
    protection,
  } satisfies InteractiveVideoProps;
</script>

<div use:InteractiveVideo={playerOptions} />
```

#### Protection & failover options

| Option                     | Type                                                                                         | Description                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `preventContextMenu`       | `boolean`                                                                                    | Blocks the right-click context menu on the player.                                  |
| `disableDownloadAttribute` | `boolean`                                                                                    | Adds `nodownload` to the video `controlsList`.                                      |
| `disablePictureInPicture`  | `boolean`                                                                                    | Disables Picture-in-Picture mode.                                                   |
| `blockSaveShortcut`        | `boolean`                                                                                    | Intercepts common save shortcuts (`Ctrl+S` / `Cmd+S`).                              |
| `watermark`                | `WatermarkConfig`                                                                            | Optional watermark overlay (`enabled`, `text`, `opacity`).                          |
| `expiresAt`                | `number \| Date`                                                                             | Expiration timestamp of the current signed stream URL.                              |
| `refreshBeforeExpiryMs`    | `number`                                                                                     | How early before expiry to trigger `onStreamTokenExpiring`.                         |
| `prefetchLeadMs`           | `number`                                                                                     | Lead time before expiry to pre-fetch a fresh signed URL.                            |
| `fallbackUrls`             | `CdnCandidate[]`                                                                             | Alternate CDN candidates for multi-CDN failover.                                    |
| `cdnCooldownMs`            | `number`                                                                                     | Cooldown duration before retrying a failed CDN candidate.                           |
| `maxUnauthorizedRetries`   | `number`                                                                                     | Maximum recovery attempts after `401`/`403` responses.                              |
| `onStreamTokenExpiring`    | `(context: StreamTokenRefreshContext) => string \| StreamTokenRefreshResult \| Promise<...>` | Callback invoked on prefetch, expiry, unauthorized response, or CDN failover.       |
| `resolveMediaRequest`      | `(context: MediaRequestContext) => MediaRequestOverride \| void \| Promise<...>`             | Hook to override URL, headers, or credentials before issuing a media request.       |
| `onProtectionEvent`        | `(event: ProtectionEvent) => void`                                                           | Lifecycle observer for prefetch, token refresh, failover, recovery, and deterrents. |

## API Reference

### Props

| Prop              | Type                         | Required | Default | Description                                                                          |
| ----------------- | ---------------------------- | -------- | ------- | ------------------------------------------------------------------------------------ |
| `videoUrl`        | `string`                     | `true`   | —       | The URL of the video to be loaded.                                                   |
| `cues`            | `CuePoint[]`                 | `false`  | `[]`    | An array of cue points for interactive events. Reactive/updated at runtime.          |
| `translations`    | `Translations`               | `false`  | `{}`    | Translations for the player UI.                                                      |
| `autoplay`        | `boolean`                    | `false`  | `false` | Whether the video should start playing automatically.                                |
| `loop`            | `boolean`                    | `false`  | `false` | Whether the video should loop.                                                       |
| `locale`          | `string`                     | `false`  | `'en'`  | The locale to be used for the player (e.g., `'en'`, `'es'`).                         |
| `liveSync`        | `LiveSyncConfig`             | `false`  | —       | Live synchronization adapter, role, and drift tolerance.                             |
| `decisionAdapter` | `DecisionAdapter`            | `false`  | —       | Adapter used to persist interaction decisions.                                       |
| `protection`      | `PlayerProtectionConfig`     | `false`  | —       | Deterrents, signed-URL pre-refresh, multi-CDN failover, recovery, and request hooks. |
| `onPlayerReady`   | `(player, controls) => void` | `false`  | —       | Receives the player and a `syncToLive()` control after initialization.               |

Other `PlayerConfig` options are passed through to Core. `cues`, `translations`,
event callbacks, and protection hook references are updated cleanly via the action
`update()` handler without recreating the player.

### Exported Types

In addition to core types (`PlayerConfig`, `CuePoint`, `Translations`, `Decision`,
`DecisionAdapter`, `LiveSyncConfig`, `LiveSyncEvent`, etc.), the package exports:

- `PlayerProtectionConfig` / `ProtectionConfig`
- `WatermarkConfig` / `PlayerProtectionWatermarkConfig`
- `CdnCandidate`
- `RefreshReason`
- `StreamTokenRefreshContext`
- `StreamTokenRefreshResult`
- `MediaRequestKind`
- `MediaRequestContext`
- `MediaRequestOverride`
- `ProtectionEventType`
- `ProtectionEvent`
- `InteractiveVideoControls`
- `InteractiveVideoProps`

### Events

Player analytics/events are dispatched as a Svelte DOM event named `analyticsEvent`.

**Dispatched `detail` shape:**

```ts
type AnalyticsDetail = {
  event:
    | 'PLAYER_LOADED'
    | 'VIDEO_STARTED'
    | 'VIDEO_PAUSED'
    | 'VIDEO_ENDED'
    | 'CUE_TRIGGERED'
    | 'INTERACTION_COMPLETED'
    | 'ERROR';
  payload?: any;
};
```

**Available Events:**

- `PLAYER_LOADED`
- `VIDEO_STARTED`
- `VIDEO_PAUSED`
- `VIDEO_ENDED`
- `CUE_TRIGGERED`
- `INTERACTION_COMPLETED`
- `ERROR`

### Package Structure

- `src/lib/index.ts` — Public exports
- `src/lib/InteractiveVideo.ts` — Svelte action lifecycle (`onMount`, `update`, `destroy`, `onDestroy`)
- `src/lib/config.ts` — Protection hook ref helpers and `buildPlayerConfig`
- `src/lib/events.ts` — Analytics & LiveSync listener attachment and cleanup
- `src/lib/types.ts` — Re-exported core types and protection/failover/hook types

---

## 🧑‍💻 For Developers

For detailed development setup, project structure, testing, build, and publishing instructions, please refer to our **Developer Guide** (`DEVELOPER.md`).

---

## Contributing

Contributions are welcome! Please read our [Contributing Guidelines](CONTRIBUTING.md) to get started.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
