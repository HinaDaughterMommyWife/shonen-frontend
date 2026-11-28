import { cn } from '@/lib/utils';
import { FROG_POLYGONS, FROG_VIEWBOX } from './frogPolys';

interface FrogLogoProps {
  className?: string;
}

/** SapoPerro: angular frog with a bushy mop and pink-orange shutter shades, solid-colour SVG polygons. */
export default function FrogLogo({ className }: FrogLogoProps) {
  return (
    <svg viewBox={FROG_VIEWBOX} className={cn('block h-auto w-full', className)} role="img" aria-label="SapoPerro">
      {FROG_POLYGONS.map(([fill, points], i) => (
        <polygon key={i} points={points} fill={fill} />
      ))}
    </svg>
  );
}
