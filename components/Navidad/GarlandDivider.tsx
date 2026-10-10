'use client';

import { useRef } from 'react';
import { gsap, useGSAP, ScrollTrigger } from './gsap';

interface GarlandDividerProps {
  /** Small caps line above the phrase. */
  kicker: string;
  /** Script phrase in the middle. */
  phrase: string;
}

type Kind = 'bauble' | 'star' | 'cane' | 'bell';

/** Ornaments hanging from the garland: position (% of width), string length (px), kind, color. */
const ORNAMENTS: ReadonlyArray<readonly [number, number, Kind, string]> = [
  [6, 40, 'bauble', '#E50914'],
  [15, 78, 'cane', ''],
  [24, 30, 'star', '#F2B544'],
  [33, 64, 'bauble', '#2F9E5B'],
  [67, 58, 'bell', '#F2B544'],
  [76, 34, 'bauble', '#5AA9FF'],
  [85, 80, 'star', '#F2B544'],
  [94, 46, 'bauble', '#E50914'],
];

/**
 * Section transition: a pine garland with hanging ornaments and a handwritten phrase.
 * Ornaments swing with scroll speed (transforms on small elements only, no blur/filters).
 */
export default function GarlandDivider({ kicker, phrase }: GarlandDividerProps) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const ornaments = gsap.utils.toArray<HTMLElement>('.gd-ornament');
      gsap.from(ornaments, {
        yPercent: -120,
        opacity: 0,
        duration: 1,
        ease: 'bounce.out',
        stagger: { each: 0.06, from: 'center' },
        scrollTrigger: { trigger: root.current, start: 'top 80%', toggleActions: 'play none none reverse' },
      });
      gsap.from('.gd-text > *', {
        opacity: 0,
        y: 24,
        duration: 0.8,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: { trigger: root.current, start: 'top 75%', toggleActions: 'play none none reverse' },
      });

      // swing with scroll velocity, settle when it stops
      const swings = ornaments.map((el, i) =>
        gsap.quickTo(el, 'rotate', { duration: 0.9 + (i % 3) * 0.25, ease: 'elastic.out(1, 0.35)' }),
      );
      const settle = gsap.delayedCall(0.15, () => swings.forEach((swing) => swing(0))).pause();
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (self) => {
          const v = gsap.utils.clamp(-18, 18, self.getVelocity() / 120);
          swings.forEach((swing, i) => swing(i % 2 === 0 ? v : v * 0.7));
          settle.restart(true);
        },
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[1400px] px-2 py-16 sm:py-24" aria-hidden>
      <Garland />
      {/* -mt-3: strings start inside the garland (its needles sit mid-height), not under the svg box */}
      <div className="relative -mt-3 h-[124px]">
        {ORNAMENTS.map(([left, len, kind, color], i) => (
          // outer wrapper centres on the anchor; GSAP only transforms the inner one
          <div key={i} className="absolute top-0 -translate-x-1/2" style={{ left: `${left}%` }}>
            <div className="gd-ornament flex flex-col items-center" style={{ transformOrigin: '50% 0%' }}>
              <span className="w-px bg-navidad-beige/40" style={{ height: len }} />
              <Ornament kind={kind} color={color} />
            </div>
          </div>
        ))}
      </div>
      <div className="gd-text mt-6 flex flex-col items-center px-4 text-center sm:mt-8">
        <span className="font-navidad text-[11px] font-semibold uppercase tracking-[0.4em] text-navidad-latte sm:text-xs">
          {kicker}
        </span>
        <span className="mt-2 font-navidad-script text-[30px]/[1.15] text-navidad-gold sm:text-[48px]/[1.1]">{phrase}</span>
      </div>
    </div>
  );
}

/** Low-poly pine garland with a few berries, drawn as one stretched SVG. */
function Garland() {
  const needles = Array.from({ length: 40 }, (_, i) => {
    const x = (i / 39) * 1000;
    const y = 10 + Math.sin((i / 39) * Math.PI * 4) * 4;
    const up = i % 2 === 0;
    return (
      <polygon
        key={i}
        points={`${x - 18},${y} ${x + 4},${y + (up ? -10 : 10)} ${x + 22},${y}`}
        fill={i % 3 === 0 ? '#237a45' : i % 3 === 1 ? '#2F9E5B' : '#1d5e38'}
      />
    );
  });
  return (
    <svg viewBox="0 0 1000 24" preserveAspectRatio="none" className="block h-5 w-full sm:h-6">
      {needles}
      {[120, 310, 500, 690, 880].map((x) => (
        <circle key={x} cx={x} cy={11} r={3.5} fill="#E50914" />
      ))}
    </svg>
  );
}

function Ornament({ kind, color }: { kind: Kind; color: string }) {
  if (kind === 'cane') {
    return (
      <svg viewBox="0 0 20 40" className="h-10 w-5">
        <path d="M14 38 V12 a6 6 0 0 0 -12 0" fill="none" stroke="#FFF4E0" strokeWidth={5} strokeLinecap="round" />
        <path
          d="M14 38 V12 a6 6 0 0 0 -12 0"
          fill="none"
          stroke="#E50914"
          strokeWidth={5}
          strokeDasharray="4 4"
          strokeLinecap="butt"
        />
      </svg>
    );
  }
  if (kind === 'star') {
    return (
      <svg viewBox="0 0 40 40" className="h-8 w-8">
        <polygon points="20,2 25,15 38,15 27,24 31,37 20,29 9,37 13,24 2,15 15,15" fill={color} />
        <polygon points="20,2 25,15 20,20 15,15" fill="#ffe3a3" />
        <polygon points="27,24 31,37 20,29 20,20" fill="#b9802a" />
      </svg>
    );
  }
  if (kind === 'bell') {
    return (
      <svg viewBox="0 0 40 40" className="h-9 w-9">
        <polygon points="20,4 30,14 34,32 6,32 10,14" fill={color} />
        <polygon points="20,4 10,14 6,32 20,32" fill="#ffd27a" />
        <polygon points="17,32 23,32 20,38" fill="#b9802a" />
        <rect x="4" y="30" width="32" height="4" fill="#E50914" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 44" className="h-9 w-8">
      <rect x="15" y="0" width="10" height="6" fill="#F2B544" />
      <polygon points="20,6 33,13 20,24" fill={color} />
      <polygon points="20,6 7,13 20,24" fill={color} opacity={0.8} />
      <polygon points="7,13 3,26 20,24" fill={color} opacity={0.65} />
      <polygon points="33,13 37,26 20,24" fill={color} opacity={0.9} />
      <polygon points="3,26 12,38 20,24" fill={color} opacity={0.9} />
      <polygon points="37,26 28,38 20,24" fill={color} opacity={0.6} />
      <polygon points="12,38 20,42 28,38 20,24" fill={color} opacity={0.75} />
      <polygon points="11,15 15,13 13,19" fill="#FFF4E0" opacity={0.7} />
    </svg>
  );
}
