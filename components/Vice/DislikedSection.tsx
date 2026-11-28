'use client';

import { getSectionData } from '@/common';
import { Section } from '@/store';
import RankingSection from './RankingSection';
import { RankedManga } from './useViceData';

interface DislikedSectionProps {
  items: RankedManga[];
  total: number;
}

/** Same structure as "Más gustados", in cold tones. */
export default function DislikedSection({ items, total }: DislikedSectionProps) {
  return (
    <RankingSection
      id={Section.DISLIKED}
      index="02"
      kicker="Los que no convencieron"
      title="Menos gustados"
      question={getSectionData(Section.DISLIKED).title}
      items={items}
      total={total}
      accent="vice-gradient-text-cold"
      glow="vice-glow-cyan"
      featuredLabels={['el menos querido', 'no convenció', 'tampoco']}
      battleLeaderPrefix="Esta semana decepcionó más el"
    />
  );
}
