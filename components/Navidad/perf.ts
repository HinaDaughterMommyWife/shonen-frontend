/**
 * Low-power detection for users with hardware acceleration turned off.
 * Without a GPU, WebGL runs on a software renderer (SwiftShader / llvmpipe) or not at all,
 * and transform-based smooth scrolling repaints the whole page on the CPU every frame.
 */

let cached: boolean | undefined;

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i;

export function isLowPower(): boolean {
  if (cached !== undefined) return cached;
  if (typeof window === 'undefined') return false;

  cached = detect();
  return cached;
}

function detect(): boolean {
  try {
    const canvas = document.createElement('canvas');
    // fails when the browser would fall back to a slow (software) context
    const fast = canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!fast) return true;

    const info = fast.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(fast.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    fast.getExtension('WEBGL_lose_context')?.loseContext();
    return SOFTWARE_RENDERER.test(renderer);
  } catch {
    return true;
  }
}
