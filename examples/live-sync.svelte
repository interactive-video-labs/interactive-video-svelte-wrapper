<script lang="ts">
  import InteractiveVideo, {
    type InteractiveVideoProps,
    type LiveSyncConfig,
  } from '@interactive-video-labs/svelte';
  import { RemoteApiDecisionAdapter, WebSocketSyncTransport } from '@interactive-video-labs/core';
  import '@interactive-video-labs/core/dist/style.css';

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

<button type="button" on:click={syncToLive}>Sync to live</button>
