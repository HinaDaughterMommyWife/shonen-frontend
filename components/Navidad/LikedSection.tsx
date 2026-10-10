'use client';

import { useMemo, useRef } from 'react';
import { getSectionData } from '@/common';
import { Section } from '@/store';
import { gsap, useGSAP, ScrollTrigger } from './gsap';
import SectionTitle from './SectionTitle';
import TeamBattle from './TeamBattle';
import TreeTour from './TreeTour';
import { DeltaBadge, EmptyState, MangaAvatar } from './parts';
import { getTeam } from './theme';
import { RankedManga } from './useNavidadData';

interface LikedSectionProps {
  items: RankedManga[];
  total: number;
}

/**
 * "Más gustados": title, 3D tree tour with the top 3 as Christmas cards,
 * team battle and the rest of the ranking as a plain list.
 */
export default function LikedSection({ items, total }: LikedSectionProps) {
  const root = useRef<HTMLElement>(null);
  // stable array: TreeTour rebuilds its pinned timeline when this reference changes
  const top = useMemo(() => items.slice(0, 3), [items]);
  const rest = items.slice(3);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      // ranking rows: batched so fast scrolling still feels choreographed
      const rows = gsap.utils.toArray<HTMLElement>(el.querySelectorAll('.rk-row'));
      if (!rows.length) return;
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
    },
    { scope: root, dependencies: [items] },
  );

  return (
    <section ref={root} id={Section.LIKED} className="relative">
      <div className="nv-glow-red pointer-events-none absolute inset-x-0 top-0 h-[900px]" />

      <SectionTitle
        index="01"
        kicker="Lo que dejó SapoNuel bajo el árbol"
        title="Más gustados"
        question={getSectionData(Section.LIKED).title}
        total={total}
      />

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="mb-24">
            <TeamBattle items={items} />
          </div>

          <TreeTour items={top} />

          {rest.length > 0 && (
            <div className="mx-auto mt-16 flex w-full max-w-[1200px] flex-col gap-3 px-5 pb-10 sm:px-10">
              <span className="mb-4 font-navidad text-xs font-semibold uppercase tracking-[0.4em] text-navidad-latte">
                El resto del árbol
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

function RankRow({ item }: { item: RankedManga }) {
  const team = getTeam(item.team);
  return (
    <div
      data-share={item.share}
      className="rk-row nv-row group relative flex items-center gap-3 overflow-hidden py-3 pl-3 pr-4 sm:gap-6 sm:pl-4 sm:pr-6"
    >
      <div
        className="rk-bar absolute inset-y-0 left-0 w-full origin-left opacity-25 transition-opacity group-hover:opacity-40"
        style={{ background: team.gradient }}
      />
      <span className="relative w-12 shrink-0 text-center font-navidad text-[22.5px]/[1.2] font-black tabular-nums text-navidad-cream/90 sm:w-16 sm:text-[36px]/none">
        {item.position}
      </span>
      <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md sm:h-20 sm:w-16">
        <MangaAvatar src={item.avatar} alt={item.title} />
      </div>
      <h4 className="relative min-w-0 flex-1 truncate font-navidad text-[15px]/[1.4] font-bold uppercase tracking-wide text-navidad-cream sm:text-[22.5px]/[1.2]">
        {item.title}
      </h4>
      <span
        className="relative hidden h-2 w-2 shrink-0 rounded-full sm:block"
        style={{ background: team.main, boxShadow: `0 0 10px ${team.main}` }}
      />
      <span className="relative font-navidad text-[18px]/[1.33] font-black tabular-nums text-navidad-cream sm:text-[27px]/[1.11]">
        {item.score}
      </span>
      <DeltaBadge className="relative" position={item.position} previous={item.previous} />
    </div>
  );
}
