import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { CategoryView } from './components/CategoryView';
import { ChannelRow } from './components/ChannelRow';
import { Footer } from './components/Footer';
import { FreeMoviesRow } from './components/FreeMoviesRow';
import { FreeMoviesView } from './components/FreeMoviesView';
import { HeroBanner } from './components/HeroBanner';
import { MoviePlayerModal } from './components/MoviePlayerModal';
import { PlaylistModal } from './components/PlaylistModal';
import { SearchVoiceBar } from './components/SearchVoiceBar';
import { TopNav } from './components/TopNav';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { useCustomPlaylists } from './hooks/useCustomPlaylists';
import { useLocalWatchlist } from './hooks/useLocalWatchlist';
import { useVoiceSearch } from './hooks/useVoiceSearch';
import type {
  CatalogCounts,
  CatalogResponse,
  Channel,
  CollectionKey,
  FreeMovie,
  FreeMoviesResponse,
  NavDestination,
} from './types';

const MOVIE_PROGRESS_KEY = 'cinestream_movie_progress_v1';

function loadMovieProgress(): Record<string, { time: number; duration: number }> {
  try {
    const raw = window.localStorage.getItem(MOVIE_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, { time: number; duration: number }> = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as { time?: unknown }).time === 'number' &&
        typeof (entry as { duration?: unknown }).duration === 'number'
      ) {
        clean[id] = {
          time: (entry as { time: number }).time,
          duration: (entry as { duration: number }).duration,
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function CatalogSkeleton() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-2 pb-10 space-y-8 animate-pulse">
      <div className="h-[260px] sm:h-[360px] rounded-2xl bg-[#14161D] border border-white/[0.06]" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="space-y-3">
          <div className="h-6 w-52 rounded-md bg-[#1A1D27]" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[0, 1, 2, 3, 4].map((card) => (
              <div
                key={card}
                className="rounded-xl bg-[#14161D] border border-white/[0.06] overflow-hidden"
              >
                <div className="aspect-video bg-[#1A1D27]" />
                <div className="p-3.5 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-[#1E2230]" />
                  <div className="h-3 w-1/2 rounded bg-[#1A1D27]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<NavDestination>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);

  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [activeChannelList, setActiveChannelList] = useState<Channel[]>([]);
  const [freeMovies, setFreeMovies] = useState<FreeMovie[]>([]);
  const [freeMoviesLoading, setFreeMoviesLoading] = useState(true);
  const [freeMoviesError, setFreeMoviesError] = useState<string | null>(null);
  const [activeMovie, setActiveMovie] = useState<FreeMovie | null>(null);
  const [movieProgress, setMovieProgress] = useState<
    Record<string, { time: number; duration: number }>
  >(() => loadMovieProgress());
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const {
    favorites,
    recentlyWatched,
    voiceLocale,
    toggleFavorite,
    isFavorite,
    recordWatched,
    setVoiceLocale,
  } = useLocalWatchlist();

  const {
    playlists: customPlaylists,
    isImporting,
    importPlaylist,
    refreshPlaylist,
    removePlaylist,
  } = useCustomPlaylists();

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const fetchCatalog = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const res = await fetch(isRefresh ? '/api/catalog?refresh=1' : '/api/catalog');
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as CatalogResponse;
        setCatalog(data);
        if (isRefresh) {
          showToast(`Catalog refreshed (${data.counts.total.toLocaleString()} live channels)`);
        }
      } catch {
        setLoadError('Could not load the live channel guide right now. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  const fetchFreeMovies = useCallback(async () => {
    setFreeMoviesLoading(true);
    setFreeMoviesError(null);
    try {
      const res = await fetch('/api/free-movies');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as FreeMoviesResponse;
      setFreeMovies(Array.isArray(data.movies) ? data.movies : []);
    } catch {
      setFreeMoviesError('Could not load the Free Legal Movies library right now.');
    } finally {
      setFreeMoviesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog(false);
    fetchFreeMovies();
  }, [fetchCatalog, fetchFreeMovies]);

  const handleSaveMovieProgress = useCallback((movieId: string, time: number, duration: number) => {
    setMovieProgress((prev) => {
      const next = { ...prev, [movieId]: { time, duration } };
      try {
        window.localStorage.setItem(MOVIE_PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  // Global "/" keyboard shortcut to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeChannel || activeMovie || playlistModalOpen) return;
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (!isTyping && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeChannel, activeMovie, playlistModalOpen]);

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (value.trim()) {
      setActiveView('search');
    } else {
      setActiveView((prev) => (prev === 'search' ? 'home' : prev));
    }
  }, []);

  const voice = useVoiceSearch({
    locale: voiceLocale,
    onTranscript: (text, isFinal) => {
      if (!text) return;
      setSearchQuery(text);
      setActiveView('search');
      if (isFinal) {
        showToast(`Searching "${text}"`);
      }
    },
  });

  const handleNavigate = useCallback((dest: NavDestination) => {
    setActiveView(dest);
    if (dest !== 'search') {
      setSearchQuery('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleFocusSearch = useCallback(() => {
    setActiveView('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 80);
  }, []);

  const customChannels = useMemo(
    () => customPlaylists.flatMap((pl) => pl.channels),
    [customPlaylists]
  );

  // Merge built-in iptv-org + Free-TV catalog with user's local custom M3U channels
  const channels = useMemo(() => {
    const base = catalog?.channels ?? [];
    if (customChannels.length === 0) return base;
    return [...customChannels, ...base];
  }, [catalog, customChannels]);

  const channelById = useMemo(() => {
    const map = new Map<string, Channel>();
    for (const ch of channels) map.set(ch.id, ch);
    return map;
  }, [channels]);

  const byCollection = useMemo(() => {
    const buckets: Record<CollectionKey, Channel[]> = {
      hollywood: [],
      english: [],
      india: [],
      telugu: [],
      hindi: [],
    };
    for (const ch of channels) {
      for (const col of ch.collections) {
        buckets[col].push(ch);
      }
    }
    return buckets;
  }, [channels]);

  const mergedCounts = useMemo<CatalogCounts | null>(() => {
    if (!catalog) return null;
    return {
      total: channels.length,
      hollywood: byCollection.hollywood.length,
      english: byCollection.english.length,
      india: byCollection.india.length,
      telugu: byCollection.telugu.length,
      hindi: byCollection.hindi.length,
    };
  }, [catalog, channels.length, byCollection]);

  const featuredChannels = useMemo(() => {
    if (!catalog) return [];
    const list = catalog.featuredIds
      .map((id) => channelById.get(id))
      .filter((ch): ch is Channel => Boolean(ch));
    return list.length > 0 ? list : channels.slice(0, 6);
  }, [catalog, channelById, channels]);

  const favoriteChannels = useMemo(
    () =>
      favorites
        .map((id) => channelById.get(id))
        .filter((ch): ch is Channel => Boolean(ch)),
    [favorites, channelById]
  );

  const recentChannels = useMemo(
    () =>
      recentlyWatched
        .map((id) => channelById.get(id))
        .filter((ch): ch is Channel => Boolean(ch)),
    [recentlyWatched, channelById]
  );

  const searchResults = useMemo(() => {
    const trimmed = deferredQuery.trim().toLowerCase();
    if (!trimmed) return channels;
    const compactQuery = trimmed.replace(/[^a-z0-9]/g, '');
    const terms = trimmed.split(/\s+/).filter(Boolean);
    return channels.filter((ch) => {
      const haystack = [
        ch.name,
        ...ch.altNames,
        ch.network ?? '',
        ch.countryName,
        ch.primaryCategory,
        ...ch.categories,
        ...ch.languageLabels,
        ...ch.collections,
      ]
        .join(' ')
        .toLowerCase();
      if (terms.every((t) => haystack.includes(t))) return true;
      if (compactQuery.length >= 2) {
        const compactHaystack = haystack.replace(/[^a-z0-9]/g, '');
        return compactHaystack.includes(compactQuery);
      }
      return false;
    });
  }, [channels, deferredQuery]);

  const matchingFreeMovies = useMemo(() => {
    const trimmed = deferredQuery.trim().toLowerCase();
    if (!trimmed) return [];
    const terms = trimmed.split(/\s+/).filter(Boolean);
    return freeMovies.filter((m) => {
      const haystack = [m.title, m.genre, m.year ? String(m.year) : '', m.language, 'free movie']
        .join(' ')
        .toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }, [freeMovies, deferredQuery]);

  const handlePlay = useCallback(
    (channel: Channel, list?: Channel[]) => {
      recordWatched(channel.id);
      setActiveMovie(null);
      setActiveChannel(channel);
      setActiveChannelList(list && list.length > 0 ? list : channels);
    },
    [recordWatched, channels]
  );

  const handlePlayMovie = useCallback((movie: FreeMovie) => {
    setActiveChannel(null);
    setActiveMovie(movie);
  }, []);

  const handleToggleFavorite = useCallback(
    (channel: Channel) => {
      const added = toggleFavorite(channel.id);
      showToast(added ? `Saved ${channel.name} to Favorites` : `Removed ${channel.name} from Favorites`);
    },
    [toggleFavorite, showToast]
  );

  const englishMoviesPlusEntertainment = useMemo(
    () =>
      byCollection.english.filter(
        (c) => !c.collections.includes('hollywood') || c.primaryCategory !== 'Movies'
      ),
    [byCollection.english]
  );

  const activeCategoryChannels = useMemo(() => {
    if (activeView === 'search') return searchResults;
    if (activeView === 'favorites') return favoriteChannels;
    if (
      activeView === 'hollywood' ||
      activeView === 'english' ||
      activeView === 'india' ||
      activeView === 'telugu' ||
      activeView === 'hindi'
    ) {
      return byCollection[activeView];
    }
    return channels;
  }, [activeView, searchResults, favoriteChannels, byCollection, channels]);

  return (
    <div className="min-h-screen bg-[#0B0C10] text-[#F5F6F8] flex flex-col">
      <TopNav
        activeView={activeView}
        onNavigate={handleNavigate}
        onFocusSearch={handleFocusSearch}
        favoritesCount={favoriteChannels.length}
      />

      <SearchVoiceBar
        inputRef={searchInputRef}
        query={searchQuery}
        onQueryChange={handleSearchChange}
        activeView={activeView}
        onNavigate={handleNavigate}
        counts={mergedCounts}
        freeMoviesCount={freeMovies.length}
        favoritesCount={favoriteChannels.length}
        customPlaylistCount={customPlaylists.length}
        onOpenPlaylists={() => setPlaylistModalOpen(true)}
        voice={voice}
        voiceLocale={voiceLocale}
        onVoiceLocaleChange={setVoiceLocale}
      />

      <main className="flex-1">
        {loading ? (
          <CatalogSkeleton />
        ) : loadError && !catalog ? (
          <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#E50914]/15 text-[#E50914] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-white">Unable to load live guide</h1>
            <p className="text-sm text-[#9CA3AF]">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchCatalog(false)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#F6121D] text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
          </div>
        ) : activeView === 'home' ? (
          <div className="pb-4">
            <HeroBanner
              featuredChannels={featuredChannels}
              onPlay={(ch) => handlePlay(ch, featuredChannels)}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />

            {recentChannels.length > 0 && (
              <ChannelRow
                title="Continue Watching"
                subtitle="Jump straight back into your recently tuned live channels"
                channels={recentChannels.slice(0, 16)}
                totalCount={recentChannels.length}
                onPlay={handlePlay}
                isFavorite={isFavorite}
                onToggleFavorite={handleToggleFavorite}
              />
            )}

            {favoriteChannels.length > 0 && (
              <ChannelRow
                title="My Favorites"
                subtitle="Your saved channels ready for one-tap playback"
                channels={favoriteChannels.slice(0, 20)}
                totalCount={favoriteChannels.length}
                onSeeAll={() => handleNavigate('favorites')}
                onPlay={handlePlay}
                isFavorite={isFavorite}
                onToggleFavorite={handleToggleFavorite}
              />
            )}

            {customChannels.length > 0 && (
              <ChannelRow
                title="My Imported M3U Channels"
                subtitle="Channels added from your local custom M3U playlists"
                channels={customChannels.slice(0, 36)}
                totalCount={customChannels.length}
                onPlay={handlePlay}
                isFavorite={isFavorite}
                onToggleFavorite={handleToggleFavorite}
              />
            )}

            {freeMovies.length > 0 && (
              <FreeMoviesRow
                movies={freeMovies}
                progressMap={movieProgress}
                onSeeAll={() => handleNavigate('free-movies')}
                onPlay={handlePlayMovie}
              />
            )}

            <ChannelRow
              title="Hollywood & English Movies"
              subtitle="English cinema, classic films, action, thriller, and movie broadcasts"
              channels={byCollection.hollywood.slice(0, 36)}
              totalCount={byCollection.hollywood.length}
              onSeeAll={() => handleNavigate('hollywood')}
              onPlay={handlePlay}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />

            <ChannelRow
              title="Telugu Live Channels"
              subtitle="Telugu cinema, entertainment, news, and devotional live TV"
              channels={byCollection.telugu.slice(0, 36)}
              totalCount={byCollection.telugu.length}
              onSeeAll={() => handleNavigate('telugu')}
              onPlay={handlePlay}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />

            <ChannelRow
              title="Hindi Live Channels"
              subtitle="Bollywood movies, Hindi entertainment, music, and live news"
              channels={byCollection.hindi.slice(0, 36)}
              totalCount={byCollection.hindi.length}
              onSeeAll={() => handleNavigate('hindi')}
              onPlay={handlePlay}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />

            <ChannelRow
              title="India Live Channels"
              subtitle="All sorted live broadcasts from India across genres and regions"
              channels={byCollection.india.slice(0, 36)}
              totalCount={byCollection.india.length}
              onSeeAll={() => handleNavigate('india')}
              onPlay={handlePlay}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />

            <ChannelRow
              title="Top English Live Channels"
              subtitle="English entertainment, documentaries, global news, sports, and lifestyle"
              channels={englishMoviesPlusEntertainment.slice(0, 36)}
              totalCount={byCollection.english.length}
              onSeeAll={() => handleNavigate('english')}
              onPlay={handlePlay}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />
          </div>
        ) : activeView === 'free-movies' ? (
          <FreeMoviesView
            movies={freeMovies}
            loading={freeMoviesLoading}
            error={freeMoviesError}
            progressMap={movieProgress}
            onRetry={fetchFreeMovies}
            onBackHome={() => handleNavigate('home')}
            onPlay={handlePlayMovie}
          />
        ) : (
          <>
            {activeView === 'search' && matchingFreeMovies.length > 0 && (
              <FreeMoviesRow
                movies={matchingFreeMovies}
                progressMap={movieProgress}
                onSeeAll={() => handleNavigate('free-movies')}
                onPlay={handlePlayMovie}
              />
            )}
            <CategoryView
              destination={activeView}
              channels={activeCategoryChannels}
              searchQuery={searchQuery}
              onClearSearch={() => {
                setSearchQuery('');
                setActiveView('home');
              }}
              onBackHome={() => handleNavigate('home')}
              onPlay={handlePlay}
              isFavorite={isFavorite}
              onToggleFavorite={handleToggleFavorite}
            />
          </>
        )}
      </main>

      <Footer
        counts={mergedCounts}
        updatedAt={catalog?.updatedAt ?? null}
        isRefreshing={refreshing}
        onRefresh={() => fetchCatalog(true)}
        onOpenPlaylists={() => setPlaylistModalOpen(true)}
      />

      {/* Custom M3U Playlist Manager Sheet / Modal */}
      {playlistModalOpen && (
        <PlaylistModal
          playlists={customPlaylists}
          isImporting={isImporting}
          onImport={importPlaylist}
          onRefresh={refreshPlaylist}
          onRemove={removePlaylist}
          onClose={() => setPlaylistModalOpen(false)}
          onNotify={showToast}
        />
      )}

      {/* Fullscreen On-Demand Movie Player */}
      {activeMovie && (
        <MoviePlayerModal
          movie={activeMovie}
          allMovies={freeMovies}
          initialTime={movieProgress[activeMovie.id]?.time ?? 0}
          onSaveProgress={handleSaveMovieProgress}
          onSelectMovie={(nextMovie) => setActiveMovie(nextMovie)}
          onClose={() => setActiveMovie(null)}
        />
      )}

      {/* Fullscreen Live Video Player + Quick Channel Switcher */}
      {activeChannel && (
        <VideoPlayerModal
          channel={activeChannel}
          channelList={activeChannelList}
          allChannels={channels}
          favoriteIds={favorites}
          isFavorite={isFavorite}
          onToggleFavorite={handleToggleFavorite}
          onSelectChannel={(nextCh) => {
            recordWatched(nextCh.id);
            setActiveChannel(nextCh);
          }}
          onClose={() => setActiveChannel(null)}
          onNotify={showToast}
        />
      )}

      {/* Subtle Action Toast (positioned cleanly above mobile bottom bar) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[76px] md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1C1F2A] border border-white/15 text-sm font-medium text-white shadow-xl whitespace-nowrap max-w-[92vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
