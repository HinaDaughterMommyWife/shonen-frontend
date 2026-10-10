import { cn } from '@/lib/utils';
import { getTeam } from './theme';

/** Position change vs last week. Lower position number = better. */
export function DeltaBadge({
  position,
  previous,
  className,
}: {
  position: number;
  previous?: number;
  className?: string;
}) {
  const change = (previous ?? position) - position;
  const sign = Math.sign(change);
  const label = sign > 0 ? `▲ ${change}` : sign < 0 ? `▼ ${Math.abs(change)}` : '=';
  const title =
    previous === undefined
      ? 'Sin datos de la semana pasada'
      : sign > 0
        ? `Subió ${change} puesto(s)`
        : sign < 0
          ? `Bajó ${Math.abs(change)} puesto(s)`
          : 'Mismo puesto';

  return (
    <span
      title={title}
      className={cn(
        'inline-flex min-w-[46px] items-center justify-center rounded-full px-2.5 py-1 font-navidad text-xs font-bold tabular-nums tracking-wider',
        sign > 0 && 'bg-[#2F9E5B]/20 text-[#5fd68f]',
        sign < 0 && 'bg-[#E50914]/20 text-[#F4A99A]',
        sign === 0 && 'bg-[#F2B544]/15 text-[#F2B544]',
        className,
      )}
    >
      {label}
    </span>
  );
}

/** Manga cover/avatar. Remote images, so a plain img keeps config untouched. */
export function MangaAvatar({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      draggable={false}
      className={cn('h-full w-full select-none object-cover', className)}
    />
  );
}

export function TeamChip({ team }: { team: string }) {
  const theme = getTeam(team);
  return (
    <span
      className="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 font-navidad text-[11px] font-bold uppercase tracking-[0.25em]"
      style={{ color: theme.light, background: `${theme.main}22`, boxShadow: `inset 0 0 0 1px ${theme.main}66` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: theme.main, boxShadow: `0 0 8px ${theme.main}` }} />
      {theme.label}
    </span>
  );
}

/** Small holly sprig (two leaves + berries), flat low-poly. */
export function Holly({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={cn('block', className)} aria-hidden>
      <polygon points="4,22 18,8 30,14 32,24 16,30" fill="#2F9E5B" />
      <polygon points="4,22 32,24 16,30" fill="#237a45" />
      <polygon points="60,22 46,8 34,14 32,24 48,30" fill="#2F9E5B" />
      <polygon points="60,22 32,24 48,30" fill="#237a45" />
      <polygon points="27,22 32,17 37,22 32,27" fill="#E50914" />
      <polygon points="33,28 38,23 43,28 38,33" fill="#c40812" />
      <polygon points="21,28 26,23 31,28 26,33" fill="#ff2a33" />
    </svg>
  );
}

export function EmptyState({ text = 'sin datos todavía' }: { text?: string }) {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-32 text-center sm:px-10">
      <p className="font-navidad-script text-[27px]/[1.11] text-navidad-gold">{text}</p>
      <p className="mt-3 font-navidad text-sm uppercase tracking-[0.3em] text-navidad-latte">
        Los resultados aparecen cuando cierre la encuesta
      </p>
    </div>
  );
}
