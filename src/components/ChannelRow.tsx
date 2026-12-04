import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import type { Channel } from '../types';
import { ChannelCard } from './ChannelCard';

interface ChannelRowProps {
  title: string;
  subtitle?: string;
  channels: Channel[];
  totalCount?: number;
  onSeeAll?: () => void;
  onPlay: (channel: Channel, list: Channel[]) => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (channel: Channel) => void;
}

export function ChannelRow({
  title,
  subtitle,
  channels,
  totalCount,
  onSeeAll,
  onPlay,
  isFavorite,
  onToggleFavorite,
}: ChannelRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (channels.length === 0) return null;

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(320, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section aria-label={title} className="max-w-[1440px] mx-auto px-4 md:px-8 py-4">
      <div className="flex items-end justify-between gap-4 mb-3.5">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
              {title}
            </h2>
            {typeof totalCount === 'number' && (
              <span className="text-xs font-medium text-[#8B92A5] tabular-nums shrink-0">
                {totalCount}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#8B92A5] mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#C8CDD8] hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-lg"
            >
              See all
            </button>
          )}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByAmount('left')}
              aria-label={`Scroll ${title} left`}
              className="min-h-[36px] min-w-[36px] rounded-lg bg-[#14161D] hover:bg-[#1E2230] border border-white/[0.08] text-[#D1D5DB] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount('right')}
              aria-label={`Scroll ${title} right`}
              className="min-h-[36px] min-w-[36px] rounded-lg bg-[#14161D] hover:bg-[#1E2230] border border-white/[0.08] text-[#D1D5DB] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Touch & Wheel Scrollable Strip */}
      <div
        ref={scrollRef}
        className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 -mx-1 px-1"
      >
        {channels.map((channel) => (
          <ChannelCard
            key={channel.id}
            channel={channel}
            onPlay={(ch) => onPlay(ch, channels)}
            isFavorite={isFavorite(channel.id)}
            onToggleFavorite={onToggleFavorite}
            className="w-[210px] sm:w-[235px] lg:w-[250px] shrink-0 snap-start"
          />
        ))}
      </div>
    </section>
  );
}
