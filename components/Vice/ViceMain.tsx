'use client';

import { useEffect, useRef, useState } from 'react';
import { unpack } from 'msgpackr';
import { URLS } from '@/common';
import { EMOTES_TUTORIAL_IMAGE_URL, EmoteData, setEmotesData } from '@/common/emotes';
import { MANGAS } from '@/common/mangas';
import { generateDescendingScores } from '@/lib/random';
import { Section, useSurveyStore } from '@/store';
import { useHistoricalStore } from '@/store/historical';
import { STATUS, SurveyResponse } from '@/store/survey';
import { useGSAP, ScrollTrigger, ScrollSmoother } from './gsap';
import ViceLoader from './ViceLoader';
import ViceHero from './ViceHero';
import ViceNav, { scrollToSection } from './ViceNav';
import ViceStatement from './ViceStatement';
import ViceMarquee from './ViceMarquee';
import LikedSection from './LikedSection';
import DislikedSection from './DislikedSection';
import CommentsSection from './CommentsSection';
import ViceFooter from './ViceFooter';
import { useViceData } from './useViceData';
import { useViceAudio, VICE_AUDIO_SRC } from './useViceAudio';
import HeliGunner from '@/components/CommentSection/HeliGunner';
import './vice.css';

type Phase = 'loading' | 'intro' | 'ready';

interface ViceMainProps {
  emotesData: Record<string, EmoteData>;
  pastebinMarkdown?: string;
  headerText?: string;
  /** Section from `?section=`; the page scrolls there after the intro. */
  initialSection?: Section;
}

export default function ViceMain({
  emotesData,
  pastebinMarkdown = '',
  headerText = '',
  initialSection,
}: ViceMainProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [smoothReady, setSmoothReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);

  const putSurvey = useSurveyStore((s) => s.putSurvey);
  const { putHistorical, putExperimental } = useHistoricalStore();
  const data = useViceData();
  const audio = useViceAudio();

  // data
  useEffect(() => {
    if (Object.keys(emotesData).length > 0) setEmotesData(emotesData);

    let cancelled = false;
    async function fetchAll() {
      try {
        const [resSurvey, resHistorical, resExperimental] = await Promise.all([
          fetch(URLS.API + '/survey/lastKey'),
          fetch(URLS.API + '/survey/historicalPositions'),
          fetch(URLS.API + '/experiment/cloud-1'),
        ]);
        const [dataSurvey, dataHistorical, dataExperimental] = await Promise.all([
          resSurvey.json(),
          resHistorical.json(),
          resExperimental.json(),
        ]);
        if (cancelled) return;

        if (resSurvey.status === STATUS.GET_DATA) {
          putSurvey(dataSurvey);
          putHistorical(dataHistorical);
          putExperimental(dataExperimental);
        } else if (process.env.NODE_ENV === 'development') {
          loadDemoData();
        }

        const resEmotes = await fetch(EMOTES_TUTORIAL_IMAGE_URL);
        const buffer = await resEmotes.arrayBuffer();
        setEmotesData(unpack(new Uint8Array(buffer)) as Record<string, EmoteData>);
      } catch (err) {
        if (process.env.NODE_ENV === 'development') {
          console.warn('API unavailable, using demo data:', err);
          if (!cancelled) loadDemoData();
        } else {
          console.error('Error fetching data:', err);
        }
      } finally {
        if (!cancelled) setDataReady(true);
      }
    }

    function loadDemoData() {
      const demo = buildDemoData();
      putSurvey(demo.survey);
      putHistorical(demo.historical);
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [emotesData, putSurvey, putHistorical, putExperimental]);

  // smooth scroll. Must exist before any ScrollTrigger, so content renders after it.
  useGSAP(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion && wrapper.current && content.current) {
      ScrollSmoother.create({
        wrapper: wrapper.current,
        content: content.current,
        smooth: 1.2,
        smoothTouch: false,
        effects: false,
      });
    }
    setSmoothReady(true);
  }, []);

  // scroll lock while loader + intro run
  useEffect(() => {
    if (!smoothReady) return;
    const smoother = ScrollSmoother.get();
    const locked = phase !== 'ready';
    if (smoother) smoother.paused(locked);
    document.documentElement.style.overflow = locked ? 'hidden' : '';

    if (!locked && initialSection && initialSection !== Section.LIKED) {
      const id = window.setTimeout(() => scrollToSection(initialSection), 300);
      return () => window.clearTimeout(id);
    }
  }, [phase, smoothReady, initialSection]);

  // sections mounted: order pins correctly and measure again once fonts load
  useEffect(() => {
    if (!dataReady || !smoothReady) return;
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    // Markdown images / tweet embeds load late and grow the page. Without this, triggers
    // below them keep stale positions and fire before they reach the viewport.
    const el = content.current;
    let lastHeight = el?.offsetHeight ?? 0;
    let timer: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const height = el?.offsetHeight ?? 0;
        if (Math.abs(height - lastHeight) < 2) return;
        ScrollTrigger.refresh();
        // read after refresh so pin spacing changes do not loop
        lastHeight = el?.offsetHeight ?? 0;
      }, 250);
    });
    if (el) observer.observe(el);

    return () => {
      alive = false;
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [dataReady, smoothReady]);

  // music: fades out at "Comentarios", comes back softly at the first comment
  const { setScene } = audio;
  useGSAP(
    () => {
      if (!dataReady || !smoothReady) return;
      ScrollTrigger.create({
        trigger: `#${Section.COMMENT}`,
        start: 'top center',
        refreshPriority: -1,
        onEnter: () => setScene('silent'),
        onLeaveBack: () => setScene('normal'),
      });
      const firstComment = document.querySelector(`#${Section.COMMENT} .cm-card`);
      if (firstComment) {
        ScrollTrigger.create({
          trigger: firstComment,
          start: 'top 75%',
          refreshPriority: -1,
          onEnter: () => setScene('comments'),
          onLeaveBack: () => setScene('silent'),
        });
      }
    },
    { dependencies: [dataReady, smoothReady, setScene] },
  );

  // The heli engine maps the page with window.scrollY, so smoothing lag would offset its hits.
  // smooth(0) freezes ScrollSmoother (content stops following scroll), so use a tiny value.
  const onHeliActive = (active: boolean) => {
    ScrollSmoother.get()?.smooth(active ? 0.05 : 1.2);
  };

  return (
    <div className="vice-root min-h-screen bg-vice-night text-white">
      <ViceNav
        visible={phase === 'ready'}
        sectionsReady={dataReady && smoothReady}
        volume={audio.volume}
        onVolumeChange={audio.setVolume}
      />
      <audio ref={audio.audioRef} src={VICE_AUDIO_SRC} preload="auto" loop />
      {/* Easter egg: Konami code (↑↑↓↓←→←→) summons the helicopter; the whole page is destructible */}
      {dataReady && smoothReady && <HeliGunner rootRef={content} onActiveChange={onHeliActive} />}

      <div ref={wrapper} id="smooth-wrapper">
        <div ref={content} id="smooth-content">
          {smoothReady && (
            <>
              <ViceHero play={phase !== 'loading'} headerText={headerText} onIntroDone={() => setPhase('ready')} />
              {dataReady && (
                <>
                  <ViceStatement />
                  <ViceMarquee words={['Más gustados', 'Shonen Semanal', 'Vice']} />
                  <LikedSection items={data.liked} total={data.likedTotal} />
                  <ViceMarquee words={['Menos gustados', 'Semana', 'SapoPerro']} tilt={3} />
                  <DislikedSection items={data.disliked} total={data.dislikedTotal} />
                  <ViceMarquee words={['Comentarios', 'Comunidad', 'Opinión']} />
                  <CommentsSection comments={data.comments} markdown={pastebinMarkdown} />
                  <ViceFooter />
                </>
              )}
            </>
          )}
        </div>
      </div>

      {phase === 'loading' && <ViceLoader onStart={audio.start} onDone={() => setPhase('intro')} />}
    </div>
  );
}

/** Development only: fake results so the design can be seen without the API. */
function buildDemoData() {
  const keys = Object.keys(MANGAS).sort(() => Math.random() - 0.5);
  const likedKeys = keys.slice(0, 12);
  const dislikedKeys = keys.slice(4, 14);
  const likedScores = generateDescendingScores(likedKeys.length);
  const dislikedScores = generateDescendingScores(dislikedKeys.length);
  const shuffledPositions = (list: string[]) =>
    Object.fromEntries(list.map((key) => [key, 1 + Math.floor(Math.random() * list.length)]));

  const survey: SurveyResponse = {
    favorite_chapters: Object.fromEntries(likedKeys.map((key, i) => [key, likedScores[i]])),
    least_favorite_chapters: Object.fromEntries(dislikedKeys.map((key, i) => [key, dislikedScores[i]])),
    selectedComments: [
      {
        comment: 'Capitulazo. El final me dejó **sin palabras**, la mejor semana en mucho tiempo.',
        favorite_chapter: likedKeys[0],
        least_favorite_chapter: dislikedKeys[0],
      },
      {
        comment: 'No entiendo por qué la gente odia tanto este capítulo, a mí me pareció correcto.',
        favorite_chapter: likedKeys[2],
        least_favorite_chapter: dislikedKeys[1],
      },
      {
        comment: 'Comentario sin capítulos asociados, solo texto para probar el diseño.',
        favorite_chapter: '',
        least_favorite_chapter: '',
      },
    ],
  };

  return {
    survey,
    historical: {
      favorite_chapters: shuffledPositions(likedKeys),
      least_favorite_chapters: shuffledPositions(dislikedKeys),
    },
  };
}
