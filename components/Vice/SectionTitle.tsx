'use client';

import { useRef } from 'react';
import { gsap, useGSAP, SplitText } from './gsap';

interface SectionTitleProps {
  index: string;
  kicker: string;
  title: string;
  question?: string;
  total?: number;
  totalLabel?: string;
  accent?: string;
}

/**
 * Giant condensed title. Chars rise out of a mask, the outlined index number
 * drifts with scroll and the vote total counts up.
 */
export default function SectionTitle({
  index,
  kicker,
  title,
  question,
  total,
  totalLabel = 'votos',
  accent = 'vice-gradient-text',
}: SectionTitleProps) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const titleEl = root.current?.querySelector('.st-title');
      if (titleEl) {
        SplitText.create(titleEl, {
          // words keep chars together (no mid-word wraps); no mask so accents (Á, Ó) are not clipped
          type: 'words,chars',
          // background-clip:text does not follow transformed children, so each char gets the gradient
          charsClass: `${accent} st-char`,
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.chars, {
              yPercent: 60,
              rotationX: -90,
              opacity: 0,
              transformPerspective: 600,
              transformOrigin: '50% 100%',
              duration: 1.1,
              ease: 'expo.out',
              stagger: 0.035,
              scrollTrigger: { trigger: titleEl, start: 'top 85%', toggleActions: 'play none none reverse' },
            }),
        });
      }

      gsap.from('.st-kicker, .st-question, .st-total', {
        opacity: 0,
        y: 30,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.12,
        scrollTrigger: { trigger: root.current, start: 'top 75%', toggleActions: 'play none none reverse' },
      });

      gsap.fromTo(
        '.st-index',
        { yPercent: 30 },
        {
          yPercent: -40,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      );

      const counter = root.current?.querySelector('.st-count');
      if (counter && total !== undefined) {
        const state = { v: 0 };
        gsap.to(state, {
          v: total,
          duration: 2,
          ease: 'power3.out',
          onUpdate: () => {
            counter.textContent = Math.round(state.v).toLocaleString('es');
          },
          scrollTrigger: { trigger: counter, start: 'top 90%', toggleActions: 'play none none none' },
        });
      }
    },
    { scope: root, dependencies: [title, total] },
  );

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[1200px] px-5 pb-16 pt-32 sm:px-10 sm:pt-44">
      <span
        aria-hidden
        className="st-index vice-outline-text pointer-events-none absolute -top-6 right-2 select-none font-vice text-[38vw] font-black leading-none sm:right-6 sm:text-[22vw] lg:text-[260px]"
      >
        {index}
      </span>
      <span className="st-kicker block font-vice-script text-3xl text-vice-pink sm:text-5xl">{kicker}</span>
      <h2
        className={`st-title ${accent} mt-4 font-vice text-[15vw] font-black uppercase leading-[0.9] tracking-tight sm:text-[11vw] lg:text-[150px]`}
      >
        {title}
      </h2>
      {question ? (
        <p className="st-question mt-6 max-w-2xl font-vice text-lg font-medium uppercase tracking-[0.12em] text-white/70 sm:text-2xl">
          {question}
        </p>
      ) : null}
      {total !== undefined ? (
        <div className="st-total mt-8 flex items-baseline gap-3">
          <span className="st-count font-vice text-5xl font-black tabular-nums text-white sm:text-7xl">0</span>
          <span className="font-vice text-sm font-semibold uppercase tracking-[0.35em] text-white/50">
            {totalLabel}
          </span>
        </div>
      ) : null}
    </div>
  );
}
