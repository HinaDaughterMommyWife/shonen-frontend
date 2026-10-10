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
  accent = 'nv-gradient-text',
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
    <div ref={root} className="relative mx-auto w-full max-w-[1200px] px-5 pb-24 pt-44 sm:px-10 sm:pt-56">
      <span
        aria-hidden
        className="st-index nv-outline-text pointer-events-none absolute -top-6 right-2 select-none font-navidad text-[28.5vw] font-black leading-none sm:right-6 sm:text-[16.5vw] lg:text-[195px]"
      >
        {index}
      </span>
      <span className="st-kicker block font-navidad-script text-[22.5px]/[1.2] text-navidad-gold sm:text-[36px]/none">{kicker}</span>
      <h2
        className={`st-title ${accent} mt-4 font-navidad text-[11.25vw] font-black uppercase leading-[0.9] tracking-tight sm:text-[8.25vw] lg:text-[112.5px]`}
      >
        {title}
      </h2>
      {question ? (
        <p className="st-question mt-6 max-w-2xl font-navidad text-[13.5px]/[1.56] font-medium uppercase tracking-[0.12em] text-navidad-beige sm:text-[18px]/[1.33]">
          {question}
        </p>
      ) : null}
      {total !== undefined ? (
        <div className="st-total mt-8 flex items-baseline gap-3">
          <span className="st-count font-navidad text-[36px]/none font-black tabular-nums text-navidad-cream sm:text-[54px]/none">0</span>
          <span className="font-navidad text-sm font-semibold uppercase tracking-[0.35em] text-navidad-latte">
            {totalLabel}
          </span>
        </div>
      ) : null}
    </div>
  );
}
