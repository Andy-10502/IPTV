export type CollectionKey =
  | 'hollywood'
  | 'english'
  | 'india'
  | 'telugu'
  | 'hindi';

export type NavDestination =
  | 'home'
  | CollectionKey
  | 'free-movies'
  | 'favorites'
  | 'search';

export type SortOption = 'featured' | 'az' | 'hd';

export type VoiceLocale = 'en-US' | 'en-IN' | 'te-IN' | 'hi-IN';

export interface ChannelStream {
  url: string;
  quality: string | null;
  qualityRank: number;
  title: string | null;
  referrer: string | null;
  userAgent: string | null;
  feedId: string | null;
}

export interface Channel {
  id: string;
  name: string;
  altNames: string[];
  network: string | null;
  country: string;
  countryName: string;
  languages: string[];
  languageLabels: string[];
  categories: string[];
  primaryCategory: string;
  logo: string | null;
  website: string | null;
  collections: CollectionKey[];
  streams: ChannelStream[];
  bestQuality: string | null;
  score: number;
  source?: 'iptv-org' | 'free-tv' | 'custom';
}

export interface CatalogCounts {
  total: number;
  hollywood: number;
  english: number;
  india: number;
  telugu: number;
  hindi: number;
}

export interface CatalogResponse {
  updatedAt: string;
  sourceUrl: string;
  sources: string[];
  counts: CatalogCounts;
  featuredIds: string[];
  channels: Channel[];
}

export interface CustomPlaylist {
  id: string;
  name: string;
  url: string | null;
  addedAt: string;
  channelCount: number;
  channels: Channel[];
}

export type FreeMovieGenre =
  | 'Action & Adventure'
  | 'Sci-Fi & Horror'
  | 'Mystery & Noir'
  | 'Comedy'
  | 'Family & Animation'
  | 'Drama & Classics';

export interface FreeMovie {
  id: string;
  title: string;
  year: number | null;
  runtime: string | null;
  genre: FreeMovieGenre;
  language: string;
  description: string;
  poster: string;
  downloads: number;
  archiveUrl: string;
}

export interface FreeMoviesResponse {
  updatedAt: string;
  sourceUrl: string;
  movies: FreeMovie[];
}
