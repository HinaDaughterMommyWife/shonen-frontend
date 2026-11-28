'use client';

import { useRef } from 'react';
import { MANGAS } from '@/common/mangas';
import { getSectionData } from '@/common';
import MarkdownPreview from '@/components/MarkdownPreview';
import { Section } from '@/store';
import { gsap, useGSAP } from './gsap';
import SectionTitle from './SectionTitle';
import { getTeam } from './theme';
import { ViceComment } from './useViceData';

interface CommentsSectionProps {
  comments: ViceComment[];
  markdown?: string;
}

/**
 * Weekly markdown (pastebin) in a glass panel, then community comments
 * as tilted postcards that fly in from alternating sides.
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
        gsap.fromTo(
          card,
          { opacity: 0, x: fromLeft ? -140 : 140, rotate: fromLeft ? -9 : 9, y: 60 },
          {
            opacity: 1,
            x: 0,
            y: 0,
            rotate: fromLeft ? -1.5 : 1.5,
            duration: 1.2,
            ease: 'expo.out',
            scrollTrigger: { trigger: card, start: 'top 90%', toggleActions: 'play none none reverse' },
          },
        );
        gsap.from(card.querySelector('.cm-quote'), {
          scale: 0,
          rotate: -25,
          duration: 0.8,
          delay: 0.35,
          ease: 'back.out(2.5)',
          scrollTrigger: { trigger: card, start: 'top 90%', toggleActions: 'play none none reverse' },
        });
      });
    },
    { scope: root, dependencies: [comments.length, markdown] },
  );

  const sectionInfo = getSectionData(Section.COMMENT);


  return (
    <section ref={root} id={Section.COMMENT} data-vice-section className="relative pb-44">
      <div className="vice-glow-purple pointer-events-none absolute inset-x-0 top-0 h-[900px]" />

      <SectionTitle index="03" kicker="La voz de la comunidad" title="Comentarios" question={sectionInfo.title} />
<br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br />
      {markdown.trim() ? (
        <div className="mx-auto w-full max-w-[1040px] px-5 sm:px-10">
          <div className="cm-panel vice-gradient-frame">
            <div className="vice-glass p-6 sm:p-10">
              <MarkdownPreview content={markdown} />
            </div>
          </div>
        </div>
          ) : null}

          <br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br /><br />

      {comments.length > 0 ? (
        <div className="mx-auto mt-40 flex w-full max-w-[1040px] flex-col gap-24 px-5 sm:gap-32 sm:px-10">
          {comments.map((comment, i) => (
            <CommentCard key={i} comment={comment} index={i} />
          ))}
        </div>
      ) : (
        !markdown.trim() && (
          <p className="mx-auto max-w-[1200px] px-5 text-center font-vice-script text-[27px]/[1.11] text-vice-pink sm:px-10">
            sin comentarios esta semana
          </p>
        )
      )}
    </section>
  );
}

function ChapterChip({ id, kind }: { id?: string; kind: 'like' | 'dislike' }) {
  const manga = id ? MANGAS[id] : undefined;
  if (!manga) return null;
  const team = getTeam(manga.team);
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-vice text-[11px] font-bold uppercase tracking-[0.2em]"
      style={{ color: team.light, background: `${team.main}1f`, boxShadow: `inset 0 0 0 1px ${team.main}55` }}
    >
      {kind === 'like' ? '▲' : '▼'} {manga.title}
    </span>
  );
}

function CommentCard({ comment, index }: { comment: ViceComment; index: number }) {
  const alignRight = index % 2 === 1;
  return (
    <article className={`cm-card relative w-full sm:w-[85%] ${alignRight ? 'sm:self-end' : 'sm:self-start'}`}>
      <span
        aria-hidden
        className={`cm-quote vice-gradient-text pointer-events-none absolute -top-6 z-10 select-none font-vice text-[67.5px] font-black leading-[0.8] drop-shadow-[0_4px_18px_rgba(255,79,163,0.45)] sm:-top-8 sm:text-[90px] ${
          alignRight ? 'right-6' : 'left-6'
        }`}
      >
        “
      </span>
      <div className="vice-gradient-frame">
        <div className="vice-glass relative p-6 sm:p-9">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <span className="font-vice text-xs font-semibold uppercase tracking-[0.4em] text-white/40">
              Comentario #{String(index + 1).padStart(2, '0')}
            </span>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <ChapterChip id={comment.favorite} kind="like" />
              <ChapterChip id={comment.leastFavorite} kind="dislike" />
            </div>
          </div>
          <div className="cm-body text-[13.5px]/[1.56] sm:text-[18px]/[1.33]">
            <MarkdownPreview content={comment.text} />
                  </div>

        </div>
          </div>

    </article>
  );
}
