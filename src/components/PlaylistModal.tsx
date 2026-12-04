import { ExternalLink, FileText, Link2, Loader2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { IPTV_ORG_URL } from '../constants/catalogMeta';
import type { CustomPlaylist } from '../types';

function safeHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return 'Custom URL';
  }
}

interface PlaylistModalProps {
  playlists: CustomPlaylist[];
  isImporting: boolean;
  onImport: (payload: { url?: string; content?: string; name?: string }) => Promise<CustomPlaylist>;
  onRefresh: (id: string) => Promise<CustomPlaylist | null>;
  onRemove: (id: string) => void;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function PlaylistModal({
  playlists,
  isImporting,
  onImport,
  onRefresh,
  onRemove,
  onClose,
  onNotify,
}: PlaylistModalProps) {
  const [mode, setMode] = useState<'url' | 'text'>('url');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const imported =
        mode === 'url'
          ? await onImport({ url: url.trim(), name: name.trim() || undefined })
          : await onImport({ content, name: name.trim() || undefined });
      setName('');
      setUrl('');
      setContent('');
      onNotify(`Added "${imported.name}" (${imported.channelCount} live channels)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import M3U playlist.');
    }
  };

  const handleRefresh = async (pl: CustomPlaylist) => {
    setError(null);
    setRefreshingId(pl.id);
    try {
      const updated = await onRefresh(pl.id);
      if (updated) {
        onNotify(`Refreshed "${updated.name}" (${updated.channelCount} channels)`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh playlist.');
    } finally {
      setRefreshingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage custom M3U playlists"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88vh] bg-[#14161D] border-t sm:border border-white/12 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Mobile Sheet Grab Handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span aria-hidden="true" className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Custom M3U Playlists</h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Saved locally in this browser · Auto-sorted into your channels
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playlist manager"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.06] hover:bg-white/12 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Built-in Sources Summary */}
          <div className="text-xs text-[#9CA3AF] flex flex-wrap items-center gap-1.5">
            <span>Built-in free sources:</span>
            <a
              href={IPTV_ORG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914] inline-flex items-center gap-1"
            >
              iptv-org
              <ExternalLink className="w-3 h-3" />
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/Free-TV/IPTV"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-[#E50914] inline-flex items-center gap-1"
            >
              Free-TV/IPTV
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B0C10] rounded-xl border border-white/[0.07]">
            <button
              type="button"
              onClick={() => {
                setMode('url');
                setError(null);
              }}
              className={`min-h-[42px] rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'url' ? 'bg-[#1F2330] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <Link2 className="w-4 h-4" />
              <span>Playlist URL</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('text');
                setError(null);
              }}
              className={`min-h-[42px] rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                mode === 'text' ? 'bg-[#1F2330] text-white' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Paste M3U</span>
            </button>
          </div>

          {/* Import Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="pl-name" className="block text-xs font-medium text-[#C8CDD8] mb-1.5">
                Playlist name (optional)
              </label>
              <input
                id="pl-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. My Telugu & Movies List"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0B0C10] border border-white/10 focus:border-white/30 text-base sm:text-sm text-white placeholder:text-[#6B7280] focus:outline-none"
              />
            </div>

            {mode === 'url' ? (
              <div>
                <label htmlFor="pl-url" className="block text-xs font-medium text-[#C8CDD8] mb-1.5">
                  Public M3U or M3U8 URL
                </label>
                <input
                  id="pl-url"
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com/playlist.m3u8"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0B0C10] border border-white/10 focus:border-white/30 text-base sm:text-sm text-white placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="pl-text" className="block text-xs font-medium text-[#C8CDD8] mb-1.5">
                  M3U playlist text (#EXTM3U / #EXTINF)
                </label>
                <textarea
                  id="pl-text"
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Movies",Sample Channel\nhttps://example.com/live/stream.m3u8'}
                  className="w-full p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 focus:border-white/30 text-base sm:text-sm text-white placeholder:text-[#6B7280] focus:outline-none font-mono"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs text-[#F87171] bg-[#E50914]/10 border border-[#E50914]/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isImporting}
              className="w-full min-h-[48px] rounded-xl bg-[#E50914] hover:bg-[#F6121D] disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Importing channels...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Import Playlist</span>
                </>
              )}
            </button>
          </form>

          {/* Saved Custom Playlists List */}
          {playlists.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
              <h3 className="text-xs font-semibold text-[#C8CDD8]">
                Saved custom playlists ({playlists.length})
              </h3>
              <div className="divide-y divide-white/[0.06] rounded-xl bg-[#0B0C10] border border-white/[0.07] overflow-hidden">
                {playlists.map((pl) => (
                  <div key={pl.id} className="px-3.5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                      <p className="text-xs text-[#8B92A5] tabular-nums truncate">
                        {pl.channelCount} channels{pl.url ? ` · ${safeHostname(pl.url)}` : ' · Pasted text'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {pl.url && (
                        <button
                          type="button"
                          onClick={() => handleRefresh(pl)}
                          disabled={refreshingId === pl.id}
                          aria-label={`Refresh ${pl.name}`}
                          className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-white/10 text-[#C8CDD8] hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <RefreshCw className={`w-4 h-4 ${refreshingId === pl.id ? 'animate-spin' : ''}`} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onRemove(pl.id);
                          onNotify(`Removed "${pl.name}"`);
                        }}
                        aria-label={`Remove ${pl.name}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-[#E50914]/15 text-[#9CA3AF] hover:text-[#F87171] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
