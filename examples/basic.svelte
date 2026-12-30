<script lang="ts">
  import InteractiveVideo, { type InteractiveVideoProps } from '@interactive-video-labs/svelte';
  import '@interactive-video-labs/core/dist/style.css';

  const playerOptions: InteractiveVideoProps = {
    videoUrl: 'https://example.com/my-video.mp4',
    autoplay: false,
    loop: false,
    locale: 'en',
    cues: [
      { id: 'intro', time: 5, label: 'Welcome' },
      { id: 'checkpoint-1', time: 30, label: 'Knowledge Check' },
    ],
    translations: {
      en: {
        play: 'Play',
        pause: 'Pause',
      },
    },
    onAnalyticsEvent: (event, payload) => {
      console.log('Analytics callback:', event, payload);
    },
  };
</script>

<div
  use:InteractiveVideo={playerOptions}
  on:analyticsEvent={(event) => console.log('Analytics DOM event:', event.detail)}
/>
