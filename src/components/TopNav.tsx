import { Bookmark, Film, Globe, Home, Search } from 'lucide-react';
import type { NavDestination } from '../types';

interface TopNavProps {
  activeView: NavDestination;
  onNavigate: (dest: NavDestination) => void;
  onFocusSearch: () => void;
  favoritesCount: number;
}

const DESKTOP_LINKS: { id: NavDestination; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'hollywood', label: 'Hollywood' },
  { id: 'india', label: 'India' },
  { id: 'telugu', label: 'Telugu' },
  { id: 'hindi', label: 'Hindi' },
];

export function TopNav({
  activeView,
  onNavigate,
  onFocusSearch,
  favoritesCount,
}: TopNavProps) {
  return (
    <>
      {/* Desktop & Mobile Top Navigation Bar (Strict 3-Zone Contract on Desktop, Compact 52px on Mobile) */}
      <header className="sticky top-0 z-40 h-[52px] md:h-16 bg-[#0B0C10]/92 backdrop-blur-md border-b border-white/[0.07]">
        <div className="max-w-[1440px] mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-lg md:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-md px-1 -ml-1 cursor-pointer"
          >
            CineStream
          </button>

          {/* Zone 2: 5 concise single-line text nav links (Desktop / iPad) */}
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {DESKTOP_LINKS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded ${
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-[#A0A7B8] hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-1 h-0.5 bg-[#E50914] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onFocusSearch}
              className="min-h-[40px] px-3.5 md:px-4 py-2 text-sm font-medium text-white bg-[#E50914] hover:bg-[#F6121D] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Search</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (56px + safe-area: Top 52px + Bottom 56px stays <= 15% sticky cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0C10]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center px-1">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'hollywood', label: 'Movies', icon: Film },
              { id: 'india', label: 'India', icon: Globe },
              { id: 'search', label: 'Search', icon: Search },
              { id: 'favorites', label: favoritesCount > 0 ? `Saved (${favoritesCount})` : 'Saved', icon: Bookmark },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive =
              activeView === tab.id ||
              (tab.id === 'india' && (activeView === 'telugu' || activeView === 'hindi'));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => (tab.id === 'search' ? onFocusSearch() : onNavigate(tab.id))}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-lg ${
                  isActive ? 'text-[#E50914]' : 'text-[#9CA3AF]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] font-medium leading-none truncate max-w-[66px]">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
