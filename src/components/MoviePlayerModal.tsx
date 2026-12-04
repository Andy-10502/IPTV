import {
  AlertCircle,
  ExternalLink,
  ListVideo,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FreeMovie } from '../types';

interface MoviePlayerModalProps {
  movie: FreeMovie;
  allMovies: FreeMovie[];
  initialTime?: number;
  onSaveProgress: (movieId: string, time: number, duration: number) => void;
  onSelectMovie: (movie: FreeMovie) => void;
  onClose: () => void;
}

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MoviePlayerModal({
  movie,
  allMovies,
  initialTime = 0,
  onSaveProgress,
  onSelectMovie,
  onClose,
}: MoviePlayerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const restoredSeekRef = useRef(false);

  const [streamUrl, setStreamUrl] = useState<string | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);

  const [status, setStatus] = useState<'loading' | 'playing' | 'paused' | 'error'>('loading');
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (!drawerOpen) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3600);
    }
  }, [drawerOpen]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  // Resolve direct MP4 stream URL from our server
  useEffect(() => {
    let cancelled = false;
    restoredSeekRef.current = false;
    setStreamUrl(null);
    setFallbackUrl(null);
    setUsedFallback(false);
    setStatus('loading');
    setErrorReason(null);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackRate(1);

    fetch(`/api/free-movies/${encodeURIComponent(movie.id)}/stream`)
      .then(async (res) => {
        const data = (await res.json()) as {
          streamUrl?: string;
          fallbackUrl?: string | null;
          error?: string;
        };
        if (!res.ok || !data.streamUrl) {
          throw new Error(data.error || 'Unable to load MP4 stream for this movie.');
        }
        if (!cancelled) {
          setStreamUrl(data.streamUrl);
          setFallbackUrl(data.fallbackUrl ?? null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus('error');
          setErrorReason(
            err instanceof Error ? err.message : 'Unable to resolve this film from Internet Archive.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [movie.id, retryNonce]);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const seekBy = useCallback((delta: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    const next = Math.min(video.duration, Math.max(0, video.currentTime + delta));
    video.currentTime = next;
    setCurrentTime(next);
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    const video = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        video?.webkitEnterFullscreen?.();
      });
    } else if (video?.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  }, []);

  const cycleSpeed = useCallback(() => {
    const speeds = [1, 1.25, 1.5];
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    setPlaybackRate(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  }, [playbackRate]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (drawerOpen) setDrawerOpen(false);
        else onClose();
        return;
      }
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        togglePlayPause();
        revealControls();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-15);
        revealControls();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(15);
        revealControls();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        revealControls();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, onClose, togglePlayPause, seekBy, toggleMute, toggleFullscreen, revealControls]);

  const activeSource = usedFallback && fallbackUrl ? fallbackUrl : streamUrl;

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Watching ${movie.title}`}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      className="fixed inset-0 z-50 bg-black flex overflow-hidden select-none"
    >
      {/* Main Video Stage */}
      <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
        {activeSource && (
          <video
            ref={videoRef}
            key={activeSource}
            src={activeSource}
            playsInline
            autoPlay
            preload="metadata"
            onClick={revealControls}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration || 0);
              if (!restoredSeekRef.current && initialTime > 15 && v.duration && initialTime < v.duration - 30) {
                v.currentTime = initialTime;
                setCurrentTime(initialTime);
              }
              restoredSeekRef.current = true;
              v.play().catch(() => setStatus('paused'));
            }}
            onPlaying={() => setStatus('playing')}
            onPause={() => setStatus('paused')}
            onWaiting={() => setStatus('loading')}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              setCurrentTime(v.currentTime);
              if (v.duration > 0 && Math.floor(v.currentTime) % 5 === 0) {
                onSaveProgress(movie.id, v.currentTime, v.duration);
              }
            }}
            onError={() => {
              if (!usedFallback && fallbackUrl) {
                setUsedFallback(true);
                setStatus('loading');
              } else {
                setStatus('error');
                setErrorReason('Could not stream this archive MP4 right now. Try another film or retry.');
              }
            }}
            className="w-full h-full object-contain bg-black"
          />
        )}

        {/* Loading Spinner */}
        {status === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 pointer-events-none">
            <Loader2 className="w-10 h-10 text-[#E50914] animate-spin" />
            <p className="text-sm font-medium text-white/90">Loading {movie.title}...</p>
          </div>
        )}

        {/* Error Recovery Panel */}
        {status === 'error' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
            <div className="max-w-md w-full rounded-2xl bg-[#14161D] border border-white/12 p-6 space-y-4 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#E50914]/15 text-[#E50914] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">{movie.title}</h2>
                <p className="text-sm text-[#A0A7B8]">{errorReason}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setRetryNonce((n) => n + 1)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#F6121D] text-sm font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry</span>
                </button>
                <a
                  href={movie.archiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1D212E] hover:bg-[#262B3B] text-sm font-medium text-white inline-flex items-center gap-1.5"
                >
                  <span>Open on Archive.org</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Top Theater Bar */}
        <div
          className={`absolute top-0 left-0 right-0 z-10 p-4 sm:p-6 bg-gradient-to-b from-black/85 via-black/45 to-transparent transition-opacity duration-200 ${
            controlsVisible || status !== 'playing' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close movie player"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">{movie.title}</h2>
                <div className="flex items-center gap-2 text-xs text-[#C8CDD8] truncate">
                  {movie.year && <span className="tabular-nums">{movie.year}</span>}
                  {movie.year && <span aria-hidden="true" className="text-white/35">·</span>}
                  <span>{movie.genre}</span>
                  <span aria-hidden="true" className="text-white/35">·</span>
                  <span>Ad-Free Public Domain</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer shrink-0 ${
                drawerOpen ? 'bg-white text-[#0B0C10]' : 'bg-white/12 hover:bg-white/22 text-white'
              }`}
            >
              <ListVideo className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">More Movies</span>
            </button>
          </div>
        </div>

        {/* Bottom On-Demand Playback Controls + Timeline Scrub Bar */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-10 p-4 sm:p-6 bg-gradient-to-t from-black/92 via-black/60 to-transparent transition-opacity duration-200 space-y-3 ${
            controlsVisible || status !== 'playing' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Timeline Scrubber */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-white/90 tabular-nums w-12 text-right shrink-0">
              {formatTimecode(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={Math.min(currentTime, duration || 100)}
              aria-label="Seek timeline"
              onChange={(e) => {
                const next = Number(e.target.value);
                setCurrentTime(next);
                if (videoRef.current) videoRef.current.currentTime = next;
              }}
              className="flex-1 h-2 accent-[#E50914] cursor-pointer"
            />
            <span className="text-xs font-medium text-white/70 tabular-nums w-12 shrink-0">
              {formatTimecode(duration)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={status === 'playing' ? 'Pause' : 'Play'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              >
                {status === 'playing' ? (
                  <Pause className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => seekBy(-15)}
                aria-label="Rewind 15 seconds"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(15)}
                aria-label="Forward 15 seconds"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                aria-label="Volume"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  if (videoRef.current) {
                    videoRef.current.volume = val;
                    videoRef.current.muted = val === 0;
                  }
                  setIsMuted(val === 0);
                }}
                className="hidden sm:block w-24 accent-[#E50914] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cycleSpeed}
                aria-label="Playback speed"
                className="min-h-[44px] px-3 rounded-xl bg-white/12 hover:bg-white/22 text-xs font-semibold text-white tabular-nums cursor-pointer"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Responsive More Free Movies Drawer (Bottom Sheet on Mobile, Side Panel on Desktop) */}
      {drawerOpen && (
        <aside
          aria-label="More free movies"
          className="fixed inset-x-0 bottom-0 h-[70vh] rounded-t-3xl lg:rounded-none lg:static lg:h-full lg:w-[360px] z-30 bg-[#11131A]/98 backdrop-blur-md border-t lg:border-t-0 lg:border-l border-white/12 flex flex-col shrink-0 shadow-2xl pb-safe"
        >
          <div className="lg:hidden pt-2.5 pb-1 flex justify-center">
            <span aria-hidden="true" className="w-10 h-1.5 rounded-full bg-white/20" />
          </div>

          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Free Legal Movies</h3>
              <p className="text-xs text-[#8B92A5] tabular-nums">{allMovies.length} films on demand</p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close movie list"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/8 hover:bg-white/16 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Current Movie Synopsis */}
          <div className="px-4 py-3 border-b border-white/[0.08] bg-[#161922] space-y-1.5">
            <p className="text-xs text-[#C8CDD8] leading-relaxed line-clamp-3">
              {movie.description}
            </p>
            <a
              href={movie.archiveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914]"
            >
              <span>View on Internet Archive</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {allMovies.map((item) => {
              const isCurrent = item.id === movie.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectMovie(item)}
                  className={`w-full min-h-[68px] px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    isCurrent ? 'bg-[#E50914]/15 text-white' : 'hover:bg-white/[0.05] text-[#D1D5DB]'
                  }`}
                >
                  <img
                    src={item.poster}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-9 h-12 rounded object-cover bg-[#1B1F2B] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{item.title}</p>
                    <p className="text-xs text-[#8B92A5] truncate">
                      {[item.year, item.genre, item.runtime].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="text-[11px] font-semibold text-[#E50914] shrink-0">Playing</span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}
