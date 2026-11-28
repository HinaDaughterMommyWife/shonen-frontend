'use client';

import { getSectionData } from '@/common';
import { Section } from '@/store';
import RankingSection from './RankingSection';
import { RankedManga } from './useViceData';

interface LikedSectionProps {
  items: RankedManga[];
  total: number;
}

export default function LikedSection({ items, total }: LikedSectionProps) {
  return (
    <RankingSection
      id={Section.LIKED}
      index="01"
      kicker="Lo mejor de la semana"
      title="Más gustados"
      question={getSectionData(Section.LIKED).title}
      items={items}
      total={total}
      featuredLabels={['el favorito', 'gran capítulo', 'también brilló']}
    />
  );
}
