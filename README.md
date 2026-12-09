# @interactive-video-labs/svelte

<p align="center">
  <img src="https://interactive-video-labs.github.io/assets/logo.svg" width="200px" alt="Interactive Video Labs Logo" />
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

This wrapper enables seamless integration of interactive video players into Svelte applications using idiomatic props and DOM events, while staying close to the underlying core engine API.

---

## Features

- **Declarative Props**: Pass player configuration to the Svelte action.
- **DOM Events**: Listen to player events on the element using the action.
- **Dynamic Content**: Update cue points and translations reactively.
- **Direct Player Access**: Receive the core player and `syncToLive()` control through `onPlayerReady`.
- **TypeScript Support**: Fully typed for a better DX.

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

## Basic Usage

Here’s a simple example of how to use the Svelte action in a Svelte app.

```svelte
<script lang="ts">
  import InteractiveVideo, { type InteractiveVideoProps } from '@interactive-video-labs/svelte';
  import '@interactive-video-labs/core/dist/style.css'; // Import styles

  const playerOptions: InteractiveVideoProps = {
    videoUrl: 'https://example.com/my-video.mp4',
    autoplay: true,
    onAnalyticsEvent: (event, payload) => console.log(event, payload)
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
    type LiveSyncConfig
  } from '@interactive-video-labs/svelte';
  import { RemoteApiDecisionAdapter, WebSocketSyncTransport } from '@interactive-video-labs/core';

  let syncToLive = () => {};
  const liveSync: LiveSyncConfig = {
    adapter: new WebSocketSyncTransport({
      url: 'wss://example.com/live',
      roomId: 'lesson-42'
    }),
    role: 'participant'
  };
  const decisionAdapter = new RemoteApiDecisionAdapter({
    baseUrl: 'https://example.com/api',
    sessionId: 'lesson-42',
    userId: 'student-7'
  });
  const playerOptions: InteractiveVideoProps = {
    videoUrl: 'https://example.com/lesson.mp4',
    liveSync,
    decisionAdapter,
    onPlayerReady: (_player, controls) => {
      syncToLive = controls.syncToLive;
    },
    onRoomStateChange: (state) => console.log('Room hydrated:', state),
    onSyncStateChange: (status) => console.log('Sync status:', status)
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

### Content protection and signed stream URLs

Pass Core's `PlayerProtectionConfig` through the `protection` prop to enable
client-side download deterrents and token refresh. These options are deterrents,
not a substitute for server-side authorization or DRM. The protection settings
are applied when the player is initialized; updating them does not recreate the
player.

```svelte
<script lang="ts">
  import InteractiveVideo, {
    type InteractiveVideoProps,
    type PlayerProtectionConfig
  } from '@interactive-video-labs/svelte';

  const protection: PlayerProtectionConfig = {
    preventContextMenu: true,
    disableDownloadAttribute: true,
    disablePictureInPicture: true,
    blockSaveShortcut: true,
    watermark: {
      enabled: true,
      text: 'user_1042 • session_89a',
      opacity: 0.15
    },
    expiresAt: Date.now() + 5 * 60 * 1000,
    onStreamTokenExpiring: async () => {
      const response = await fetch('/api/ivl/stream-token');
      const { signedUrl } = await response.json();
      return signedUrl;
    }
  };

  const playerOptions: InteractiveVideoProps = {
    videoUrl: 'https://cdn.example.com/streams/lesson-1/master.m3u8?token=initial_token',
    protection
  };
</script>

<div use:InteractiveVideo={playerOptions} />
```

`onStreamTokenExpiring` receives Core's refresh context and may return a signed
URL string or a `StreamTokenRefreshResult`. Set `expiresAt` so Core can schedule
the refresh callback. Core clears its protection listeners and refresh timer
when the player is destroyed.

## API Reference

### Props

| Prop              | Type                         | Required | Default | Description                                                                 |
| ----------------- | ---------------------------- | -------- | ------- | --------------------------------------------------------------------------- |
| `videoUrl`        | `string`                     | `true`   | —       | The URL of the video to be loaded.                                          |
| `cues`            | `CuePoint[]`                 | `false`  | `[]`    | An array of cue points for interactive events. Reactive/updated at runtime. |
| `translations`    | `Translations`               | `false`  | `{}`    | Translations for the player UI.                                             |
| `autoplay`        | `boolean`                    | `false`  | `false` | Whether the video should start playing automatically.                       |
| `loop`            | `boolean`                    | `false`  | `false` | Whether the video should loop.                                              |
| `locale`          | `string`                     | `false`  | `'en'`  | The locale to be used for the player (e.g., `'en'`, `'es'`).                |
| `liveSync`        | `LiveSyncConfig`             | `false`  | —       | Live synchronization adapter, role, and drift tolerance.                    |
| `decisionAdapter` | `DecisionAdapter`            | `false`  | —       | Adapter used to persist interaction decisions.                              |
| `protection`      | `PlayerProtectionConfig`      | `false`  | —       | Client-side download deterrents and signed-stream token refresh settings.   |
| `onPlayerReady`   | `(player, controls) => void` | `false`  | —       | Receives the player and a `syncToLive()` control after initialization.      |

Other `PlayerConfig` options are passed through to Core. `cues` and `translations`
can be updated without recreating the player.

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

**Example:**

```svelte
<script lang="ts">
  function onAnalytics(e: CustomEvent<{ event: string; payload?: any }>) {
    const { event, payload } = e.detail;
    if (event === 'CUE_TRIGGERED') {
      console.log('Cue at:', payload?.cue?.time);
    } else if (event === 'ERROR') {
      console.error('Player error:', payload?.error);
    }
  }
</script>

<InteractiveVideo on:analyticsEvent={onAnalytics} />
```

### Accessing the Player Instance

If you need to call methods on the underlying core player:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import InteractiveVideo from '@interactive-video-labs/svelte';
  import type { Player } from '@interactive-video-labs/core';

  let playerRef: Player | null = null;

  onMount(() => {
    // `playerRef` is now bound to the core player instance
    playerRef?.play();
  });
</script>

<InteractiveVideo
  videoUrl="https://example.com/my-video.mp4"
  bind:playerRef
/>
```

---

## 🧑‍💻 For Developers

For detailed development setup, project structure, testing, build, and publishing instructions, please refer to our **Developer Guide** (`DEVELOPER.md`).

---

## Contributing

Contributions are welcome! Please read our [Contributing Guidelines](CONTRIBUTING.md) to get started.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
