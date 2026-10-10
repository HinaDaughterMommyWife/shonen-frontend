'use client';

import { useRef } from 'react';
import { MANGAS } from '@/common/mangas';
import { getSectionData } from '@/common';
import MarkdownPreview from '@/components/MarkdownPreview';
import { Section } from '@/store';
import { gsap, useGSAP } from './gsap';
import SapoPerro from './SapoPerro';
import SectionTitle from './SectionTitle';
import { Holly } from './parts';
import { NavidadComment } from './useNavidadData';

interface CommentsSectionProps {
  comments: NavidadComment[];
  markdown?: string;
}

/**
 * "Cartas a SapoNuel": weekly markdown (pastebin) in a dark card, then community comments
 * as airmail letters (striped envelope border, stamp, postmark) that fly in from alternating sides.
 */
export default function CommentsSection({ comments, markdown = '' }: CommentsSectionProps) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.from('.cm-panel', {
        opacity: 0,
        y: 100,
        scale: 0.96,
        duration: 1.2,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.cm-panel', start: 'top 85%', toggleActions: 'play none none reverse' },
      });

      gsap.utils.toArray<HTMLElement>('.cm-card').forEach((card, i) => {
        const fromLeft = i % 2 === 0;
        const tl = gsap.timeline({
          scrollTrigger: { trigger: card, start: 'top 90%', toggleActions: 'play none none reverse' },
        });
        // the letter slides out and lands slightly tilted, then gets stamped and postmarked
        tl.fromTo(
          card,
          { opacity: 0, x: fromLeft ? -140 : 140, rotate: fromLeft ? -8 : 8, y: 60 },
          { opacity: 1, x: 0, y: 0, rotate: fromLeft ? -1.2 : 1.2, duration: 1.1, ease: 'expo.out' },
        )
          .fromTo(
            card.querySelector('.cm-stamp'),
            { scale: 1.8, opacity: 0, rotate: 20 },
            { scale: 1, opacity: 1, rotate: 4, duration: 0.45, ease: 'back.out(2)' },
            0.45,
          )
          .fromTo(
            card.querySelector('.cm-postmark'),
            { scale: 1.6, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.25, ease: 'power4.in' },
            0.8,
          );
      });
    },
    { scope: root, dependencies: [comments.length, markdown] },
  );

  const sectionInfo = getSectionData(Section.COMMENT);

  return (
    <section ref={root} id={Section.COMMENT} className="relative pb-44">
      <div className="nv-glow-green pointer-events-none absolute inset-x-0 top-0 h-[900px]" />

      <SectionTitle index="03" kicker="El buzón del Polo Norte" title="Cartas a SapoNuel" question={sectionInfo.title} />

      {markdown.trim() ? (
        <div className="mx-auto mt-16 w-full max-w-[1040px] px-5 sm:px-10">
          <div className="cm-panel nv-panel relative p-6 sm:p-10">
            <Holly className="absolute -top-5 left-6 w-16" />
            <MarkdownPreview content={markdown} />
          </div>
        </div>
      ) : null}

      {comments.length > 0 ? (
        <div className="mx-auto mt-32 flex w-full max-w-[1040px] flex-col gap-20 px-5 sm:mt-40 sm:gap-28 sm:px-10">
          {comments.map((comment, i) => (
            <LetterCard key={i} comment={comment} index={i} />
          ))}
        </div>
      ) : (
        !markdown.trim() && (
          <p className="mx-auto max-w-[1200px] px-5 text-center font-navidad-script text-[27px]/[1.11] text-navidad-gold sm:px-10">
            el buzón está vacío esta semana
          </p>
        )
      )}
    </section>
  );
}

function ChapterChip({ id, kind }: { id?: string; kind: 'like' | 'dislike' }) {
  const manga = id ? MANGAS[id] : undefined;
  if (!manga) return null;
  const like = kind === 'like';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-navidad text-[11px] font-bold uppercase tracking-[0.15em]"
      style={{
        color: like ? '#1f7a45' : '#b3121b',
        background: like ? 'rgba(47,158,91,0.12)' : 'rgba(229,9,20,0.08)',
        boxShadow: `inset 0 0 0 1px ${like ? 'rgba(47,158,91,0.45)' : 'rgba(179,18,27,0.35)'}`,
      }}
    >
      {like ? '🎁' : '🪨'} {manga.title}
    </span>
  );
}

function LetterCard({ comment, index }: { comment: NavidadComment; index: number }) {
  const alignRight = index % 2 === 1;
  const number = String(index + 1).padStart(2, '0');
  return (
    <article className={`cm-card relative w-full sm:w-[88%] ${alignRight ? 'sm:self-end' : 'sm:self-start'}`}>
      <div className="letter">
        <div className="letter-paper p-5 pt-6 sm:p-9 sm:pt-10">
          {/* stamp + postmark */}
          <div className="pointer-events-none absolute right-4 top-4 flex items-start sm:right-6 sm:top-6">
            <div className="cm-postmark letter-postmark -mr-6 mt-6 flex h-16 w-16 flex-col items-center justify-center text-center font-navidad text-[8px] font-bold uppercase leading-tight tracking-[0.15em] sm:h-20 sm:w-20 sm:text-[9px]">
              <span>Polo</span>
              <span>Norte</span>
              <span className="mt-0.5 text-[10px] sm:text-[11px]">#{number}</span>
            </div>
            <div className="cm-stamp letter-stamp">
              <div className="flex h-14 w-12 items-center justify-center bg-[#2F9E5B] p-1 sm:h-[72px] sm:w-[60px]">
                <SapoPerro className="w-full" />
              </div>
            </div>
          </div>

          <p className="pr-28 font-navidad-script text-[26px]/[1.2] text-[#b3121b] sm:pr-36 sm:text-[34px]/[1.2]">
            Querido SapoNuel:
          </p>
          {(comment.favorite || comment.leastFavorite) && (
            <div className="mt-3 flex flex-wrap gap-2 pr-24 sm:pr-32">
              <ChapterChip id={comment.favorite} kind="like" />
              <ChapterChip id={comment.leastFavorite} kind="dislike" />
            </div>
          )}

          <div className="cm-body mt-5 text-[13.5px]/[1.56] sm:mt-6 sm:text-[18px]/[1.33]">
            <MarkdownPreview content={comment.text} />
          </div>

          <div className="mt-6 flex items-end justify-between gap-4">
            <Holly className="w-12 opacity-90" />
            <span className="font-navidad-script text-[22px]/none text-[#2b1d16]/80 sm:text-[28px]/none">
              — Carta #{number}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
