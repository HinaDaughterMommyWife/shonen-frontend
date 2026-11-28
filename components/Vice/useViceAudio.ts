'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from './gsap';

export const VICE_AUDIO_SRC =
  'https://data.shonensemanal.cc/files/2c8e6743be3d0f1135eab30e2af26ca275555237df0d6713949c369f1901ff7b';

/** Slider range is 0..VOLUME_MAX, as a percentage of the element's full volume. */
export const VOLUME_MAX = 20;
export const VOLUME_DEFAULT = 5;
const START_DELAY_MS = 3000;
/** Volume while reading the comments (same 0..100 scale as the slider). */
export const VOLUME_COMMENTS = 4;

/**
 * Scroll driven music level:
 * - 'normal': the slider value.
 * - 'silent': faded out to 0 (comments intro / markdown panel).
 * - 'comments': back up to VOLUME_COMMENTS once the first comment shows.
 */
export type AudioScene = 'normal' | 'silent' | 'comments';

/**
 * Background music. `start()` must run inside a user gesture: it unlocks playback
 * right away (muted play + pause, needed by iOS Safari) and starts the track 3s later.
 * The audio is muted while the tab is hidden or the window is minimized.
 * `setScene()` fades between scroll driven levels. Moving the slider always wins
 * until the next scene change; muting with the slider (0) is always respected.
 */
export function useViceAudio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [volume, setVolume] = useState(VOLUME_DEFAULT);
  const [scene, setScene] = useState<AudioScene>('normal');
  const lastScene = useRef(scene);
  const lastVolume = useRef(volume);
  // true after the slider moved inside a scene: the slider value wins until the scene changes
  const userOverride = useRef(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const sceneChanged = lastScene.current !== scene;
    if (sceneChanged) userOverride.current = false;
    else if (lastVolume.current !== volume) userOverride.current = true;
    lastScene.current = scene;
    lastVolume.current = volume;

    let level = volume;
    if (!userOverride.current && volume > 0) {
      if (scene === 'silent') level = 0;
      else if (scene === 'comments') level = VOLUME_COMMENTS;
    }
    // slow fade on scene changes, near-instant when the slider moves
    gsap.to(audio, {
      volume: level / 100,
      duration: sceneChanged ? 1.8 : 0.15,
      ease: 'sine.inOut',
      overwrite: true,
    });
  }, [volume, scene]);

  useEffect(() => {
    const onVisibility = () => {
      if (audioRef.current) audioRef.current.muted = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(timer.current);
    };
  }, []);

  const start = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    // play() resolves once data arrives; if that is after the real start, do not pause it
    let unlocking = true;
    audio.muted = true;
    audio
      .play()
      .then(() => {
        if (unlocking) audio.pause();
      })
      .catch(() => {});

    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      unlocking = false;
      audio.currentTime = 0;
      audio.muted = document.hidden;
      audio.play().catch((err) => console.warn('Audio could not start:', err));
    }, START_DELAY_MS);
  }, []);

  return { audioRef, volume, setVolume, setScene, start };
}
