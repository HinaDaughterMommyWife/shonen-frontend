import { cn } from '@/lib/utils';
import { LIGHT_COLORS } from './theme';

interface StringLightsProps {
  count?: number;
  className?: string;
}

const HOOK_EVERY = 4;
const SAG_PX = 8;

/** Vertical drop of the wire at a 0..1 position (it sags between hooks). */
function sag(t: number, count: number) {
  return 2 + Math.abs(Math.sin(t * (count / HOOK_EVERY) * Math.PI)) * SAG_PX;
}

/**
 * Row of twinkling bulbs hanging from a sagging wire.
 * The wire is a stretched SVG; bulbs are HTML so they keep their shape at any width.
 */
export default function StringLights({ count = 28, className }: StringLightsProps) {
  const wire = Array.from({ length: count * 4 + 1 }, (_, i) => {
    const t = i / (count * 4);
    return `${i === 0 ? 'M' : 'L'}${(t * 100).toFixed(2)},${sag(t, count).toFixed(2)}`;
  }).join(' ');

  return (
    <div className={cn('pointer-events-none relative h-6 w-full', className)} aria-hidden>
      <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d={wire} fill="none" stroke="#45302A" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const color = LIGHT_COLORS[i % LIGHT_COLORS.length];
        return (
          <span
            key={i}
            className="absolute flex -translate-x-1/2 flex-col items-center"
            style={{ left: `${t * 100}%`, top: sag(t, count) }}
          >
            <span className="h-1 w-1.5 bg-navidad-line" />
            <span
              className="nv-bulb block h-2.5 w-1.5 rounded-b-full rounded-t-[40%]"
              style={{ background: color, ['--bulb' as string]: color, animationDelay: `${(i % 7) * 0.33}s` }}
            />
          </span>
        );
      })}
    </div>
  );
}
