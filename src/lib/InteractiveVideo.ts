import { onMount, onDestroy } from 'svelte';
import { IVLabsPlayer } from '@interactive-video-labs/core';
import {
  buildPlayerConfig,
  clearProtectionHookRefs,
  createProtectionHookRefs,
  syncProtectionHookRefs,
} from './config';
import { attachPlayerEventListeners } from './events';
import type { InteractiveVideoControls, InteractiveVideoProps } from './types';

/**
 * Wraps `IVLabsPlayer` as a Svelte action.
 *
 * - Keeps protection hook references (`onStreamTokenExpiring`,
 *   `resolveMediaRequest`, `onProtectionEvent`) synced across `update()`
 *   calls without recreating the player or leaking timers/listeners.
 * - Updates cues and translations reactively via `update()`.
 * - Tears down listeners, hook references, and the player cleanly on `destroy()`.
 */
export function InteractiveVideo(node: HTMLElement, initialProps: InteractiveVideoProps) {
  let player: IVLabsPlayer | null = null;
  let props = initialProps;
  let destroyed = false;
  let detachListeners: (() => void) | null = null;
  const hookRefs = createProtectionHookRefs(initialProps.protection);
  const playerTargetId =
    props.targetElementId || `ivlabs-player-${Math.random().toString(36).substring(2, 11)}`;

  const controls: InteractiveVideoControls = {
    syncToLive() {
      player?.syncToLive();
    },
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

    const playerConfig = buildPlayerConfig(props, hookRefs);

    try {
      player = new IVLabsPlayer(playerTargetId, playerConfig);
      detachListeners = attachPlayerEventListeners(player, node, () => props);
      props.onPlayerReady?.(player, controls);

      if (props.translations) {
        player.loadTranslations(props.locale ?? 'en', props.translations);
      }
    } catch (error) {
      console.error('Error initializing IVLabsPlayer:', error);
    }
  };

  const destroyPlayer = () => {
    clearProtectionHookRefs(hookRefs);

    if (detachListeners) {
      detachListeners();
      detachListeners = null;
    }

    if (!player) {
      return;
    }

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
      syncProtectionHookRefs(hookRefs, newProps.protection);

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

export default InteractiveVideo;
