import { Bookmark, Check, ChevronLeft, ChevronRight, ExternalLink, Play } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  getChannelMonogram,
  getCollectionBackdropForChannel,
  IPTV_ORG_URL,
} from '../constants/catalogMeta';
import type { Channel } from '../types';

interface HeroBannerProps {
  featuredChannels: Channel[];
  onPlay: (channel: Channel) => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (channel: Channel) => void;
}

export function HeroBanner({
  featuredChannels,
  onPlay,
  isFavorite,
  onToggleFavorite,
}: HeroBannerProps) {
  const [index, setIndex] = useState(0);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  if (featuredChannels.length === 0) return null;

  const safeIndex = index % featuredChannels.length;
  const channel = featuredChannels[safeIndex];
  const backdropSrc = getCollectionBackdropForChannel(channel.collections);
  const saved = isFavorite(channel.id);
  const showLogo = Boolean(channel.logo && !failedLogos[channel.id]);

  const collectionHighlight = channel.collections.includes('hollywood')
    ? 'Hollywood & English Movies'
    : channel.collections.includes('telugu')
      ? 'Telugu Live'
      : channel.collections.includes('hindi')
        ? 'Hindi Live'
        : channel.collections.includes('india')
          ? 'India Live'
          : 'English Live';

  const metadataParts = [
    collectionHighlight,
    channel.primaryCategory,
    channel.languageLabels[0] || channel.countryName,
    channel.bestQuality || 'Live HLS',
  ].filter(Boolean);

  const handlePrev = () => {
    setIndex((prev) => (prev - 1 + featuredChannels.length) % featuredChannels.length);
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % featuredChannels.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 48) {
      if (diff < 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <section
      aria-label="Featured live channel"
      className="max-w-[1440px] mx-auto px-4 md:px-8 pt-2 pb-3"
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative overflow-hidden rounded-2xl bg-[#14161D] border border-white/[0.08] min-h-[260px] sm:min-h-[350px] lg:min-h-[410px] flex items-end"
      >
        {/* Cinematic Backdrop Image */}
        <img
          src={backdropSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75 transition-opacity duration-300"
        />

        {/* Measured Contrast Scrims for WCAG AA Legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/70 to-[#0B0C10]/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B0C10]/95 via-[#0B0C10]/55 to-transparent"
        />

        {/* Foreground Spotlight Content */}
        <div className="relative z-10 w-full p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-3 sm:space-y-4">
            {/* Unboxed Metadata Line */}
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-[#D1D5DB]">
              {metadataParts.map((part, i) => (
                <span key={`${part}-${i}`} className="inline-flex items-center gap-2">
                  {i > 0 && (
                    <span aria-hidden="true" className="text-white/35">
                      ·
                    </span>
                  )}
                  <span className={i === 0 ? 'text-white font-semibold' : ''}>{part}</span>
                </span>
              ))}
            </div>

            {/* Channel Logo + Title */}
            <div className="flex items-center gap-3.5 sm:gap-4">
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl bg-[#14161D]/90 border border-white/10 flex items-center justify-center p-2 sm:p-2.5 shrink-0 backdrop-blur-sm">
                {showLogo ? (
                  <img
                    src={channel.logo!}
                    alt={`${channel.name} logo`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedLogos((prev) => ({ ...prev, [channel.id]: true }))
                    }
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                    {getChannelMonogram(channel.name)}
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <h1
                  className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]"
                  style={{ textWrap: 'balance' }}
                >
                  {channel.name}
                </h1>
                {channel.network && channel.network !== channel.name && (
                  <p className="mt-1 text-xs sm:text-sm text-[#B4BAC8] truncate">
                    {channel.network}
                  </p>
                )}
              </div>
            </div>

            <p className="hidden sm:block text-sm sm:text-base text-[#C8CDD8] max-w-xl leading-relaxed">
              Free, ad-free live TV sorted from{' '}
              <a
                href={IPTV_ORG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914] inline-flex items-center gap-1 transition-colors"
              >
                iptv-org.github.io
                <ExternalLink className="w-3.5 h-3.5 inline" aria-hidden="true" />
              </a>{' '}
              and Free-TV/IPTV with zero sign-up.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
              <button
                type="button"
                onClick={() => onPlay(channel)}
                className="min-h-[46px] sm:min-h-[48px] px-5 sm:px-6 py-2.5 sm:py-3 bg-[#E50914] hover:bg-[#F6121D] active:scale-[0.98] text-white text-sm sm:text-base font-semibold rounded-xl inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" aria-hidden="true" />
                <span>Watch Live</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(channel)}
                className="min-h-[46px] sm:min-h-[48px] px-4 sm:px-5 py-2.5 sm:py-3 bg-white/10 hover:bg-white/18 active:scale-[0.98] text-white text-sm sm:text-base font-medium rounded-xl border border-white/15 backdrop-blur-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {saved ? (
                  <>
                    <Check className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Spotlight Carousel Switcher Controls */}
          {featuredChannels.length > 1 && (
            <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
              <span className="text-xs font-medium text-[#B4BAC8] tabular-nums">
                {safeIndex + 1} / {featuredChannels.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous featured channel"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-black/45 hover:bg-black/70 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next featured channel"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-black/45 hover:bg-black/70 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
