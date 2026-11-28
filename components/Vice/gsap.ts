'use client';

import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { SplitText } from 'gsap/SplitText';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollSmoother, ScrollToPlugin, SplitText);
}

/** Animate an element's text from 0 to `value` (integer counter). */
export function countUp(
  el: Element | null,
  value: number,
  vars: gsap.TweenVars = {},
): gsap.core.Tween | undefined {
  if (!el) return;
  const state = { v: 0 };
  el.textContent = '0';
  return gsap.to(state, {
    v: value,
    duration: 1.6,
    ease: 'power3.out',
    ...vars,
    onUpdate: () => {
      el.textContent = Math.round(state.v).toLocaleString('es');
    },
  });
}

export { gsap, useGSAP, ScrollTrigger, ScrollSmoother, SplitText };
