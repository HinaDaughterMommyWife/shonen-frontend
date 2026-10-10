'use client';

import { ComponentType, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { gsap, useGSAP } from './gsap';
import { DeltaBadge, MangaAvatar, TeamChip } from './parts';
import { getTeam } from './theme';
import { BG_SCENES, BgState, CamRig, SHOTS, ShotName } from './treeShots';
import type { TreeScene } from './treeScene';
import { isLowPower } from './perf';
import { RankedManga } from './useNavidadData';

interface TreeTourProps {
  /** Top 3 (or fewer). */
  items: RankedManga[];
}

type Place = 'left' | 'right' | 'center';

const STEPS: Array<{ shot: ShotName; place: Place; eyebrow: string; script: string; Icon: ComponentType }> = [
  { shot: 'star', place: 'left', eyebrow: 'Top 1 · La estrella', script: 'brilla en la cima', Icon: StarIcon },
  { shot: 'body', place: 'right', eyebrow: 'Top 2 · Decoraciones', script: 'adorna el árbol', Icon: BaubleIcon },
  { shot: 'gifts', place: 'center', eyebrow: 'Top 3 · Regalos', script: 'el regalo bajo el árbol', Icon: GiftIcon },
];

/**
 * Pinned 3D tour of the Christmas tree. Scroll scrubs one timeline that moves the camera
 * star -> ornaments -> gifts, tweens the background and shows one Christmas card per top manga.
 */
export default function TreeTour({ items }: TreeTourProps) {
  const stage = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<TreeScene | null>(null);
  // plain objects GSAP tweens; the 3D scene reads them on every frame
  const cam = useRef<CamRig>({ ...SHOTS.star });
  const bg = useRef<BgState>({ ...BG_SCENES.star });

  const steps = STEPS.slice(0, items.length);

  // 3D scene: loaded lazily, renders only while the stage is on screen
  useEffect(() => {
    const canvas = canvasRef.current;
    const el = stage.current;
    if (!canvas || !el) return;

    // No GPU: WebGL would run on the CPU (SwiftShader). Use the flat SVG tree instead.
    if (isLowPower()) {
      el.dataset.lite = 'true';
      return;
    }

    let scene: TreeScene | null = null;
    let cancelled = false;
    let visible = false;

    const resize = () => scene?.setSize(el.clientWidth, el.clientHeight);
    const resizeObserver = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scene?.setRunning(visible);
    });

    import('./treeScene').then(({ createTreeScene }) => {
      if (cancelled) return;
      scene = createTreeScene(canvas, cam.current, bg.current);
      sceneRef.current = scene;
      resize();
      scene.setRunning(visible);
      resizeObserver.observe(el);
    });
    visibility.observe(el);

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      visibility.disconnect();
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useGSAP(
    () => {
      const el = stage.current;
      if (!el || steps.length === 0) return;

      const cards = gsap.utils.toArray<HTMLElement>('.tt-card', el);
      const mm = gsap.matchMedia();

      mm.add(
        { desktop: '(min-width: 721px)', mobile: '(max-width: 720px)' },
        (ctx) => {
          const { desktop } = ctx.conditions as { desktop: boolean };
          // desktop: vertically centred beside the subject; mobile: CSS pins cards to the bottom
          gsap.set(cards, { yPercent: desktop ? -50 : 0, y: 30, autoAlpha: 0 });
          // centred card: centred on both axes (xPercent here, yPercent above)
          if (desktop) gsap.set('.tt-card--center', { xPercent: -50 });
          const lite = isLowPower();
          if (lite) gsap.set('.tt-flat-tree', { xPercent: FLAT_X[steps[0].place] });

          Object.assign(cam.current, SHOTS.star);
          Object.assign(bg.current, BG_SCENES.star);

          const cardIn = { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' };
          const cardOut = { autoAlpha: 0, y: -30, duration: 0.6, ease: 'power2.in' };
          const move = { duration: 3, ease: 'power1.inOut' };

          // units are arbitrary: they set how much scroll each step takes
          const tl = gsap.timeline({
            onUpdate: () => sceneRef.current?.apply(),
            scrollTrigger: {
              trigger: el,
              start: 'top top',
              end: `+=${steps.length * 220 + 80}%`,
              pin: true,
              scrub: 1,
            },
          });

          const scene = lite ? '.tt-flat' : '.tt-canvas';
          tl.fromTo(scene, { opacity: 0 }, { opacity: 1, duration: 1, ease: 'none' });

          steps.forEach((step, i) => {
            const card = cards[i];
            if (i > 0 && lite) {
              // flat tree slides to the side opposite the card
              tl.to('.tt-flat-tree', { xPercent: FLAT_X[step.place], ...move });
            } else if (i > 0) {
              tl.to(cam.current, { ...SHOTS[step.shot], ...move })
                .to(bg.current, { ...BG_SCENES[step.shot], ...move }, '<');
              // gifts: hold a beat to see them alone before the card covers the front
              if (step.shot === 'gifts') tl.to({}, { duration: 1 });
            }
            tl.to(card, cardIn)
              .from(card.querySelectorAll('.tt-reveal'), { autoAlpha: 0, y: 16, stagger: 0.12, duration: 0.5 }, '<0.2')
              .to({}, { duration: 1.5 }); // hold: read the card
            if (i < steps.length - 1) tl.to(card, cardOut);
          });

          // fade out together into the page background
          tl.to([scene, cards[steps.length - 1]], { opacity: 0, duration: 1, ease: 'none' });

          return () => {
            Object.assign(cam.current, SHOTS.star);
            Object.assign(bg.current, BG_SCENES.star);
          };
        },
        el,
      );
    },
    { scope: stage, dependencies: [items] },
  );

  return (
    <div ref={stage} className="relative h-[100svh] w-full overflow-hidden bg-navidad-choco-deep">
      <canvas ref={canvasRef} className="tt-canvas absolute inset-0 block h-full w-full opacity-0" />
      <FlatTree />

      {items.slice(0, 3).map((item, i) => (
        <XmasCard key={item.id} item={item} step={STEPS[i]} />
      ))}

      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-navidad-choco to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-navidad-choco to-transparent" />
    </div>
  );
}

function XmasCard({ item, step }: { item: RankedManga; step: (typeof STEPS)[number] }) {
  const team = getTeam(item.team);
  const { Icon } = step;
  return (
    <article
      className={cn(
        'tt-card invisible absolute z-10 opacity-0',
        // mobile: full width at the bottom
        'inset-x-4 bottom-6',
        // desktop
        // desktop: right next to the tree, which the camera shift puts just past the centre
        'min-[721px]:bottom-auto min-[721px]:top-1/2 min-[721px]:w-[min(720px,46vw)]',
        step.place === 'left' && 'min-[721px]:left-auto min-[721px]:right-[calc(50%+2vw)]',
        step.place === 'right' && 'min-[721px]:left-[calc(50%+3vw)] min-[721px]:right-auto',
        step.place === 'center' &&
          'tt-card--center min-[721px]:left-1/2 min-[721px]:right-auto',
      )}
    >
      <div className="xmas-card">
        <div className="xmas-card-inner p-4 sm:p-8">
          <div className="tt-reveal relative flex items-center gap-3">
            <span className="h-9 w-9 shrink-0 sm:h-12 sm:w-12">
              <Icon />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="font-navidad text-xs font-bold uppercase tracking-[0.3em] text-navidad-gold sm:text-sm">
                {step.eyebrow}
              </span>
              <span className="font-navidad-script text-[20px]/[1.2] text-navidad-beige sm:text-[24px]/[1.2]">{step.script}</span>
            </div>
          </div>

          <div className="relative mt-4 flex items-center gap-4 sm:mt-6 sm:gap-7">
            <div className="tt-reveal relative h-28 w-24 shrink-0 overflow-hidden rounded-lg shadow-[0_0_0_2px_#F2B544,0_10px_30px_rgba(0,0,0,0.5)] sm:h-48 sm:w-36">
              <MangaAvatar src={item.avatar} alt={item.title} />
              <span className="absolute bottom-1 left-1.5 font-navidad text-2xl font-black text-navidad-cream [text-shadow:0_2px_6px_rgba(0,0,0,0.8)] sm:text-4xl">
                #{item.position}
              </span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:gap-3">
              <h3 className="tt-reveal break-words font-navidad text-[20px]/[1.1] font-black uppercase tracking-tight text-navidad-cream sm:text-[32px]/[1.05]">
                {item.title}
              </h3>
              <div className="tt-reveal">
                <TeamChip team={item.team} />
              </div>
              <div className="tt-reveal flex items-baseline gap-2">
                <span className="font-navidad text-[28px]/none font-black tabular-nums sm:text-[42px]/none" style={{ color: team.main }}>
                  {item.score}
                </span>
                <span className="font-navidad text-xs font-semibold uppercase tracking-[0.3em] text-navidad-latte sm:text-sm">votos</span>
              </div>
              <div className="tt-reveal flex flex-wrap items-center gap-2">
                <DeltaBadge position={item.position} previous={item.previous} />
                <span className="font-navidad text-[10px] uppercase tracking-[0.25em] text-navidad-latte">vs semana pasada</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Fallback tree position per card side (xPercent of the tree box). */
const FLAT_X: Record<Place, number> = { left: 40, right: -40, center: 0 };

/**
 * Static low-poly tree for machines without a GPU. Plain SVG over a CSS glow,
 * only translated by the timeline, so the CPU repaints a small area.
 */
function FlatTree() {
  return (
    <div className="tt-flat pointer-events-none absolute inset-0 hidden opacity-0 [[data-lite=true]_&]:block">
      <div className="absolute inset-0 bg-[radial-gradient(45%_55%_at_50%_55%,rgba(242,181,68,0.18),transparent_70%)]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <svg viewBox="0 0 200 260" className="tt-flat-tree h-[78svh] w-auto">
          <polygon points="100,8 106,22 121,22 109,31 114,45 100,36 86,45 91,31 79,22 94,22" fill="#F2B544" />
          <polygon points="100,40 140,100 60,100" fill="#2F9E5B" />
          <polygon points="100,40 100,100 60,100" fill="#237a45" />
          <polygon points="100,80 155,160 45,160" fill="#2F9E5B" />
          <polygon points="100,80 100,160 45,160" fill="#237a45" />
          <polygon points="100,130 170,225 30,225" fill="#2F9E5B" />
          <polygon points="100,130 100,225 30,225" fill="#1d5e38" />
          <polygon points="90,225 110,225 110,248 90,248" fill="#7a5037" />
          <circle cx="84" cy="92" r="5" fill="#E50914" />
          <circle cx="118" cy="140" r="5" fill="#5AA9FF" />
          <circle cx="76" cy="150" r="5" fill="#F2B544" />
          <circle cx="128" cy="205" r="6" fill="#E50914" />
          <circle cx="70" cy="210" r="6" fill="#FFF4E0" />
          <polygon points="40,230 66,230 66,256 40,256" fill="#E50914" />
          <polygon points="51,230 55,230 55,256 51,256" fill="#F2B544" />
          <polygon points="134,236 162,236 162,256 134,256" fill="#2F9E5B" />
          <polygon points="146,236 150,236 150,256 146,256" fill="#E50914" />
        </svg>
      </div>
    </div>
  );
}

/* Flat low-poly ornaments for the card headers */

function StarIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden>
      <polygon points="20,2 25,15 20,20" fill="#ffd27a" />
      <polygon points="20,2 15,15 20,20" fill="#F2B544" />
      <polygon points="25,15 38,15 20,20" fill="#F2B544" />
      <polygon points="38,15 27,24 20,20" fill="#d9952c" />
      <polygon points="27,24 31,37 20,20" fill="#F2B544" />
      <polygon points="31,37 20,29 20,20" fill="#b9802a" />
      <polygon points="20,29 9,37 20,20" fill="#d9952c" />
      <polygon points="9,37 13,24 20,20" fill="#F2B544" />
      <polygon points="13,24 2,15 20,20" fill="#ffd27a" />
      <polygon points="2,15 15,15 20,20" fill="#ffe3a3" />
    </svg>
  );
}

function BaubleIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden>
      <polygon points="16,2 24,2 24,8 16,8" fill="#F2B544" />
      <polygon points="20,8 32,13 20,22" fill="#ff2a33" />
      <polygon points="20,8 8,13 20,22" fill="#ff5a5f" />
      <polygon points="8,13 4,24 20,22" fill="#E50914" />
      <polygon points="32,13 36,24 20,22" fill="#c40812" />
      <polygon points="4,24 10,34 20,22" fill="#c40812" />
      <polygon points="36,24 30,34 20,22" fill="#a50d16" />
      <polygon points="10,34 20,38 20,22" fill="#a50d16" />
      <polygon points="30,34 20,38 20,22" fill="#8f1a1f" />
      <polygon points="12,15 16,13 14,19" fill="#fff4e0" opacity="0.7" />
    </svg>
  );
}

function GiftIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden>
      <polygon points="4,16 36,16 36,22 4,22" fill="#2F9E5B" />
      <polygon points="6,22 34,22 34,38 6,38" fill="#237a45" />
      <polygon points="6,22 20,22 20,38 6,38" fill="#2F9E5B" />
      <polygon points="17,16 23,16 23,38 17,38" fill="#E50914" />
      <polygon points="20,16 10,6 8,12" fill="#ff2a33" />
      <polygon points="20,16 30,6 32,12" fill="#c40812" />
      <polygon points="20,16 8,12 12,16" fill="#a50d16" />
      <polygon points="20,16 32,12 28,16" fill="#8f1a1f" />
    </svg>
  );
}
