import { useCallback, useEffect, useState } from 'react';
import type { VoiceLocale } from '../types';

const FAVORITES_KEY = 'cinestream_favorites_v1';
const RECENT_KEY = 'cinestream_recent_v1';
const VOICE_LOCALE_KEY = 'cinestream_voice_locale_v1';
const MAX_RECENT = 24;

function readStringArray(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function readVoiceLocale(): VoiceLocale {
  try {
    const raw = window.localStorage.getItem(VOICE_LOCALE_KEY);
    if (raw === 'en-US' || raw === 'en-IN' || raw === 'te-IN' || raw === 'hi-IN') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'en-US';
}

export function useLocalWatchlist() {
  const [favorites, setFavorites] = useState<string[]>(() => readStringArray(FAVORITES_KEY));
  const [recentlyWatched, setRecentlyWatched] = useState<string[]>(() => readStringArray(RECENT_KEY));
  const [voiceLocale, setVoiceLocaleState] = useState<VoiceLocale>(() => readVoiceLocale());

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [favorites]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyWatched));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [recentlyWatched]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VOICE_LOCALE_KEY, voiceLocale);
    } catch {
      // ignore storage errors
    }
  }, [voiceLocale]);

  const toggleFavorite = useCallback((channelId: string): boolean => {
    let added = false;
    setFavorites((prev) => {
      if (prev.includes(channelId)) {
        added = false;
        return prev.filter((id) => id !== channelId);
      }
      added = true;
      return [channelId, ...prev];
    });
    return added;
  }, []);

  const isFavorite = useCallback(
    (channelId: string) => favorites.includes(channelId),
    [favorites]
  );

  const recordWatched = useCallback((channelId: string) => {
    setRecentlyWatched((prev) => {
      const next = [channelId, ...prev.filter((id) => id !== channelId)];
      return next.slice(0, MAX_RECENT);
    });
  }, []);

  const clearRecent = useCallback(() => {
    setRecentlyWatched([]);
  }, []);

  const setVoiceLocale = useCallback((locale: VoiceLocale) => {
    setVoiceLocaleState(locale);
  }, []);

  return {
    favorites,
    recentlyWatched,
    voiceLocale,
    toggleFavorite,
    isFavorite,
    recordWatched,
    clearRecent,
    setVoiceLocale,
  };
}
