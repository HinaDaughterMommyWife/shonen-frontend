'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { gsap, useGSAP, ScrollTrigger } from './gsap';
import SectionTitle from './SectionTitle';
import TeamBattle from './TeamBattle';
import { DeltaBadge, MangaAvatar } from './parts';
import { getTeam } from './theme';
import { RankedManga } from './useViceData';

interface RankingSectionProps {
  id: string;
  index: string;
  kicker: string;
  title: string;
  question?: string;
  items: RankedManga[];
  total: number;
  /** Gradient class for the big title. */
  accent?: string;
  /** Background glow class. */
  glow?: string;
  /** Script labels for the featured top 3, by index. */
  featuredLabels?: string[];
  /** Text before the leading team in the battle bar. */
  battleLeaderPrefix?: string;
}

/**
 * Ranking section shared by "Más gustados" and "Menos gustados":
 * title, team battle, featured top 3 (image on the left), then the full ranking rows.
 * All queries are scoped to this section, so it can be rendered more than once.
 */
export default function RankingSection({
  id,
  index,
  kicker,
  title,
  question,
  items,
  total,
  accent = 'vice-gradient-text',
  glow = 'vice-glow-pink',
  featuredLabels = [],
  battleLeaderPrefix,
}: RankingSectionProps) {
  const root = useRef<HTMLElement>(null);

  const featured = items.slice(0, 3);
  const rest = items.slice(3);

  useGSAP(
    () => {
      const el = root.current;
      if (!el || items.length === 0) return;

      // featured blocks: frame wipes open, info slides in, votes count up
      el.querySelectorAll<HTMLElement>('.rk-feat').forEach((block) => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: block, start: 'top 70%', toggleActions: 'play none none reverse' },
        });
        tl.fromTo(
          block.querySelector('.rk-feat-frame'),
          { clipPath: 'inset(100% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' },
        )
          .from(block.querySelector('.rk-feat-glow'), { opacity: 0, scale: 0.6, duration: 1.2, ease: 'power2.out' }, 0.3)
          .from(
            block.querySelectorAll('.rk-feat-info > *'),
            { opacity: 0, x: 60, duration: 0.9, ease: 'expo.out', stagger: 0.08 },
            0.5,
          );

        const count = block.querySelector('.rk-feat-count');
        if (count) {
          const s = { v: 0 };
          tl.to(
            s,
            {
              v: Number(block.dataset.score),
              duration: 1.4,
              ease: 'power3.out',
              onUpdate: () => {
                count.textContent = String(Math.round(s.v));
              },
            },
            0.7,
          );
        }

        const bar = block.querySelector('.rk-bar');
        if (bar) {
          tl.fromTo(bar, { scaleX: 0 }, { scaleX: Number(block.dataset.share), duration: 1.3, ease: 'expo.out' }, 0.8);
        }

        gsap.fromTo(
          block.querySelector('.rk-feat-img'),
          { yPercent: -8, scale: 1.18 },
          {
            yPercent: 8,
            scale: 1.18,
            ease: 'none',
            scrollTrigger: { trigger: block, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
      });

      // ranking rows: batched so fast scrolling still feels choreographed
      const rows = gsap.utils.toArray<HTMLElement>(el.querySelectorAll('.rk-row'));
      if (rows.length) {
        gsap.set(rows, { opacity: 0, x: -80 });
        gsap.set(el.querySelectorAll('.rk-row .rk-bar'), { scaleX: 0 });
        ScrollTrigger.batch(rows, {
          start: 'top 92%',
          onEnter: (batch) => {
            gsap.to(batch, { opacity: 1, x: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, overwrite: true });
            batch.forEach((row, i) => {
              gsap.to(row.querySelector('.rk-bar'), {
                scaleX: Number((row as HTMLElement).dataset.share),
                duration: 1.3,
                ease: 'expo.out',
                delay: 0.15 + i * 0.08,
              });
            });
          },
          onLeaveBack: (batch) => {
            gsap.to(batch, { opacity: 0, x: -80, duration: 0.4, overwrite: true });
            batch.forEach((row) => gsap.to(row.querySelector('.rk-bar'), { scaleX: 0, duration: 0.3 }));
          },
        });
      }
    },
    { scope: root, dependencies: [items] },
  );

  return (
    <section ref={root} id={id} data-vice-section className="relative">
      <div className={cn(glow, 'pointer-events-none absolute inset-x-0 top-0 h-[900px]')} />

      <SectionTitle index={index} kicker={kicker} title={title} question={question} total={total} accent={accent} />

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <TeamBattle items={items} leaderPrefix={battleLeaderPrefix} />

          <div className="mx-auto mt-32 flex w-full max-w-[1200px] flex-col gap-32 px-5 sm:gap-44 sm:px-10">
            {featured.map((item, i) => (
              <FeaturedBlock
                key={item.id}
                item={item}
                label={featuredLabels[i]}
              />
            ))}
          </div>

          {rest.length > 0 && (
            <div className="mx-auto mt-40 flex w-full max-w-[1200px] flex-col gap-3 px-5 pb-10 sm:px-10">
              <span className="mb-4 font-vice text-xs font-semibold uppercase tracking-[0.4em] text-white/50">
                Ranking completo
              </span>
              {rest.map((item) => (
                <RankRow key={item.id} item={item} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function FeaturedBlock({ item, label }: { item: RankedManga; label?: string }) {
  const team = getTeam(item.team);
  return (
    <div
      data-score={item.score}
      data-share={item.share}
      className="rk-feat relative grid grid-cols-[40%_1fr] items-center gap-5 sm:gap-10 md:grid-cols-[380px_1fr] md:gap-24"
    >
      <div className="relative w-full">
        <div
          // radial gradient instead of a CSS blur: same halo, cheap without GPU
          className="rk-feat-glow pointer-events-none absolute -inset-16"
          style={{ background: `radial-gradient(closest-side, ${team.glow}, transparent)` }}
        />
        <div className="rk-feat-frame vice-slant relative aspect-[4/5] overflow-hidden">
          <div className="rk-feat-img absolute inset-0">
            <MangaAvatar src={item.avatar} alt={item.title} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-vice-night/90 via-transparent to-transparent" />
          <span
            className={cn(
              'absolute bottom-2 left-3 font-vice font-black leading-none text-white/95 sm:bottom-4 sm:left-5',
              'text-[36px]/none sm:text-[82.5px]',
            )}
          >
            #{item.position}
          </span>
        </div>
      </div>

      <div className="rk-feat-info flex min-w-0 flex-col gap-2 sm:gap-4">
        {label ? (
          <span className="font-vice-script text-[18px]/[1.33] text-vice-sun sm:text-[36px]/none">
            {label}
          </span>
        ) : null}
        <h3
          className={cn(
            'break-words font-vice font-black uppercase leading-[0.85] tracking-tight text-white',
            'text-[22.5px]/[1.2] sm:text-[54px]/none',
          )}
        >
          {item.title}
        </h3>
        <TeamChip team={item.team} />
        <div className="mt-1 flex items-baseline gap-3 sm:mt-4">
          <span
            className="rk-feat-count font-vice text-[36px]/none font-black tabular-nums sm:text-[72px]/none"
            style={{ color: team.main }}
          >
            {item.score}
          </span>
          <span className="font-vice text-xs font-semibold uppercase tracking-[0.35em] text-white/50 sm:text-sm">votos</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <DeltaBadge position={item.position} previous={item.previous} />
          <span className="font-vice text-[10px] uppercase tracking-[0.3em] text-white/40 sm:text-xs">vs semana pasada</span>
        </div>
        <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden bg-white/10">
          <div className="rk-bar h-full w-full origin-left" style={{ background: team.gradient }} />
        </div>
      </div>
    </div>
  );
}

export function TeamChip({ team }: { team: string }) {
  const theme = getTeam(team);
  return (
    <span
      className="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 font-vice text-[11px] font-bold uppercase tracking-[0.25em]"
      style={{ color: theme.light, background: `${theme.main}22`, boxShadow: `inset 0 0 0 1px ${theme.main}66` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: theme.main, boxShadow: `0 0 8px ${theme.main}` }} />
      {theme.label}
    </span>
  );
}

function RankRow({ item }: { item: RankedManga }) {
  const team = getTeam(item.team);
  return (
    <div
      data-share={item.share}
      className="rk-row vice-row group relative flex items-center gap-3 overflow-hidden py-3 pl-3 pr-4 sm:gap-6 sm:pl-4 sm:pr-6"
    >
      <div
        className="rk-bar absolute inset-y-0 left-0 w-full origin-left opacity-25 transition-opacity group-hover:opacity-40"
        style={{ background: team.gradient }}
      />
      <span className="relative w-12 shrink-0 text-center font-vice text-[22.5px]/[1.2] font-black tabular-nums text-white/90 sm:w-16 sm:text-[36px]/none">
        {item.position}
      </span>
      <div className="vice-slant-sm relative h-14 w-12 shrink-0 overflow-hidden sm:h-20 sm:w-16">
        <MangaAvatar src={item.avatar} alt={item.title} />
      </div>
      <h4 className="relative min-w-0 flex-1 truncate font-vice text-[15px]/[1.4] font-bold uppercase tracking-wide text-white sm:text-[22.5px]/[1.2]">
        {item.title}
      </h4>
      <span
        className="relative hidden h-2 w-2 shrink-0 rounded-full sm:block"
        style={{ background: team.main, boxShadow: `0 0 10px ${team.main}` }}
      />
      <span className="relative font-vice text-[18px]/[1.33] font-black tabular-nums text-white sm:text-[27px]/[1.11]">{item.score}</span>
      <DeltaBadge className="relative" position={item.position} previous={item.previous} />
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-32 text-center sm:px-10">
      <p className="font-vice-script text-[27px]/[1.11] text-vice-pink">sin datos todavía</p>
      <p className="mt-3 font-vice text-sm uppercase tracking-[0.3em] text-white/50">
        Los resultados aparecen cuando cierre la encuesta
      </p>
    </div>
  );
}
