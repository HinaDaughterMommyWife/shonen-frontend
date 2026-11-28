'use client';

import { useRef } from 'react';
import { gsap, useGSAP, ScrollTrigger } from './gsap';

interface ViceMarqueeProps {
  words: string[];
  /** Tilt of the whole band, in degrees. */
  tilt?: number;
}

/**
 * Two big text rows moving in opposite directions with scroll.
 * Scroll velocity skews the rows, like a speed blur.
 */
export default function ViceMarquee({ words, tilt = -3 }: ViceMarqueeProps) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const rows = gsap.utils.toArray<HTMLElement>('.mq-row');
      rows.forEach((row, i) => {
        gsap.fromTo(
          row,
          { xPercent: i % 2 === 0 ? 0 : -25 },
          {
            xPercent: i % 2 === 0 ? -25 : 0,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
          },
        );
      });

      const skew = gsap.quickTo(rows, 'skewX', { duration: 0.4, ease: 'power3' });
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => skew(gsap.utils.clamp(-12, 12, self.getVelocity() / -250)),
        onLeave: () => skew(0),
        onLeaveBack: () => skew(0),
      });
    },
    { scope: root },
  );

  const line = [...words, ...words, ...words, ...words];

  return (
    <div
      ref={root}
      className="relative overflow-hidden py-10 sm:py-24"
      style={{ transform: `rotate(${tilt}deg)` }}
      aria-hidden
    >
      <div className="mq-row flex w-max gap-10 whitespace-nowrap will-change-transform">
        {line.map((word, i) => (
          <span
            key={`a-${i}`}
            className={`font-vice text-[12vw] font-black uppercase leading-none sm:text-[6.75vw] ${
              i % 2 === 0 ? 'vice-outline-text' : 'vice-gradient-text'
            }`}
          >
            {word}
            <span className="mx-6 text-vice-sun">✦</span>
          </span>
        ))}
      </div>
      <div className="mq-row mt-2 flex w-max gap-10 whitespace-nowrap will-change-transform">
        {line.map((word, i) => (
          <span
            key={`b-${i}`}
            className={`font-vice text-[12vw] font-black uppercase leading-none sm:text-[6.75vw] ${
              i % 2 === 1 ? 'vice-outline-text' : 'text-white/90'
            }`}
          >
            {word}
            <span className="mx-6 text-vice-pink">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
