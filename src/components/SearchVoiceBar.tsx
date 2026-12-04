import { Bookmark, Film, ListPlus, Mic, MicOff, Search, X } from 'lucide-react';
import type { RefObject } from 'react';
import { VOICE_LOCALES } from '../constants/catalogMeta';
import type { CatalogCounts, NavDestination, VoiceLocale } from '../types';

interface SearchVoiceBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (value: string) => void;
  activeView: NavDestination;
  onNavigate: (dest: NavDestination) => void;
  counts: CatalogCounts | null;
  freeMoviesCount?: number;
  favoritesCount: number;
  customPlaylistCount: number;
  onOpenPlaylists: () => void;
  voice: {
    isSupported: boolean;
    isListening: boolean;
    interimText: string;
    errorMessage: string | null;
    clearError: () => void;
    toggleListening: () => void;
  };
  voiceLocale: VoiceLocale;
  onVoiceLocaleChange: (locale: VoiceLocale) => void;
}

export function SearchVoiceBar({
  inputRef,
  query,
  onQueryChange,
  activeView,
  onNavigate,
  counts,
  freeMoviesCount,
  favoritesCount,
  customPlaylistCount,
  onOpenPlaylists,
  voice,
  voiceLocale,
  onVoiceLocaleChange,
}: SearchVoiceBarProps) {
  const quickTabs: { id: NavDestination; label: string; count?: number }[] = [
    { id: 'free-movies', label: 'Free Legal Movies', count: freeMoviesCount },
    { id: 'hollywood', label: 'Hollywood Movies', count: counts?.hollywood },
    { id: 'english', label: 'English Live', count: counts?.english },
    { id: 'india', label: 'India Live', count: counts?.india },
    { id: 'telugu', label: 'Telugu', count: counts?.telugu },
    { id: 'hindi', label: 'Hindi', count: counts?.hindi },
    { id: 'favorites', label: 'My Favorites', count: favoritesCount },
  ];

  return (
    <section
      aria-label="Channel search and quick navigation"
      className="max-w-[1440px] mx-auto px-4 md:px-8 pt-4 pb-2.5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        {/* Search Input + Voice Search Trigger (16px text on mobile prevents iOS Safari auto-zoom) */}
        <div className="relative flex-1 flex items-center bg-[#14161D] border border-white/10 focus-within:border-white/30 rounded-xl transition-colors">
          <Search
            className="w-5 h-5 text-[#9CA3AF] ml-3.5 sm:ml-4 shrink-0 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search movies, Telugu, Hindi, English..."
            aria-label="Search live channels"
            className="w-full min-h-[48px] bg-transparent px-3 py-2.5 text-base sm:text-sm md:text-base text-white placeholder:text-[#7D8597] focus:outline-none"
          />

          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#9CA3AF] hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Voice Language Selector (visible on mobile & desktop!) */}
          <label className="sr-only" htmlFor="voice-locale-select">
            Voice search language
          </label>
          <select
            id="voice-locale-select"
            value={voiceLocale}
            onChange={(e) => onVoiceLocaleChange(e.target.value as VoiceLocale)}
            title="Voice search language"
            className="min-h-[36px] bg-[#1C1F2A] text-xs font-medium text-[#D1D5DB] border border-white/10 rounded-lg px-2 py-1 mr-1.5 focus:outline-none focus:ring-2 focus:ring-[#E50914] cursor-pointer shrink-0"
          >
            {VOICE_LOCALES.map((loc) => (
              <option key={loc.code} value={loc.code} className="bg-[#14161D] text-white">
                {loc.shortLabel}
              </option>
            ))}
          </select>

          {/* Voice Search Microphone Button (>=44px touch hitbox) */}
          <button
            type="button"
            onClick={voice.toggleListening}
            aria-label={voice.isListening ? 'Stop voice search' : 'Start voice search'}
            aria-pressed={voice.isListening}
            className={`min-h-[44px] min-w-[44px] px-3 sm:px-3.5 mr-1 my-1 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              voice.isListening
                ? 'bg-[#E50914] text-white'
                : 'bg-[#1D212E] text-[#E5E7EB] hover:bg-[#262B3B] hover:text-white'
            }`}
          >
            {voice.isListening ? (
              <>
                <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Listening</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Voice</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Voice Transcript / Error Banner */}
      {(voice.isListening || voice.errorMessage) && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-2.5 px-4 py-2.5 rounded-xl text-sm flex items-center justify-between gap-3 ${
            voice.isListening
              ? 'bg-[#E50914]/15 border border-[#E50914]/40 text-white'
              : 'bg-[#1C1F2A] border border-white/10 text-[#D1D5DB]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Mic className={`w-4 h-4 shrink-0 ${voice.isListening ? 'text-[#E50914]' : 'text-[#9CA3AF]'}`} />
            <span className="truncate">
              {voice.isListening
                ? voice.interimText
                  ? `Heard: "${voice.interimText}"`
                  : `Listening (${VOICE_LOCALES.find((l) => l.code === voiceLocale)?.label}) — say a channel or language...`
                : voice.errorMessage}
            </span>
          </div>
          {voice.errorMessage && !voice.isListening && (
            <button
              type="button"
              onClick={voice.clearError}
              className="min-h-[36px] px-2 text-xs font-medium text-[#9CA3AF] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Quick Collection Filter Bar + Add M3U Playlist Action */}
      <div
        role="tablist"
        aria-label="Channel collections"
        className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {quickTabs.map((tab) => {
          const isActive = activeView === tab.id && !query.trim();
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onNavigate(tab.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] ${
                isActive
                  ? 'bg-white text-[#0B0C10] font-semibold'
                  : 'bg-[#14161D] text-[#C8CDD8] hover:bg-[#1D212E] hover:text-white border border-white/[0.07]'
              }`}
            >
              {tab.id === 'free-movies' && (
                <Film
                  className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#0B0C10]' : 'text-[#E50914]'}`}
                  aria-hidden="true"
                />
              )}
              {tab.id === 'favorites' && (
                <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={`text-xs tabular-nums ${
                    isActive ? 'text-[#0B0C10]/70' : 'text-[#7D8597]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenPlaylists}
          className="min-h-[42px] px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 bg-[#14161D] text-[#C8CDD8] hover:bg-[#1D212E] hover:text-white border border-white/[0.1] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914]"
        >
          <ListPlus className="w-4 h-4 shrink-0 text-[#E50914]" aria-hidden="true" />
          <span>Add M3U</span>
          {customPlaylistCount > 0 && (
            <span className="text-xs tabular-nums text-[#9CA3AF]">{customPlaylistCount}</span>
          )}
        </button>
      </div>
    </section>
  );
}
