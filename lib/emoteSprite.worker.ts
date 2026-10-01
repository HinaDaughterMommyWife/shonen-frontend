// Repacks the emotes actually on screen out of a channel's sprite sheet, off the main
// thread.
//
// A channel sheet packs every emote frame of that channel into one huge image (up to
// 4480x4480, ~80MB once decoded). Pointing CSS straight at it makes the page keep the
// whole decoded sheet alive just to show one or two emotes from it, and a handful of
// channels (e.g. a mixed history) blows past the browser's image decode / GPU budget,
// so sheets get evicted and re-decoded while the animations run. Here each sheet is
// decoded once, the frames of the requested emotes are copied 1:1 (native resolution,
// lossless PNG) into one compact atlas, and the big bitmap is released immediately.

export interface SliceRequestEmote {
    name: string;
    frameWidth: number;
    frameHeight: number;
    // Top-left corner of each frame inside the source sheet, in source pixels.
    frames: [number, number][];
}

export interface SliceRequest {
    url: string;
    emotes: SliceRequestEmote[];
}

export type SliceResponse =
    | {
        url: string;
        blob: Blob;
        width: number;
        height: number;
        // Top-left corner of each frame inside the atlas, per emote name.
        frames: Record<string, [number, number][]>;
    }
    | { url: string; names: string[]; error: true };

const ctx = self as unknown as {
    onmessage: ((event: MessageEvent<SliceRequest>) => void) | null;
    postMessage: (message: SliceResponse) => void;
};

ctx.onmessage = async ({ data: { url, emotes } }) => {
    let sheet: ImageBitmap | null = null;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        sheet = await createImageBitmap(await response.blob());

        // Uniform cells on a square-ish grid: keeps the atlas well under GPU max
        // texture sizes and every frame offset a whole multiple of the cell.
        const cellWidth = Math.max(...emotes.map(e => e.frameWidth));
        const cellHeight = Math.max(...emotes.map(e => e.frameHeight));
        const totalFrames = emotes.reduce((sum, e) => sum + e.frames.length, 0);
        const cols = Math.ceil(Math.sqrt(totalFrames));
        const rows = Math.ceil(totalFrames / cols);

        const canvas = new OffscreenCanvas(cols * cellWidth, rows * cellHeight);
        // willReadFrequently keeps the canvas on the CPU: a GPU-backed canvas would upload
        // the whole source sheet as a texture and keep it cached, defeating the point.
        const g = canvas.getContext('2d', { willReadFrequently: true });
        if (!g) throw new Error('no 2d context');
        g.imageSmoothingEnabled = false;

        const frames: Record<string, [number, number][]> = {};
        let cell = 0;

        for (const { name, frameWidth, frameHeight, frames: source } of emotes) {
            frames[name] = source.map(([sx, sy]) => {
                const dx = (cell % cols) * cellWidth;
                const dy = Math.floor(cell / cols) * cellHeight;
                cell++;
                g.drawImage(sheet!, sx, sy, frameWidth, frameHeight, dx, dy, frameWidth, frameHeight);
                return [dx, dy];
            });
        }

        const blob = await canvas.convertToBlob({ type: 'image/png' });
        ctx.postMessage({ url, blob, width: canvas.width, height: canvas.height, frames });
    } catch {
        ctx.postMessage({ url, names: emotes.map(e => e.name), error: true });
    } finally {
        sheet?.close();
    }
};
