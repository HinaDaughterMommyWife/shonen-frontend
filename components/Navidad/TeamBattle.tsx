'use client';

import { useMemo, useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import { TEAMS } from './theme';
import { RankedManga } from './useNavidadData';

interface TeamBattleProps {
  /** Text before the leading team name. */
  leaderPrefix?: string;
  items: RankedManga[];
  title?: string;
}

/** Red vs blue share of the votes. The split starts at 50/50 and slides to the real value. */
export default function TeamBattle({
  items,
  title = 'Batalla de equipos',
  leaderPrefix = 'Esta semana domina el',
}: TeamBattleProps) {
  const root = useRef<HTMLDivElement>(null);

  const { red, blue, redPct } = useMemo(() => {
    const red = items.filter((i) => i.team === 'red').reduce((a, i) => a + i.score, 0);
    const blue = items.filter((i) => i.team !== 'red').reduce((a, i) => a + i.score, 0);
    const total = red + blue;
    return { red, blue, redPct: total ? (red / total) * 100 : 50 };
  }, [items]);

  const leader = red === blue ? null : red > blue ? TEAMS.red : TEAMS.blue;

  useGSAP(
    () => {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: 'top 75%', toggleActions: 'play none none reverse' },
      });
      const redEl = root.current?.querySelector('.tb-red-pct');
      const blueEl = root.current?.querySelector('.tb-blue-pct');
      const state = { r: 50 };

      tl.from('.tb-head > *', { opacity: 0, y: 30, stagger: 0.1, duration: 0.7, ease: 'power3.out' })
        .fromTo('.tb-split', { width: '50%' }, { width: `${redPct}%`, duration: 1.6, ease: 'expo.inOut' }, 0.2)
        .fromTo('.tb-vs-pos', { left: '50%' }, { left: `${redPct}%`, duration: 1.6, ease: 'expo.inOut' }, 0.2)
        .to(
          state,
          {
            r: redPct,
            duration: 1.6,
            ease: 'expo.inOut',
            onUpdate: () => {
              if (redEl) redEl.textContent = `${Math.round(state.r)}%`;
              if (blueEl) blueEl.textContent = `${100 - Math.round(state.r)}%`;
            },
          },
          0.2,
        )
        .fromTo('.tb-vs', { scale: 0, rotate: -30 }, { scale: 1, rotate: -8, duration: 0.8, ease: 'back.out(2)' }, 0.5)
        .from('.tb-leader', { opacity: 0, y: 20, duration: 0.6 }, 1.4);
    },
    { scope: root, dependencies: [redPct] },
  );

  return (
    <div ref={root} className="mx-auto w-full max-w-[1200px] px-5 py-10 sm:px-10">
      <div className="tb-head mb-6 flex items-end justify-between gap-4 font-navidad uppercase">
        <div>
          <span className="block text-xs font-semibold tracking-[0.35em] text-navidad-latte">{title}</span>
          <span className="tb-red-pct block text-[36px]/none font-black tabular-nums sm:text-[54px]/none" style={{ color: TEAMS.red.main }}>
            50%
          </span>
          <span className="text-sm font-bold tracking-[0.2em]" style={{ color: TEAMS.red.light }}>
            {TEAMS.red.label}
          </span>
        </div>
        <div className="text-right">
          <span className="tb-blue-pct block text-[36px]/none font-black tabular-nums sm:text-[54px]/none" style={{ color: TEAMS.blue.main }}>
            50%
          </span>
          <span className="text-sm font-bold tracking-[0.2em]" style={{ color: TEAMS.blue.light }}>
            {TEAMS.blue.label}
          </span>
        </div>
      </div>

      <div className="relative h-5 w-full overflow-visible sm:h-7">
        <div className="absolute inset-0 rounded-full" style={{ background: TEAMS.blue.gradient }} />
        <div
          className="tb-split absolute rounded-l-full inset-y-0 left-0"
          style={{ width: '50%', background: TEAMS.red.gradient }}
        />
        <div className="tb-vs-pos absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: '50%' }}>
          <span className="tb-vs block font-navidad-script text-[36px]/none text-navidad-cream [text-shadow:0_0_14px_rgba(0,0,0,0.7)] sm:text-[54px]/none">
            vs
          </span>
        </div>
      </div>

      {leader ? (
        <p className="tb-leader mt-6 font-navidad text-sm font-semibold uppercase tracking-[0.3em] text-navidad-beige">
          {leaderPrefix} <span style={{ color: leader.main }}>{leader.label}</span>
        </p>
      ) : (
        <p className="tb-leader mt-6 font-navidad text-sm font-semibold uppercase tracking-[0.3em] text-navidad-beige">
          Empate técnico
        </p>
      )}
    </div>
  );
}
