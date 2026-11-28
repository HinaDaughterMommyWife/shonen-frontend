import { cn } from '@/lib/utils';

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
        'inline-flex min-w-[46px] items-center justify-center rounded-full px-2.5 py-1 font-vice text-xs font-bold tabular-nums tracking-wider',
        sign > 0 && 'bg-[#5effc8]/15 text-[#5effc8]',
        sign < 0 && 'bg-[#ff5c8a]/15 text-[#ff5c8a]',
        sign === 0 && 'bg-[#ffd36a]/15 text-[#ffd36a]',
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
