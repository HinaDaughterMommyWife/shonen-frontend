'use client';

import { useId, useRef } from 'react';
import { gsap, useGSAP } from './gsap';
import { VICE } from './theme';

interface ViceLogoProps {
  className?: string;
  /** Base fill of the mark. */
  baseColor?: string;
  /** Seconds a band takes to cross the mark. */
  sweepDuration?: number;
  /** Pause between sweeps. */
  sweepDelay?: number;
  /** Draw the rounded square frame (Rockstar style). */
  frame?: boolean;
}

/** Thin vice colored bands that sweep across the mark. Kept narrow on purpose. */
const BANDS = [
  { color: VICE.pink, width: 7, offset: 0 },
  { color: VICE.orange, width: 4, offset: 12 },
  { color: VICE.cyan, width: 5, offset: 22 },
  { color: VICE.purple, width: 3, offset: 31 },
];

const D_PATH =
  'M26 30 H58 C78 30 92 44 92 61 C92 78 78 92 58 92 H26 Z M42 45 V77 H56 C68 77 75 70 75 61 C75 52 68 45 56 45 Z';

const STAR_PATH =
  'M86 13 L91.17 26.88 L105.97 27.51 L94.37 36.72 L98.34 50.99 L86 42.8 L73.66 50.99 L77.63 36.72 L66.03 27.51 L80.83 26.88 Z';

/**
 * "D + star" mark inspired by the Rockstar logo. Vice colors pass over it.
 */
export default function ViceLogo({
  className,
  baseColor = VICE.ink,
  sweepDuration = 1.4,
  sweepDelay = 0.6,
  frame = true,
}: ViceLogoProps) {
  const uid = useId().replace(/:/g, '');
  const maskId = `vice-mask-${uid}`;
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const bands = gsap.utils.toArray<SVGGElement>('.vice-band');
      gsap.set(bands, { x: -70 });
      gsap.to(bands, {
        x: 170,
        duration: sweepDuration,
        ease: 'power2.inOut',
        stagger: 0.08,
        repeat: -1,
        repeatDelay: sweepDelay,
      });
    },
    { scope: root, dependencies: [sweepDuration, sweepDelay] },
  );

  return (
    <svg ref={root} viewBox="0 0 120 120" className={className} aria-label="Shonen Semanal" role="img">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <rect width="120" height="120" fill="black" />
          {frame && (
            <rect x="6" y="6" width="108" height="108" rx="24" fill="none" stroke="white" strokeWidth="4" />
          )}
          <path d={D_PATH} fill="white" fillRule="evenodd" />
          {/* black stroke cuts a gap between the star and the D, like the Rockstar mark */}
          <path
            d={STAR_PATH}
            fill="white"
            stroke="black"
            strokeWidth="6"
            strokeLinejoin="round"
            paintOrder="stroke"
          />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <rect width="120" height="120" fill={baseColor} />
        {BANDS.map((band, i) => (
          <g key={i} className="vice-band">
            <rect
              x={-band.offset}
              y="-20"
              width={band.width}
              height="160"
              fill={band.color}
              transform="skewX(-18)"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
