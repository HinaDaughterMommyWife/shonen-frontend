'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import ViceLogo from './ViceLogo';

export default function ViceFooter() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        '.ft-word',
        { yPercent: 100 },
        {
          yPercent: 0,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom bottom', scrub: true },
        },
      );
      gsap.from('.ft-meta > *', {
        opacity: 0,
        y: 20,
        stagger: 0.1,
        scrollTrigger: { trigger: root.current, start: 'top 70%', toggleActions: 'play none none reverse' },
      });
    },
    { scope: root },
  );

  return (
    <footer ref={root} className="relative overflow-hidden pt-32">
      <div className="ft-meta mx-auto flex max-w-[1400px] flex-col items-center gap-4 px-5 text-center sm:px-10">
        <ViceLogo className="h-16 w-16" sweepDelay={2.5} />
        <span className="font-vice-script text-[27px]/[1.11] text-vice-pink sm:text-[36px]/none">nos vemos la próxima semana</span>
        <span className="font-vice text-xs font-semibold uppercase tracking-[0.4em] text-white/40">
          El Shonen Semanal · Vice Edition
        </span>
      </div>
      <div className="mt-10 overflow-hidden">
        <p className="ft-word vice-gradient-text text-center font-vice text-[16.5vw] font-black uppercase leading-[0.78] tracking-tight">
          Semanal
        </p>
      </div>
    </footer>
  );
}
