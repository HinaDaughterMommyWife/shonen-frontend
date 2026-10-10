/**
 * Camera shots and background looks for the tree tour.
 * No three.js import here: GSAP builds its timeline from these plain objects
 * before the 3D scene (loaded lazily) exists.
 */

export interface CamRig {
  /** Orbit angle around the tree axis (0 = front, +Z). */
  theta: number;
  /** Distance from the axis. */
  radius: number;
  /** Camera height. */
  y: number;
  /** Look-at point. */
  tx: number;
  ty: number;
  tz: number;
  /** Horizontal film offset (negative = subject on the right, positive = on the left). */
  shift: number;
}

export type ShotName = 'star' | 'body' | 'gifts';

export const SHOTS: Record<ShotName, CamRig> = {
  // shifts keep the subject next to the card: star right, body left, gifts centred
  star: { theta: -0.35, radius: 0.75, y: 1.12, tx: 0, ty: 1.06, tz: 0, shift: -5 },
  body: { theta: Math.PI * 3, radius: 1.5, y: 0.58, tx: 0, ty: 0.53, tz: 0, shift: 7 },
  // back side, where the gifts are
  // centred: looks at the gifts (y≈0.07, z≈-0.5), so they sit in the middle of the screen
  gifts: { theta: Math.PI * 5 - 0.15, radius: 1.2, y: 0.42, tx: 0, ty: 0.07, tz: -0.5, shift: 0 },
};

/** Background gradient in linear RGB: inner glow, outer edge, glow centre (0..1 of the screen). */
export interface BgState {
  ir: number;
  ig: number;
  ib: number;
  or: number;
  og: number;
  ob: number;
  cx: number;
  cy: number;
}

function srgbToLinear(c: number) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linear(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [srgbToLinear(((n >> 16) & 255) / 255), srgbToLinear(((n >> 8) & 255) / 255), srgbToLinear((n & 255) / 255)];
}

function look(inner: string, outer: string, cx: number, cy: number): BgState {
  const [ir, ig, ib] = linear(inner);
  const [or, og, ob] = linear(outer);
  return { ir, ig, ib, or, og, ob, cx, cy };
}

export const BG_SCENES: Record<ShotName, BgState> = {
  star: look('#5a3a12', '#0d0706', 0.63, 0.6), // warm gold glow on chocolate
  body: look('#123d26', '#060402', 0.36, 0.5), // holly green
  gifts: look('#6e1a1f', '#0d0706', 0.5, 0.68), // candy red
};
