'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { Sfx } from './audio';
import { HeliGunner as Engine, WEAPONS, type HudState } from './engine';

type HeliGunnerProps = {
  // Elements inside this root (plus the page header and navigation) can be destroyed.
  rootRef: RefObject<HTMLElement | null>;
  // Clicking this element blows it up and summons the helicopter.
  triggerRef: RefObject<HTMLElement | null>;
};

const EXTRA_ROOT_IDS = ['main-header', 'main-navigation'];

const INITIAL_HUD: HudState = {
  state: 'idle',
  weapon: 0,
  ammo: WEAPONS[0].mag,
  mag: WEAPONS[0].mag,
  reloading: false,
};

const SLOT_GAP = 150;

export default function HeliGunner({ rootRef, triggerRef }: HeliGunnerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Build the engine and preload sprites/sounds as soon as the section opens.
  useEffect(() => {
    if (!mounted || !canvasRef.current || !rootRef.current) return;
    const roots = [
      rootRef.current,
      ...EXTRA_ROOT_IDS.map((id) => document.getElementById(id)).filter(
        (el): el is HTMLElement => !!el,
      ),
    ];
    const engine = new Engine(canvasRef.current, roots, new Sfx(), {
      onHud: setHud,
      onExitRequest: () => engine.dismiss(),
    });
    engineRef.current = engine;
    void engine.preload();
    const trigger = triggerRef.current;
    const onTrigger = () => trigger && engine.summonFrom(trigger);
    trigger?.addEventListener('click', onTrigger);
    return () => {
      trigger?.removeEventListener('click', onTrigger);
      engine.dispose();
      engineRef.current = null;
    };
  }, [mounted, rootRef, triggerRef]);

  if (!mounted) return null;

  const active = hud.state !== 'idle' && hud.state !== 'arming';
  const count = WEAPONS.length;

  return createPortal(
    <>
      <style>{`html.heli-active, html.heli-active * { cursor: crosshair !important; user-select: none !important; } html.heli-active iframe { pointer-events: none !important; }`}</style>
      <canvas
        ref={canvasRef}
        data-heli-canvas
        className="pointer-events-none fixed inset-0 z-[60] h-screen w-screen"
        style={{ display: 'none', imageRendering: 'pixelated' }}
      />

      {active && (
        <div
          data-heli-ui
          className="fixed bottom-6 left-1/2 z-[70] h-[100px] w-[460px] -translate-x-1/2 max-md:hidden"
        >
          {WEAPONS.map((w, i) => {
            // -1 left, 0 center, 1 right (wraps around).
            const off = ((i - hud.weapon + count + 1) % count) - 1;
            const main = off === 0;
            return (
              <button
                key={w.name}
                type="button"
                onClick={() => engineRef.current?.selectWeapon(i)}
                className={cn(
                  'absolute left-1/2 top-0 flex h-[90px] w-[140px] items-center justify-center border-2 bg-black/75 transition-all duration-300 ease-out',
                  main ? 'z-20 border-yellow-300' : 'z-10 border-white/40 hover:opacity-80',
                )}
                style={{
                  transform: `translateX(calc(-50% + ${off * SLOT_GAP}px)) scale(${main ? 1 : 0.65})`,
                  opacity: main ? 1 : 0.45,
                }}
              >
                <img
                  src={w.src}
                  alt={w.name}
                  className={cn(
                    'max-h-[60px] -scale-x-100 object-contain transition-transform duration-200',
                    main && hud.reloading && 'animate-pulse',
                  )}
                  style={{
                    imageRendering: 'pixelated',
                    width: w.src.includes('Glock') ? 64 : 116,
                    rotate: main && hud.reloading ? '25deg' : '0deg',
                  }}
                />
                <span className="absolute bottom-1 right-2 font-mono text-sm font-bold text-white">
                  {i + 1}
                </span>
              </button>
            );
          })}
        </div>
      )}

    </>,
    document.body,
  );
}
