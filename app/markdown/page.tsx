import { EMOTES_TUTORIAL_IMAGE_URL, EmoteData } from '@/common/emotes';
import MarkdownPlayground from '@/components/MarkdownPlayground/MarkdownPlayground';
import { unpack } from 'msgpackr';

export const metadata = {
  title: 'Markdown playground | El Shonen Semanal',
  description: 'Quill editor + beauty compatible con comentarios semanales',
};

// Same emote source as the main page, so the preview renders emotes like ?section=comment.
async function fetchEmotesData(): Promise<Record<string, EmoteData>> {
  try {
    const res = await fetch(EMOTES_TUTORIAL_IMAGE_URL, {
      next: { revalidate: 3600, tags: ['emoteData'] },
    });
    return unpack(new Uint8Array(await res.arrayBuffer())) as Record<string, EmoteData>;
  } catch {
    return {};
  }
}

export default async function MarkdownPage() {
  const emotesData = await fetchEmotesData();

  return (
    <main className="mx-auto w-full max-w-[1200px] px-4 py-8 md:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Markdown playground</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Quill (tamaño + alineación) + beauty + preview: remark-gfm, remark-breaks, rehype-raw
          (HTML real; remark-html no habilita HTML en react-markdown).
        </p>
      </header>
      <MarkdownPlayground emotesData={emotesData} />
    </main>
  );
}
