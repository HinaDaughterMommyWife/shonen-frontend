'use client';

import { useRef, useState } from 'react';
import { gsap, useGSAP } from './gsap';
import ViceLogo from './ViceLogo';

interface ViceLoaderProps {
  /** Called on the "Iniciar" click (user gesture, so audio may start). */
  onStart: () => void;
  /** Called once the loader has faded out. */
  onDone: () => void;
}

/**
 * Fake loading screen: 0.0s-0.8s fade in, 0.8s-4.3s fake progress,
 * then an "Iniciar" button. Clicking it fades the loader out (0.7s).
 */
export default function ViceLoader({ onStart, onDone }: ViceLoaderProps) {
  const root = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const { contextSafe } = useGSAP({ scope: root });

  const start = contextSafe(() => {
    if (started) return;
    setStarted(true);
    onStart();
    gsap.to('.loader-stage', {
      opacity: 0,
      scale: 1.06,
      filter: 'blur(8px)',
      duration: 0.7,
      ease: 'power2.in',
      onComplete: () => doneRef.current(),
    });
  });

  useGSAP(
    () => {
      const counter = root.current?.querySelector('.loader-count');
      const progress = { v: 0 };
      const render = () => {
        if (counter) counter.textContent = String(Math.round(progress.v)).padStart(3, '0');
        gsap.set('.loader-bar', { scaleX: progress.v / 100 });
      };

      const tl = gsap.timeline();

      tl.fromTo(
        '.loader-stage',
        { opacity: 0, scale: 0.92, filter: 'blur(10px)' },
        { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power2.out' },
        0,
      )
        // fake stalls make the loading feel "real"
        .to(progress, { v: 27, duration: 0.7, ease: 'power2.out', onUpdate: render }, 0.8)
        .to(progress, { v: 64, duration: 1.1, ease: 'power1.inOut', onUpdate: render }, 1.75)
        .to(progress, { v: 91, duration: 0.8, ease: 'power2.out', onUpdate: render }, 3.0)
        .to(progress, { v: 100, duration: 0.35, ease: 'power1.in', onUpdate: render }, 3.95)
        .to('.loader-progress', { opacity: 0, y: -8, duration: 0.4, ease: 'power2.in' }, 4.3)
        .set('.loader-progress', { display: 'none' })
        .set('.loader-start', { display: 'flex' })
        .fromTo(
          '.loader-start',
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out' },
        );
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-vice-night"
      aria-busy={!started}
      aria-label="Cargando"
    >
      <div className="loader-stage flex flex-col items-center gap-8 opacity-0">
        <ViceLogo className="w-28 h-28 sm:w-36 sm:h-36 drop-shadow-[0_0_24px_rgba(255,79,163,0.25)]" sweepDuration={1.2} sweepDelay={0.15} />
        <div className="loader-progress flex w-44 flex-col items-center gap-3">
          <div className="relative h-[2px] w-full overflow-hidden bg-white/10">
            <div className="loader-bar absolute inset-0 origin-left scale-x-0 bg-vice-sunset" />
          </div>
          <div className="flex w-full justify-between font-vice text-[11px] font-semibold uppercase tracking-[0.35em] text-white/50">
            <span>Cargando</span>
            <span className="loader-count tabular-nums text-white/80">000</span>
          </div>
        </div>
        <button
          type="button"
          onClick={start}
          disabled={started}
          className="loader-start group relative hidden items-center gap-3 px-8 py-3 font-vice text-sm font-black uppercase tracking-[0.4em] text-white opacity-0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.25)] transition-shadow hover:shadow-[inset_0_0_0_1px_rgba(255,79,163,0.9),0_0_24px_rgba(255,79,163,0.35)]"
        >
          <span className="absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-vice-sunset transition-transform duration-500 group-hover:scale-x-100" />
          Iniciar
        </button>
      </div>
    </div>
  );
}
