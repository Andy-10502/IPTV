import type { CollectionKey, VoiceLocale } from '../types';

export const IPTV_ORG_URL = 'https://iptv-org.github.io/';

export const CINEMA_BACKDROPS: Record<CollectionKey | 'default', string> = {
  hollywood: '/src/assets/images/hero_hollywood_cinema_1796419771443.jpg',
  english: '/src/assets/images/backdrop_english_broadcast_1796419775168.jpg',
  india: '/src/assets/images/backdrop_indian_cinema_1796419772917.jpg',
  telugu: '/src/assets/images/backdrop_telugu_cinema_1796419774636.jpg',
  hindi: '/src/assets/images/backdrop_indian_cinema_1796419772917.jpg',
  default: '/src/assets/images/hero_hollywood_cinema_1796419771443.jpg',
};

export interface CollectionMeta {
  key: CollectionKey;
  shortLabel: string;
  title: string;
  description: string;
  backdrop: string;
}

export const COLLECTION_META: Record<CollectionKey, CollectionMeta> = {
  hollywood: {
    key: 'hollywood',
    shortLabel: 'Hollywood',
    title: 'Hollywood & English Movies',
    description: 'Curated English cinema, classic films, action, thriller, and movie channels streaming live.',
    backdrop: CINEMA_BACKDROPS.hollywood,
  },
  english: {
    key: 'english',
    shortLabel: 'English',
    title: 'English Live Channels',
    description: 'Movies, entertainment, documentaries, global news, sports, and music in English.',
    backdrop: CINEMA_BACKDROPS.english,
  },
  india: {
    key: 'india',
    shortLabel: 'India',
    title: 'India Live Channels',
    description: 'All sorted live Indian television channels across cinema, entertainment, news, and music.',
    backdrop: CINEMA_BACKDROPS.india,
  },
  telugu: {
    key: 'telugu',
    shortLabel: 'Telugu',
    title: 'Telugu Live Channels',
    description: 'Telugu movies, entertainment, news, devotional, and regional live broadcasts.',
    backdrop: CINEMA_BACKDROPS.telugu,
  },
  hindi: {
    key: 'hindi',
    shortLabel: 'Hindi',
    title: 'Hindi Live Channels',
    description: 'Bollywood movies, Hindi entertainment, music, and live national news channels.',
    backdrop: CINEMA_BACKDROPS.hindi,
  },
};

export const VOICE_LOCALES: { code: VoiceLocale; label: string; shortLabel: string }[] = [
  { code: 'en-US', label: 'English (US)', shortLabel: 'EN' },
  { code: 'en-IN', label: 'English (India)', shortLabel: 'EN-IN' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)', shortLabel: 'తెలుగు' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)', shortLabel: 'हिन्दी' },
];

export function getChannelMonogram(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function getCollectionBackdropForChannel(collections: CollectionKey[]): string {
  if (collections.includes('hollywood')) return CINEMA_BACKDROPS.hollywood;
  if (collections.includes('telugu')) return CINEMA_BACKDROPS.telugu;
  if (collections.includes('hindi')) return CINEMA_BACKDROPS.hindi;
  if (collections.includes('india')) return CINEMA_BACKDROPS.india;
  if (collections.includes('english')) return CINEMA_BACKDROPS.english;
  return CINEMA_BACKDROPS.default;
}
