'use client';

import { useRef } from 'react';
import { getSectionData } from '@/common';
import { Section } from '@/store';
import { cn } from '@/lib/utils';
import { gsap, useGSAP } from './gsap';
import { MangaAvatar } from './parts';
import { getTeam } from './theme';
import { RankedManga } from './useNavidadData';

interface NaughtyListProps {
  items: RankedManga[];
  total: number;
}

/** How many entries get coal, and how many are on the list at all. */
const COAL_COUNT = 3;
const NAUGHTY_COUNT = 5;

/**
 * "Menos gustados" as Santa's naughty list: a sheet of lined paper where the titles get
 * handwritten one by one. Top 3 get coal, 4-5 get no gift, the rest are written,
 * crossed out and stamped "perdonado".
 */
export default function NaughtyList({ items, total }: NaughtyListProps) {
  const root = useRef<HTMLElement>(null);
  const naughty = items.slice(0, NAUGHTY_COUNT);
  const forgiven = items.slice(NAUGHTY_COUNT);
  const year = new Date().getFullYear();

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const write = { clipPath: 'inset(-20% 0% -20% 0%)', ease: 'power1.inOut' };
      const hidden = { clipPath: 'inset(-20% 100% -20% 0%)' };

      gsap.from('.nl-intro > *', {
        opacity: 0,
        y: 30,
        stagger: 0.1,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.nl-intro', start: 'top 80%', once: true },
      });

      // paper slides up and settles, then the title is handwritten and underlined
      const head = gsap.timeline({
        scrollTrigger: { trigger: '.nl-paper', start: 'top 80%', once: true },
      });
      head
        .fromTo('.nl-paper', { y: 120, rotate: -5, opacity: 0 }, { y: 0, rotate: -1, opacity: 1, duration: 1.1, ease: 'expo.out' })
        .fromTo('.nl-title', hidden, { ...write, duration: 1.6 }, 0.5)
        .fromTo('.nl-underline', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }, '>-0.1')
        .from('.nl-subtitle', { opacity: 0, duration: 0.6 }, '<');

      // naughty entries: number, handwritten title, dotted leader, votes, then coal/stamp
      gsap.utils.toArray<HTMLElement>('.nl-entry', el).forEach((entry) => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: entry, start: 'top 82%', once: true },
        });
        tl.from(entry.querySelector('.nl-num'), { opacity: 0, scale: 0.4, duration: 0.3, ease: 'back.out(3)' })
          .from(entry.querySelector('.nl-avatar'), { opacity: 0, rotate: -20, scale: 0.6, duration: 0.4, ease: 'back.out(2)' }, '<0.1')
          .fromTo(entry.querySelector('.nl-name'), hidden, { ...write, duration: 0.9 }, '<0.1')
          .from(entry.querySelector('.nl-leader'), { scaleX: 0, duration: 0.5, ease: 'none' })
          .from(entry.querySelector('.nl-votes'), { opacity: 0, x: -10, duration: 0.3 });

        const coal = entry.querySelector('.nl-coal');
        if (coal) {
          tl.from(coal, { y: -90, rotate: -40, opacity: 0, duration: 0.7, ease: 'bounce.out' }, '-=0.1');
        }
        const stamp = entry.querySelector('.nl-stamp');
        if (stamp) {
          tl.fromTo(
            stamp,
            { scale: 2.6, opacity: 0, rotate: -24 },
            { scale: 1, opacity: 0.9, rotate: -8, duration: 0.35, ease: 'power4.in' },
            coal ? '-=0.35' : '-=0.1',
          );
        }
      });

      // forgiven: written lighter, crossed out, stamped
      gsap.utils.toArray<HTMLElement>('.nl-forgiven', el).forEach((entry) => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: entry, start: 'top 88%', once: true },
        });
        tl.fromTo(entry.querySelector('.nl-name'), hidden, { ...write, duration: 0.7 })
          // votes appear once the name is written
          .fromTo(entry.querySelector('.nl-votes'), { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.3 })
          .fromTo(entry.querySelector('.naughty-strike'), { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: 'power2.in' })
          .fromTo(
            entry.querySelector('.nl-stamp'),
            { scale: 2.2, opacity: 0, rotate: 18 },
            { scale: 1, opacity: 0.85, rotate: 6, duration: 0.3, ease: 'power4.in' },
          );
      });

      gsap.fromTo(
        '.nl-sign',
        hidden,
        {
          ...write,
          duration: 1.2,
          scrollTrigger: { trigger: '.nl-sign', start: 'top 90%', once: true },
        },
      );
    },
    { scope: root, dependencies: [items] },
  );

  return (
    <section ref={root} id={Section.DISLIKED} className="relative pb-32">
      <div className="nl-intro mx-auto w-full max-w-[760px] px-5 pb-16 pt-44 text-center sm:px-10 sm:pt-56">
        <span className="block font-navidad text-xs font-semibold uppercase tracking-[0.4em] text-navidad-latte">
          02 · Menos gustados
        </span>
        <p className="mt-4 font-navidad-script text-[26px]/[1.2] text-navidad-beige sm:text-[34px]/[1.15]">
          SapoNuel hizo su lista y la revisó dos veces…
        </p>
        <p className="mx-auto mt-4 max-w-xl font-navidad text-[13.5px]/[1.56] font-medium uppercase tracking-[0.12em] text-navidad-latte sm:text-[16px]/[1.4]">
          {getSectionData(Section.DISLIKED).title}
        </p>
        <p className="mt-4 font-navidad text-sm font-semibold uppercase tracking-[0.35em] text-navidad-latte">
          <span className="text-navidad-cream">{total.toLocaleString('es')}</span> votos
        </p>
      </div>

      <div className="mx-auto w-full max-w-[760px] px-4 sm:px-10">
        <div className="nl-paper naughty-paper px-4 pb-16 pt-10 pl-[66px] sm:pb-20 sm:pl-[104px] sm:pr-10 sm:pt-14">
          <header className="relative mb-6">
            <h2 className="nl-title inline-block pr-4 font-navidad-script text-[52px]/[1.1] text-[#b3121b] sm:text-[84px]/[1.05]">
              The Naughty List
            </h2>
            <svg viewBox="0 0 300 16" preserveAspectRatio="none" className="-mt-1 block h-3 w-[85%] sm:h-4" aria-hidden>
              <path
                className="nl-underline"
                d="M2 10 C 60 4, 120 14, 180 8 S 270 6, 298 9"
                fill="none"
                stroke="#b3121b"
                strokeWidth={3}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
              />
            </svg>
            <p className="nl-subtitle mt-3 font-navidad text-[11px] font-bold uppercase tracking-[0.3em] text-[#2b1d16]/60 sm:text-xs">
              Oficina de SapoNuel · Polo Norte · Navidad {year}
            </p>
          </header>

          {items.length === 0 ? (
            <p className="font-navidad-script text-[28px]/[44px] text-[#2b1d16]/70 sm:text-[34px]/[52px]">
              Este año todos se portaron bien.
            </p>
          ) : (
            <ol className="flex flex-col">
              {naughty.map((item, i) => (
                <NaughtyEntry key={item.id} item={item} coal={i < COAL_COUNT} />
              ))}
            </ol>
          )}

          {forgiven.length > 0 && (
            <>
              <div className="mt-10 flex items-center gap-3 sm:mt-12">
                <span className="font-navidad text-xs font-black uppercase tracking-[0.35em] text-[#2F9E5B]">Perdonados</span>
                <span className="h-px flex-1 bg-[#2b1d16]/25" />
              </div>
              <p className="mt-1 font-navidad-script text-[20px]/[1.3] text-[#2b1d16]/60 sm:text-[24px]/[1.3]">
                Estos no, por ahora…
              </p>
              <ul className="mt-3 flex flex-col">
                {forgiven.map((item) => (
                  <ForgivenEntry key={item.id} item={item} />
                ))}
              </ul>
            </>
          )}

          <div className="mt-12 flex items-end justify-end gap-3">
            <span className="nl-sign inline-block pr-2 font-navidad-script text-[34px]/none text-[#2b1d16] sm:text-[44px]/none">
              — SapoNuel
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function NaughtyEntry({ item, coal }: { item: RankedManga; coal: boolean }) {
  return (
    <li className="nl-entry relative flex min-h-[88px] items-center gap-2 sm:min-h-[104px] sm:gap-4">
      <span className="nl-num absolute -left-[52px] w-10 text-right font-navidad text-[26px] font-black text-[#b3121b] sm:-left-[88px] sm:w-16 sm:text-[34px]">
        {item.position}.
      </span>
      <span
        title={getTeam(item.team).label}
        className="nl-avatar naughty-avatar h-11 w-11 shrink-0 overflow-hidden rounded-full sm:h-14 sm:w-14"
        // team colour ring (red / blue) so the team reads at a glance
        style={{ boxShadow: `0 0 0 3px ${getTeam(item.team).main}` }}
      >
        <MangaAvatar src={item.avatar} alt={item.title} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="nl-name min-w-0 truncate pr-1 font-navidad-script text-[26px]/[1.25] text-[#2b1d16] sm:text-[36px]/[1.2]">
            {item.title}
          </span>
          <span className="nl-leader hidden h-0 flex-1 origin-left border-b-2 border-dotted !border-[#2b1d16]/40 sm:block" />
          <span className="nl-votes shrink-0 font-navidad text-sm font-bold tabular-nums text-[#2b1d16]/70 sm:text-base">
            {item.score} votos
          </span>
        </div>
      </div>
      <div className="flex w-[74px] shrink-0 flex-col items-center gap-1 sm:w-[120px]">
        {coal ? <Coal className="nl-coal h-8 w-10 sm:h-10 sm:w-12" /> : null}
        <span
          className={cn(
            'nl-stamp naughty-stamp text-[10px] sm:text-xs',
            coal ? 'text-[#b3121b]' : 'text-[#6b4a2e]',
          )}
        >
          {coal ? 'Carbón' : 'Sin regalo'}
        </span>
      </div>
    </li>
  );
}

function ForgivenEntry({ item }: { item: RankedManga }) {
  return (
    <li className="nl-forgiven flex min-h-[44px] items-center gap-3 sm:min-h-[52px]">
      <span className="relative min-w-0 truncate">
        <span className="nl-name inline-block pr-1 font-navidad-script text-[22px]/[1.3] text-[#2b1d16]/75 sm:text-[28px]/[1.3]">
          {item.title}
        </span>
        <span className="naughty-strike" />
      </span>
      {/* team colour, so the forgiven list still shows teams without images */}
      <span
        className="nl-votes shrink-0 font-navidad text-sm font-bold tabular-nums sm:text-base"
        style={{ color: getTeam(item.team).key === 'red' ? '#d63a40' : '#2f7fd9' }}
      >
        {item.score ?? 0} votos
      </span>
      <span className="nl-stamp naughty-stamp ml-auto shrink-0 text-[10px] text-[#2F9E5B] sm:text-xs">Perdonado</span>
    </li>
  );
}

/** Flat low-poly lump of coal. */
function Coal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 36" className={className} aria-hidden>
      <polygon points="6,22 14,8 24,12 24,26 10,32" fill="#2b2b2b" />
      <polygon points="14,8 28,4 24,12" fill="#4a4a4a" />
      <polygon points="28,4 40,10 34,16 24,12" fill="#3a3a3a" />
      <polygon points="24,12 34,16 32,30 24,26" fill="#1c1c1c" />
      <polygon points="34,16 40,10 44,22 32,30" fill="#262626" />
      <polygon points="10,32 24,26 32,30 22,34" fill="#141414" />
      <polygon points="17,12 21,11 19,15" fill="#6a6a6a" />
      <polygon points="30,9 34,9 32,12" fill="#5a5a5a" />
    </svg>
  );
}
