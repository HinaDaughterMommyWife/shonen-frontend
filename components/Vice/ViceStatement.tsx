'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from './gsap';

/** Words wrapped in [brackets] get the vice gradient. */
const STATEMENT =
  'Una Semana. Cientos de [opiniones]. Ustedes votaron, discutieron y [defendieron] a su equipo. Esto es lo que dijo la [comunidad] esta semana.';

/**
 * Paragraph whose words light up one by one while scrolling.
 */
export default function ViceStatement() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        '.stm-word',
        { opacity: 0.12, filter: 'blur(3px)' },
        {
          opacity: 1,
          filter: 'blur(0px)',
          ease: 'none',
          stagger: 0.1,
          scrollTrigger: { trigger: root.current, start: 'top 75%', end: 'bottom 55%', scrub: true },
        },
      );
    },
    { scope: root },
  );

  const words = STATEMENT.split(' ');

  return (
    <section ref={root} className="relative mx-auto max-w-[1100px] px-6 py-32 sm:px-10 sm:py-48">
      <p className="font-vice text-[9vw] font-bold uppercase leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
        {words.map((word, i) => {
          const highlighted = word.startsWith('[');
          const clean = word.replace(/[[\]]/g, '');
          return (
            <span key={i} className={`stm-word inline-block ${highlighted ? 'vice-gradient-text' : ''}`}>
              {clean}
              {' '}
            </span>
          );
        })}
      </p>
    </section>
  );
}
