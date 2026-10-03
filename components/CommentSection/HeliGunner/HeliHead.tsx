'use client';

import { forwardRef, useEffect, useState } from 'react';
import { HEAD_SRC, pixelHead } from './engine';

const SIZE = 80;
// Twice the in-game resolution: at this size the in-game pixels look too chunky.
const PIXELS = 36;

// The gunner's pixelated head, same sprite as in game. Clicking it summons the helicopter.
const HeliHead = forwardRef<HTMLImageElement>(function HeliHead(_props, ref) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setSrc(pixelHead(img, PIXELS).toDataURL());
    img.src = HEAD_SRC;
  }, []);

  return (
    <img
      ref={ref}
      src={src ?? undefined}
      alt="Invocar"
      title="Invocar"
      width={SIZE}
      height={SIZE}
      draggable={false}
      className={`mx-auto cursor-pointer select-none transition-transform hover:scale-110 max-md:hidden ${src ? '' : 'invisible'}`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
});

export default HeliHead;
