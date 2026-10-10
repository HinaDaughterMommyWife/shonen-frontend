import { cn } from '@/lib/utils';

export const SAPOPERRO_SRC = '/sapoperro.png';

interface SapoPerroProps {
  className?: string;
  eager?: boolean;
}

/** SapoPerro emote with a Santa hat (public/sapoperro.png, 580x560). */
export default function SapoPerro({ className, eager }: SapoPerroProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={SAPOPERRO_SRC}
      alt="SapoPerro navideño"
      width={580}
      height={560}
      loading={eager ? 'eager' : 'lazy'}
      draggable={false}
      className={cn('block h-auto w-full select-none', className)}
    />
  );
}
