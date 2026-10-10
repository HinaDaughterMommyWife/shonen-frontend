'use client';

import { Fragment, useRef } from 'react';
import { gsap, useGSAP } from './gsap';

/** Words wrapped in [brackets] get the red-gold gradient. */
const STATEMENT =
  '¡[Felices fiestas]! Gracias por otro año de votos, peleas de equipo y [comentarios] a medianoche. Que SapoNuel les traiga capítulos sin [hiatus] y un año nuevo lleno de buenos shonen.';

/**
 * Holiday greeting whose words light up one by one while scrolling, like lights on a string.
 * The trigger is the paragraph, not the padded section: everything is lit by the time the text is centred.
 */
export default function NavidadStatement() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        '.stm-word',
        { opacity: 0.12 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.1,
          scrollTrigger: { trigger: '.stm-text', start: 'top 85%', end: 'center 45%', scrub: true },
        },
      );
    },
    { scope: root },
  );

  const words = STATEMENT.split(' ');

  return (
    <section ref={root} className="relative mx-auto max-w-[1100px] px-6 py-44 sm:px-10 sm:py-64">
      <p className="stm-text font-navidad text-[6.75vw] font-bold uppercase leading-[1.02] tracking-tight text-navidad-cream sm:text-[45px]/none lg:text-[54px]/none">
        {words.map((word, i) => {
          // "[Felices fiestas]" spans two words, so both halves carry a bracket
          const highlighted = /[[\]]/.test(word);
          const clean = word.replace(/[[\]]/g, '');
          return (
            // the space stays outside the inline-block, otherwise it collapses and words stick together
            <Fragment key={i}>
              <span className={`stm-word inline-block ${highlighted ? 'nv-gradient-text' : ''}`}>{clean}</span>{' '}
            </Fragment>
          );
        })}
      </p>
    </section>
  );
}
