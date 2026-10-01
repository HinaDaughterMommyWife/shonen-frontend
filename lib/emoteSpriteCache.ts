import type { Emote } from '@/common/emotes';
import type { SliceRequest, SliceRequestEmote, SliceResponse } from './emoteSprite.worker';

// Everything is in source pixels; EmoteSprite scales to the display size.
export interface EmoteSpriteSheet {
    url: string;
    sheetWidth: number;
    sheetHeight: number;
    frameWidth: number;
    frameHeight: number;
    frames: [number, number][];
    sliced: boolean;
}

interface SourceInfo {
    sheetURL: string;
    gridSize: number;
    emote: Emote;
}

interface Entry {
    sprite: EmoteSpriteSheet | null;
    source: SourceInfo;
    listeners: Set<() => void>;
}

const entries = new Map<string, Entry>();
const pendingBySheet = new Map<string, SliceRequestEmote[]>();
let flushScheduled = false;
let worker: Worker | null = null;
let workerBroken = false;

// Sheets already shown whole (see flush). Once the browser holds one decoded anyway,
// later emotes from it reuse it instead of paying for another repack.
const fullSheets = new Set<string>();

// Repacking only pays off when a small part of a sheet is on screen (history, search).
// Opening a channel shows nearly all of its sheet: the atlas would be as big as the
// sheet itself, and decoding + re-encoding it only delays the first paint by seconds.
const DENSE_SHEET_RATIO = 0.3;

const entryKey = (sheetURL: string, name: string) => `${sheetURL}|${name}`;

// Same frame walk the original sheet keyframes used: row-major over the sheet grid,
// starting at the emote's (x, y), wrapping once past the right edge.
function sourceFrames({ emote, gridSize }: SourceInfo) {
    if (!('frameCount' in emote)) {
        return { frameWidth: emote.width, frameHeight: emote.height, frames: [[emote.x, emote.y]] as [number, number][] };
    }

    const { frameCount, frameWidth, frameHeight, x, y } = emote;
    const totalWidth = gridSize * frameWidth;
    const frames: [number, number][] = [];

    for (let i = 0; i < frameCount; i++) {
        let posX = x + (i % gridSize) * frameWidth;
        let posY = y + Math.floor(i / gridSize) * frameHeight;
        if (posX >= totalWidth) {
            posX -= totalWidth;
            posY += frameHeight;
        }
        frames.push([posX, posY]);
    }

    return { frameWidth, frameHeight, frames };
}

// Fallback: point straight at the full channel sheet (pre-slicing behavior).
function fullSheetSprite(source: SourceInfo): EmoteSpriteSheet {
    const { frameWidth, frameHeight, frames } = sourceFrames(source);
    return {
        url: source.sheetURL,
        sheetWidth: source.gridSize * frameWidth,
        sheetHeight: source.gridSize * frameHeight,
        frameWidth,
        frameHeight,
        frames,
        sliced: false,
    };
}

function canSlice() {
    return !workerBroken && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
}

function settle(entry: Entry, sprite: EmoteSpriteSheet) {
    entry.sprite = sprite;
    entry.listeners.forEach(listener => listener());
}

function failAll() {
    workerBroken = true;
    entries.forEach(entry => {
        if (!entry.sprite) settle(entry, fullSheetSprite(entry.source));
    });
}

function getWorker() {
    if (worker) return worker;

    worker = new Worker(new URL('./emoteSprite.worker.ts', import.meta.url));
    worker.onerror = failAll;
    worker.onmessage = ({ data }: MessageEvent<SliceResponse>) => {
        if ('error' in data) {
            data.names.forEach(name => {
                const entry = entries.get(entryKey(data.url, name));
                if (entry) settle(entry, fullSheetSprite(entry.source));
            });
            return;
        }

        // One atlas per batch: every emote of this batch shares the same image.
        const atlasURL = URL.createObjectURL(data.blob);
        Object.entries(data.frames).forEach(([name, frames]) => {
            const entry = entries.get(entryKey(data.url, name));
            if (!entry) return;

            const { frameWidth, frameHeight } = sourceFrames(entry.source);
            settle(entry, {
                url: atlasURL,
                sheetWidth: data.width,
                sheetHeight: data.height,
                frameWidth,
                frameHeight,
                frames,
                sliced: true,
            });
        });
    };

    return worker;
}

// Batch every emote requested in the same tick so each sheet is decoded once and
// repacked into a single atlas, or shown whole when most of it is needed.
function flush() {
    flushScheduled = false;
    const batches = Array.from(pendingBySheet);
    pendingBySheet.clear();

    const toSlice: [string, SliceRequestEmote[]][] = [];
    for (const [url, emotes] of batches) {
        const batchEntries = emotes.map(({ name }) => entries.get(entryKey(url, name))!);
        const gridSize = batchEntries[0].source.gridSize;
        const frameCount = emotes.reduce((sum, e) => sum + e.frames.length, 0);

        if (frameCount >= gridSize * gridSize * DENSE_SHEET_RATIO) {
            fullSheets.add(url);
            batchEntries.forEach(entry => settle(entry, fullSheetSprite(entry.source)));
        } else {
            toSlice.push([url, emotes]);
        }
    }

    if (toSlice.length === 0) return;
    try {
        const w = getWorker();
        toSlice.forEach(([url, emotes]) => w.postMessage({ url, emotes } satisfies SliceRequest));
    } catch {
        failAll();
    }
}

// Sheets are multi-MB and the host is slow to answer: start the download on hover/focus
// so the click mostly finds it ready. An Image issues the exact same request as the CSS
// background (no-cors, with credentials), so both share one cache entry; a fetch() would
// be keyed differently and download the sheet twice. Image elements decode lazily, so
// this costs network only.
const warmedSheets = new Map<string, HTMLImageElement>();

export function warmEmoteSheet(sheetURL: string | undefined) {
    if (!sheetURL || warmedSheets.has(sheetURL)) return;
    const image = new Image();
    image.onerror = () => warmedSheets.delete(sheetURL);
    image.src = sheetURL;
    warmedSheets.set(sheetURL, image);
}

export function getEmoteSprite(sheetURL: string, name: string): EmoteSpriteSheet | null {
    return entries.get(entryKey(sheetURL, name))?.sprite ?? null;
}

export function subscribeEmoteSprite(sheetURL: string, name: string, source: Omit<SourceInfo, 'sheetURL'>, listener: () => void) {
    const key = entryKey(sheetURL, name);
    let entry = entries.get(key);

    if (!entry) {
        entry = { sprite: null, source: { sheetURL, ...source }, listeners: new Set() };
        entries.set(key, entry);

        if (!canSlice() || fullSheets.has(sheetURL)) {
            // useSyncExternalStore re-reads the snapshot right after subscribing.
            entry.sprite = fullSheetSprite(entry.source);
        } else {
            const { frameWidth, frameHeight, frames } = sourceFrames(entry.source);
            const list = pendingBySheet.get(sheetURL) ?? [];
            list.push({ name, frameWidth, frameHeight, frames });
            pendingBySheet.set(sheetURL, list);

            if (!flushScheduled) {
                flushScheduled = true;
                queueMicrotask(flush);
            }
        }
    }

    const listeners = entry.listeners;
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

// Keyframes live in their own <style> tag instead of being appended to the app's main
// stylesheet, so each insert doesn't invalidate the whole Tailwind rule set.
let keyframesSheet: CSSStyleSheet | null = null;
const injectedKeyframes = new Set<string>();

export function keyframesName(name: string, displaySize: number, sliced: boolean) {
    return `emote-${displaySize}-${name.replace(/[^\w-]/g, '_')}${sliced ? '' : '-sheet'}`;
}

export function ensureKeyframes(keyframeName: string, positions: [number, number][]) {
    if (injectedKeyframes.has(keyframeName)) return;

    if (!keyframesSheet) {
        const style = document.createElement('style');
        style.dataset.emoteKeyframes = '';
        document.head.appendChild(style);
        keyframesSheet = style.sheet!;
    }

    const steps = positions
        .map(([x, y], i) => `${(i / positions.length) * 100}% { background-position: -${x}px -${y}px; }`)
        .join('');
    keyframesSheet.insertRule(`@keyframes ${keyframeName} {${steps}}`, keyframesSheet.cssRules.length);
    injectedKeyframes.add(keyframeName);
}
