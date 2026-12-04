import { ExternalLink, ListPlus, RefreshCw } from 'lucide-react';
import { IPTV_ORG_URL } from '../constants/catalogMeta';
import type { CatalogCounts } from '../types';

interface FooterProps {
  counts: CatalogCounts | null;
  updatedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenPlaylists: () => void;
}

export function Footer({
  counts,
  updatedAt,
  isRefreshing,
  onRefresh,
  onOpenPlaylists,
}: FooterProps) {
  const formattedTime = updatedAt
    ? new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <footer className="border-t border-white/[0.07] mt-8 pb-24 md:pb-10">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#8B92A5]">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[#C8CDD8]">
            <span className="font-semibold text-white">CineStream</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>
              Free live streams indexed from{' '}
              <a
                href={IPTV_ORG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914] inline-flex items-center gap-1 transition-colors"
              >
                iptv-org.github.io
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>{' '}
              and{' '}
              <a
                href="https://github.com/Free-TV/IPTV"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914] inline-flex items-center gap-1 transition-colors"
              >
                Free-TV/IPTV
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </span>
          </div>
          {counts && (
            <p className="text-xs text-[#7D8597] tabular-nums">
              {counts.total.toLocaleString()} sorted live channels · {counts.hollywood} Hollywood &amp; Movies ·{' '}
              {counts.india} India · {counts.telugu} Telugu · {counts.hindi} Hindi
              {formattedTime ? ` · Synced ${formattedTime}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenPlaylists}
            className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#14161D] hover:bg-[#1D212E] border border-white/[0.08] text-xs font-medium text-[#D1D5DB] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ListPlus className="w-3.5 h-3.5 text-[#E50914]" />
            <span>Add M3U Playlist</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#14161D] hover:bg-[#1D212E] border border-white/[0.08] text-xs font-medium text-[#D1D5DB] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh Catalog'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
