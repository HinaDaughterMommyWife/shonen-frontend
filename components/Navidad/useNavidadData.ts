'use client';

import { useMemo } from 'react';
import { MANGAS } from '@/common/mangas';
import { useSurveyStore } from '@/store';
import { useHistoricalStore } from '@/store/historical';
import { SelectedCommentObject } from '@/store/survey';
import { reorderScores } from '@/lib/utils';

export interface RankedManga {
  id: string;
  title: string;
  avatar: string;
  team: string;
  score: number;
  /** Dense rank (ties share a position). */
  position: number;
  /** Position last week, if known. */
  previous?: number;
  /** score / top score, 0..1 */
  share: number;
}

function rank(
  scores: Record<string, number>,
  historical: Record<string, number>,
): RankedManga[] {
  const valid = Object.fromEntries(Object.entries(scores).filter(([key]) => MANGAS[key]));
  const positions = reorderScores(valid);
  const sorted = Object.entries(valid).sort((a, b) => b[1] - a[1]);
  const top = sorted[0]?.[1] || 1;

  return sorted.map(([key, score]) => ({
    id: MANGAS[key].id,
    title: MANGAS[key].title,
    avatar: MANGAS[key].avatar,
    team: MANGAS[key].team,
    score,
    position: positions[key],
    previous: historical[key],
    share: score / top,
  }));
}

export interface NavidadComment {
  text: string;
  favorite?: string;
  leastFavorite?: string;
}

export function useNavidadData() {
  const survey = useSurveyStore((s) => s.survey);
  const historical = useHistoricalStore((s) => s.historical);

  return useMemo(() => {
    const liked = rank(survey.favorite_chapters, historical.favorite_chapters);
    const disliked = rank(survey.least_favorite_chapters, historical.least_favorite_chapters);

    const comments: NavidadComment[] = (survey.selectedComments || []).map((item) =>
      typeof item === 'string'
        ? { text: item }
        : {
            text: (item as SelectedCommentObject).comment,
            favorite: (item as SelectedCommentObject).favorite_chapter,
            leastFavorite: (item as SelectedCommentObject).least_favorite_chapter,
          },
    );

    const sum = (list: RankedManga[]) => list.reduce((acc, item) => acc + item.score, 0);

    return {
      liked,
      disliked,
      comments,
      likedTotal: sum(liked),
      dislikedTotal: sum(disliked),
    };
  }, [survey, historical]);
}
