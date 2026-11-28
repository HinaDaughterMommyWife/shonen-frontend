// HeliGunner: a stick figure hanging from a helicopter that shoots the page apart.
// Plain Canvas 2D drawn at low resolution (PX screen px per canvas px) and upscaled with
// `image-rendering: pixelated`, so it is cheap on CPU-only machines and looks 8-bit.
// World coordinates are document CSS px; everything is converted to canvas px on draw.

import type { Sfx, SfxName } from './audio';

const PX = 2;
const STEP = 1 / 60;
const GRAVITY = 1500;
const MAX_PARTICLES = 1500;
const ROPE_N = 12;
const BODY_LEN = 48; // hand -> hips
const ARM_UP = 28; // hand -> shoulder, along the body axis
// The body hangs beside the rope, not under it, so the raised arm and the grip read clearly.
const SHOULDER_OUT = 20;
const HIPS_OUT = 6;
const GUN_ARM = 24; // shoulder -> gun grip
const HEAD_R = 12;
export const HEAD_SRC = '/sapoweon.webp';
const HEAD_PX = 18; // head sprite size in canvas px
const LEG = 22; // thigh and shin
const HELI_SCALE = 2; // canvas px per sprite px
const HELI_SRC = '/helicopter.png';
const HELI_SIZE = { w: 45, h: 18 };
const HELI_HOOK = { x: 29, y: 17 };
const ENTER_TIME = 1.5;
const LEAVE_TIME = 0.9;
const ARM_DELAY = 1.4; // trigger explosion -> helicopter entrance
const HELI_HP = 60;
// Damage stage by remaining hp fraction: 0 = pristine, 1-4 = increasingly wrecked, then it blows up.
const HELI_STAGE_AT = [0.8, 0.6, 0.4, 0.2];
const HELI_TINT = ['', 'rgba(30,20,12,0.22)', 'rgba(30,20,12,0.4)', 'rgba(20,12,8,0.55)', 'rgba(12,8,6,0.7)'];
const CRASH_MIN = 1.2; // seconds of falling before the crash counts as a retreat
const CRASH_MAX = 3.2;

type WeaponDef = {
  name: string;
  src: string;
  mag: number;
  delay: number;
  auto: boolean;
  reload: number;
  perShell?: boolean;
  pellets: number;
  spread: number;
  recoil: number;
  shake: number;
  hole: number;
  // Damage dealt to the helicopter per bullet/pellet that hits it.
  dmg: number;
  // Grip anchor: how far down the torso from the shoulder, and arm length from there.
  hold: number;
  reach: number;
  sound: SfxName;
  // Sprite coords after flipping the source art to face right.
  pivot: [number, number];
  muzzle: [number, number];
  shellColor: string;
};

export const WEAPONS: WeaponDef[] = [
  {
    name: 'Glock',
    src: '/Glock.png',
    mag: 20,
    delay: 0.13,
    auto: false,
    reload: 0.45,
    pellets: 1,
    spread: 0.015,
    recoil: 70,
    shake: 2,
    hole: 14,
    dmg: 2.5,
    hold: 0,
    reach: GUN_ARM,
    sound: 'glock',
    pivot: [3, 9],
    muzzle: [19, 1.5],
    shellColor: '#e8c547',
  },
  {
    name: 'SPAS-12',
    src: '/SPAS-12.png',
    mag: 12,
    delay: 0.8,
    auto: false,
    reload: 0.15,
    perShell: true,
    pellets: 8,
    spread: 0.13,
    recoil: 320,
    shake: 7,
    hole: 9 * Math.sqrt(1.4), // 1.4x crater area per pellet
    dmg: 1.5,
    hold: 12,
    reach: 14,
    sound: 'spas12',
    pivot: [4, 15],
    muzzle: [72, 5],
    shellColor: '#d33b2c',
  },
  {
    name: 'M4A1',
    src: '/M4A1.png',
    mag: 60,
    delay: 0.085,
    auto: true,
    reload: 0.6,
    pellets: 1,
    spread: 0.035,
    recoil: 45,
    shake: 1.5,
    hole: 12,
    dmg: 1,
    hold: 12,
    reach: 14,
    sound: 'm4a1',
    pivot: [25, 22],
    muzzle: [89, 11.5],
    shellColor: '#e8c547',
  },
];

const LINK_SELECTOR = 'a[href][target="_blank"]';
const LINK_OPEN_DELAY = 500;

enum K {
  Pixel,
  Fire,
  Smoke,
  Chunk,
  Slice,
  Letter,
  Ring,
  Flash,
  Shell,
}

type Particle = {
  k: K;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  s: number;
  c: string;
  g: number;
  r: number;
  vr: number;
  img?: CanvasImageSource;
  sx?: number;
  sy?: number;
  sw?: number;
  sh?: number;
  h?: number;
  e?: string;
  ch?: string;
};

type Point = { x: number; y: number; px: number; py: number; im: number };
type Tracer = { x0: number; y0: number; x1: number; y1: number; life: number };
type Burn = { x: number; y: number; w: number; h: number; t: number };
type Crater = { x: number; y: number; r: number };
type Damage = {
  // Local (untransformed) box size.
  w: number;
  h: number;
  area: number;
  removed: number;
  craters: Crater[];
  fg: string;
  bg: string | null;
  edge: string;
  emote: boolean;
  text: string;
  mask: HTMLCanvasElement;
  mctx: CanvasRenderingContext2D;
  scale: number;
  url: string | null;
  pending: boolean;
  img: CanvasImageSource | null;
  nw: number;
  nh: number;
};

export type HudState = {
  state: 'idle' | 'arming' | 'entering' | 'active' | 'leaving' | 'crashing';
  weapon: number;
  ammo: number;
  mag: number;
  reloading: boolean;
};

type Callbacks = {
  onHud: (hud: HudState) => void;
  onExitRequest: () => void;
};

const FIRE_COLORS = ['#fff7a1', '#ffd23f', '#ff9b1c', '#f2541b', '#c2261b', '#5a5a5a'];
const DEBRIS_PALETTE = ['#ffd23f', '#ff7b1c', '#7bd3ea', '#b28dff', '#ffffff'];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const isTransparent = (c: string) => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
const isReplaced = (el: Element) =>
  el instanceof HTMLImageElement ||
  el instanceof HTMLVideoElement ||
  el instanceof HTMLIFrameElement ||
  el instanceof HTMLCanvasElement ||
  el instanceof SVGSVGElement;
const hasOwnText = (el: Element) =>
  Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim());
const hasPaint = (cs: CSSStyleDeclaration) =>
  !isTransparent(cs.backgroundColor) || cs.backgroundImage !== 'none';

// Darken an rgb()/rgba()/#hex color for debris edges.
function shade(color: string, f: number) {
  const m = color.match(/\d+(\.\d+)?/g);
  if (color.startsWith('rgb') && m && m.length >= 3) {
    return `rgb(${(+m[0] * f) | 0}, ${(+m[1] * f) | 0}, ${(+m[2] * f) | 0})`;
  }
  return '#333333';
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Shrink the head art to a few canvas px, cut alpha hard and posterize so it reads as 8-bit.
export function pixelHead(img: HTMLImageElement, n = HEAD_PX) {
  const c = document.createElement('canvas');
  c.width = n + 2;
  c.height = n + 2;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 1, 1, n, n);
  const data = g.getImageData(0, 0, n + 2, n + 2);
  const d = data.data;
  const solid = new Uint8Array((n + 2) * (n + 2));
  for (let i = 0; i < solid.length; i++) {
    const o = i * 4;
    if (d[o + 3] < 110) {
      d[o + 3] = 0;
      continue;
    }
    solid[i] = 1;
    d[o + 3] = 255;
    for (let k = 0; k < 3; k++) d[o + k] = Math.min(255, Math.round(d[o + k] / 48) * 48);
  }
  // 1px dark outline, same as the stick figure strokes.
  const sz = n + 2;
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const i = y * sz + x;
      if (solid[i]) continue;
      const near =
        (x > 0 && solid[i - 1]) ||
        (x < sz - 1 && solid[i + 1]) ||
        (y > 0 && solid[i - sz]) ||
        (y < sz - 1 && solid[i + sz]);
      if (!near) continue;
      const o = i * 4;
      d[o] = d[o + 1] = d[o + 2] = 17;
      d[o + 3] = 255;
    }
  }
  g.putImageData(data, 0, 0);
  drawShades(g, sz);
  return c;
}

// 80s shutter shades (pink-orange, horizontal slats) over the frog's eyes.
// Coords are for the 20px head canvas.
function drawShades(g: CanvasRenderingContext2D, size: number) {
  const u = size / 20;
  const px = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x * u), Math.round(y * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };
  const top = '#ff8a5b'; // orange top bar
  const pink = '#ff5d80'; // pink with an orange tint
  const gap = '#2a0f24'; // dark between slats
  const line = '#111111';
  px(1, 6, 18, 1, line);
  px(2, 6, 16, 1, top);
  px(3, 6, 2, 1, '#ffd0a0'); // shine
  for (const y of [7, 9]) {
    px(2, y, 16, 1, gap);
    px(2, y, 1, 1, pink);
    px(17, y, 1, 1, pink);
    px(9, y, 2, 1, pink); // bridge
  }
  px(2, 8, 16, 1, pink);
  px(3, 10, 6, 1, pink); // bottom slats, nose gap in the middle
  px(11, 10, 6, 1, pink);
  px(1, 7, 1, 1, line); // temples
  px(18, 7, 1, 1, line);
}

// Source art faces left; flip once so every sprite faces right (+x).
function flipped(img: HTMLImageElement) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d')!;
  g.scale(-1, 1);
  g.drawImage(img, -img.width, 0);
  return c;
}

export class HeliGunner {
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private vw = 0;
  private vh = 0;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private time = 0;

  private state: HudState['state'] = 'idle';
  private anim = 0;

  private heliImg: HTMLImageElement | null = null;
  private headImg: HTMLCanvasElement | null = null;
  private gunImgs: (HTMLCanvasElement | null)[] = WEAPONS.map(() => null);
  private assets: Promise<void> | null = null;

  private heli = { x: 0, y: 0, vx: 0, vy: 0, off: 0, tilt: 0 };
  private heliHp = HELI_HP;
  private heliFxT = 0;
  private heliSprites: (HTMLCanvasElement | null)[] = [];
  // Falling helicopter after it blows up.
  private crash = { vx: 0, vy: 0, spin: 0 };
  private lastScroll = 0;
  private camV = 0;
  private heliScreenY = 80;
  private heliBaseX = 160;
  private segL = 14;
  private pts: Point[] = [];

  private mouse = { x: 0, y: 0, seen: false };
  private trigger = false;
  private weapon = 0;
  private ammo = WEAPONS.map((w) => w.mag);
  private cooldown = 0;
  private reloading = false;
  private reloadT = 0;
  private pumpT = 0;
  private kick = 0;
  private flashT = 0;
  private shake = 0;
  private hitSoundT = 0;
  private lastHud = '';

  private particles: Particle[] = [];
  private tracers: Tracer[] = [];
  private burns: Burn[] = [];
  private dmg = new Map<HTMLElement, Damage>();
  private hidden = new Map<HTMLElement, string>();
  private triggerEl: HTMLElement | null = null;
  private openedLinks = new WeakSet<HTMLAnchorElement>();
  private linkTimers: ReturnType<typeof setTimeout>[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    // Only elements inside these roots can be destroyed.
    private roots: HTMLElement[],
    private sfx: Sfx,
    private cb: Callbacks,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  // Loads sprites + sounds in the background; safe to call before "Invocar".
  preload() {
    if (!this.assets) {
      this.assets = Promise.all([
        loadImage(HELI_SRC).then((img) => {
          this.heliImg = img;
        }),
        loadImage(HEAD_SRC).then((img) => {
          this.headImg = pixelHead(img);
        }),
        ...WEAPONS.map((w, i) =>
          loadImage(w.src).then((img) => {
            this.gunImgs[i] = flipped(img);
          }),
        ),
        this.sfx.preload(),
      ])
        .then(() => undefined)
        .catch(() => undefined);
    }
    return this.assets;
  }

  // Must be called from a user gesture (unlocks audio).
  summon() {
    if (this.state !== 'idle') return;
    this.sfx.unlock();
    void this.preload();
    this.canvas.style.display = 'block';
    this.enter();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // Click on the trigger: blow it up, then the helicopter comes in after ARM_DELAY.
  // Must be called from a user gesture (unlocks audio).
  summonFrom(el: HTMLElement) {
    if (this.state !== 'idle') return;
    this.sfx.unlock();
    void this.preload();
    this.triggerEl = el;
    this.state = 'arming';
    this.anim = 0;
    this.canvas.style.display = 'block';
    this.destroy(el, this.damageState(el));
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    this.emitHud();
  }

  private enter() {
    this.layout();
    this.resetRig();
    this.heliHp = HELI_HP;
    this.heliFxT = 0;
    this.state = 'entering';
    this.anim = 0;
    document.documentElement.classList.add('heli-active');
    this.sfx.startLoop('helicopter', 0.5);
    this.bind();
    this.emitHud();
  }

  // The trigger comes back once the helicopter has left, so it can be called again.
  private restoreTrigger() {
    const el = this.triggerEl;
    if (!el) return;
    this.triggerEl = null;
    const st = this.dmg.get(el);
    if (st) this.clearMask(el, st);
    this.dmg.delete(el);
    el.style.visibility = this.hidden.get(el) ?? '';
    this.hidden.delete(el);
  }

  selectWeapon(n: number) {
    if (this.state === 'active' || this.state === 'entering') this.switchWeapon(n);
  }

  dismiss() {
    if (this.state !== 'active' && this.state !== 'entering') return;
    this.state = 'leaving';
    this.anim = 0;
    this.trigger = false;
    document.documentElement.classList.remove('heli-active');
    this.sfx.stopLoop(LEAVE_TIME);
    this.emitHud();
  }

  // Undo every DOM change (holes, hidden elements).
  repair() {
    for (const [el, prev] of this.hidden) el.style.visibility = prev;
    this.hidden.clear();
    for (const [el, st] of this.dmg) this.clearMask(el, st);
    this.dmg.clear();
    this.openedLinks = new WeakSet();
    this.burns = [];
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.linkTimers.forEach(clearTimeout);
    this.unbind();
    window.removeEventListener('resize', this.resize);
    document.documentElement.classList.remove('heli-active');
    this.repair();
    this.sfx.dispose();
  }

  // ---------------------------------------------------------------- input

  private bind() {
    window.addEventListener('mousemove', this.onMove, { passive: true });
    window.addEventListener('mousedown', this.onDown, true);
    window.addEventListener('mouseup', this.onUp, true);
    window.addEventListener('click', this.onClick, true);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('blur', this.onUp);
  }

  private unbind() {
    window.removeEventListener('mousemove', this.onMove);
    window.removeEventListener('mousedown', this.onDown, true);
    window.removeEventListener('mouseup', this.onUp, true);
    window.removeEventListener('click', this.onClick, true);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('blur', this.onUp);
  }

  private isUi(target: EventTarget | null) {
    return target instanceof Element && !!target.closest('[data-heli-ui]');
  }

  private onMove = (e: MouseEvent) => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    this.mouse.seen = true;
  };

  private onDown = (e: MouseEvent) => {
    if (this.state !== 'active' || e.button !== 0 || this.isUi(e.target)) return;
    e.preventDefault();
    this.onMove(e);
    this.trigger = true;
    if (this.cooldown <= 0) this.fire();
  };

  private onUp = () => {
    this.trigger = false;
  };

  // Stop links/buttons on the page from reacting while shooting.
  private onClick = (e: MouseEvent) => {
    if (this.state !== 'active' || this.isUi(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
  };

  private onKey = (e: KeyboardEvent) => {
    if (this.state !== 'active' && this.state !== 'entering') return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key === 'Escape') {
      this.cb.onExitRequest();
      return;
    }
    const n = ['1', '2', '3'].indexOf(e.key);
    if (n >= 0) this.switchWeapon(n);
    else if (e.key === 'r' || e.key === 'R') this.startReload();
  };

  // Wheel against the top/bottom of the page bumps the helicopter.
  private onWheel = (e: WheelEvent) => {
    const max = document.documentElement.scrollHeight - this.vh;
    if (window.scrollY <= 0 && e.deltaY < 0) this.heli.vy -= Math.min(400, -e.deltaY * 3);
    else if (window.scrollY >= max - 1 && e.deltaY > 0) this.heli.vy += Math.min(400, e.deltaY * 3);
  };

  // ---------------------------------------------------------------- layout

  private resize = () => {
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.W = Math.ceil(this.vw / PX);
    this.H = Math.ceil(this.vh / PX);
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx.imageSmoothingEnabled = false;
    this.layout();
  };

  private layout() {
    this.heliScreenY = clamp(this.vh * 0.11, 60, 110);
    this.heliBaseX = clamp(this.vw * 0.11, 140, 240);
    this.segL = clamp(this.vh * 0.24, 110, 230) / ROPE_N;
  }

  private hook() {
    const s = HELI_SCALE * PX;
    const ox = (HELI_HOOK.x - HELI_SIZE.w / 2) * s;
    const oy = (HELI_HOOK.y - HELI_SIZE.h / 2) * s;
    const c = Math.cos(this.heli.tilt);
    const n = Math.sin(this.heli.tilt);
    return { x: this.heli.x + ox * c - oy * n, y: this.heli.y + ox * n + oy * c };
  }

  private resetRig() {
    this.heli.x = this.heliBaseX;
    this.heli.y = window.scrollY + this.heliScreenY;
    this.heli.vx = this.heli.vy = this.heli.off = this.heli.tilt = 0;
    this.lastScroll = window.scrollY;
    this.camV = 0;
    const h = this.hook();
    this.pts = [];
    for (let i = 0; i <= ROPE_N; i++) {
      const y = h.y + i * this.segL;
      this.pts.push({ x: h.x, y, px: h.x, py: y, im: i === 0 ? 0 : i === ROPE_N ? 0.5 : 1 });
    }
    const hipY = h.y + ROPE_N * this.segL + BODY_LEN;
    this.pts.push({ x: h.x + 4, y: hipY, px: h.x + 4, py: hipY, im: 0.25 });
  }

  private shiftRig(dy: number) {
    this.heli.y += dy;
    for (const p of this.pts) {
      p.y += dy;
      p.py += dy;
    }
  }

  // ---------------------------------------------------------------- loop

  private frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 4) {
      this.update(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps === 4) this.acc = 0;
    this.render();
    if (this.state === 'idle') {
      this.canvas.style.display = 'none';
      this.unbind();
      this.restoreTrigger();
      return;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  private update(dt: number) {
    this.time += dt;
    if (this.state === 'arming') {
      // Only the trigger's debris is on screen; no rig yet.
      this.updateParticles(dt);
      this.shake *= 0.86;
      this.anim += dt;
      if (this.anim >= ARM_DELAY) this.enter();
      return;
    }
    if (this.state === 'crashing') {
      this.updateCrash(dt);
      return;
    }
    if (this.state === 'entering') {
      this.anim += dt / ENTER_TIME;
      if (this.anim >= 1) {
        this.anim = 1;
        this.state = 'active';
        this.shake += 4;
        this.emitHud();
      }
      this.sfx.setLoop(0.5, 1.5 - 0.5 * easeOutCubic(this.anim));
    } else if (this.state === 'leaving') {
      this.anim += dt / LEAVE_TIME;
      this.sfx.setLoop(0.5, 1 + 0.7 * this.anim);
      this.shake = Math.max(this.shake, 2 * this.anim);
      if (this.anim >= 1) {
        this.state = 'idle';
        this.particles = [];
        this.tracers = [];
        this.emitHud();
        return;
      }
    } else if (this.state === 'active') {
      const st = this.heliStage();
      // A wounded engine sags and sputters.
      const sputter = st >= 2 ? Math.sin(this.time * 31) * 0.03 * st : 0;
      this.sfx.setLoop(0.5, 1 + Math.min(0.35, Math.abs(this.camV) * 0.0002) - st * 0.07 + sputter);
      this.heliTrail(dt);
    }

    this.updateRig(dt);
    this.updateWeapon(dt);
    this.updateParticles(dt);
    this.shake *= 0.86;
    if (this.shake < 0.05) this.shake = 0;
  }

  private updateCrash(dt: number) {
    const heli = this.heli;
    this.anim += dt;
    this.crash.vy += GRAVITY * 0.7 * dt;
    heli.x += this.crash.vx * dt;
    heli.y += this.crash.vy * dt;
    heli.tilt += this.crash.spin * dt;
    this.heliHp = 0;
    this.heliTrail(dt);
    this.updateRope(dt, 0);
    this.updateParticles(dt);
    this.shake *= 0.9;
    if (this.shake < 0.05) this.shake = 0;
    const offscreen = heli.y > window.scrollY + this.vh + 200;
    if (this.anim >= CRASH_MAX || (offscreen && this.anim >= CRASH_MIN)) {
      // Counts as a retreat, but the helicopter is gone so there is no animation.
      this.state = 'idle';
      this.particles = [];
      this.tracers = [];
      this.emitHud();
    }
  }

  private updateRig(dt: number) {
    const sy = window.scrollY;
    const heli = this.heli;

    // Simulate in the camera frame: follow the scroll exactly, then add the inertia
    // the scroll acceleration would cause. Fast scrolling swings the rig, never flings it.
    const d = sy - this.lastScroll;
    this.lastScroll = sy;
    if (Math.abs(d) > this.vh * 1.5) {
      // Big jumps (anchor links, scrollbar drag): no inertia.
      this.shiftRig(d);
      this.camV = 0;
      return this.updateRope(dt, 0);
    }
    this.shiftRig(d);
    const v = d / dt;
    const prevV = this.camV;
    this.camV += (v - this.camV) * 0.25;
    const camA = clamp((this.camV - prevV) / dt, -9000, 9000);

    // Helicopter lags behind the scroll on a spring, bounded so it stays on screen.
    heli.vy += (-heli.off * 60 - heli.vy * 9 - camA * 0.12) * dt;
    heli.off += heli.vy * dt;
    if (Math.abs(heli.off) > 70) {
      heli.off = clamp(heli.off, -70, 70);
      heli.vy *= -0.3;
    }
    heli.y = sy + this.heliScreenY + Math.max(heli.off, 40 - this.heliScreenY);

    const tx = this.heliBaseX + Math.sin(this.time * 0.6) * 10 + clamp(this.camV * 0.03, -40, 40);
    heli.vx += ((tx - heli.x) * 18 - heli.vx * 7) * dt;
    heli.x += heli.vx * dt;
    heli.tilt = clamp(heli.vx * 0.004 + Math.sin(this.time * 1.3) * 0.03, -0.35, 0.35);

    this.updateRope(dt, camA);
  }

  private updateRope(dt: number, camA: number) {
    // Verlet rope + body.
    const pts = this.pts;
    const g = (GRAVITY - camA * 0.35) * dt * dt;
    const maxV = 45;
    const hips = pts[ROPE_N + 1];
    const windX = Math.sin(this.time * 0.9) * 40 * dt * dt;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      let vx = (p.x - p.px) * 0.992;
      let vy = (p.y - p.py) * 0.992;
      const v = Math.hypot(vx, vy);
      if (v > maxV) {
        vx *= maxV / v;
        vy *= maxV / v;
      }
      p.px = p.x;
      p.py = p.y;
      p.x += vx + (p === hips ? windX : 0);
      p.y += vy + g;
    }
    const h = this.hook();
    for (let it = 0; it < 10; it++) {
      pts[0].x = pts[0].px = h.x;
      pts[0].y = pts[0].py = h.y;
      for (let i = 0; i < pts.length - 1; i++) {
        this.constrain(pts[i], pts[i + 1], i === ROPE_N ? BODY_LEN : this.segL);
      }
    }
  }

  private constrain(a: Point, b: Point, len: number) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    const w = a.im + b.im;
    if (w === 0) return;
    const diff = (d - len) / d / w;
    a.x += dx * diff * a.im;
    a.y += dy * diff * a.im;
    b.x -= dx * diff * b.im;
    b.y -= dy * diff * b.im;
  }

  private impulse(vx: number, vy: number) {
    for (const i of [ROPE_N, ROPE_N + 1]) {
      const p = this.pts[i];
      p.px -= vx * STEP;
      p.py -= vy * STEP;
    }
  }

  // ---------------------------------------------------------------- body geometry

  private body() {
    const hand = this.pts[ROPE_N];
    const hips = this.pts[ROPE_N + 1];
    let ux = hips.x - hand.x;
    let uy = hips.y - hand.y;
    const ul = Math.hypot(ux, uy) || 1;
    ux /= ul;
    uy /= ul;
    // Perpendicular to the body axis; `face` picks the side the body hangs on.
    const rx = uy;
    const ry = -ux;
    const cx = hand.x + ux * ARM_UP;
    const cy = hand.y + uy * ARM_UP;
    const mx = this.mouse.seen ? this.mouse.x + window.scrollX : cx + 200;
    const my = this.mouse.seen ? this.mouse.y + window.scrollY : cy;
    const face = Math.cos(Math.atan2(my - cy, mx - cx)) >= 0 ? 1 : -1;
    const sx = cx + rx * face * SHOULDER_OUT;
    const sy = cy + ry * face * SHOULDER_OUT;
    // Long guns are held low against the chest, Rambo style.
    const w = WEAPONS[this.weapon];
    const ax = sx + ux * w.hold;
    const ay = sy + uy * w.hold;
    const aim = Math.atan2(my - ay, mx - ax);
    const dx = Math.cos(aim);
    const dy = Math.sin(aim);
    const reach = w.reach - this.kick * 8;
    return {
      hand,
      hips,
      ux,
      uy,
      rx,
      ry,
      sx,
      sy,
      aim,
      face,
      dx,
      dy,
      gx: ax + dx * reach,
      gy: ay + dy * reach,
      mx,
      my,
    };
  }

  private gunAngle(b: ReturnType<HeliGunner['body']>) {
    if (!this.reloading) return b.aim;
    return b.aim + b.face * 0.9 * Math.sin(Math.min(1, this.reloadProgress()) * Math.PI);
  }

  private reloadProgress() {
    const w = WEAPONS[this.weapon];
    return 1 - this.reloadT / w.reload;
  }

  // Sprite point -> document coords, given the gun pose.
  private gunPoint(b: ReturnType<HeliGunner['body']>, sp: [number, number]) {
    const w = WEAPONS[this.weapon];
    const lx = (sp[0] - w.pivot[0]) * PX;
    const ly = (sp[1] - w.pivot[1]) * PX * b.face;
    const a = this.gunAngle(b);
    const c = Math.cos(a);
    const s = Math.sin(a);
    return { x: b.gx + lx * c - ly * s, y: b.gy + lx * s + ly * c };
  }

  // ---------------------------------------------------------------- weapons

  private switchWeapon(n: number) {
    if (n === this.weapon) return;
    this.weapon = n;
    this.reloading = false;
    this.cooldown = 0.2;
    this.pumpT = 0;
    this.sfx.play('switch', 0.8);
    this.emitHud();
  }

  private startReload() {
    const w = WEAPONS[this.weapon];
    if (this.reloading || this.ammo[this.weapon] >= w.mag) return;
    this.reloading = true;
    this.reloadT = w.reload;
    if (!w.perShell) this.sfx.play('reload', 0.9);
    this.emitHud();
  }

  private updateWeapon(dt: number) {
    const w = WEAPONS[this.weapon];
    this.cooldown -= dt;
    this.kick = Math.max(0, this.kick - dt * 8);
    this.flashT -= dt;
    this.hitSoundT -= dt;

    if (this.pumpT > 0) {
      this.pumpT -= dt;
      if (this.pumpT <= 0) {
        this.sfx.play('pump', 0.8);
        this.ejectShell(w.shellColor);
      }
    }

    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        if (w.perShell) {
          this.ammo[this.weapon]++;
          this.sfx.play('empty', 0.9, 0.6);
          if (this.ammo[this.weapon] < w.mag) this.reloadT = w.reload;
          else {
            this.reloading = false;
            this.sfx.play('pump', 0.8);
          }
        } else {
          this.ammo[this.weapon] = w.mag;
          this.reloading = false;
        }
        this.emitHud();
      }
    }

    if (this.trigger && w.auto && this.cooldown <= 0 && this.state === 'active') this.fire();
  }

  private fire() {
    const wi = this.weapon;
    const w = WEAPONS[wi];
    if (this.reloading) {
      // Shotgun can interrupt a shell-by-shell reload.
      if (!w.perShell || this.ammo[wi] === 0) return;
      this.reloading = false;
    }
    if (this.ammo[wi] <= 0) {
      this.sfx.play('empty', 0.8);
      this.cooldown = 0.3;
      this.trigger = false;
      this.startReload();
      return;
    }
    this.ammo[wi]--;
    this.cooldown = w.delay;
    this.kick = 1;
    this.flashT = 0.05;
    this.shake += w.shake;
    this.sfx.play(w.sound, 1, rand(0.94, 1.06));

    const b = this.body();
    const muzzle = this.gunPoint(b, w.muzzle);
    this.impulse(-b.dx * w.recoil, -b.dy * w.recoil);
    if (w.perShell) this.pumpT = 0.32;
    else this.ejectShell(w.shellColor);

    const dist = Math.max(40, Math.hypot(b.mx - muzzle.x, b.my - muzzle.y));
    const base = Math.atan2(b.my - muzzle.y, b.mx - muzzle.x);
    for (let i = 0; i < w.pellets; i++) {
      const a = base + rand(-w.spread, w.spread);
      const d = dist * (w.pellets > 1 ? rand(0.92, 1.08) : 1);
      const ex = muzzle.x + Math.cos(a) * d;
      const ey = muzzle.y + Math.sin(a) * d;
      this.tracers.push({ x0: muzzle.x, y0: muzzle.y, x1: ex, y1: ey, life: 0.06 });
      this.hitAt(ex, ey, w, a);
    }
    this.emitHud();
  }

  private ejectShell(color: string) {
    const b = this.body();
    const p = this.gunPoint(b, WEAPONS[this.weapon].pivot);
    this.spawn({
      k: K.Shell,
      x: p.x,
      y: p.y - 6,
      vx: -b.dx * rand(60, 140) + rand(-30, 30),
      vy: rand(-320, -200),
      life: 1.4,
      max: 1.4,
      s: 1,
      c: color,
      g: 1,
      r: 0,
      vr: rand(-15, 15),
    });
  }

  // ---------------------------------------------------------------- damage

  private hitAt(x: number, y: number, w: WeaponDef, angle: number) {
    const cx = x - window.scrollX;
    const cy = y - window.scrollY;
    for (let i = 0; i < 4; i++) {
      this.spawn({
        k: K.Pixel,
        x,
        y,
        vx: -Math.cos(angle) * rand(40, 220) + rand(-80, 80),
        vy: -Math.sin(angle) * rand(40, 220) + rand(-160, 40),
        life: rand(0.15, 0.35),
        max: 0.35,
        s: 1,
        c: i % 2 ? '#fff7a1' : '#ffd23f',
        g: 0.6,
        r: 0,
        vr: 0,
      });
    }
    if (this.state === 'active' && this.heliHit(x, y)) {
      this.damageHeli(w, x, y);
      return;
    }
    if (cx < 0 || cy < 0 || cx >= this.vw || cy >= this.vh) return;
    const flying = this.flyingEmoteAt(cx, cy);
    if (flying) {
      this.popEmote(flying);
      return;
    }
    const target =
      this.iframeAt(cx, cy) ?? this.resolveTarget(document.elementFromPoint(cx, cy));
    if (!target) {
      this.puff(x, y, 2);
      return;
    }
    this.damage(target, w, cx, cy, x, y, angle);
  }

  // ---------------------------------------------------------------- helicopter damage

  private heliStage() {
    if (this.heliHp <= 0) return 4;
    const f = this.heliHp / HELI_HP;
    let st = 0;
    for (const t of HELI_STAGE_AT) if (f <= t) st++;
    return st;
  }

  // World-space point vs. the tilted helicopter sprite.
  private heliHit(x: number, y: number) {
    const dx = x - this.heli.x;
    const dy = y - this.heli.y;
    const c = Math.cos(-this.heli.tilt);
    const n = Math.sin(-this.heli.tilt);
    const lx = dx * c - dy * n;
    const ly = dx * n + dy * c;
    const hw = (HELI_SIZE.w * HELI_SCALE * PX) / 2 + 4;
    const hh = (HELI_SIZE.h * HELI_SCALE * PX) / 2 + 4;
    return Math.abs(lx) <= hw && Math.abs(ly) <= hh;
  }

  private damageHeli(w: WeaponDef, x: number, y: number) {
    const before = this.heliStage();
    this.heliHp = Math.max(0, this.heliHp - w.dmg);
    this.sfx.play('hit', 0.6, rand(0.8, 1.1));
    this.shake += 1.5;
    for (let i = 0; i < 5; i++) {
      this.spawn({
        k: K.Pixel,
        x,
        y,
        vx: rand(-200, 200),
        vy: rand(-260, -40),
        life: rand(0.2, 0.5),
        max: 0.5,
        s: 1,
        c: i % 2 ? '#fff7a1' : '#9aa0a6',
        g: 0.8,
        r: 0,
        vr: 0,
      });
    }
    if (this.heliHp <= 0) {
      this.crashHeli();
      return;
    }
    if (this.heliStage() !== before) {
      // Stage change: a burst so the new damage level reads.
      this.puff(this.heli.x, this.heli.y, 12, 1.4);
      this.sfx.play('explosion', 0.35, 1.5);
      this.shake += 5;
    }
  }

  // Hp ran out: the helicopter blows up and falls with the figure still on the rope.
  private crashHeli() {
    this.state = 'crashing';
    this.anim = 0;
    this.trigger = false;
    this.reloading = false;
    this.crash = { vx: this.heli.vx + rand(-40, 40), vy: -140, spin: (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 2) };
    this.explosion(this.heli.x, this.heli.y, 2.4, 180);
    this.sfx.play('explosion', 1, 0.8);
    this.shake += 16;
    document.documentElement.classList.remove('heli-active');
    this.sfx.stopLoop(1.2);
    this.emitHud();
  }

  // Smoke and fire trailing from a damaged helicopter, heavier at each stage.
  private heliTrail(dt: number) {
    const st = this.heliStage();
    if (st === 0) return;
    this.heliFxT -= dt;
    if (this.heliFxT > 0) return;
    this.heliFxT = [0, 0.16, 0.1, 0.06, 0.035][st];
    const x = this.heli.x + rand(-34, 12);
    const y = this.heli.y + rand(-14, 6);
    this.spawn({
      k: K.Smoke,
      x,
      y,
      vx: rand(-40, 40) - this.heli.vx * 0.3,
      vy: rand(-80, -30),
      life: rand(0.6, 1.2),
      max: 1.2,
      s: rand(2, 4),
      c: st < 3 ? '#8a8a8a' : '#2e2e2e',
      g: -0.03,
      r: 0,
      vr: 0,
    });
    if (st >= 3) {
      this.spawn({
        k: K.Fire,
        x,
        y,
        vx: rand(-25, 25),
        vy: rand(-100, -30),
        life: rand(0.25, 0.5),
        max: 0.5,
        s: rand(2, 5),
        c: '',
        g: -0.05,
        r: 0,
        vr: 0,
      });
    }
    if (st >= 2 && Math.random() < 0.3) {
      this.spawn({
        k: K.Pixel,
        x,
        y,
        vx: rand(-120, 120),
        vy: rand(-200, -40),
        life: rand(0.2, 0.45),
        max: 0.45,
        s: 1,
        c: '#ffd23f',
        g: 0.8,
        r: 0,
        vr: 0,
      });
    }
  }

  // Cached sprite per damage stage: the base art with scorch tint and burn marks.
  private heliSprite(stage: number): CanvasImageSource | null {
    const img = this.heliImg;
    if (!img) return null;
    if (stage === 0) return img;
    let c = this.heliSprites[stage];
    if (!c) {
      c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = HELI_TINT[stage];
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      const marks = [
        [0.3, 0.45],
        [0.55, 0.3],
        [0.7, 0.6],
        [0.15, 0.6],
      ];
      for (let i = 0; i < stage; i++) {
        const m = marks[i];
        g.fillRect(Math.round(m[0] * c.width), Math.round(m[1] * c.height), 3, 2);
      }
      if (stage >= 3) {
        g.fillStyle = 'rgba(255,120,20,0.25)';
        g.fillRect(0, Math.round(c.height * 0.5), c.width, Math.round(c.height * 0.5));
      }
      this.heliSprites[stage] = c;
    }
    return c;
  }

  // The first time a `target="_blank"` link takes damage it opens (so links stay reachable
  // while shooting); later hits only damage it.
  private openLinkOnce(el: HTMLElement) {
    if (!(el instanceof HTMLAnchorElement) || !el.matches(LINK_SELECTOR) || this.openedLinks.has(el))
      return;
    this.openedLinks.add(el);
    const href = el.href;
    // Short delay so the hit/explosion reads before the new tab steals focus.
    this.linkTimers.push(
      setTimeout(() => window.open(href, '_blank', 'noopener,noreferrer'), LINK_OPEN_DELAY),
    );
  }

  // Iframes (embeds) get pointer-events: none while active, so hit-test them by rect.
  private iframeAt(cx: number, cy: number): HTMLElement | null {
    for (const root of this.roots) {
      for (const f of root.querySelectorAll('iframe')) {
        if (this.hidden.has(f)) continue;
        const r = f.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return f;
      }
    }
    return null;
  }

  // Chat emotes bounce around in a pointer-events: none layer and move every frame,
  // so hit-test them by rect (a little padded, they are small and fast).
  private flyingEmoteAt(cx: number, cy: number): HTMLElement | null {
    const pad = 6;
    for (const el of document.querySelectorAll<HTMLElement>('[data-heli-flying]')) {
      if (el.style.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) return el;
    }
    return null;
  }

  // One hit pops a flying emote. Only its look changes: the physics body keeps falling and
  // the emote layer removes it as usual, so nothing is tracked afterwards.
  private popEmote(el: HTMLElement) {
    this.destroy(el, this.damageState(el));
    this.dmg.delete(el);
    this.hidden.delete(el);
  }

  private resolveTarget(el: Element | null): HTMLElement | null {
    if (!el || this.isUi(el)) return null;
    const root = this.roots.find((r) => r !== el && r.contains(el));
    if (!root) return null;
    const tagged = el.closest('[data-destructible]');
    if (tagged && root.contains(tagged)) return tagged as HTMLElement;
    // `_blank` links are their own target so they can open when damaged.
    const link = el.closest(LINK_SELECTOR);
    if (link && root.contains(link)) return link as HTMLElement;
    // Walk up to the nearest block that actually draws something. Inline text (spans, em,
    // strong...) belongs to its block, so a comment card breaks as one surface.
    let fromText = false;
    let n = el as HTMLElement | null;
    for (; n && n !== root; n = (n as HTMLElement).parentElement) {
      const cur: HTMLElement = n;
      if (this.hidden.has(cur)) return null;
      const cs = getComputedStyle(cur);
      const replaced = isReplaced(cur);
      if (!replaced && cs.display === 'inline') {
        fromText ||= !!cur.textContent?.trim();
        continue;
      }
      if (!(replaced || fromText || hasOwnText(cur) || hasPaint(cs))) continue;
      const r = cur.getBoundingClientRect();
      if (r.width * r.height > this.vw * this.vh * 3) return null;
      // Text sitting on a card (e.g. a span blockified by a flex parent): break the card.
      if (!replaced && !hasPaint(cs)) {
        let up = cur.parentElement;
        for (let i = 0; i < 3 && up && up !== root; i++, up = (up as HTMLElement).parentElement) {
          if (!hasPaint(getComputedStyle(up))) continue;
          const ur = up.getBoundingClientRect();
          if (ur.width * ur.height <= r.width * r.height * 2) return up;
          break;
        }
      }
      return cur;
    }
    return null;
  }

  private damageState(el: HTMLElement): Damage {
    let st = this.dmg.get(el);
    if (st) return st;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const w = Math.max(1, el.offsetWidth || r.width);
    const h = Math.max(1, el.offsetHeight || r.height);
    const scale = Math.min(0.5, 1024 / Math.max(w, h));
    const mask = document.createElement('canvas');
    mask.width = Math.max(1, Math.ceil(w * scale));
    mask.height = Math.max(1, Math.ceil(h * scale));
    const mctx = mask.getContext('2d')!;
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, mask.width, mask.height);
    mctx.globalCompositeOperation = 'destination-out';

    let img: CanvasImageSource | null = null;
    let nw = 0;
    let nh = 0;
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 1) {
      img = el;
      nw = el.naturalWidth;
      nh = el.naturalHeight;
    } else if (el instanceof HTMLVideoElement && el.readyState >= 2) {
      img = el;
      nw = el.videoWidth;
      nh = el.videoHeight;
    }

    const bg = isTransparent(cs.backgroundColor) ? null : cs.backgroundColor;
    st = {
      w,
      h,
      area: w * h,
      removed: 0,
      craters: [],
      fg: cs.color,
      bg,
      edge: shade(bg ?? cs.color, 0.6),
      emote: el.hasAttribute('data-destructible'),
      text: img ? '' : (el.textContent ?? '').replace(/\s+/g, ''),
      mask,
      mctx,
      scale,
      url: null,
      pending: false,
      img,
      nw,
      nh,
    };
    this.dmg.set(el, st);
    return st;
  }

  private damage(
    el: HTMLElement,
    w: WeaponDef,
    cx: number,
    cy: number,
    x: number,
    y: number,
    angle: number,
  ) {
    this.openLinkOnce(el);
    const st = this.damageState(el);
    const p = this.localPoint(el, cx, cy);
    // Craters grow with the target so big cards still break in a sensible number of shots.
    const r = w.hole * clamp(Math.sqrt(st.area) / 220, 1, 3.5) * rand(0.8, 1.2);
    this.punch(el, st, p.x, p.y, r, x, y, angle);
    // Sometimes a bigger slab breaks off next to the hit.
    if (st.area > 20000 && Math.random() < 0.18) {
      const a = rand(0, Math.PI * 2);
      const d = r * 1.3;
      this.punch(el, st, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, r * 1.4, x + Math.cos(a) * d, y + Math.sin(a) * d, angle, true);
    }
    this.flushMask(el, st);

    if (el.animate) {
      const a = 2;
      el.animate(
        [
          { translate: '0 0' },
          { translate: `${rand(-a, a)}px ${rand(-a, a)}px` },
          { translate: '0 0' },
        ],
        { duration: 90 },
      );
    }
    this.puff(x, y, 1);
    if (this.hitSoundT <= 0) {
      this.sfx.play('hit', 0.5, rand(0.9, 1.2));
      this.hitSoundT = 0.05;
    }
    // Huge elements (taller than the screen) count against what the player can see.
    const goal = Math.min(st.area, this.vw * this.vh * 0.5);
    if (st.removed / goal > (st.area < 4000 ? 0.3 : 0.45)) this.destroy(el, st);
  }

  // Cut a jagged crater out of the element's mask and throw the removed bits as debris.
  private punch(
    el: HTMLElement,
    st: Damage,
    lx: number,
    ly: number,
    r: number,
    x: number,
    y: number,
    angle: number,
    slab = false,
  ) {
    const g = st.mctx;
    const s = st.scale;
    const n = 9;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
      const rr = r * rand(0.65, 1.25);
      const px = Math.round((lx + Math.cos(a) * rr) * s);
      const py = Math.round((ly + Math.sin(a) * rr) * s);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    st.craters.push({ x: lx, y: ly, r });
    st.removed += Math.PI * r * r * 0.85;

    if (slab) {
      this.piece(st, lx, ly, r * 1.6, x, y, rand(-200, 200), rand(-300, -80));
      return;
    }
    const count = clamp(Math.round((r * r) / 60), 3, 14);
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(0, r);
      const size = rand(4, Math.max(6, r * 0.45));
      this.piece(
        st,
        lx + Math.cos(a) * d,
        ly + Math.sin(a) * d,
        size,
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        Math.cos(angle) * rand(20, 140) + rand(-120, 120),
        rand(-320, -60),
      );
    }
    if (!st.img && st.text && Math.random() < (st.bg ? 0.35 : 0.7)) this.letter(st, x, y, 16);
  }

  // One debris piece: an image slice for images, otherwise a colored block.
  private piece(st: Damage, lx: number, ly: number, size: number, x: number, y: number, vx: number, vy: number) {
    const base: Particle = {
      k: st.img ? K.Slice : K.Chunk,
      x,
      y,
      vx,
      vy,
      life: rand(1.2, 2.2),
      max: 2.2,
      s: size,
      h: size,
      c: st.emote
        ? DEBRIS_PALETTE[(Math.random() * DEBRIS_PALETTE.length) | 0]
        : st.bg && Math.random() < 0.8
          ? st.bg
          : st.fg,
      e: st.edge,
      g: 1,
      r: rand(0, Math.PI),
      vr: rand(-9, 9),
    };
    if (st.img) {
      base.img = st.img;
      base.sw = (size / st.w) * st.nw;
      base.sh = (size / st.h) * st.nh;
      base.sx = clamp(((lx - size / 2) / st.w) * st.nw, 0, st.nw - base.sw);
      base.sy = clamp(((ly - size / 2) / st.h) * st.nh, 0, st.nh - base.sh);
    } else if (!st.bg && !st.emote) {
      // Bare text: small chips in the text color, not big blocks.
      base.s = base.h = Math.min(size, 6);
    }
    this.spawn(base);
  }

  private letter(st: Damage, x: number, y: number, size: number) {
    this.spawn({
      k: K.Letter,
      x,
      y,
      vx: rand(-260, 260),
      vy: rand(-480, -120),
      life: rand(1.2, 2.2),
      max: 2.2,
      s: size,
      c: st.fg,
      g: 1,
      r: 0,
      vr: rand(-10, 10),
      ch: st.text[(Math.random() * st.text.length) | 0],
    });
  }

  // Masks are rendered to a blob URL off the main path and throttled per element.
  private flushMask(el: HTMLElement, st: Damage) {
    if (st.pending) return;
    st.pending = true;
    setTimeout(() => {
      st.mask.toBlob((blob) => {
        st.pending = false;
        if (!blob || this.dmg.get(el) !== st) return;
        const url = URL.createObjectURL(blob);
        // Decode first: swapping to an undecoded mask makes the element flash for a frame.
        const img = new Image();
        // CSS masks are fetched in CORS mode; match it so the decode warms the same cache entry.
        img.crossOrigin = 'anonymous';
        img.src = url;
        img
          .decode()
          .catch(() => undefined)
          .then(() => {
            if (this.dmg.get(el) !== st) {
              URL.revokeObjectURL(url);
              return;
            }
            const old = st.url;
            st.url = url;
            const s = el.style;
            for (const pre of ['', '-webkit-']) {
              s.setProperty(`${pre}mask-image`, `url(${url})`);
              s.setProperty(`${pre}mask-size`, '100% 100%');
              s.setProperty(`${pre}mask-repeat`, 'no-repeat');
            }
            if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
          });
      });
    }, 40);
  }

  private clearMask(el: HTMLElement, st: Damage) {
    for (const pre of ['', '-webkit-']) {
      el.style.removeProperty(`${pre}mask-image`);
      el.style.removeProperty(`${pre}mask-size`);
      el.style.removeProperty(`${pre}mask-repeat`);
    }
    if (st.url) URL.revokeObjectURL(st.url);
    st.url = null;
  }

  // Local (untransformed) coords of a viewport point inside an element.
  private localPoint(el: HTMLElement, cx: number, cy: number) {
    const r = el.getBoundingClientRect();
    const w = el.offsetWidth || r.width;
    const h = el.offsetHeight || r.height;
    const t = getComputedStyle(el).transform;
    if (!t || t === 'none') return { x: cx - r.left, y: cy - r.top };
    const p = new DOMMatrix(t)
      .inverse()
      .transformPoint(new DOMPoint(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2)));
    return { x: p.x + w / 2, y: p.y + h / 2 };
  }

  // Whatever is left crumbles: debris only from parts that still exist.
  private destroy(el: HTMLElement, st: Damage) {
    const r = el.getBoundingClientRect();
    const x0 = r.left + window.scrollX;
    const y0 = r.top + window.scrollY;
    const kx = r.width / st.w;
    const ky = r.height / st.h;

    // Only the on-screen part turns into debris, in small pieces; the rest just goes.
    const lx0 = clamp(-r.left / kx, 0, st.w);
    const lx1 = clamp((this.vw - r.left) / kx, 0, st.w);
    const ly0 = clamp(-r.top / ky, 0, st.h);
    const ly1 = clamp((this.vh - r.top) / ky, 0, st.h);
    const visArea = (lx1 - lx0) * (ly1 - ly0);
    const size = clamp(Math.sqrt(visArea * kx * ky) / 200, 0.35, 2.5);
    const cx = (lx0 + lx1) / 2;
    const cy = (ly0 + ly1) / 2;
    const hw = (lx1 - lx0) / 2 || 1;
    const hh = (ly1 - ly0) / 2 || 1;
    const count = Math.round(clamp(visArea / 1800, 12, 220));
    const maxSize = clamp(Math.sqrt(visArea) / 12, 6, 18);
    for (let i = 0; i < count; i++) {
      const lx = rand(lx0, lx1);
      const ly = rand(ly0, ly1);
      if (st.craters.some((c) => (c.x - lx) ** 2 + (c.y - ly) ** 2 < c.r * c.r)) continue;
      const nx = (lx - cx) / hw;
      const ny = (ly - cy) / hh;
      this.piece(
        st,
        lx,
        ly,
        rand(4, maxSize),
        x0 + lx * kx,
        y0 + ly * ky,
        nx * rand(120, 340) + rand(-60, 60),
        ny * rand(60, 180) + rand(-460, -140),
      );
    }
    if (!st.img && st.text && !st.bg) {
      const fontSize = parseFloat(getComputedStyle(el).fontSize) || 16;
      for (let i = 0; i < Math.min(40, st.text.length); i++) {
        this.letter(st, rand(x0, x0 + r.width), rand(y0, y0 + r.height), fontSize);
      }
    }

    this.explosion(x0 + cx * kx, y0 + cy * ky, size, Math.min(r.width, r.height, this.vh));
    this.burns.push({
      x: x0 + (lx0 + hw * 0.4) * kx,
      y: y0 + (ly0 + hh * 0.4) * ky,
      w: hw * 1.2 * kx,
      h: hh * 1.2 * ky,
      t: 1.5 + size,
    });
    this.sfx.play('explosion', clamp(0.4 + size * 0.4, 0.4, 1), clamp(1.25 - size * 0.25, 0.7, 1.25));
    this.shake += 3 + size * 4;

    if (!this.hidden.has(el)) this.hidden.set(el, el.style.visibility);
    el.style.visibility = 'hidden';
  }

  private explosion(x: number, y: number, size: number, minSide: number) {
    this.spawn({ k: K.Flash, x, y, vx: 0, vy: 0, life: 0.09, max: 0.09, s: 30 + 40 * size, c: '#fff7a1', g: 0, r: 0, vr: 0 });
    this.spawn({
      k: K.Ring,
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.35,
      max: 0.35,
      s: Math.max(40, minSide * 0.6) * (0.6 + size * 0.4),
      c: '#ffffff',
      g: 0,
      r: 0,
      vr: 0,
    });
    const n = Math.round(26 * size + 10);
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(40, 260) * (0.6 + size * 0.4);
      this.spawn({
        k: K.Fire,
        x: x + rand(-10, 10) * size,
        y: y + rand(-10, 10) * size,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 60,
        life: rand(0.4, 1),
        max: 1,
        s: rand(3, 6) * (0.7 + size * 0.3),
        c: '',
        g: -0.12,
        r: 0,
        vr: 0,
      });
    }
    this.puff(x, y, Math.round(8 * size + 4), 1.5);
  }

  private puff(x: number, y: number, n: number, scale = 1) {
    for (let i = 0; i < n; i++) {
      this.spawn({
        k: K.Smoke,
        x: x + rand(-6, 6) * scale,
        y: y + rand(-6, 6) * scale,
        vx: rand(-40, 40) * scale,
        vy: rand(-90, -30) * scale,
        life: rand(0.6, 1.3) * scale,
        max: 1.3 * scale,
        s: rand(2, 4) * scale,
        c: Math.random() < 0.5 ? '#6b6b6b' : '#8a8a8a',
        g: -0.03,
        r: 0,
        vr: 0,
      });
    }
  }

  // ---------------------------------------------------------------- particles

  private spawn(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push(p);
  }

  private updateParticles(dt: number) {
    const ps = this.particles;
    const bottom = window.scrollY + this.vh + 100;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0 || (p.y > bottom && p.vy > 0)) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        continue;
      }
      p.vy += GRAVITY * p.g * dt;
      if (p.k === K.Fire || p.k === K.Smoke) {
        p.vx *= 0.94;
        p.vy *= 0.95;
      }
      if (p.k === K.Smoke) p.s += dt * 6;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }

    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i];
      b.t -= dt;
      if (b.t <= 0) {
        this.burns.splice(i, 1);
        continue;
      }
      if (Math.random() < 0.6) {
        this.spawn({
          k: K.Fire,
          x: rand(b.x, b.x + b.w),
          y: rand(b.y, b.y + b.h),
          vx: rand(-15, 15),
          vy: rand(-120, -50),
          life: rand(0.3, 0.7),
          max: 0.7,
          s: rand(2, 5),
          c: '',
          g: -0.05,
          r: 0,
          vr: 0,
        });
      }
      if (Math.random() < 0.25) this.puff(rand(b.x, b.x + b.w), b.y, 1);
    }
  }

  // ---------------------------------------------------------------- render

  private render() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.W, this.H);
    if (this.state === 'idle') return;

    const shx = this.shake ? Math.round(rand(-this.shake, this.shake) / PX) : 0;
    const shy = this.shake ? Math.round(rand(-this.shake, this.shake) / PX) : 0;
    const ox = -window.scrollX / PX + shx;
    const oy = -window.scrollY / PX + shy;

    this.drawParticles(ox, oy, false);
    if (this.state === 'arming') {
      this.drawParticles(ox, oy, true);
      return;
    }

    // Rig, with the "flying in from the camera" transform while entering and a
    // climb-away retreat while leaving.
    if (this.state === 'leaving') {
      const p = this.anim * this.anim * this.anim;
      const c = this.rigCenter(ox, oy);
      const ang = -0.35 * p;
      const k = 1 - 0.4 * p;
      this.retreatLines(p);
      ctx.translate(c.x + this.W * 0.1 * p, c.y - this.H * 1.2 * p);
      ctx.rotate(ang);
      ctx.scale(k, k);
      ctx.translate(-c.x, -c.y);
    } else if (this.state === 'entering') {
      const t = easeOutCubic(this.anim);
      if (t < 1) {
        const s = 1 + 7 * (1 - t);
        const c = this.rigCenter(ox, oy);
        const ax = this.W * 0.5 + (c.x - this.W * 0.5) * t;
        const ay = this.H * 0.85 + (c.y - this.H * 0.85) * t;
        this.speedLines(1 - t);
        ctx.setTransform(s, 0, 0, s, ax - c.x * s, ay - c.y * s);
        ctx.globalAlpha = Math.min(1, t * 3 + 0.2);
      }
    }
    this.drawRig(ox, oy);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;

    this.drawParticles(ox, oy, true);
    this.drawTracers(ox, oy);
  }

  private rigCenter(ox: number, oy: number) {
    const hips = this.pts[ROPE_N + 1];
    return { x: this.heli.x / PX + ox, y: (this.heli.y + hips.y) / 2 / PX + oy };
  }

  // Falling streaks while the helicopter climbs away.
  private retreatLines(p: number) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.45 * Math.min(1, p * 3);
    for (let i = 0; i < 24; i++) {
      const x = rand(0, this.W);
      const y = rand(0, this.H);
      this.line(x, y, x, y + 20 + 90 * p, 1);
    }
    ctx.globalAlpha = 1;
  }

  private speedLines(k: number) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.5 * k;
    const cx = this.W / 2;
    const cy = this.H / 2;
    for (let i = 0; i < 28; i++) {
      const a = rand(0, Math.PI * 2);
      const r0 = rand(0.35, 0.7) * this.W;
      const len = 30 + 120 * k;
      this.line(
        cx + Math.cos(a) * r0,
        cy + Math.sin(a) * r0,
        cx + Math.cos(a) * (r0 + len),
        cy + Math.sin(a) * (r0 + len),
        1,
      );
    }
    ctx.globalAlpha = 1;
  }

  // Bresenham with a square brush: crisp 8-bit lines.
  private line(x0: number, y0: number, x1: number, y1: number, t: number) {
    const ctx = this.ctx;
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    const o = Math.floor(t / 2);
    let err = dx + dy;
    for (let n = 0; n < 2000; n++) {
      ctx.fillRect(x0 - o, y0 - o, t, t);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  private disc(cx: number, cy: number, r: number) {
    const ctx = this.ctx;
    cx = Math.round(cx);
    cy = Math.round(cy);
    r = Math.round(r);
    for (let y = -r; y <= r; y++) {
      const w = Math.round(Math.sqrt(r * r - y * y));
      ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
  }

  private circle(cx: number, cy: number, r: number) {
    const ctx = this.ctx;
    cx = Math.round(cx);
    cy = Math.round(cy);
    const steps = Math.max(12, Math.round(r * 4));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
    }
  }

  private drawRig(ox: number, oy: number) {
    const ctx = this.ctx;
    const P = (v: number, o: number) => v / PX + o;
    const b = this.body();
    const pts = this.pts;

    // Rope.
    ctx.fillStyle = '#5b3a1e';
    for (let i = 0; i < ROPE_N; i++) {
      this.line(P(pts[i].x, ox), P(pts[i].y, oy), P(pts[i + 1].x, ox), P(pts[i + 1].y, oy), 2);
    }
    ctx.fillStyle = '#a0723f';
    for (let i = 0; i < ROPE_N; i += 2) {
      this.line(P(pts[i].x, ox), P(pts[i].y, oy), P(pts[i + 1].x, ox), P(pts[i + 1].y, oy), 1);
    }

    // Helicopter + spinning rotor.
    if (this.heliImg) {
      const hx = P(this.heli.x, ox);
      const hy = P(this.heli.y, oy);
      ctx.save();
      ctx.translate(Math.round(hx), Math.round(hy));
      ctx.rotate(this.heli.tilt);
      const w = HELI_SIZE.w * HELI_SCALE;
      const h = HELI_SIZE.h * HELI_SCALE;
      ctx.drawImage(this.heliSprite(this.heliStage()) ?? this.heliImg, -w / 2, -h / 2, w, h);
      const spin = Math.abs(Math.cos(this.time * 38));
      const blade = 6 + spin * 40;
      ctx.fillStyle = '#cfcfcf';
      ctx.globalAlpha *= 0.85;
      ctx.fillRect(Math.round(14 - blade), -h / 2 + 1, Math.round(blade * 2), 2);
      const tail = Math.abs(Math.sin(this.time * 45)) * 6;
      ctx.fillRect(-w / 2 + 4 - tail / 2, -h / 2 + 5, tail, 2);
      ctx.restore();
    }

    // Stick figure.
    const s = (x: number, y: number) => [P(x, ox), P(y, oy)] as const;
    const [hx, hy] = s(b.hand.x, b.hand.y);
    const [shx, shy] = s(b.sx, b.sy);
    const { rx, ry } = b;
    const [px, py] = s(b.hips.x + rx * b.face * HIPS_OUT, b.hips.y + ry * b.face * HIPS_OUT);
    const headX = shx + (-b.ux * 13 + rx * b.face * 5) / PX;
    const headY = shy + (-b.uy * 13 + ry * b.face * 5) / PX;
    // Rope arm: shoulder -> elbow (out to the back, clear of the head) -> fist on the rope.
    const ex = shx + (-b.ux * 8 - rx * b.face * 17) / PX;
    const ey = shy + (-b.uy * 8 - ry * b.face * 17) / PX;

    const hipVx = (b.hips.x - b.hips.px) / STEP;
    const swing = Math.sin(this.time * 2.4) * 0.12 + clamp(-hipVx * 0.002, -0.7, 0.7);
    const leg = (off: number) => {
      const a = Math.atan2(b.uy, b.ux) + off + swing;
      const kx = px + (Math.cos(a) * LEG) / PX;
      const ky = py + (Math.sin(a) * LEG) / PX;
      const a2 = a - b.face * 0.55;
      return [kx, ky, kx + (Math.cos(a2) * LEG) / PX, ky + (Math.sin(a2) * LEG) / PX] as const;
    };
    const l1 = leg(0.22);
    const l2 = leg(-0.15);

    const segs: [number, number, number, number][] = [
      [px, py, l2[0], l2[1]],
      [l2[0], l2[1], l2[2], l2[3]],
      [shx, shy, px, py],
      [shx, shy, ex, ey],
      [ex, ey, hx, hy],
      [px, py, l1[0], l1[1]],
      [l1[0], l1[1], l1[2], l1[3]],
      [shx, shy, P(b.gx, ox), P(b.gy, oy)],
    ];
    // Goofy gym-bro bulk: barrel chest, round biceps, Popeye forearms, chicken legs.
    // Only drawn on top of the same joints, so the rope grip and gun pivot do not move.
    const [gpx, gpy] = s(b.gx, b.gy);
    const bump = (t: number, at: number, w: number) => Math.exp(-(((t - at) / w) ** 2));
    type Muscle = [number, number, number, number, (t: number) => number];
    // Back to front; each part gets its own white outline so arms read apart from the torso.
    const ropeArm: Muscle[] = [
      [shx, shy, ex, ey, (t) => 1 + 3.3 * bump(t, 0.5, 0.3)],
      [ex, ey, hx, hy, (t) => 1 + 3.1 * bump(t, 0.62, 0.22)],
    ];
    // wide chest tapering to a tiny waist
    const torso: Muscle[] = [[shx, shy, px, py, (t) => 1.8 + 5.6 * (1 - t) ** 1.4 + 1.6 * bump(t, 0.2, 0.18)]];
    // one segment: bicep near the shoulder, forearm before the grip
    const gunArm: Muscle[] = [
      [shx, shy, gpx, gpy, (t) => 1 + 3.3 * bump(t, 0.28, 0.16) + 2.8 * bump(t, 0.7, 0.13)],
    ];
    const bulk = (part: Muscle[], pad: number) => {
      for (const [x0, y0, x1, y1, r] of part) {
        const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const rad = r(t);
          if (rad >= 1.4) this.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad + pad);
        }
      }
    };
    const drawPart = (part: Muscle[], extra?: (pad: number) => void) => {
      ctx.fillStyle = '#ffffff';
      bulk(part, 1);
      extra?.(1);
      ctx.fillStyle = '#111111';
      bulk(part, 0);
      extra?.(0);
    };

    // Thin limbs (legs, joints) first, as before.
    ctx.fillStyle = '#ffffff';
    for (const g of segs) this.line(g[0], g[1], g[2], g[3], 4);
    if (!this.headImg) this.disc(headX, headY, HEAD_R / PX + 1);
    ctx.fillStyle = '#111111';
    for (const g of segs) this.line(g[0], g[1], g[2], g[3], 2);

    drawPart(ropeArm);
    // Fist wrapped around the rope.
    ctx.fillStyle = '#ffffff';
    this.disc(hx, hy, 3);
    ctx.fillStyle = '#111111';
    this.disc(hx, hy, 2);
    drawPart(torso, (pad) => this.disc(shx, shy, 4.2 + pad));
    // Pec line + abs, a few white pixels so the bulk reads as muscle.
    ctx.fillStyle = '#ffffff';
    const tx = (t: number) => shx + (px - shx) * t;
    const ty = (t: number) => shy + (py - shy) * t;
    for (const t of [0.32, 0.5, 0.66]) ctx.fillRect(Math.round(tx(t)), Math.round(ty(t)), 1, 1);
    drawPart(gunArm);

    // Gun.
    const img = this.gunImgs[this.weapon];
    if (img) {
      const w = WEAPONS[this.weapon];
      ctx.save();
      ctx.translate(Math.round(P(b.gx, ox)), Math.round(P(b.gy, oy)));
      ctx.rotate(this.gunAngle(b));
      if (b.face < 0) ctx.scale(1, -1);
      ctx.drawImage(img, -w.pivot[0], -w.pivot[1]);
      ctx.restore();
    }

    // Head last so the big M4 stock never hides the face.
    if (this.headImg) {
      // Frog head follows the body tilt and looks where the gun aims.
      const hs = this.headImg.width;
      ctx.save();
      ctx.translate(Math.round(headX), Math.round(headY));
      ctx.rotate(Math.atan2(b.uy, b.ux) - Math.PI / 2);
      if (b.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(this.headImg, -hs / 2, -hs / 2);
      ctx.restore();
    } else {
      this.disc(headX, headY, HEAD_R / PX);
    }

    if (this.flashT > 0) {
      const m = this.gunPoint(b, WEAPONS[this.weapon].muzzle);
      const mx = P(m.x, ox);
      const my = P(m.y, oy);
      const big = this.weapon === 1 ? 2 : 1;
      ctx.fillStyle = '#ffd23f';
      this.disc(mx + b.dx * 3 * big, my + b.dy * 3 * big, 3 * big);
      ctx.fillStyle = '#ffffff';
      this.disc(mx + b.dx * 2, my + b.dy * 2, 1 + big);
      ctx.fillStyle = '#ff9b1c';
      this.line(mx, my, mx + b.dx * 10 * big, my + b.dy * 10 * big, 1);
    }
  }

  private drawTracers(ox: number, oy: number) {
    const ctx = this.ctx;
    ctx.fillStyle = '#fff3a0';
    for (const t of this.tracers) {
      this.line(t.x0 / PX + ox, t.y0 / PX + oy, t.x1 / PX + ox, t.y1 / PX + oy, 1);
    }
  }

  // Two passes so smoke/debris sit behind the rig and fire/flashes on top.
  private drawParticles(ox: number, oy: number, front: boolean) {
    const ctx = this.ctx;
    const W = this.W;
    const H = this.H;
    for (const p of this.particles) {
      const isFront = p.k === K.Fire || p.k === K.Flash || p.k === K.Ring || p.k === K.Pixel;
      if (isFront !== front) continue;
      const x = p.x / PX + ox;
      const y = p.y / PX + oy;
      const pad = p.k === K.Ring || p.k === K.Flash || p.k === K.Slice ? p.s : 12;
      if (x < -pad || y < -pad || x > W + pad || y > H + pad) continue;
      const f = p.life / p.max;
      switch (p.k) {
        case K.Pixel:
        case K.Shell:
          ctx.fillStyle = p.c;
          ctx.fillRect(Math.round(x), Math.round(y), p.k === K.Shell ? 2 : p.s, p.s);
          break;
        case K.Fire: {
          const ci = Math.min(FIRE_COLORS.length - 1, Math.floor((1 - f) * FIRE_COLORS.length));
          ctx.fillStyle = FIRE_COLORS[ci];
          const s = Math.max(1, Math.round(p.s * (0.4 + f * 0.6)));
          ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
          break;
        }
        case K.Smoke: {
          ctx.globalAlpha = f > 0.66 ? 0.6 : f > 0.33 ? 0.4 : 0.2;
          ctx.fillStyle = p.c;
          const s = Math.round(p.s);
          ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
          ctx.globalAlpha = 1;
          break;
        }
        case K.Chunk: {
          const s = Math.max(1, Math.round(p.s / PX));
          ctx.setTransform(Math.cos(p.r), Math.sin(p.r), -Math.sin(p.r), Math.cos(p.r), Math.round(x), Math.round(y));
          if (p.e && s >= 3) {
            // Dark rim so light debris reads as rubble, not flat squares.
            ctx.fillStyle = p.e;
            ctx.fillRect(-s / 2, -s / 2, s, s);
            ctx.fillStyle = p.c;
            ctx.fillRect(-s / 2, -s / 2, s - 1, s - 1);
          } else {
            ctx.fillStyle = p.c;
            ctx.fillRect(-s / 2, -s / 2, s, s);
          }
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          break;
        }
        case K.Slice: {
          const w = p.s / PX;
          const h = p.h! / PX;
          ctx.setTransform(Math.cos(p.r), Math.sin(p.r), -Math.sin(p.r), Math.cos(p.r), Math.round(x), Math.round(y));
          try {
            ctx.drawImage(p.img!, p.sx!, p.sy!, p.sw!, p.sh!, -w / 2, -h / 2, w, h);
          } catch {
            // Image went away; skip.
          }
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          break;
        }
        case K.Letter: {
          ctx.fillStyle = p.c;
          ctx.font = `bold ${Math.max(5, Math.round(p.s / PX))}px monospace`;
          ctx.setTransform(Math.cos(p.r), Math.sin(p.r), -Math.sin(p.r), Math.cos(p.r), Math.round(x), Math.round(y));
          ctx.fillText(p.ch!, 0, 0);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          break;
        }
        case K.Ring: {
          ctx.fillStyle = p.c;
          this.circle(x, y, ((1 - f) * p.s) / PX + 2);
          ctx.fillStyle = '#ffd23f';
          this.circle(x, y, ((1 - f) * p.s * 0.8) / PX + 1);
          break;
        }
        case K.Flash:
          ctx.fillStyle = f > 0.5 ? '#ffffff' : p.c;
          this.disc(x, y, p.s / PX);
          break;
      }
    }
  }

  // ---------------------------------------------------------------- HUD

  private emitHud() {
    const hud: HudState = {
      state: this.state,
      weapon: this.weapon,
      ammo: this.ammo[this.weapon],
      mag: WEAPONS[this.weapon].mag,
      reloading: this.reloading,
    };
    const key = JSON.stringify(hud);
    if (key === this.lastHud) return;
    this.lastHud = key;
    this.cb.onHud(hud);
  }
}
