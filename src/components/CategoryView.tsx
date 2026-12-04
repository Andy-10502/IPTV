import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { COLLECTION_META } from '../constants/catalogMeta';
import type { Channel, CollectionKey, NavDestination, SortOption } from '../types';
import { ChannelCard } from './ChannelCard';

interface CategoryViewProps {
  destination: Exclude<NavDestination, 'home' | 'free-movies'>;
  channels: Channel[];
  searchQuery: string;
  onClearSearch: () => void;
  onBackHome: () => void;
  onPlay: (channel: Channel, list: Channel[]) => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (channel: Channel) => void;
}

const PAGE_SIZE = 80;

export function CategoryView({
  destination,
  channels,
  searchQuery,
  onClearSearch,
  onBackHome,
  onPlay,
  isFavorite,
  onToggleFavorite,
}: CategoryViewProps) {
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  useEffect(() => {
    setSelectedGenre('All');
    setVisibleCount(PAGE_SIZE);
  }, [destination, searchQuery]);

  const genres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of channels) {
      counts.set(ch.primaryCategory, (counts.get(ch.primaryCategory) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name]) => name);
    return ['All', ...sorted];
  }, [channels]);

  const filteredChannels = useMemo(() => {
    const list =
      selectedGenre === 'All'
        ? channels
        : channels.filter((c) => c.primaryCategory === selectedGenre);

    const copy = [...list];
    if (sortBy === 'az') {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'hd') {
      copy.sort(
        (a, b) =>
          (b.streams[0]?.qualityRank ?? 0) - (a.streams[0]?.qualityRank ?? 0) ||
          b.score - a.score ||
          a.name.localeCompare(b.name)
      );
    } else {
      copy.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    }
    return copy;
  }, [channels, selectedGenre, sortBy]);

  const displayedChannels = filteredChannels.slice(0, visibleCount);
  const hasMore = visibleCount < filteredChannels.length;

  const isCollection =
    destination === 'hollywood' ||
    destination === 'english' ||
    destination === 'india' ||
    destination === 'telugu' ||
    destination === 'hindi';

  const meta = isCollection ? COLLECTION_META[destination as CollectionKey] : null;

  const headingTitle =
    destination === 'search'
      ? searchQuery.trim()
        ? `Results for "${searchQuery.trim()}"`
        : 'Search All Channels'
      : destination === 'favorites'
        ? 'My Favorites'
        : meta?.title ?? 'Live Channels';

  const headingSubtitle =
    destination === 'search'
      ? 'Matching channels across Hollywood, English, India, Telugu, and Hindi streams.'
      : destination === 'favorites'
        ? 'Channels saved locally in this browser for instant one-tap playback.'
        : meta?.description ?? '';

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-3 pb-10">
      {/* Compact Cinematic Section Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#14161D] border border-white/[0.08] p-6 sm:p-8 mb-6">
        {meta?.backdrop && (
          <>
            <img
              src={meta.backdrop}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#0B0C10] via-[#0B0C10]/85 to-[#0B0C10]/45"
            />
          </>
        )}

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0A7B8] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              {headingTitle}
            </h1>
            <p className="text-sm text-[#B4BAC8]">{headingSubtitle}</p>
          </div>

          <div className="text-sm font-medium text-[#C8CDD8] tabular-nums shrink-0">
            {filteredChannels.length}{' '}
            {filteredChannels.length === 1 ? 'channel' : 'channels'}
          </div>
        </div>
      </div>

      {/* Sub-Genre Filter Buttons + Sort Switcher */}
      {channels.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
          <div
            role="group"
            aria-label="Filter by genre"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          >
            {genres.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => {
                    setSelectedGenre(genre);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] ${
                    active
                      ? 'bg-[#E50914] text-white'
                      : 'bg-[#14161D] text-[#B4BAC8] hover:bg-[#1D212E] hover:text-white border border-white/[0.07]'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>

          {/* Sort Segmented Control */}
          <div
            role="group"
            aria-label="Sort channels"
            className="inline-flex items-center p-1 rounded-xl bg-[#14161D] border border-white/[0.08] self-start md:self-auto shrink-0"
          >
            {(
              [
                { id: 'featured', label: 'Featured' },
                { id: 'az', label: 'A–Z' },
                { id: 'hd', label: 'HD First' },
              ] as const
            ).map((option) => {
              const active = sortBy === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSortBy(option.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] ${
                    active
                      ? 'bg-[#262B3B] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Channel Grid or Clean Empty State */}
      {displayedChannels.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
            {displayedChannels.map((channel) => (
              <ChannelCard
                key={channel.id}
                channel={channel}
                onPlay={(ch) => onPlay(ch, filteredChannels)}
                isFavorite={isFavorite(channel.id)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>

          {hasMore && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#14161D] hover:bg-[#1D212E] border border-white/12 text-sm font-medium text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
              >
                Load more channels ({filteredChannels.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl bg-[#14161D] border border-white/[0.08] p-10 text-center max-w-lg mx-auto my-8 space-y-4">
          <h2 className="text-lg font-bold text-white">
            {destination === 'favorites'
              ? 'No favorite channels saved yet'
              : 'No matching channels found'}
          </h2>
          <p className="text-sm text-[#9CA3AF]">
            {destination === 'favorites'
              ? 'Tap the bookmark icon on any Hollywood, English, Telugu, Hindi, or Indian channel to keep it right here.'
              : 'Try a different channel name, language, or clear your active genre filter.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            {selectedGenre !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedGenre('All')}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1D212E] hover:bg-[#262B3B] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset Genre</span>
              </button>
            )}
            {destination === 'search' && searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#F6121D] text-sm font-medium text-white cursor-pointer"
              >
                Clear Search
              </button>
            )}
            {destination === 'favorites' && (
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#F6121D] text-sm font-medium text-white cursor-pointer"
              >
                Browse Live Channels
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
