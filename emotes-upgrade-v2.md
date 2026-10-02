# Emotes upgrade v2: de sprite sheets a un archivo por emote

Documento de análisis y propuesta para el rendimiento de `/emotes` (y de todo lugar que
use `EmoteDecorator`). Resume el diagnóstico, lo que ya se hizo (v1), las mediciones del
benchmark y el diseño recomendado para v2.

- Fecha del análisis: 2026-10-01
- Estado: **v1 implementado; v2 es una propuesta con benchmark, sin implementar.**
- Alcance del código: `shonen-frontend/`. La v2 además requiere cambios en el pipeline que
  genera los sheets (probablemente `shonen-upload-survey`; no se revisó).

---

## 1. Resumen

| | |
|---|---|
| Síntoma | `/emotes` va muy lenta con historial + varios canales; abrir un canal por primera vez tarda 2–10s en mostrar los emotes; con muchos emotes por grupo sigue habiendo lag. |
| Causa raíz | Cada canal es **un solo sprite sheet** WebP enorme. Mostrar un emote obliga a descargar y decodificar el sheet completo, y las animaciones (`background-position` con `steps(1)`) corren en el hilo principal. |
| Lo que NO era | El `insertRule` en `document.styleSheets[0]` no era el cuello principal. |
| v1 (hecho) | Recorte en Web Worker a un atlas PNG sin pérdida para pocos emotes; sheet directo para canales completos; precarga al hover; `preconnect`; límite de 4 canales. |
| v2 (propuesto) | Un archivo por emote (**tira de frames WebP + animación CSS `transform` con `steps(n)`**), generado en el pipeline desde los originales. |
| Por qué no `<img>` WebP animado | Mejor en memoria y en hilo principal, pero con muchos animados a la vez la CPU se dispara (hasta 7.4 núcleos en el benchmark). |
| Por qué no WASM/Rust en el navegador | No ataca la descarga, que es el cuello; añade codificación en cada visita. Rust solo tendría sentido como CLI del pipeline. |

---

## 2. Cómo funciona hoy

### 2.1 Datos
`app/emotes/page.tsx` descarga (con `revalidate: 3600`) un archivo msgpack desde
`EMOTES_TUTORIAL_IMAGE_URL` con la forma:

```ts
Record<channelKey, {
  username: string;
  filePaths: {
    static:   { fileURL: string; gridSize: number };
    animated: { fileURL: string; gridSize: number };
  };
  emotes: Record<name,
    | { x, y, width, height }                                         // estático
    | { x, y, width, height, frameCount, frameWidth, frameHeight,
        animationDuration }                                           // animado
  >;
}>
```

Hay 29 canales. Cada canal tiene dos sheets WebP: uno animado y uno estático.
Frames nativos de 128×128; el sheet animado de un canal pesa entre ~0.04MB (mido) y
~2.5MB (elis), con grillas de hasta 35×35 frames (4480×4480 px).

### 2.2 Render
`components/EmoteDecorator/EmoteDecorator.tsx` recorre el JSX, resuelve cada token
(`common/emoteResolver.ts`) y renderiza `EmoteSprite` por emote:
un `<div>` de `displaySize` px con `background-image` apuntando al sheet,
`background-size` escalado y, si es animado, una animación `@keyframes` con una entrada
por frame y `steps(1)`. Los efectos (`_SPIN`, `_MIRROR`, etc.) son clases/animaciones CSS
sobre el mismo `<div>` o un wrapper (`common/emotesEffects.ts`).

---

## 3. Diagnóstico

Mediciones sobre producción (`https://shonen-beta.vercel.app/emotes`, Chromium headless,
historial de 17 emotes + canal `aniastarlight`).

1. **Un emote cuesta el sheet completo.** Decodificado, un sheet ocupa:
   elis 4480² (~80MB), darkrai 3584² (~51MB), ds 3072² (~37MB), aniastarlight y twitch
   2560² (~26MB cada uno). El historial de ejemplo toca 6 canales, así que suma ~245MB de
   imagen decodificada solo para ~64 emotes.
2. **Se excede el presupuesto de caché de imagen/GPU de Chrome.** Los sheets se descartan
   y se vuelven a decodificar mientras corren las animaciones. Por eso el lag depende de la
   combinación de canales y no de la cantidad de emotes.
3. **Las animaciones corren en el hilo principal.** Animar `background-position` fuerza
   recálculo de estilos y repintado en cada paso (con 8 canales abiertos: 972ms de
   recálculo de estilos por cada 8s).
4. **Montaje innecesario.** Antes de leer los filtros guardados, `EmotesShowcase`
   montaba un instante el canal por defecto (`darkrai`, 87 emotes), pidiendo su sheet.
5. **La red domina la primera apertura de un canal.** El host de los sheets (`ufs.sh`)
   tarda 0.6–1.3s en empezar a responder y los sheets pesan 2.4–6.7MB (swordshift
   6.7MB). Medido desde el contenedor: 3.5–7s por sheet, con picos de 13s+. Esto no se
   arregla desde el frontend.

---

## 4. v1: lo ya implementado

### 4.1 Cambios
- `lib/emoteSprite.worker.ts`: un Web Worker descarga cada sheet una vez, copia 1:1
  (resolución nativa) solo los frames de los emotes pedidos a un **atlas PNG sin
  pérdida** y libera el sheet. El canvas usa `willReadFrequently` para quedarse en CPU;
  si no, un canvas con GPU deja el sheet entero cacheado como textura.
- `lib/emoteSpriteCache.ts`:
  - agrupa los pedidos del mismo tick por sheet;
  - **regla de densidad** (`DENSE_SHEET_RATIO = 0.3`): si se piden ≥30% de los frames de
    un sheet (abrir un canal), se usa el sheet original directo, porque recodificar un
    atlas casi del mismo tamaño solo añadía ~3s;
  - keyframes en un `<style>` propio (no en el CSS de Tailwind);
  - `warmEmoteSheet()` precarga el sheet con `new Image()` (misma entrada de caché que el
    fondo CSS; con `fetch()` el sheet se descargaba dos veces);
  - fallback al sheet completo si no hay `Worker`/`OffscreenCanvas` o el worker falla.
- `components/EmoteDecorator/EmoteSprite.tsx`: renderiza un emote; inserta keyframes en
  `useInsertionEffect`.
- `components/EmoteDecorator/EmoteDecorator.tsx`: delega en `EmoteSprite`.
- `components/EmotesShowcase/EmotesShowcase.tsx`: no monta secciones de canal hasta
  `ready`; precarga al hover/foco de un chip; **máximo 4 canales activos** (si se elige un
  quinto sale el más antiguo; los filtros guardados con más de 4 se recortan a los 4 más
  recientes).
- `app/emotes/page.tsx`: `preconnect` al host de los sheets (con y sin `crossorigin`,
  porque el fetch del worker y el fondo CSS usan sockets distintos).

### 4.2 Resultados de v1
Historial + `aniastarlight`, producción vs build local (`next start`), Chromium headless
con GPU emulada:

| Medida | Antes | Después |
|---|---|---|
| `cc/image_memory` | 437MB | 35MB (67MB tras usar el sheet completo de aniastarlight) |
| `discardable` | 430MB | 62MB |
| `gpu/transfer_cache` | 288MB | 46MB |
| malloc | ~480MB | ~250MB |
| Calidad | | diferencia de píxeles **0** a DPR 1 y 2 (mismo frame congelado) |

### 4.3 Intentos descartados
- **Modo de foco** (atenuar a 50% y pausar los grupos no activos si había >4 canales,
  activo por hover o por detección de scroll en móvil). Funcionaba y bajaba la CPU ~70%
  con 8 canales (1184ms vs 4068ms por 8s), pero se descartó por decisión de producto en
  favor del límite de 4 canales.
- **Codificar WebP/AVIF en el navegador** (con o sin WASM/Rust): ver sección 7.

### 4.4 Límite que queda
La v1 no cambia el modelo: sigue habiendo un sheet por canal. Con 4 canales abiertos
(~360 emotes) el sheet completo se decodifica igual y las animaciones siguen en el hilo
principal. Ahí es donde sigue el lag.

---

## 5. Benchmark de formatos

### 5.1 Qué se midió
Una página aislada (`temp-pw/bench/index.html`) renderiza los mismos **360 emotes de 4
canales** (elis, darkrai, ds, swrd; 145 animados, ~4074 frames) con distintos métodos, en
`flex-wrap`, 64px por emote, 8px de separación. Los archivos se generan desde los sheets
actuales, a resolución nativa (128px), y se sirven en local para aislar la red.

Métodos:
- **sheet**: el actual (`<div>` con fondo = sheet original + `@keyframes` de
  `background-position`).
- **webp**: un **WebP animado** por emote, sin pérdida, en un `<img>`.
- **webpq**: igual, con pérdida suave (calidad 90).
- **strip**: una **tira horizontal** por emote (PNG sin pérdida) en un `<div>` con
  `overflow: hidden`, animada con `transform: translate3d(-100%, 0, 0)` y `steps(n)`.
- **stripw**: igual que strip, con la tira en WebP sin pérdida.

Cada corrida: carga completa, 4s de reposo y 8s de medición con métricas del hilo
principal (CDP `Performance`), un trace de Chrome, `cputimes` de todos los procesos de
Chromium y un volcado `memory-infra`. Dos tamaños de ventana: **900px** de alto
(~150 emotes visibles) y **1800px** (~300 visibles).

### 5.2 Resultados

Ventana de 900px:

| Método | fps | Hilo principal (ms/8s) | Estilos (ms/8s) | CPU total (núcleos) | Memoria de imagen |
|---|---|---|---|---|---|
| sheet | 60 | 1900 | 556 | 3.0 | ~263MB |
| webp | 60 | 175 | 0 | 1.38 | ~19MB |
| webpq | 60 | 176 | 0 | 1.38 | ~18MB |
| strip | 60 | 1048 | 432 | 1.0 | ~62MB |
| stripw | 60 | 898 | 379 | 1.0 | ~61MB |

Ventana de 1800px (casi todo visible):

| Método | fps | Hilo principal (ms/8s) | CPU total (núcleos) | Memoria de imagen |
|---|---|---|---|---|
| sheet | **1.8** (frames de hasta 767ms) | 9380 | 1.5 | 444MB (+ 670MB `discardable`) |
| webp | 60 | 207 | **7.38** | ~31MB |
| webpq | 60 | 173 | **7.0** | ~32MB |
| strip | 60 | 1058 | 3.13 | ~130MB |
| stripw | 60 | 1050 | 3.0 | ~120MB |

(Con 3000px de alto: sheet 1.9 fps; webp 60 fps con ~8s de decodificación por 8s de
trace; strip 60 fps.)

### 5.3 Lectura
- **sheet** colapsa cuando hay muchos emotes a la vez (1.8 fps). Es el lag actual.
- **`<img>` WebP animado**: casi no usa el hilo principal ni memoria, pero Chrome decodifica
  cada frame sobre la marcha y, con cientos de animados, **no puede cachear los frames
  decodificados**: la CPU en hilos de trabajo sube a ~7 núcleos. Los fps engañan; en un
  equipo flojo o en móvil se notaría en calor, batería y competencia con otros hilos.
- **Tira + `transform`**: la CPU es la más baja y estable, sin colapso. Sigue habiendo
  ~1s de hilo principal por 8s (los `steps()` sobre `transform` no quedan 100% en el
  compositor), y la memoria de imagen es moderada porque la tira se decodifica una vez.
- **Formato (sin pérdida vs q90)**: no cambia CPU ni memoria; la decodificación es por
  frame, no por formato. Solo cambia el peso en red.
- Se verificó que el WebP animado **cambia de frame igual que el sheet** (capturas
  seriadas con 5–6 frames distintos por emote en ambos métodos).

### 5.4 Límites de la medición
- Chromium headless con SwiftShader (GPU por software): exagera el costo de
  raster/GPU. Sirve para comparar, no para predecir fps en una GPU real.
- Archivos servidos en local: la red no entra en la comparación.
- Los archivos se generaron desde sheets que **ya tienen pérdida**. Es válido para
  medir CPU y memoria; para producción hay que partir de los originales (ver 6.2).
- No se midió el comportamiento en un móvil real.

---

## 6. Propuesta v2: tira de frames por emote

### 6.1 Idea
Cada emote es **una imagen estática** (para los animados, sus frames en fila) servida
como archivo propio. El cliente solo baja los emotes que muestra, y la animación es CSS:

```html
<!-- animado: n frames de S px de ancho -->
<div style="width:S px; height:S px; overflow:hidden; position:relative">
  <div style="
    width:calc(S px * n); height:S px;
    background:url(.../emote-strip.webp) no-repeat;
    background-size:calc(S px * n) S px;
    will-change:transform;
    animation:emote-strip {duration}ms steps(n) infinite"></div>
</div>
```

```css
@keyframes emote-strip { to { transform: translate3d(-100%, 0, 0); } }
```

- `translate3d(-100%)` es relativo al ancho de la tira (`S × n`), y `steps(n)` da `n`
  posiciones: frames `0 … n-1`. Una sola `@keyframes` global sirve para todos los emotes;
  ya no hay una regla por emote ni inserción dinámica de CSS.
- Los emotes estáticos y los animados de 1 frame son un `<img>`/fondo simple.
- Los efectos (`_SPIN`, `_MIRROR`, …) siguen aplicándose al wrapper existente.

### 6.2 Pipeline (fuera de este repo)
1. **Partir de los originales** (GIF/PNG/frames de Twitch), **no de los sheets**: los
   sheets actuales ya son WebP con pérdida y recodificarlos acumula pérdida generacional,
   visible en bordes y alpha.
2. Por emote animado, generar una **tira WebP** (frames en fila, resolución nativa 128px)
   y, para los estáticos, una imagen WebP/PNG simple.
3. Calidad/peso: en el benchmark, sin pérdida da ~65MB para 137 tiras y con pérdida
   suave (q90) el WebP animado ~19MB, frente a 13MB de los sheets de esos 4 canales.
   Hay que decidir el ajuste (sin pérdida, near-lossless o q alto) mirando el resultado
   real sobre los originales.
4. **Límite de dimensión de WebP: 16383 px.** Con frames de 128px, `n ≤ 127`. El máximo
   actual es 101 (darkrai) y 68 (elis), pero el pipeline debe usar dos filas si algún
   emote lo supera.
5. Herramientas: libwebp (`img2webp`/`gif2webp`), `ffmpeg` (`libwebp_anim`) o `sharp`
   alcanzan; no hace falta Rust. En el prototipo se usó `sharp` para recortar y `ffmpeg`
   para el WebP animado.

### 6.3 Cambio de datos
Cada entrada de emote en el msgpack ganaría una URL y la cantidad de frames (nombres
tentativos):

```ts
interface AnimatedEmote {
  // …campos actuales…
  src: string;        // URL de la tira (o imagen) de este emote
  frames: number;     // n; 1 = estático
}
```

`filePaths`/`gridSize` y las coordenadas `x, y` dejan de usarse para renderizar. Conviene
mantenerlos durante la transición para poder hacer fallback por emote.

### 6.4 Cambio en la app
- `EmoteSprite.tsx`: renderiza el `<div>` de la tira (o el `<img>`); desaparecen
  `useSyncExternalStore`, el worker, el atlas, `emoteSpriteCache.ts` (salvo quizá
  `warm`) y la inserción dinámica de keyframes.
- `EmoteDecorator.tsx`: sin cambios de lógica (resolución de tokens y efectos).
- Carga: montar el fondo/`<img>` de cada emote solo cuando entra en pantalla
  (`IntersectionObserver` o `loading="lazy"` si se usa `<img>`), para no descargar
  canales enteros.

### 6.5 Qué se gana
- **Primera apertura de canal**: se baja solo lo visible, en archivos chicos, en
  paralelo, en vez de un sheet de 2.4–6.7MB.
- **Memoria**: sin sheets de decenas de MB; cada tira se decodifica una vez.
- **Sin cliff** por exceso de sheets en el caché de imagen.
- **Menos código**: se elimina el worker, el atlas, la regla de densidad y la
  inserción dinámica de CSS.

### 6.6 Riesgos y puntos abiertos
- **Disponibilidad de los originales.** Si solo existen los sheets, hay que decidir si
  se acepta la pérdida generacional o se re-subir los originales.
- **Hosting.** Las tiras deberían servirse con `Cache-Control` largo e inmutable; evaluar
  si siguen en `ufs.sh` (lento al primer byte) o pasan a otro CDN.
- **Muchas peticiones pequeñas** (HTTP/2 las maneja bien, pero hay que verlo con 4
  canales abiertos).
- **Hilo principal.** La tira sigue costando ~1s por 8s con ~150 emotes. Si molesta,
  opciones: pausar con `IntersectionObserver` lo que no se ve, o un único `<canvas>` con
  un solo `requestAnimationFrame`. No se probaron.
- **Memoria por tira.** Una tira decodificada ocupa `128 × 128 × 4 × n` bytes (6.5MB para
  100 frames). Reducir el frame a 64px baja la memoria 4×, pero a DPR 2 se pierde nitidez;
  hoy se muestra el frame nativo y el navegador lo reduce.
- **Tiempos por frame uniformes.** Hoy `animationDuration / frameCount`; las tiras
  mantienen ese comportamiento. Los delays por frame distintos solo se conservarían con
  WebP animado.
- **Placeholder de carga.** La caja del emote queda vacía mientras llega la imagen.
  Un shimmer/pulso de opacidad es barato (compositor) y mejora la percepción; un sheet
  estático liviano como póster solo sirve si el estático incluye el primer frame de los
  animados (**sin verificar**).

---

## 7. Alternativas evaluadas y descartadas

| Alternativa | Veredicto |
|---|---|
| **`<img>` WebP animado por emote** | Excelente en memoria e hilo principal, pero ~7 núcleos de CPU con cientos de animados. Válido solo si los emotes simultáneos son pocos. |
| **Codificar WebP animado en el navegador** | El navegador solo exporta WebP estático (`convertToBlob`); el animado necesita un codificador WASM. Cuesta segundos de CPU por visita, justo en la primera apertura. |
| **Helper en Rust/WASM (webp/AVIF)** | No ataca la descarga del sheet completo, que es el cuello. `webp` animado exige enlazar libwebp (C) a `wasm32`; `ravif`/`rav1e` es muy lento en WASM; AVIF animado cuesta más CPU al decodificar y, sin pérdida, pesa más. Si se quiere Rust, que sea un CLI nativo del pipeline. |
| **Service Worker** | No sirve para procesar (ya hay Web Worker; el SW no controla la primera visita y se apaga al estar inactivo). Para caché solo ayuda a la 2.ª visita, y el host ya tiene `max-age` de 1 día. Precargar canales en segundo plano son ~60MB para los 28 canales: no. |
| **Modo de foco** (atenuar + pausar grupos) | Bajaba la CPU, pero se descartó por decisión de producto; reemplazado por el límite de 4 canales. |

---

## 8. Plan sugerido

1. **Ya (este repo):** shimmer de carga en `EmoteSprite` mientras llega la imagen.
2. **Prototipo corto:** tiras generadas desde los originales con el ajuste de calidad
   elegido; comparar contra el actual con el benchmark (CPU, memoria, tiempo hasta ver
   los emotes) y revisar el resultado visual a DPR 1 y 2.
3. **Pipeline:** generar las tiras por emote y publicar la URL por emote en el msgpack,
   manteniendo `filePaths` para fallback.
4. **App:** migrar `EmoteSprite` a la tira, con carga al entrar en pantalla; quitar el
   worker y el atlas cuando la migración esté completa.
5. **Medir** en un móvil real (no solo emulado) antes de dar por cerrado.

---

## 9. Cómo reproducir las mediciones

Todo corre dentro del contenedor `playwright` (ver `.claude/CLAUDE.md` y
`docker-compose.yml`); los scripts viven en `temp-pw/` (ignorado por git; si se quieren
conservar, hay que moverlos a un directorio versionado).

- `temp-pw/bench/gen.cjs`: descarga los sheets de 4 canales, recorta los frames y genera
  `webp/` (WebP animado sin pérdida, con `ffmpeg`/`libwebp_anim`), `strip/` (PNG),
  `png/` (estáticos) y `manifest.json`. `genq.cjs` genera `webpq/` (q90). Las tiras WebP
  (`stripw/`) se generan con `sharp` a partir de `strip/`.
- `temp-pw/bench/index.html`: renderiza el mismo conjunto con `?mode=sheet|webp|webpq|strip|stripw|frozen`.
- `temp-pw/bench/bench.cjs <modo> <alto>`: carga la página y mide fps, hilo principal,
  trace, CPU total (`ps cputimes`) y memoria (`memory-infra`).
- `temp-pw/bench/anim.cjs`: comprueba que los WebP animados cambian de frame igual que el
  sheet.

Servir y ejecutar (desde la raíz del monorepo):

```bash
(cd temp-pw/bench && python3 -m http.server 3108 --bind 0.0.0.0) &
docker compose exec -T \
  -e NODE_PATH=/root/.npm/_npx/<hash>/node_modules playwright \
  node /work/temp-pw/bench/bench.cjs strip 1800
```

Otros scripts de v1 en `temp-pw/`: `trace.cjs` (trace de frames), `memdump.cjs`
(`memory-infra` de la página real), `pixel.cjs` (comparación píxel a píxel contra
producción), `open.cjs` (tiempo de aparición al abrir un canal), `max4.cjs` (límite de 4
canales).

Notas de método: usar `waitUntil: 'load'` (no `networkidle`, que no se alcanza con los
sheets cargando); en el contenedor, las URLs del host se alcanzan con
`host.docker.internal`; y recordar que `next dev` y `next start` comparten `.next`, así
que conviene volver a hacer `pnpm build` antes de `next start` si se corrió `dev`.
