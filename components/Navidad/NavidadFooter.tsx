'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import SapoPerro from './SapoPerro';
import { Holly } from './parts';

export default function NavidadFooter() {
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
        <SapoPerro className="w-24" />
        <Holly className="w-14" />
        <span className="font-navidad-script text-[27px]/[1.11] text-navidad-gold sm:text-[36px]/none">
          nos vemos la próxima semana
        </span>
        <span className="font-navidad text-xs font-semibold uppercase tracking-[0.4em] text-navidad-latte">
          El Shonen Semanal · Edición Navidad
        </span>
      </div>
      <div className="mt-10 overflow-hidden">
        <p className="ft-word nv-gradient-text text-center font-navidad text-[15vw] font-black uppercase leading-[0.8] tracking-tight">
          Feliz Navidad
        </p>
      </div>
    </footer>
  );
}
