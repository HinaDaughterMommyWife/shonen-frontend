'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from './gsap';

export const VICE_AUDIO_SRC =
  'https://data.shonensemanal.cc/files/2c8e6743be3d0f1135eab30e2af26ca275555237df0d6713949c369f1901ff7b';

/** Slider range is 0..VOLUME_MAX, as a percentage of the element's full volume. */
export const VOLUME_MAX = 20;
export const VOLUME_DEFAULT = 5;
const START_DELAY_MS = 3000;
/** Volume cap while ducked (e.g. while reading the comments). */
export const VOLUME_DUCKED = 3;

/**
 * Background music. `start()` must run inside a user gesture: it unlocks playback
 * right away (muted play + pause, needed by iOS Safari) and starts the track 3s later.
 * The audio is muted while the tab is hidden or the window is minimized.
 * `setDucked(true)` fades the volume down to VOLUME_DUCKED (the slider keeps the user's value).
 */
export function useViceAudio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [volume, setVolume] = useState(VOLUME_DEFAULT);
  const [ducked, setDucked] = useState(false);
  const lastDucked = useRef(ducked);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = (ducked ? Math.min(volume, VOLUME_DUCKED) : volume) / 100;
    // slow fade when ducking changes, near-instant when the slider moves
    const duration = lastDucked.current !== ducked ? 1.8 : 0.15;
    lastDucked.current = ducked;
    gsap.to(audio, { volume: target, duration, ease: 'sine.inOut', overwrite: true });
  }, [volume, ducked]);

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

  return { audioRef, volume, setVolume, setDucked, start };
}
