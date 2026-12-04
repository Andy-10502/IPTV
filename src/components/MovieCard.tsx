import { Film, Play } from 'lucide-react';
import { memo, useState } from 'react';
import type { FreeMovie } from '../types';

interface MovieCardProps {
  movie: FreeMovie;
  onPlay: (movie: FreeMovie) => void;
  progressPercent?: number;
  className?: string;
}

export const MovieCard = memo(function MovieCard({
  movie,
  onPlay,
  progressPercent = 0,
  className = '',
}: MovieCardProps) {
  const [posterError, setPosterError] = useState(false);

  const metaParts = [
    movie.year ? String(movie.year) : null,
    movie.genre,
    movie.runtime,
  ].filter(Boolean);

  return (
    <article
      className={`card-perf group relative flex flex-col rounded-xl bg-[#14161D] border border-white/[0.07] hover:border-white/20 overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] focus-within:ring-2 focus-within:ring-[#E50914] ${className}`}
    >
      <button
        type="button"
        onClick={() => onPlay(movie)}
        aria-label={`Watch ${movie.title} free`}
        className="w-full text-left focus:outline-none cursor-pointer flex flex-col flex-1"
      >
        {/* 2:3 Cinema Poster Frame */}
        <div className="relative aspect-[2/3] w-full bg-[radial-gradient(ellipse_at_top,_#232838_0%,_#11131B_80%)] overflow-hidden">
          {!posterError ? (
            <img
              src={movie.poster}
              alt={`${movie.title} poster`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setPosterError(true)}
              className="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center gap-2.5">
              <Film className="w-7 h-7 text-white/35" aria-hidden="true" />
              <span className="text-sm font-bold text-white/90 line-clamp-3 leading-snug">
                {movie.title}
              </span>
              {movie.year && (
                <span className="text-xs text-[#9CA3AF] tabular-nums">{movie.year}</span>
              )}
            </div>
          )}

          {/* Subtle Bottom Scrim & Play Affordance */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-60 group-hover:opacity-90 transition-opacity"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 flex items-center justify-center"
          >
            <span className="w-12 h-12 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </span>
          </div>

          {/* Resume Progress Bar if Partially Watched */}
          {progressPercent > 2 && progressPercent < 96 && (
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-0 right-0 h-1 bg-white/20"
            >
              <div
                className="h-full bg-[#E50914]"
                style={{ width: `${Math.min(100, Math.max(4, progressPercent))}%` }}
              />
            </div>
          )}
        </div>

        {/* Clean Unboxed Title & Metadata */}
        <div className="p-3 flex-1 flex flex-col justify-between gap-1">
          <h3 className="text-sm font-semibold text-[#F5F6F8] leading-snug line-clamp-1">
            {movie.title}
          </h3>
          <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF] truncate">
            {metaParts.map((part, idx) => (
              <span key={`${part}-${idx}`} className="inline-flex items-center gap-1.5 shrink-0">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                )}
                <span className={idx === 0 && movie.year ? 'tabular-nums text-[#C8CDD8]' : ''}>
                  {part}
                </span>
              </span>
            ))}
          </div>
        </div>
      </button>
    </article>
  );
});
