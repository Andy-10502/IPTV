import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import type { FreeMovie } from '../types';
import { MovieCard } from './MovieCard';

interface FreeMoviesRowProps {
  movies: FreeMovie[];
  progressMap: Record<string, { time: number; duration: number }>;
  onSeeAll: () => void;
  onPlay: (movie: FreeMovie) => void;
}

export function FreeMoviesRow({
  movies,
  progressMap,
  onSeeAll,
  onPlay,
}: FreeMoviesRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (movies.length === 0) return null;

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(300, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section aria-label="Free Legal Movies" className="max-w-[1440px] mx-auto px-4 md:px-8 py-4">
      <div className="flex items-end justify-between gap-4 mb-3.5">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
              Free Legal Movies
            </h2>
            <span className="text-xs font-medium text-[#8B92A5] tabular-nums shrink-0">
              {movies.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#8B92A5] mt-0.5 truncate">
            Ad-free full-length public-domain cinema on demand from Internet Archive
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSeeAll}
            className="min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#C8CDD8] hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-lg"
          >
            Open folder
          </button>
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByAmount('left')}
              aria-label="Scroll Free Legal Movies left"
              className="min-h-[36px] min-w-[36px] rounded-lg bg-[#14161D] hover:bg-[#1E2230] border border-white/[0.08] text-[#D1D5DB] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount('right')}
              aria-label="Scroll Free Legal Movies right"
              className="min-h-[36px] min-w-[36px] rounded-lg bg-[#14161D] hover:bg-[#1E2230] border border-white/[0.08] text-[#D1D5DB] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 -mx-1 px-1"
      >
        {movies.slice(0, 24).map((movie) => {
          const prog = progressMap[movie.id];
          const pct = prog && prog.duration > 0 ? (prog.time / prog.duration) * 100 : 0;
          return (
            <MovieCard
              key={movie.id}
              movie={movie}
              progressPercent={pct}
              onPlay={onPlay}
              className="w-[148px] sm:w-[172px] lg:w-[186px] shrink-0 snap-start"
            />
          );
        })}
      </div>
    </section>
  );
}
