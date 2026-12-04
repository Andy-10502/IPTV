import { useCallback, useEffect, useState } from 'react';
import type { CustomPlaylist } from '../types';

const CUSTOM_PLAYLISTS_KEY = 'cinestream_custom_playlists_v1';

function loadStoredPlaylists(): CustomPlaylist[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PLAYLISTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomPlaylist =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.channels))
    );
  } catch {
    return [];
  }
}

export function useCustomPlaylists() {
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>(() => loadStoredPlaylists());
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_PLAYLISTS_KEY, JSON.stringify(playlists));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [playlists]);

  const importPlaylist = useCallback(
    async (payload: { url?: string; content?: string; name?: string }): Promise<CustomPlaylist> => {
      setIsImporting(true);
      try {
        const res = await fetch('/api/import-m3u', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as CustomPlaylist & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Unable to import playlist');
        }
        setPlaylists((prev) => {
          // Replace if same URL already exists
          if (data.url) {
            const filtered = prev.filter((p) => p.url !== data.url);
            return [data, ...filtered];
          }
          return [data, ...prev];
        });
        return data;
      } finally {
        setIsImporting(false);
      }
    },
    []
  );

  const refreshPlaylist = useCallback(
    async (id: string): Promise<CustomPlaylist | null> => {
      const target = playlists.find((p) => p.id === id);
      if (!target?.url) return null;
      return importPlaylist({ url: target.url, name: target.name });
    },
    [playlists, importPlaylist]
  );

  const removePlaylist = useCallback((id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return {
    playlists,
    isImporting,
    importPlaylist,
    refreshPlaylist,
    removePlaylist,
  };
}
