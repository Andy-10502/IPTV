import { Bookmark, Play } from 'lucide-react';
import { memo, useState } from 'react';
import { getChannelMonogram } from '../constants/catalogMeta';
import type { Channel } from '../types';

interface ChannelCardProps {
  channel: Channel;
  onPlay: (channel: Channel) => void;
  isFavorite: boolean;
  onToggleFavorite: (channel: Channel) => void;
  className?: string;
}

export const ChannelCard = memo(function ChannelCard({
  channel,
  onPlay,
  isFavorite,
  onToggleFavorite,
  className = '',
}: ChannelCardProps) {
  const [logoError, setLogoError] = useState(false);
  const showLogo = Boolean(channel.logo && !logoError);

  const metaItems = [
    channel.languageLabels[0] || channel.countryName,
    channel.primaryCategory,
    channel.bestQuality,
  ].filter(Boolean);

  return (
    <article
      className={`card-perf group relative flex flex-col rounded-xl bg-[#14161D] border border-white/[0.07] hover:border-white/20 overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] focus-within:ring-2 focus-within:ring-[#E50914] ${className}`}
    >
      {/* Main Clickable Area to Watch Live */}
      <button
        type="button"
        onClick={() => onPlay(channel)}
        aria-label={`Watch ${channel.name} live`}
        className="w-full text-left focus:outline-none cursor-pointer flex flex-col flex-1"
      >
        {/* 16:9 Studio Logo Stage */}
        <div className="relative aspect-video w-full bg-[radial-gradient(ellipse_at_center,_#222634_0%,_#12141B_75%)] flex items-center justify-center p-4 sm:p-5 overflow-hidden">
          {showLogo ? (
            <img
              src={channel.logo!}
              alt={`${channel.name} logo`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="max-h-[62%] max-w-[74%] object-contain transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center select-none">
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white/85">
                {getChannelMonogram(channel.name)}
              </span>
              <span className="mt-1 text-[11px] font-medium text-[#8B92A5] max-w-[130px] truncate">
                {channel.primaryCategory}
              </span>
            </div>
          )}

          {/* Hover / Focus Play Overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 flex items-center justify-center"
          >
            <span className="w-11 h-11 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </span>
          </div>
        </div>

        {/* Clean Unboxed Channel Title & Metadata */}
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-1">
          <h3 className="text-sm font-semibold text-[#F5F6F8] leading-snug truncate pr-2">
            {channel.name}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF] truncate">
            {metaItems.map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-1.5 shrink-0">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                )}
                <span className={item === channel.bestQuality ? 'tabular-nums text-[#C8CDD8]' : ''}>
                  {item}
                </span>
              </span>
            ))}
          </div>
        </div>
      </button>

      {/* Independent Favorite Toggle Button (>=44px mobile touch target) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(channel);
        }}
        aria-label={isFavorite ? `Remove ${channel.name} from favorites` : `Save ${channel.name} to favorites`}
        aria-pressed={isFavorite}
        className={`absolute top-1.5 right-1.5 min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
          isFavorite
            ? 'bg-[#E50914] text-white'
            : 'bg-black/55 text-white/80 hover:bg-black/80 hover:text-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
        }`}
      >
        <Bookmark
          className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`}
          aria-hidden="true"
        />
      </button>
    </article>
  );
});
