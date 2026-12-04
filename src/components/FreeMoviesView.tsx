import { ArrowLeft, ExternalLink, RefreshCw, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CINEMA_BACKDROPS } from '../constants/catalogMeta';
import type { FreeMovie, FreeMovieGenre } from '../types';
import { MovieCard } from './MovieCard';

interface FreeMoviesViewProps {
  movies: FreeMovie[];
  loading: boolean;
  error: string | null;
  progressMap: Record<string, { time: number; duration: number }>;
  onRetry: () => void;
  onBackHome: () => void;
  onPlay: (movie: FreeMovie) => void;
}

type MovieSort = 'popular' | 'newest' | 'az';

const GENRE_ORDER: ('All' | FreeMovieGenre)[] = [
  'All',
  'Action & Adventure',
  'Mystery & Noir',
  'Sci-Fi & Horror',
  'Comedy',
  'Family & Animation',
  'Drama & Classics',
];

export function FreeMoviesView({
  movies,
  loading,
  error,
  progressMap,
  onRetry,
  onBackHome,
  onPlay,
}: FreeMoviesViewProps) {
  const [selectedGenre, setSelectedGenre] = useState<'All' | FreeMovieGenre>('All');
  const [sortBy, setSortBy] = useState<MovieSort>('popular');

  const availableGenres = useMemo(() => {
    const present = new Set(movies.map((m) => m.genre));
    return GENRE_ORDER.filter((g) => g === 'All' || present.has(g));
  }, [movies]);

  const filteredMovies = useMemo(() => {
    const list =
      selectedGenre === 'All'
        ? movies
        : movies.filter((m) => m.genre === selectedGenre);

    const copy = [...list];
    if (sortBy === 'newest') {
      copy.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.downloads - a.downloads);
    } else if (sortBy === 'az') {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      copy.sort((a, b) => b.downloads - a.downloads || a.title.localeCompare(b.title));
    }
    return copy;
  }, [movies, selectedGenre, sortBy]);

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-3 pb-10">
      {/* Folder Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#14161D] border border-white/[0.08] p-6 sm:p-8 mb-6">
        <img
          src={CINEMA_BACKDROPS.hollywood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B0C10] via-[#0B0C10]/85 to-[#0B0C10]/45"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0A7B8] hover:text-white transition-colors cursor-pointer rounded"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Free Legal Movies
            </h1>
            <p className="text-sm text-[#B4BAC8] leading-relaxed">
              Full-length public-domain and open-license cinema streaming directly on demand—100% free, zero ads, and no sign-up—sourced from{' '}
              <a
                href="https://archive.org/details/feature_films"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914] inline-flex items-center gap-1"
              >
                Internet Archive
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              .
            </p>
          </div>

          <div className="text-sm font-medium text-[#C8CDD8] tabular-nums shrink-0">
            {filteredMovies.length} {filteredMovies.length === 1 ? 'movie' : 'movies'}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4 animate-pulse">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="rounded-xl bg-[#14161D] border border-white/[0.06] overflow-hidden">
              <div className="aspect-[2/3] bg-[#1A1D27]" />
              <div className="p-3 space-y-2">
                <div className="h-4 w-3/4 rounded bg-[#1E2230]" />
                <div className="h-3 w-1/2 rounded bg-[#1A1D27]" />
              </div>
            </div>
          ))}
        </div>
      ) : error && movies.length === 0 ? (
        <div className="rounded-2xl bg-[#14161D] border border-white/[0.08] p-10 text-center max-w-lg mx-auto my-8 space-y-4">
          <h2 className="text-lg font-bold text-white">Could not load Free Legal Movies</h2>
          <p className="text-sm text-[#9CA3AF]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#F6121D] text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
        </div>
      ) : (
        <>
          {/* Genre Filter Bar + Sort Switcher */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
            <div
              role="group"
              aria-label="Filter movies by genre"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
            >
              {availableGenres.map((genre) => {
                const active = selectedGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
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

            <div
              role="group"
              aria-label="Sort movies"
              className="inline-flex items-center p-1 rounded-xl bg-[#14161D] border border-white/[0.08] self-start md:self-auto shrink-0"
            >
              {(
                [
                  { id: 'popular', label: 'Popular' },
                  { id: 'newest', label: 'Newest' },
                  { id: 'az', label: 'A–Z' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    sortBy === opt.id
                      ? 'bg-[#262B3B] text-white'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filteredMovies.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
              {filteredMovies.map((movie) => {
                const prog = progressMap[movie.id];
                const pct = prog && prog.duration > 0 ? (prog.time / prog.duration) * 100 : 0;
                return (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    progressPercent={pct}
                    onPlay={onPlay}
                  />
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#14161D] border border-white/[0.08] p-10 text-center max-w-md mx-auto my-8 space-y-3">
              <p className="text-base font-semibold text-white">No movies in this genre</p>
              <button
                type="button"
                onClick={() => setSelectedGenre('All')}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#E50914] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Show All Movies</span>
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
