'use client';

import { useRef, useState } from 'react';
import { Section } from '@/store';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, ScrollTrigger, ScrollSmoother } from './gsap';
import SapoPerro from './SapoPerro';
import StringLights from './StringLights';

const LINKS: Array<{ id: Section; label: string; short: string }> = [
  { id: Section.LIKED, label: 'Más gustados', short: 'Top' },
  { id: Section.DISLIKED, label: 'Naughty list', short: 'Naughty' },
  { id: Section.COMMENT, label: 'Cartas', short: 'Cartas' },
];

export function scrollToSection(id: string) {
  const smoother = ScrollSmoother.get();
  if (smoother) {
    smoother.scrollTo(`#${id}`, true, 'top top');
  } else {
    gsap.to(window, { scrollTo: { y: `#${id}` }, duration: 1.2, ease: 'power3.inOut' });
  }
}

interface NavidadNavProps {
  visible: boolean;
  /** Rebuild section triggers once sections exist. */
  sectionsReady: boolean;
}

export default function NavidadNav({ visible, sectionsReady }: NavidadNavProps) {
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
    <header ref={root} id="main-navigation" className="fixed inset-x-0 top-0 z-[120] opacity-0">
      <div className="absolute inset-0 bg-gradient-to-b from-navidad-choco-deep/95 to-navidad-choco-deep/0" />
      <nav className="relative mx-auto flex max-w-[1400px] items-center justify-between px-5 pb-1 pt-3 sm:px-10">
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
          <SapoPerro className="w-10 sm:w-11" eager />
          <span className="hidden font-navidad text-sm font-black uppercase tracking-[0.25em] text-navidad-cream sm:block">
            Shonen Semanal
            <span className="ml-2 font-navidad-script text-base normal-case tracking-normal text-navidad-gold">
              Navidad
            </span>
          </span>
        </button>

        <ul className="flex items-center gap-1 sm:gap-2">
          {LINKS.map((link) => (
            <li key={link.id}>
              <button
                type="button"
                onClick={() => scrollToSection(link.id)}
                className={cn(
                  'relative px-2.5 py-2 font-navidad text-xs font-bold uppercase tracking-[0.2em] transition-colors sm:px-3 sm:text-sm',
                  active === link.id ? 'text-navidad-cream' : 'text-navidad-latte hover:text-navidad-beige',
                )}
              >
                <span className="sm:hidden">{link.short}</span>
                <span className="hidden sm:inline">{link.label}</span>
                <span
                  className={cn(
                    'nv-garland absolute inset-x-3 -bottom-0.5 h-[2px] origin-left transition-transform duration-500',
                    active === link.id ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-navidad-line/50">
          <div className="nav-progress nv-garland h-full origin-left scale-x-0" />
        </div>
        <StringLights className="-mt-[2px]" />
      </div>
    </header>
  );
}
