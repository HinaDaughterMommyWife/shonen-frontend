/**
 * three.js scene for the "Más gustados" tree tour (ported from test-3d/src/scroll.js + background.js).
 * GSAP tweens the plain `cam` and `bg` objects; this module only reads them and renders.
 * Loaded with a dynamic import so three.js stays out of the main bundle.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BgState, CamRig } from './treeShots';

export const TREE_MODEL_URL = '/navidad/tree.glb';

export interface TreeScene {
  /** Apply `cam` to the camera. Call after tweening it. */
  apply: () => void;
  setSize: (width: number, height: number) => void;
  setRunning: (running: boolean) => void;
  dispose: () => void;
}

/**
 * @param cam camera rig, tweened from outside (GSAP)
 * @param bg background look, tweened from outside (GSAP)
 */
export function createTreeScene(
  canvas: HTMLCanvasElement,
  cam: CamRig,
  bg: BgState,
  onModelLoaded?: () => void,
): TreeScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.6;

  const key = new THREE.DirectionalLight(0xfff1dd, 2.2);
  scene.add(key);
  // cool back light separates the tree from the dark background
  const rim = new THREE.DirectionalLight(0x9fb8ff, 1.2);
  scene.add(rim);

  const background = createBackground(scene, renderer, bg);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);

  function apply() {
    camera.position.set(Math.sin(cam.theta) * cam.radius, cam.y, Math.cos(cam.theta) * cam.radius);
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    // lights orbit with the camera so the face we look at is always lit
    key.position.set(Math.sin(cam.theta + 0.6) * 3, 3, Math.cos(cam.theta + 0.6) * 3);
    rim.position.set(-Math.sin(cam.theta) * 3, 2, -Math.cos(cam.theta) * 3);
    // wide screens shift more; narrow (mobile) screens keep the subject centred
    camera.filmOffset = cam.shift * Math.min(1, Math.max(0, (camera.aspect - 0.8) / 0.9));
    camera.updateProjectionMatrix();
  }

  let disposed = false;
  const loader = new GLTFLoader();
  loader.load(TREE_MODEL_URL, (gltf) => {
    if (disposed) return;
    scene.add(gltf.scene);
    const star = gltf.scene.getObjectByName('star') as THREE.Mesh | undefined;
    const mat = star?.material as THREE.MeshStandardMaterial | undefined;
    if (mat) {
      mat.emissive = new THREE.Color(0xffc34d);
      mat.emissiveIntensity = 0.5;
    }
    onModelLoaded?.();
  });

  function setSize(width: number, height: number) {
    if (!width || !height) return;
    camera.aspect = width / height;
    renderer.setSize(width, height, false);
    apply();
  }

  const clock = new THREE.Clock();
  function frame() {
    background.update(clock.getElapsedTime());
    renderer.render(scene, camera);
  }

  let running = false;
  function setRunning(next: boolean) {
    if (next === running) return;
    running = next;
    renderer.setAnimationLoop(running ? frame : null);
  }

  apply();

  return {
    apply,
    setSize,
    setRunning,
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}

/**
 * Background: full-screen radial gradient (tweened per shot) plus warm bokeh
 * discs around the tree that drift up, twinkle and parallax as the camera orbits.
 */
function createBackground(scene: THREE.Scene, renderer: THREE.WebGLRenderer, bg: BgState) {
  const gradient = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uInner: { value: new THREE.Color() },
        uOuter: { value: new THREE.Color() },
        uCenter: { value: new THREE.Vector2() },
        uRes: { value: new THREE.Vector2() },
      },
      vertexShader: /* glsl */ `
        void main() { gl_Position = vec4(position.xy, 0.9999, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uInner, uOuter;
        uniform vec2 uCenter, uRes;
        void main() {
          vec2 uv = gl_FragCoord.xy / uRes;
          vec2 d = (uv - uCenter) * vec2(uRes.x / uRes.y, 1.0);
          float glow = exp(-dot(d, d) * 3.2);
          vec3 col = mix(uOuter, uInner, glow);
          // tiny dither so the gradient does not band on 8-bit screens
          col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  gradient.frustumCulled = false;
  gradient.renderOrder = -10;
  scene.add(gradient);

  const COUNT = 160;
  const palette = ['#f2b544', '#ffcf6b', '#e50914', '#fff4e0', '#2fd06f'].map((c) => new THREE.Color(c));
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    // shell outside the camera orbit (max radius 1.5), so lights stay behind the tree
    const a = Math.random() * Math.PI * 2;
    const r = 2.8 + Math.random() * 4.5;
    pos.set([Math.cos(a) * r, -1.2 + Math.random() * 4.4, Math.sin(a) * r], i * 3);
    col.set(palette[(Math.random() * palette.length) | 0].toArray(), i * 3);
    seed.set([Math.random(), 0.4 + Math.random() * 1.2, Math.random() * Math.PI * 2], i * 3); // size, speed, phase
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));

  const bokeh = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 seed;
        uniform float uTime, uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + 1.2 + uTime * 0.03 * seed.y, 4.4) - 1.2;
          p.x += sin(uTime * 0.2 * seed.y + seed.z) * 0.08;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (60.0 + seed.x * 220.0) * uScale / -mv.z;
          vColor = color;
          vAlpha = (0.3 + 0.35 * seed.x) * (0.65 + 0.35 * sin(uTime * seed.y + seed.z));
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          float disc = smoothstep(1.0, 0.82, r);
          float rim = smoothstep(0.7, 0.92, r) * disc;
          gl_FragColor = vec4(vColor, (disc * 0.55 + rim * 0.45) * vAlpha);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  bokeh.frustumCulled = false;
  bokeh.renderOrder = -5;
  scene.add(bokeh);

  const g = (gradient.material as THREE.ShaderMaterial).uniforms;
  const b = (bokeh.material as THREE.ShaderMaterial).uniforms;
  return {
    update(time: number) {
      g.uInner.value.setRGB(bg.ir, bg.ig, bg.ib);
      g.uOuter.value.setRGB(bg.or, bg.og, bg.ob);
      g.uCenter.value.set(bg.cx, bg.cy);
      renderer.getDrawingBufferSize(g.uRes.value);
      b.uTime.value = time;
      b.uScale.value = renderer.getPixelRatio() * (renderer.domElement.clientHeight / 900);
    },
  };
}
