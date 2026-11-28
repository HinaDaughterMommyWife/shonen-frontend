'use client';

import { useRef, useState } from 'react';
import { Section } from '@/store';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, ScrollTrigger, ScrollSmoother } from './gsap';
import ViceLogo from './ViceLogo';
import { VOLUME_DEFAULT, VOLUME_MAX } from './useViceAudio';

const LINKS: Array<{ id: Section; label: string; short: string }> = [
  { id: Section.LIKED, label: 'Más gustados', short: '01' },
  { id: Section.DISLIKED, label: 'Menos gustados', short: '02' },
  { id: Section.COMMENT, label: 'Comentarios', short: '03' },
];

export function scrollToSection(id: string) {
  const smoother = ScrollSmoother.get();
  if (smoother) {
    smoother.scrollTo(`#${id}`, true, 'top top');
  } else {
    gsap.to(window, { scrollTo: { y: `#${id}` }, duration: 1.2, ease: 'power3.inOut' });
  }
}

interface ViceNavProps {
  visible: boolean;
  /** Rebuild section triggers once sections exist. */
  sectionsReady: boolean;
  volume: number;
  onVolumeChange: (volume: number) => void;
}

export default function ViceNav({ visible, sectionsReady, volume, onVolumeChange }: ViceNavProps) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState<Section | null>(null);

  useGSAP(
    () => {
      gsap.to(root.current, {
        yPercent: visible ? 0 : -120,
        opacity: visible ? 1 : 0,
        duration: 0.9,
        ease: 'expo.out',
      });
    },
    { dependencies: [visible] },
  );

  useGSAP(
    () => {
      if (!sectionsReady) return;

      gsap.to('.nav-progress', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: 0.3, refreshPriority: -1 },
      });

      LINKS.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top center',
          end: 'bottom center',
          // created before the section pins, so compute after them
          refreshPriority: -1,
          onToggle: (self) => {
            if (self.isActive) setActive(id);
          },
          onLeaveBack: () => {
            if (id === Section.LIKED) setActive(null);
          },
        });
      });
    },
    { scope: root, dependencies: [sectionsReady] },
  );

  return (
    <header
      ref={root}
      id="main-navigation"
      className="fixed inset-x-0 top-0 z-[120] opacity-0"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-vice-night/90 to-transparent" />
      <nav className="relative mx-auto flex max-w-[1400px] items-center justify-between px-5 py-4 sm:px-10">
        <button
          type="button"
          onClick={() => {
            const smoother = ScrollSmoother.get();
            if (smoother) smoother.scrollTo(0, true);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-3"
          aria-label="Volver arriba"
        >
          <ViceLogo className="h-9 w-9 sm:h-10 sm:w-10" sweepDuration={1.6} sweepDelay={5} />
          <span className="hidden font-vice text-sm font-black uppercase tracking-[0.25em] text-white sm:block">
            Shonen Semanal
          </span>
        </button>

        <div className="flex items-center gap-2 sm:gap-6">
        <ul className="flex items-center gap-1 sm:gap-2">
          {LINKS.map((link) => (
            <li key={link.id}>
              <button
                type="button"
                onClick={() => scrollToSection(link.id)}
                className={cn(
                  'relative px-3 py-2 font-vice text-xs font-bold uppercase tracking-[0.2em] transition-colors sm:text-sm',
                  active === link.id ? 'text-white' : 'text-white/50 hover:text-white/80',
                )}
              >
                <span className="sm:hidden">{link.short}</span>
                <span className="hidden sm:inline">{link.label}</span>
                <span
                  className={cn(
                    'absolute inset-x-3 -bottom-0.5 h-[2px] origin-left bg-vice-sunset transition-transform duration-500',
                    active === link.id ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </button>
            </li>
          ))}
        </ul>
        <VolumeControl volume={volume} onChange={onVolumeChange} />
        </div>
      </nav>
      <div className="relative h-[2px] w-full bg-white/5">
        <div className="nav-progress h-full origin-left scale-x-0 bg-vice-sunset" />
      </div>
    </header>
  );
}

function VolumeControl({ volume, onChange }: { volume: number; onChange: (volume: number) => void }) {
  // volume to restore when unmuting with the icon
  const lastVolume = useRef(volume || VOLUME_DEFAULT);
  if (volume > 0) lastVolume.current = volume;
  const muted = volume === 0;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(muted ? lastVolume.current : 0)}
        className="text-white/70 transition-colors hover:text-white"
        aria-label={muted ? 'Activar sonido' : 'Silenciar'}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
          {muted ? (
            <path d="m16 9 6 6m0-6-6 6" />
          ) : (
            <>
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              {volume > VOLUME_MAX / 2 && <path d="M18.5 5.5a9 9 0 0 1 0 13" />}
            </>
          )}
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={VOLUME_MAX}
        step={1}
        value={volume}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-16 cursor-pointer accent-vice-pink sm:w-24"
        aria-label="Volumen"
      />
    </div>
  );
}
