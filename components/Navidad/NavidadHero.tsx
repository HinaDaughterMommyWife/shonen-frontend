'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import EmoteDecorator from '@/components/EmoteDecorator';
import SapoPerro from './SapoPerro';
import { isLowPower } from './perf';

interface NavidadHeroProps {
  headerText?: string;
  onIntroDone: () => void;
}

/**
 * The svg uses `slice`, which crops the top once its box is wider than the 4:1 viewBox
 * (short window = pines and peaks vanish). h-[max(25vw,38%)] keeps the box at 4:1 or taller.
 */
/** Low-poly snowy hills: [fill, points] in a 1200x300 space. */
const HILLS: ReadonlyArray<readonly [string, string]> = [
  ['#33201B', '0,170 120,120 260,150 380,100 520,140 660,90 820,130 960,95 1100,135 1200,110 1200,300 0,300'],
  ['#d9c6b0', '0,210 150,170 300,200 430,160 600,195 760,150 900,190 1050,160 1200,185 1200,300 0,300'],
  ['#fff4e0', '0,230 120,205 260,225 400,190 560,220 700,185 860,215 1000,195 1200,215 1200,300 0,300'],
  ['#e8dccb', '400,190 560,220 520,300 380,300'],
  ['#e8dccb', '860,215 1000,195 1060,300 900,300'],
  ['#f6ecdc', '0,260 300,245 640,265 960,240 1200,255 1200,300 0,300'],
];

/** Ridge of the white snow hill (HILLS[2]): pines plant their base on it. */
const SNOW_RIDGE: ReadonlyArray<readonly [number, number]> = [
  [0, 230], [120, 205], [260, 225], [400, 190], [560, 220], [700, 185], [860, 215], [1000, 195], [1200, 215],
];

function ridgeY(x: number) {
  for (let i = 1; i < SNOW_RIDGE.length; i++) {
    const [x1, y1] = SNOW_RIDGE[i];
    if (x <= x1) {
      const [x0, y0] = SNOW_RIDGE[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return SNOW_RIDGE[SNOW_RIDGE.length - 1][1];
}

/** Little low-poly pines standing in the snow: x, height. Base y comes from the ridge. */
const PINES: ReadonlyArray<readonly [number, number]> = [
  [90, 60],
  [140, 42],
  [330, 54],
  [700, 66],
  [760, 44],
  [1010, 58],
  [1080, 40],
];

function Hills() {
  return (
    <svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[max(25vw,38%)] w-full" aria-hidden>
      {HILLS.map(([fill, points], i) => (
        <polygon key={i} points={points} fill={fill} />
      ))}
      {PINES.map(([x, h], i) => {
        // base reaches the lowest ridge point under the pine, so no corner hangs in the air
        const w = h * 0.32;
        const y = Math.max(ridgeY(x - w), ridgeY(x), ridgeY(x + w)) + 2;
        return (
        <g key={`p-${i}`}>
          <polygon points={`${x},${y - h} ${x - h * 0.32},${y} ${x},${y}`} fill="#237a45" />
          <polygon points={`${x},${y - h} ${x + h * 0.32},${y} ${x},${y}`} fill="#2F9E5B" />
          <polygon points={`${x},${y - h} ${x - h * 0.12},${y - h * 0.6} ${x + h * 0.12},${y - h * 0.6}`} fill="#fff4e0" />
        </g>
        );
      })}
    </svg>
  );
}

/**
 * Hero: the winter night fades in, then the Christmas SapoPerro drops in.
 * On scroll the hero is pinned: background zooms, frog leaves and the title reveals.
 * Outer wrappers are driven by scroll, inner wrappers by the intro, so they never fight.
 */
export default function NavidadHero({ headerText, onIntroDone }: NavidadHeroProps) {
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

      // zooming the full-screen sky repaints the whole viewport on the CPU; skip it without a GPU
      if (!isLowPower()) {
        tl.to('.hero-bg', { scale: 1.18, yPercent: 4 }, 0).to('.hero-hills', { yPercent: 30 }, 0);
      }
      tl.to('.hero-logo', { scale: 0.5, yPercent: -60, rotate: -12, opacity: 0 }, 0)
        .to('.hero-tag-wrap', { opacity: 0, y: -60 }, 0)
        .to('.hero-shade', { opacity: 0.8 }, 0.1)
        .fromTo('.hero-reveal-kicker', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.35 }, 0.45)
        .fromTo('.hero-reveal-title', { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.5 }, 0.5)
        .to({}, { duration: 0.2 });
    },
    { scope: root },
  );

  // intro, plays on mount (no loader)
  useGSAP(
    () => {
      const tl = gsap.timeline({ onComplete: () => doneRef.current() });
      tl.fromTo('.hero-bg-inner', { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 1.8, ease: 'expo.out' }, 0)
        .fromTo('.hero-hills-inner', { yPercent: 40 }, { yPercent: 0, duration: 1.4, ease: 'expo.out' }, 0.2)
        // the frog falls in like a dropped ornament and wobbles on its hook
        .fromTo(
          '.hero-logo-inner',
          { opacity: 0, yPercent: -80, rotate: -14 },
          { opacity: 1, yPercent: 0, rotate: 0, duration: 1.3, ease: 'bounce.out' },
          0.6,
        )
        .fromTo('.hero-tag', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8 }, 1.4);

      // gentle idle sway once it landed (skipped without a GPU: it repaints every frame)
      if (isLowPower()) return;
      gsap.to('.hero-logo-sway', {
        rotate: 3,
        duration: 2.4,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: 2,
        transformOrigin: '50% 0%',
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="top" className="relative h-[100svh] w-full overflow-hidden bg-navidad-choco">
      <div className="hero-bg absolute inset-0 will-change-transform">
        <div className="hero-bg-inner nv-hero-sky absolute inset-0 opacity-0" />
      </div>

      <div className="hero-hills absolute inset-0 will-change-transform">
        <div className="hero-hills-inner absolute inset-0">
          <Hills />
        </div>
      </div>

      <div className="hero-shade pointer-events-none absolute inset-0 bg-navidad-choco opacity-0" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[20%] bg-gradient-to-b from-transparent to-navidad-choco" />

      <div className="hero-logo absolute inset-0 flex items-center justify-center will-change-transform">
        <div className="hero-logo-inner mb-[10vh] w-[min(62vw,380px)] opacity-0">
          <div className="hero-logo-sway">
            <SapoPerro eager />
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="hero-reveal-kicker font-navidad-script text-[27px]/[1.11] text-navidad-gold opacity-0 sm:text-[45px]/none">
          Edición navideña
        </span>
        <h1 className="hero-reveal-title nv-gradient-text font-navidad text-[13.5vw] font-black uppercase leading-[0.82] tracking-tight opacity-0 sm:text-[9vw]">
          El Shonen
          <br />
          Semanal
        </h1>
      </div>

      <div className="hero-tag-wrap absolute inset-x-0 bottom-[12%]">
        <div className="hero-tag flex flex-col items-center gap-2 px-6 text-center opacity-0">
          <span className="font-navidad-script text-[24px]/[1.2] text-navidad-red sm:text-[30px]/[1.11]">SapoNuel presenta</span>
          {headerText ? (
            <div className="max-w-xl font-navidad text-sm font-semibold uppercase tracking-[0.25em] text-navidad-choco sm:text-base">
              <EmoteDecorator displaySize={28}>{headerText}</EmoteDecorator>
            </div>
          ) : null}
        </div>
      </div>

    </section>
  );
}
