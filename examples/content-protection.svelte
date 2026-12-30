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
  import '@interactive-video-labs/core/dist/style.css';

  let sessionToken = 'initial-session-token';
  let lastProtectionEvent = 'none';

  const fallbackUrls: CdnCandidate[] = [
    {
      id: 'backup-cdn-us',
      url: 'https://backup-us.cdn.example.com/streams/lesson-1/master.m3u8?token=backup_token',
      expiresAt: Date.now() + 5 * 60 * 1000,
    },
    {
      id: 'backup-cdn-eu',
      url: 'https://backup-eu.cdn.example.com/streams/lesson-1/master.m3u8?token=backup_token',
      expiresAt: Date.now() + 5 * 60 * 1000,
    },
  ];

  async function refreshStreamToken(
    context: StreamTokenRefreshContext,
  ): Promise<StreamTokenRefreshResult> {
    const response = await fetch('/api/ivl/stream-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        videoUrl: context.videoUrl,
        reason: context.reason,
        failedUrl: context.failedUrl,
        statusCode: context.statusCode,
        currentTime: context.currentTime,
      }),
    });

    if (!response.ok) {
      throw new Error(`Token refresh failed with HTTP ${response.status}`);
    }

    const data = await response.json();
    return {
      signedUrl: data.signedUrl,
      expiresAt: data.expiresAt,
      fallbackUrls: data.fallbackUrls,
    };
  }

  function resolveMediaRequest(context: MediaRequestContext): MediaRequestOverride {
    return {
      url: context.url,
      headers: {
        Authorization: `Bearer ${sessionToken}`,
      },
      credentials: 'include',
    };
  }

  function handleProtectionEvent(event: ProtectionEvent) {
    lastProtectionEvent = `${event.type}`;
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
    onStreamTokenExpiring: refreshStreamToken,
    resolveMediaRequest,
    onProtectionEvent: handleProtectionEvent,
  } satisfies PlayerProtectionConfig;

  $: playerOptions = {
    videoUrl: 'https://primary.cdn.example.com/streams/lesson-1/master.m3u8?token=initial_token',
    protection,
  } satisfies InteractiveVideoProps;
</script>

<div use:InteractiveVideo={playerOptions} />

<p>Last protection event: {lastProtectionEvent}</p>
<button
  type="button"
  on:click={() => {
    sessionToken = 'rotated-session-token';
  }}
>
  Rotate session token
</button>
