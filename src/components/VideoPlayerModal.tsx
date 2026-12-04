import Hls from 'hls.js';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ListVideo,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getChannelMonogram } from '../constants/catalogMeta';
import type { Channel } from '../types';

interface VideoPlayerModalProps {
  channel: Channel;
  channelList: Channel[];
  allChannels: Channel[];
  favoriteIds: string[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (channel: Channel) => void;
  onSelectChannel: (channel: Channel) => void;
  onClose: () => void;
  onNotify: (message: string) => void;
}

type SwitcherFilter = 'current' | 'favorites' | 'hollywood' | 'telugu' | 'hindi' | 'india';

function shouldPreferProxy(url: string, hasCustomHeaders: boolean): boolean {
  if (hasCustomHeaders) return true;
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && url.startsWith('http://')) {
    return true;
  }
  return false;
}

export function VideoPlayerModal({
  channel,
  channelList,
  allChannels,
  favoriteIds,
  isFavorite,
  onToggleFavorite,
  onSelectChannel,
  onClose,
  onNotify,
}: VideoPlayerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [streamIndex, setStreamIndex] = useState(0);
  const [useProxy, setUseProxy] = useState(() => {
    const first = channel.streams[0];
    return first ? shouldPreferProxy(first.url, Boolean(first.referrer || first.userAgent)) : false;
  });
  const [autoProxyTried, setAutoProxyTried] = useState(false);

  const [status, setStatus] = useState<'loading' | 'playing' | 'paused' | 'error'>('loading');
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherFilter, setSwitcherFilter] = useState<SwitcherFilter>('current');
  const [switcherQuery, setSwitcherQuery] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const activeStream = channel.streams[streamIndex] ?? channel.streams[0];

  // Reset playback state when channel changes
  useEffect(() => {
    const first = channel.streams[0];
    setStreamIndex(0);
    setUseProxy(
      first ? shouldPreferProxy(first.url, Boolean(first.referrer || first.userAgent)) : false
    );
    setAutoProxyTried(false);
    setStatus('loading');
    setErrorReason(null);
    setCopiedUrl(false);
  }, [channel.id, channel.streams]);

  const effectiveSourceUrl = useMemo(() => {
    if (!activeStream) return '';
    return useProxy
      ? `/api/proxy?url=${encodeURIComponent(activeStream.url)}`
      : activeStream.url;
  }, [activeStream, useProxy]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    if (!switcherOpen) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3600);
    }
  }, [switcherOpen]);

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [revealControls, channel.id]);

  // Lock body scroll while player is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Initialize HLS or Native Safari playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !effectiveSourceUrl) return;

    let cancelled = false;
    setStatus('loading');
    setErrorReason(null);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const triggerFailure = (reason: string) => {
      if (cancelled) return;
      if (!useProxy && !autoProxyTried) {
        setAutoProxyTried(true);
        setUseProxy(true);
        return;
      }
      setStatus('error');
      setErrorReason(reason);
    };

    const attemptPlay = () => {
      video
        .play()
        .then(() => {
          if (!cancelled) setStatus('playing');
        })
        .catch(() => {
          // If autoplay with audio was blocked, retry muted
          video.muted = true;
          setIsMuted(true);
          video
            .play()
            .then(() => {
              if (!cancelled) setStatus('playing');
            })
            .catch(() => {
              if (!cancelled) setStatus('paused');
            });
        });
    };

    const isNativeHls =
      !Hls.isSupported() &&
      Boolean(video.canPlayType('application/vnd.apple.mpegurl'));

    const handlePlaying = () => {
      if (!cancelled) setStatus('playing');
    };
    const handlePause = () => {
      if (!cancelled && !video.ended) setStatus('paused');
    };
    const handleWaiting = () => {
      if (!cancelled) setStatus('loading');
    };
    const handleNativeError = () => {
      triggerFailure('This public broadcast stream is currently unreachable or geo-restricted.');
    };

    video.addEventListener('playing', handlePlaying);
    video.addEventListener('pause', handlePause);
    video.addEventListener('waiting', handleWaiting);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        manifestLoadingTimeOut: 12000,
        levelLoadingTimeOut: 12000,
        fragLoadingTimeOut: 12000,
      });
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!cancelled) attemptPlay();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          return;
        }
        hls.destroy();
        hlsRef.current = null;
        triggerFailure(
          data.type === Hls.ErrorTypes.NETWORK_ERROR
            ? 'Unable to reach this live broadcast stream (it may be offline or geo-blocked).'
            : 'Stream format could not be decoded in this browser.'
        );
      });

      hls.loadSource(effectiveSourceUrl);
      hls.attachMedia(video);
    } else if (isNativeHls) {
      video.addEventListener('error', handleNativeError);
      video.src = effectiveSourceUrl;
      video.load();
      attemptPlay();
    } else {
      video.addEventListener('error', handleNativeError);
      video.src = effectiveSourceUrl;
      attemptPlay();
    }

    return () => {
      cancelled = true;
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('error', handleNativeError);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.removeAttribute('src');
      video.load();
    };
  }, [effectiveSourceUrl, useProxy, autoProxyTried, retryNonce]);

  const activeList = channelList.length > 0 ? channelList : allChannels;
  const currentIdx = activeList.findIndex((c) => c.id === channel.id);

  const goAdjacentChannel = useCallback(
    (delta: number) => {
      if (activeList.length <= 1) return;
      const base = currentIdx >= 0 ? currentIdx : 0;
      const nextIdx = (base + delta + activeList.length) % activeList.length;
      onSelectChannel(activeList[nextIdx]);
    },
    [activeList, currentIdx, onSelectChannel]
  );

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      video.volume = 0.7;
      setVolume(0.7);
    }
  }, [isMuted, volume]);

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

  // TV / Keyboard shortcuts inside the player
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.key === 'Escape') {
        if (switcherOpen) {
          setSwitcherOpen(false);
        } else {
          onClose();
        }
        return;
      }

      if (isTyping) return;

      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault();
        togglePlayPause();
        revealControls();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
        revealControls();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'c' || e.key === 'C') {
        setSwitcherOpen((prev) => !prev);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goAdjacentChannel(-1);
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        goAdjacentChannel(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [switcherOpen, onClose, togglePlayPause, toggleMute, toggleFullscreen, goAdjacentChannel, revealControls]);

  const switcherChannels = useMemo(() => {
    let base: Channel[];
    if (switcherFilter === 'current') {
      base = activeList;
    } else if (switcherFilter === 'favorites') {
      const favSet = new Set(favoriteIds);
      base = allChannels.filter((c) => favSet.has(c.id));
    } else {
      base = allChannels.filter((c) => c.collections.includes(switcherFilter));
    }

    const q = switcherQuery.trim().toLowerCase();
    if (!q) return base.slice(0, 150);
    const compactQ = q.replace(/[^a-z0-9]/g, '');
    return base
      .filter((c) => {
        const hay = [c.name, ...c.altNames, c.primaryCategory, ...c.languageLabels]
          .join(' ')
          .toLowerCase();
        if (hay.includes(q)) return true;
        return compactQ.length >= 2 && hay.replace(/[^a-z0-9]/g, '').includes(compactQ);
      })
      .slice(0, 150);
  }, [switcherFilter, switcherQuery, activeList, allChannels, favoriteIds]);

  const handleCopyStream = () => {
    if (!activeStream) return;
    navigator.clipboard
      ?.writeText(activeStream.url)
      .then(() => {
        setCopiedUrl(true);
        onNotify('Stream URL copied to clipboard');
        window.setTimeout(() => setCopiedUrl(false), 2000);
      })
      .catch(() => {
        onNotify('Could not access clipboard');
      });
  };

  const saved = isFavorite(channel.id);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Watching ${channel.name} live`}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      className="fixed inset-0 z-50 bg-black flex overflow-hidden select-none"
    >
      {/* Main Video Stage */}
      <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          autoPlay
          onClick={() => {
            revealControls();
          }}
          className="w-full h-full object-contain bg-black"
        />

        {/* Loading Overlay */}
        {status === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 pointer-events-none">
            <Loader2 className="w-10 h-10 text-[#E50914] animate-spin" />
            <p className="text-sm font-medium text-white/90">
              Tuning {channel.name}
              {useProxy ? ' via stream relay' : ''}...
            </p>
          </div>
        )}

        {/* Calm Recovery Panel if Stream Is Offline / Geo-Blocked */}
        {status === 'error' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
            <div className="max-w-md w-full rounded-2xl bg-[#14161D] border border-white/12 p-6 space-y-4 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#E50914]/15 text-[#E50914] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-white">{channel.name} unavailable</h2>
                <p className="text-sm text-[#A0A7B8] leading-relaxed">
                  {errorReason || 'This public iptv-org stream did not respond.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {channel.streams.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextStreamIdx = (streamIndex + 1) % channel.streams.length;
                      setStreamIndex(nextStreamIdx);
                      setAutoProxyTried(false);
                      setUseProxy(
                        shouldPreferProxy(
                          channel.streams[nextStreamIdx].url,
                          Boolean(
                            channel.streams[nextStreamIdx].referrer ||
                              channel.streams[nextStreamIdx].userAgent
                          )
                        )
                      );
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#F6121D] text-sm font-medium text-white cursor-pointer"
                  >
                    Try Alternate Feed ({((streamIndex + 1) % channel.streams.length) + 1}/{channel.streams.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => goAdjacentChannel(1)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-white text-[#0B0C10] hover:bg-white/90 text-sm font-semibold cursor-pointer"
                >
                  Next Channel
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRetryNonce((n) => n + 1);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1D212E] hover:bg-[#262B3B] text-sm font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyStream}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1D212E] hover:bg-[#262B3B] text-sm font-medium text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy Stream URL'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Top Theater Bar (Auto-Hiding) */}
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
                aria-label="Close player"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  {channel.name}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[#C8CDD8] truncate">
                  <span>{channel.languageLabels[0] || channel.countryName}</span>
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                  <span>{channel.primaryCategory}</span>
                  {activeStream?.quality && (
                    <>
                      <span aria-hidden="true" className="text-white/35">
                        ·
                      </span>
                      <span className="tabular-nums">{activeStream.quality}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right Header Controls: Channel Zapper + Switcher Drawer */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(channel)}
                aria-label={saved ? 'Remove from favorites' : 'Add to favorites'}
                className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  saved
                    ? 'bg-[#E50914] text-white'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  switcherOpen
                    ? 'bg-white text-[#0B0C10]'
                    : 'bg-white/12 hover:bg-white/22 text-white'
                }`}
              >
                <ListVideo className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Channels</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Theater Controls (Auto-Hiding) */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-10 p-4 sm:p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent transition-opacity duration-200 ${
            controlsVisible || status !== 'playing' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left Playback & Volume */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={status === 'playing' ? 'Pause' : 'Play'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                {status === 'playing' ? (
                  <Pause className="w-5 h-5" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition-colors cursor-pointer"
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

              {/* Quick Prev / Next Channel Zap Buttons */}
              {activeList.length > 1 && (
                <div className="flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => goAdjacentChannel(-1)}
                    aria-label="Previous channel"
                    title="Previous channel (Up Arrow)"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goAdjacentChannel(1)}
                    aria-label="Next channel"
                    title="Next channel (Down Arrow)"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Right Controls: Multi-Feed Switcher, Proxy Relay Toggle, Fullscreen */}
            <div className="flex items-center gap-2">
              {channel.streams.length > 1 && (
                <div className="hidden md:flex items-center gap-1 bg-black/50 border border-white/12 rounded-xl p-1">
                  {channel.streams.map((st, idx) => (
                    <button
                      key={`${st.url}-${idx}`}
                      type="button"
                      onClick={() => {
                        setStreamIndex(idx);
                        setAutoProxyTried(false);
                        setUseProxy(
                          shouldPreferProxy(st.url, Boolean(st.referrer || st.userAgent))
                        );
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        idx === streamIndex
                          ? 'bg-[#E50914] text-white'
                          : 'text-[#C8CDD8] hover:text-white'
                      }`}
                    >
                      {st.quality || `Feed ${idx + 1}`}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setUseProxy((prev) => !prev);
                  setAutoProxyTried(true);
                }}
                title="Toggle server stream relay for CORS-restricted streams"
                className={`min-h-[44px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  useProxy
                    ? 'bg-white/22 text-white border border-white/25'
                    : 'bg-white/10 text-[#C8CDD8] hover:bg-white/20 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{useProxy ? 'Relay On' : 'Direct'}</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Channel Switcher (Bottom Sheet on Mobile/Tablet Portrait, Side Drawer on Desktop/iPad Landscape) */}
      {switcherOpen && (
        <aside
          aria-label="Quick channel switcher"
          className="fixed inset-x-0 bottom-0 h-[70vh] rounded-t-3xl lg:rounded-none lg:static lg:h-full lg:w-[360px] z-30 bg-[#11131A]/98 backdrop-blur-md border-t lg:border-t-0 lg:border-l border-white/12 flex flex-col shrink-0 shadow-2xl pb-safe"
        >
          {/* Mobile Bottom-Sheet Drag Handle */}
          <div className="lg:hidden pt-2.5 pb-1 flex justify-center">
            <span aria-hidden="true" className="w-10 h-1.5 rounded-full bg-white/20" />
          </div>

          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Quick Channel Switcher</h3>
              <p className="text-xs text-[#8B92A5] tabular-nums">
                {switcherChannels.length} channels ready
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSwitcherOpen(false)}
              aria-label="Close channel switcher"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/8 hover:bg-white/16 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search Inside Switcher (16px on mobile to prevent iOS zoom) */}
          <div className="p-3 border-b border-white/[0.08] space-y-2.5">
            <div className="relative flex items-center bg-[#181B24] border border-white/10 rounded-lg">
              <Search className="w-4 h-4 text-[#8B92A5] ml-3 shrink-0" />
              <input
                type="search"
                value={switcherQuery}
                onChange={(e) => setSwitcherQuery(e.target.value)}
                placeholder="Filter channels..."
                aria-label="Filter switcher channels"
                className="w-full min-h-[44px] bg-transparent px-2.5 text-base sm:text-sm text-white placeholder:text-[#7D8597] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'current', label: 'Up Next' },
                  { id: 'favorites', label: 'Favorites' },
                  { id: 'hollywood', label: 'Hollywood' },
                  { id: 'telugu', label: 'Telugu' },
                  { id: 'hindi', label: 'Hindi' },
                  { id: 'india', label: 'India' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSwitcherFilter(tab.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    switcherFilter === tab.id
                      ? 'bg-[#E50914] text-white'
                      : 'bg-[#181B24] text-[#A0A7B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Switcher List */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {switcherChannels.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#8B92A5]">
                No channels match this filter.
              </div>
            ) : (
              switcherChannels.map((item) => {
                const isCurrent = item.id === channel.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectChannel(item);
                    }}
                    className={`w-full min-h-[60px] px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#E50914]/15 text-white'
                        : 'hover:bg-white/[0.05] text-[#D1D5DB]'
                    }`}
                  >
                    <div className="w-11 h-8 rounded-md bg-[#1B1F2B] border border-white/[0.08] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      {item.logo ? (
                        <img
                          src={item.logo}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-white/75">
                          {getChannelMonogram(item.name)}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white truncate">{item.name}</p>
                      <p className="text-xs text-[#8B92A5] truncate">
                        {[item.languageLabels[0] || item.countryName, item.primaryCategory, item.bestQuality]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    {isCurrent && (
                      <span className="text-[11px] font-semibold text-[#E50914] shrink-0">
                        Playing
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
