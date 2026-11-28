'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import EmoteDecorator from '@/components/EmoteDecorator';
import FrogLogo from './FrogLogo';

interface ViceHeroProps {
  /** Start the intro (after the loader). */
  play: boolean;
  headerText?: string;
  onIntroDone: () => void;
}

/**
 * Hero: the retro sunset enters (opacity + scale), then the SapoPerro voxel logo.
 * On scroll the hero is pinned: background zooms, logo leaves and a title reveals.
 * Outer wrappers are driven by scroll, inner wrappers by the intro, so they never fight.
 */
export default function ViceHero({ play, headerText, onIntroDone }: ViceHeroProps) {
  const root = useRef<HTMLElement>(null);
  const doneRef = useRef(onIntroDone);
  doneRef.current = onIntroDone;

  // scroll driven (pinned)
  useGSAP(
    () => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=150%',
          pin: true,
          scrub: 1,
          refreshPriority: 10,
        },
      });

      tl.to('.hero-bg', { scale: 1.22, yPercent: 6 }, 0)
        .to('.hero-logo', { scale: 0.45, yPercent: -55, opacity: 0 }, 0)
        .to('.hero-tag-wrap, .hero-scroll-wrap', { opacity: 0, y: -60 }, 0)
        .to('.hero-shade', { opacity: 0.85 }, 0.1)
        .fromTo(
          '.hero-reveal-kicker',
          { opacity: 0, y: 40 },
          { opacity: 1, y: 0, duration: 0.35 },
          0.45,
        )
        .fromTo(
          '.hero-reveal-title',
          { opacity: 0, scale: 1.6 },
          { opacity: 1, scale: 1, duration: 0.5 },
          0.5,
        )
        .to({}, { duration: 0.2 });
    },
    { scope: root },
  );

  // intro
  useGSAP(
    () => {
      if (!play) return;
      const tl = gsap.timeline({ onComplete: () => doneRef.current() });
      tl.fromTo(
        '.hero-bg-inner',
        { opacity: 0, scale: 1.35 },
        { opacity: 1, scale: 1, duration: 2.2, ease: 'expo.out' },
        0,
      )
        .fromTo(
          '.hero-logo-inner',
          { opacity: 0, scale: 1.55 },
          { opacity: 1, scale: 1, duration: 1.4, ease: 'expo.out' },
          0.9,
        )
        .fromTo('.hero-tag', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8 }, 1.7)
        .fromTo('.hero-scroll', { opacity: 0 }, { opacity: 1, duration: 0.6 }, 2.0);
    },
    { scope: root, dependencies: [play] },
  );

  return (
    <section ref={root} id="top" className="relative h-[100svh] w-full overflow-hidden bg-vice-night">
      <div className="hero-bg absolute inset-0 will-change-transform">
        <div className="hero-bg-inner absolute inset-0 opacity-0">
          <div className="vice-hero-sunset absolute inset-0" />
        </div>
      </div>

      <div className="hero-shade pointer-events-none absolute inset-0 bg-vice-night opacity-0" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-b from-transparent to-vice-night" />

      <div className="hero-logo absolute inset-0 flex items-center justify-center will-change-transform">
        <div className="hero-logo-inner w-[min(68vw,400px)] mb-[8vh] opacity-0">
          <FrogLogo />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="hero-reveal-kicker font-vice-script text-[27px]/[1.11] text-vice-sun opacity-0 sm:text-[45px]/none">
          Bienvenidos a
        </span>
        <h1 className="hero-reveal-title vice-gradient-text font-vice text-[13.5vw] font-black uppercase leading-[0.82] tracking-tight opacity-0 sm:text-[9vw]">
          El Shonen
          <br />
          Semanal
        </h1>
      </div>

      <div className="hero-tag-wrap absolute inset-x-0 bottom-[14%]">
      <div className="hero-tag flex flex-col items-center gap-2 px-6 text-center opacity-0">
        <span className="font-vice-script text-[22.5px]/[1.2] text-vice-pink sm:text-[27px]/[1.11]">SapoPerro Presenta</span>
        {headerText ? (
          <div className="max-w-xl font-vice text-sm font-medium uppercase tracking-[0.25em] text-white/70 sm:text-base">
            <EmoteDecorator displaySize={28}>{headerText}</EmoteDecorator>
          </div>
        ) : null}
      </div>
      </div>

      <div className="hero-scroll-wrap absolute inset-x-0 bottom-6">
      <div className="hero-scroll flex flex-col items-center gap-2 opacity-0">
        <span className="font-vice text-[11px] font-semibold uppercase tracking-[0.4em] text-white/60">
          Desliza
        </span>
        <span className="vice-scroll-line block h-10 w-px overflow-hidden bg-white/15" />
      </div>
      </div>
    </section>
  );
}
