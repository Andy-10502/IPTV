import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type CollectionKey = 'hollywood' | 'english' | 'india' | 'telugu' | 'hindi';

interface RawChannel {
  id: string;
  name: string;
  alt_names?: string[];
  network?: string | null;
  country?: string;
  categories?: string[];
  is_nsfw?: boolean;
  closed?: string | null;
  website?: string | null;
  logo?: string | null;
  languages?: string[];
}

interface RawFeed {
  channel: string;
  id: string;
  name?: string;
  is_main?: boolean;
  broadcast_area?: string[];
  languages?: string[];
  format?: string | null;
}

interface RawStream {
  channel?: string | null;
  feed?: string | null;
  title?: string | null;
  url?: string;
  referrer?: string | null;
  http_referrer?: string | null;
  user_agent?: string | null;
  quality?: string | null;
}

interface RawLogo {
  channel: string;
  feed?: string | null;
  tags?: string[];
  width?: number;
  height?: number;
  format?: string | null;
  url: string;
}

interface ChannelStream {
  url: string;
  quality: string | null;
  qualityRank: number;
  title: string | null;
  referrer: string | null;
  userAgent: string | null;
  feedId: string | null;
}

interface CuratedChannel {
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

interface CatalogResponse {
  updatedAt: string;
  sourceUrl: string;
  sources: string[];
  counts: {
    total: number;
    hollywood: number;
    english: number;
    india: number;
    telugu: number;
    hindi: number;
  };
  featuredIds: string[];
  channels: CuratedChannel[];
}

interface ParsedM3uEntry {
  name: string;
  url: string;
  logo: string | null;
  groupTitle: string | null;
  tvgLanguage: string | null;
  tvgCountry: string | null;
  quality: string | null;
}

const IPTV_ORG_HOME = 'https://iptv-org.github.io/';
const IPTV_API_BASE = 'https://iptv-org.github.io/api';
const FREE_TV_PLAYLISTS: { country: string; url: string; defaultLang: string }[] = [
  {
    country: 'IN',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_india.m3u8',
    defaultLang: 'hin',
  },
  {
    country: 'US',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_usa.m3u8',
    defaultLang: 'eng',
  },
  {
    country: 'GB',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_uk.m3u8',
    defaultLang: 'eng',
  },
  {
    country: 'CA',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_canada.m3u8',
    defaultLang: 'eng',
  },
  {
    country: 'AU',
    url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_australia.m3u8',
    defaultLang: 'eng',
  },
];

const CATALOG_TTL_MS = 30 * 60 * 1000;
const REFRESH_COOLDOWN_MS = 60 * 1000;
const MAX_ALLOWED_PROXY_HOSTS = 7000;
const MAX_CUSTOM_IMPORT_CHANNELS = 500;

const ENGLISH_COUNTRIES = new Set(['US', 'GB', 'UK', 'CA', 'AU', 'NZ', 'IE']);

const OTHER_INDIAN_LANGUAGES = new Set([
  'tam',
  'mal',
  'kan',
  'mar',
  'guj',
  'ben',
  'pan',
  'ori',
  'ory',
  'asm',
  'bho',
  'kok',
  'lus',
  'sat',
  'gom',
]);

const COUNTRY_NAMES: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  NZ: 'New Zealand',
  IE: 'Ireland',
  IN: 'India',
  SG: 'Singapore',
  AE: 'UAE',
  ZA: 'South Africa',
  PH: 'Philippines',
  MY: 'Malaysia',
  RO: 'Romania',
  INT: 'International',
};

const LANGUAGE_LABELS: Record<string, string> = {
  eng: 'English',
  tel: 'Telugu',
  hin: 'Hindi',
  tam: 'Tamil',
  mal: 'Malayalam',
  kan: 'Kannada',
  mar: 'Marathi',
  ben: 'Bengali',
  guj: 'Gujarati',
  pan: 'Punjabi',
  urd: 'Urdu',
  ori: 'Odia',
  bho: 'Bhojpuri',
  asm: 'Assamese',
};

const CATEGORY_LABELS: Record<string, string> = {
  movies: 'Movies',
  entertainment: 'Entertainment',
  news: 'News',
  music: 'Music',
  sports: 'Sports',
  kids: 'Kids',
  documentary: 'Documentary',
  classic: 'Classic',
  comedy: 'Comedy',
  series: 'Series',
  animation: 'Animation',
  family: 'Family',
  lifestyle: 'Lifestyle',
  science: 'Science',
  culture: 'Culture',
  business: 'Business',
  education: 'Education',
  religious: 'Devotional',
  general: 'General',
};

const HOLLYWOOD_MOVIE_KEYWORDS =
  /\b(movie|movies|cinema|film|films|hollywood|hbo|amc|tcm|paramount|action|thriller|sci-?fi|horror|western|cine|flick|reelz|hallmark|starz|showtime|cinemax|miramax|lionsgate|mgm|sony movies|star movies|movies now|romedy now|mnx|&flix|pix|rakuten.*movie|pluto.*movie|plex.*movie|grjngo|filmr|maverick|fawesome|american classics|midnight pulp|popcorn|shout!? factory|cinedigm)\b/i;

const NON_ENGLISH_STREAM_MARKERS =
  /\b(germany|deutsch|france|français|francais|italia|italy|españa|espana|espanol|español|brasil|brazil|méxico|mexico|latino|polska|polskie|türk|turk|russia|arab|scandinavia|sverige|norge|danmark|suomi|nederland|portugal|poliziottesco|grandi film|films français|cine drama)\b/i;

const TELUGU_EXACT_KEYWORDS =
  /\b(telugu|tollywood|sun\s*gemini|gemini\s*(tv|movies|music|comedy|life)|star\s*maa|maa\s*(tv|movies|gold|music)|etv\s*(telugu|cinema|plus|abhiruchi|andhra|telangana|life|comedy|beats|josh|music|news)|zee\s*(telugu|cinemalu)|tv9\s*telugu|ntv\s*telugu|sakshi\s*tv|abn\s*andhra|v6\s*news|t\s*news|10\s*tv|hmtv|mahaa\s*(news|max|bhakti)|bhakthi\s*tv|svbc(\s*[234])?|vanitha\s*tv|cvr\s*(news|health|om|english)|prime9|big\s*tv\s*24x7|dd\s*(saptagiri|yadagiri)|6\s*tv\s*telugu|tolly\s*tv|andhra\s*jyoti)\b/i;

const HINDI_EXACT_KEYWORDS =
  /\b(hindi|bollywood|et\s*now\s*swadesh|shemaroo\s*(bollywood|tv|umang|filmi|josh)|zee\s*(tv|cinema|anmol|bollywood|classic|action|news|dil\s*se|south\s*flix|horror|hindustan)|star\s*(plus|gold|utsav|bharat)|starplus|utsav\s*(plus|bharat)|sony\s*(max|sab|wah|pal|kal|entertainment\s*television)|colors(\s*cineplex|\s*rishtey|\s*mena)?|&tv|&pictures|aaj\s*tak|abp\s*(news|ganga)|ndtv\s*india|india\s*tv|republic\s*bharat|news18\s*(india|up|bihar|rajasthan|mp)|tv9\s*bharatvarsh|b4u\s*(movies|music|kadak|hitz)|goldmines|dangal|dd\s*(national|bharati|news|retro|kisan)|9xm|mastiii|enterr10|manoranjan\s*(tv|movies|grand)|maha\s*movie|anmol\s*cinema|eros\s*universe|srk\s*tv|sanskar|aastha(\s*bhajan)?|ishara)\b/i;

const REGIONAL_NON_HINDI_NAME_MARKERS =
  /\b(tamil|malayalam|kannada|marathi|gujarati|bengali|bangla|punjabi|odia|oriya|assamese|bhojpuri|ananda|majha|lokmat|suvarna|keralam)\b/i;

const TELUGU_FLAGSHIP_REGEX =
  /^(star\s*maa|star\s*maa\s*movies|sun\s*gemini|zee\s*telugu|zee\s*telugu\s*news|etv\s*telugu|etv\s*cinema|etv\s*plus|etv\s*andhra\s*pradesh|etv\s*telangana|tv9\s*telugu|ntv\s*telugu|sakshi\s*tv|abn\s*andhra\s*jyoti|v6\s*news|tv5\s*news|10\s*tv|hmtv|t\s*news|mahaa\s*news|dd\s*saptagiri|dd\s*yadagiri|svbc|bhakthi\s*tv|tolly\s*tv|telugu\s*one|6\s*tv\s*telugu|99tv|big\s*tv)$/i;

const HINDI_FLAGSHIP_REGEX =
  /^(starplus|utsav\s*plus|star\s*bharat|utsav\s*bharat|sony\s*entertainment\s*television|sony\s*max|sony\s*kal\s*hindi|colors|colors\s*cineplex|colors\s*rishtey.*|zee\s*tv.*|zee\s*news|&tv|aaj\s*tak|abp\s*news|ndtv\s*india|india\s*tv|republic\s*bharat|news18\s*india|tv9\s*bharatvarsh|b4u\s*movies|b4u\s*kadak|b4u\s*music|goldmines|goldmines\s*bollywood|goldmines\s*movies|goldmines\s*action|shemaroo\s*tv|shemaroo\s*bollywood|shemaroo\s*umang|dangal\s*tv|dangal\s*2|dd\s*national|dd\s*news|9xm|mastiii|zoom|anmol\s*cinema\s*2|eros\s*universe\s*bollywood\s*cinema|bollywood\s*4u|bollywood\s*masala|et\s*now\s*swadesh)$/i;

const SEARCH_ALIAS_MAP: { pattern: RegExp; aliases: string[] }[] = [
  { pattern: /^sun\s*gemini$/i, aliases: ['Gemini TV', 'Gemini'] },
  { pattern: /^starplus$/i, aliases: ['Star Plus'] },
  { pattern: /^utsav\s*plus$/i, aliases: ['Star Plus UK', 'Star Plus'] },
  { pattern: /^utsav\s*bharat$/i, aliases: ['Star Bharat UK', 'Star Bharat'] },
  { pattern: /^10\s*tv$/i, aliases: ['10TV', '10TV Telugu'] },
  { pattern: /^bhakthi\s*tv$/i, aliases: ['Bhakti TV', 'Bhakti'] },
  { pattern: /^6\s*tv\s*telugu$/i, aliases: ['6TV', '6TV Telugu'] },
  { pattern: /^sony\s*entertainment\s*television$/i, aliases: ['Sony TV', 'SET India'] },
  { pattern: /^etv\s*telugu$/i, aliases: ['ETV', 'ETV HD'] },
  { pattern: /^abn\s*andhra\s*jyoti$/i, aliases: ['ABN', 'Andhra Jyothi', 'ABN Telugu'] },
  { pattern: /^svbc$/i, aliases: ['TTD', 'Sri Venkateswara Bhakti Channel'] },
  { pattern: /^anmol\s*cinema\s*2$/i, aliases: ['Zee Anmol Cinema'] },
];

let cachedCatalog: CatalogResponse | null = null;
let cacheTimestamp = 0;
let lastManualRefresh = 0;
let inflightCatalogPromise: Promise<CatalogResponse> | null = null;

const allowedProxyHosts = new Set<string>();
const streamHeaderLookup = new Map<string, { referrer: string | null; userAgent: string | null }>();

function registerAllowedHost(rawUrl: string): void {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return;
    if (net.isIP(host) && isPrivateOrBlockedIP(host)) return;
    if (allowedProxyHosts.size >= MAX_ALLOWED_PROXY_HOSTS && !allowedProxyHosts.has(host)) {
      const oldest = allowedProxyHosts.values().next().value;
      if (oldest) allowedProxyHosts.delete(oldest);
    }
    allowedProxyHosts.add(host);
  } catch {
    // Ignore invalid URLs
  }
}

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseQualityRank(quality: string | null | undefined): { label: string | null; rank: number } {
  if (!quality) return { label: null, rank: 0 };
  const match = quality.match(/(\d{3,4})p/i);
  if (match) {
    const height = Number(match[1]);
    if (height >= 2160) return { label: '4K', rank: 2160 };
    if (height >= 1080) return { label: '1080p', rank: 1080 };
    if (height >= 720) return { label: '720p', rank: 720 };
    return { label: `${height}p`, rank: height };
  }
  if (/4k|uhd/i.test(quality)) return { label: '4K', rank: 2160 };
  if (/fhd/i.test(quality)) return { label: '1080p', rank: 1080 };
  if (/hd/i.test(quality)) return { label: '720p', rank: 720 };
  return { label: null, rank: 0 };
}

function isPrivateOrBlockedIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrBlockedIP(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    return isPrivateOrBlockedIPv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('::ffff:')) {
      const mappedV4 = normalized.slice(7);
      if (net.isIPv4(mappedV4)) return isPrivateOrBlockedIPv4(mappedV4);
      return true;
    }
    if (/^(fc|fd|fe[89ab]|ff)/i.test(normalized)) return true;
    return false;
  }
  return true;
}

async function validateProxyTarget(rawUrl: string, requireAllowlist: boolean): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported protocol');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials in URL are not allowed');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Blocked hostname');
  }
  if (requireAllowlist && !allowedProxyHosts.has(hostname)) {
    throw new Error('Stream host is not in the verified catalog');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIP(hostname)) {
      throw new Error('Blocked IP address');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('DNS resolution failed');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIP(rec.address)) {
      throw new Error('Resolved address is private or blocked');
    }
  }
  return parsed;
}

function parseM3uPlaylistText(text: string): ParsedM3uEntry[] {
  const lines = text.split(/\r?\n/);
  const entries: ParsedM3uEntry[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXTINF')) continue;

    const commaIdx = line.lastIndexOf(',');
    const rawName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
    const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
    const groupMatch = line.match(/group-title="([^"]*)"/i);
    const langMatch = line.match(/tvg-language="([^"]*)"/i);
    const countryMatch = line.match(/tvg-country="([^"]*)"/i);

    let streamUrl = '';
    for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
      const next = lines[j].trim();
      if (!next) continue;
      if (next.startsWith('#EXTINF')) break;
      if (!next.startsWith('#')) {
        streamUrl = next;
        i = j;
        break;
      }
    }

    if (!rawName || !isSafeHttpUrl(streamUrl)) continue;
    if (streamUrl.includes('youtube.com') || streamUrl.includes('youtu.be') || rawName.includes('Ⓨ')) {
      continue;
    }

    const qualityInfo = parseQualityRank(rawName);
    const cleanedName = rawName
      .replace(/[ⓎⒼⓈ]/g, '')
      .replace(/\s*\(\d{3,4}p\)\s*/gi, '')
      .replace(/\s*\[[^\]]+\]\s*/g, '')
      .trim();

    if (!cleanedName) continue;

    entries.push({
      name: cleanedName,
      url: streamUrl,
      logo: isSafeHttpUrl(logoMatch?.[1]) ? logoMatch![1] : null,
      groupTitle: groupMatch?.[1]?.trim() || null,
      tvgLanguage: langMatch?.[1]?.trim() || null,
      tvgCountry: countryMatch?.[1]?.trim()?.toUpperCase() || null,
      quality: qualityInfo.label,
    });
  }

  return entries;
}

function classifyM3uEntry(
  entry: ParsedM3uEntry,
  source: 'free-tv' | 'custom',
  idPrefix: string,
  index: number,
  defaultCountry = 'INT',
  defaultLang = 'eng'
): CuratedChannel {
  const combined = [entry.name, entry.groupTitle ?? '', entry.tvgLanguage ?? ''].join(' ');
  const country = entry.tvgCountry || defaultCountry;
  const lowerGroup = (entry.groupTitle || '').toLowerCase();
  const lowerLang = (entry.tvgLanguage || '').toLowerCase();

  const isRegionalNonHindi = REGIONAL_NON_HINDI_NAME_MARKERS.test(combined);
  const isTelugu =
    /\btelugu\b/i.test(combined) ||
    lowerLang.includes('tel') ||
    (!isRegionalNonHindi && TELUGU_EXACT_KEYWORDS.test(entry.name));
  const isHindi =
    !isTelugu &&
    !isRegionalNonHindi &&
    (/\bhindi\b|\bbollywood\b/i.test(combined) ||
      lowerLang.includes('hin') ||
      HINDI_EXACT_KEYWORDS.test(entry.name) ||
      (country === 'IN' && defaultLang === 'hin' && !/\benglish\b/i.test(combined)));
  const isIndia = country === 'IN' || isTelugu || isHindi || /\bindia\b/i.test(combined);
  const isEnglish =
    lowerLang.includes('eng') ||
    /\benglish\b/i.test(combined) ||
    (!isTelugu && !isHindi && (ENGLISH_COUNTRIES.has(country) || defaultLang === 'eng'));

  const isMovie =
    lowerGroup.includes('movie') ||
    lowerGroup.includes('cinema') ||
    lowerGroup.includes('film') ||
    HOLLYWOOD_MOVIE_KEYWORDS.test(entry.name);

  const isNews = lowerGroup.includes('news') || /\bnews\b/i.test(entry.name);
  const isSports = lowerGroup.includes('sport') || /\bsports?\b/i.test(entry.name);
  const isMusic = lowerGroup.includes('music') || /\b(music|mtv|9xm|mastiii|hits)\b/i.test(entry.name);
  const isKids = lowerGroup.includes('kid') || /\b(kids?|cartoon|junior|toons?)\b/i.test(entry.name);
  const isDoc = lowerGroup.includes('doc') || /\b(documentary|nature|history|science|discovery)\b/i.test(entry.name);

  const categories: string[] = [];
  if (isMovie) categories.push('movies');
  if (isNews) categories.push('news');
  if (isSports) categories.push('sports');
  if (isMusic) categories.push('music');
  if (isKids) categories.push('kids');
  if (isDoc) categories.push('documentary');
  if (categories.length === 0) categories.push('entertainment');

  const collections: CollectionKey[] = [];
  if (isEnglish && isMovie && !isNews) collections.push('hollywood');
  if (isEnglish && !isTelugu && !isHindi) collections.push('english');
  if (isIndia) collections.push('india');
  if (isTelugu) collections.push('telugu');
  if (isHindi) collections.push('hindi');
  if (collections.length === 0) collections.push('english');

  const languages: string[] = [];
  const languageLabels: string[] = [];
  if (isTelugu) {
    languages.push('tel');
    languageLabels.push('Telugu');
  }
  if (isHindi) {
    languages.push('hin');
    languageLabels.push('Hindi');
  }
  if (isEnglish && languageLabels.length === 0) {
    languages.push('eng');
    languageLabels.push('English');
  }
  if (languageLabels.length === 0) {
    languageLabels.push(isIndia ? 'Indian' : 'English');
  }

  const qualityInfo = parseQualityRank(entry.quality);
  const slug = entry.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

  return {
    id: `${idPrefix}-${slug || 'ch'}-${index}`,
    name: entry.name,
    altNames: getExtraSearchAliases(entry.name),
    network: source === 'free-tv' ? 'Free-TV' : null,
    country,
    countryName: COUNTRY_NAMES[country] ?? country,
    languages,
    languageLabels,
    categories,
    primaryCategory: pickPrimaryCategory(categories, entry.name),
    logo: entry.logo,
    website: null,
    collections,
    streams: [
      {
        url: entry.url,
        quality: qualityInfo.label || 'HD',
        qualityRank: qualityInfo.rank || 720,
        title: entry.name,
        referrer: null,
        userAgent: null,
        feedId: source,
      },
    ],
    bestQuality: qualityInfo.label || 'HD',
    score:
      (entry.logo ? 45 : 15) +
      (entry.url.startsWith('https://') ? 45 : 10) +
      (isMovie ? 30 : 15) +
      (source === 'custom' ? 20 : 10),
    source,
  };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 20000): Promise<T> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'CineStream/1.0 (iptv-org web guide)',
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

async function fetchFreeTvRegionPlaylists(): Promise<
  { country: string; defaultLang: string; entries: ParsedM3uEntry[] }[]
> {
  const results = await Promise.all(
    FREE_TV_PLAYLISTS.map(async (src) => {
      try {
        const res = await fetch(src.url, {
          signal: AbortSignal.timeout(10000),
          headers: { 'User-Agent': 'CineStream/1.0 (iptv-org web guide)' },
        });
        if (!res.ok) return { ...src, entries: [] };
        const text = await res.text();
        return { ...src, entries: parseM3uPlaylistText(text) };
      } catch {
        return { ...src, entries: [] };
      }
    })
  );
  return results;
}

function normalizeCategories(rawCats: string[] | undefined): string[] {
  if (!rawCats || !rawCats.length) return ['general'];
  const cleaned = rawCats
    .map((c) => c.toLowerCase().trim())
    .filter((c) => c && c !== 'xxx' && c !== 'adult');
  return cleaned.length ? Array.from(new Set(cleaned)) : ['general'];
}

function pickPrimaryCategory(categories: string[], name: string): string {
  const priority = [
    'movies',
    'series',
    'entertainment',
    'news',
    'sports',
    'music',
    'documentary',
    'kids',
    'comedy',
    'classic',
    'animation',
    'family',
    'lifestyle',
    'science',
    'culture',
    'business',
    'education',
    'religious',
    'general',
  ];
  for (const cat of priority) {
    if (categories.includes(cat)) return CATEGORY_LABELS[cat] ?? 'General';
  }
  if (HOLLYWOOD_MOVIE_KEYWORDS.test(name)) return 'Movies';
  const first = categories[0];
  return CATEGORY_LABELS[first] ?? (first ? first[0].toUpperCase() + first.slice(1) : 'General');
}

function chooseBestLogo(logos: RawLogo[] | undefined, fallbackLogo?: string | null): string | null {
  if (logos && logos.length > 0) {
    const valid = logos.filter((l) => isSafeHttpUrl(l.url));
    if (valid.length > 0) {
      valid.sort((a, b) => {
        const aScore =
          (a.format?.toUpperCase() === 'PNG' ? 30 : a.format?.toUpperCase() === 'SVG' ? 25 : 10) +
          (a.tags?.includes('horizontal') ? 15 : 0) +
          (a.tags?.includes('white') ? 10 : 0) +
          (a.url.startsWith('https://') ? 20 : 0) +
          ((a.width ?? 0) >= 200 ? 10 : 0);
        const bScore =
          (b.format?.toUpperCase() === 'PNG' ? 30 : b.format?.toUpperCase() === 'SVG' ? 25 : 10) +
          (b.tags?.includes('horizontal') ? 15 : 0) +
          (b.tags?.includes('white') ? 10 : 0) +
          (b.url.startsWith('https://') ? 20 : 0) +
          ((b.width ?? 0) >= 200 ? 10 : 0);
        return bScore - aScore;
      });
      return valid[0].url;
    }
  }
  return isSafeHttpUrl(fallbackLogo) ? fallbackLogo : null;
}

function getExtraSearchAliases(name: string): string[] {
  const aliases: string[] = [];
  for (const entry of SEARCH_ALIAS_MAP) {
    if (entry.pattern.test(name.trim())) {
      aliases.push(...entry.aliases);
    }
  }
  return aliases;
}

async function buildCatalogFromIptvOrg(): Promise<CatalogResponse> {
  const [rawChannels, rawFeeds, rawStreams, rawLogos, freeTvRegions] = await Promise.all([
    fetchJsonWithTimeout<RawChannel[]>(`${IPTV_API_BASE}/channels.json`, 25000),
    fetchJsonWithTimeout<RawFeed[]>(`${IPTV_API_BASE}/feeds.json`, 25000),
    fetchJsonWithTimeout<RawStream[]>(`${IPTV_API_BASE}/streams.json`, 25000),
    fetchJsonWithTimeout<RawLogo[]>(`${IPTV_API_BASE}/logos.json`, 25000).catch(() => [] as RawLogo[]),
    fetchFreeTvRegionPlaylists(),
  ]);

  const channelMap = new Map<string, RawChannel>();
  for (const ch of rawChannels) {
    if (!ch.id || !ch.name || ch.is_nsfw || ch.closed) continue;
    channelMap.set(ch.id, ch);
  }

  const feedsByChannel = new Map<string, RawFeed[]>();
  const feedByComposite = new Map<string, RawFeed>();
  for (const feed of rawFeeds) {
    if (!feed.channel) continue;
    const list = feedsByChannel.get(feed.channel) ?? [];
    list.push(feed);
    feedsByChannel.set(feed.channel, list);
    if (feed.id) {
      feedByComposite.set(`${feed.channel}@${feed.id}`, feed);
    }
  }

  const logosByChannel = new Map<string, RawLogo[]>();
  for (const logo of rawLogos) {
    if (!logo.channel || !logo.url) continue;
    const list = logosByChannel.get(logo.channel) ?? [];
    list.push(logo);
    logosByChannel.set(logo.channel, list);
  }

  const streamsByChannel = new Map<string, RawStream[]>();
  const unmatchedStreams: RawStream[] = [];
  for (const s of rawStreams) {
    if (!s.url || !isSafeHttpUrl(s.url)) continue;
    if (s.channel && channelMap.has(s.channel)) {
      const list = streamsByChannel.get(s.channel) ?? [];
      list.push(s);
      streamsByChannel.set(s.channel, list);
    } else if (!s.channel && s.title && /\.m3u8(\?|$)/i.test(s.url)) {
      unmatchedStreams.push(s);
    }
  }

  // Note: do not clear hosts that might belong to user's active custom playlists
  const curated: CuratedChannel[] = [];
  const channelByLowerName = new Map<string, CuratedChannel>();

  for (const [channelId, rawStreamList] of streamsByChannel.entries()) {
    const ch = channelMap.get(channelId);
    if (!ch) continue;

    const channelFeeds = feedsByChannel.get(channelId) ?? [];
    const languageSet = new Set<string>();
    const broadcastAreas = new Set<string>();

    if (ch.languages) {
      for (const l of ch.languages) languageSet.add(l.toLowerCase());
    }
    for (const feed of channelFeeds) {
      if (feed.languages) {
        for (const l of feed.languages) languageSet.add(l.toLowerCase());
      }
      if (feed.broadcast_area) {
        for (const area of feed.broadcast_area) broadcastAreas.add(area);
      }
    }

    const country = (ch.country || 'INT').toUpperCase();
    const categories = normalizeCategories(ch.categories);
    const searchableName = [ch.name, ...(ch.alt_names ?? []), ch.network ?? ''].join(' ');

    const isIndiaCountry = country === 'IN' || broadcastAreas.has('c/IN');
    const hasExplicitOtherIndianLang = Array.from(languageSet).some((l) =>
      OTHER_INDIAN_LANGUAGES.has(l)
    );

    const isTelugu =
      languageSet.has('tel') ||
      (isIndiaCountry &&
        !languageSet.has('hin') &&
        !hasExplicitOtherIndianLang &&
        TELUGU_EXACT_KEYWORDS.test(searchableName)) ||
      /\btelugu\b/i.test(ch.name);

    const isHindi =
      languageSet.has('hin') ||
      (!isTelugu &&
        !hasExplicitOtherIndianLang &&
        HINDI_EXACT_KEYWORDS.test(ch.name) &&
        (isIndiaCountry || /\b(bollywood|hindi|shemaroo|zee tv|starplus|utsav|sony kal)\b/i.test(ch.name)));

    const isEnglishLang =
      languageSet.has('eng') ||
      (languageSet.size === 0 && ENGLISH_COUNTRIES.has(country));

    const isMovieCategory =
      categories.includes('movies') ||
      categories.includes('classic') ||
      categories.includes('series') ||
      HOLLYWOOD_MOVIE_KEYWORDS.test(searchableName);

    const isHollywood =
      isEnglishLang &&
      isMovieCategory &&
      !isTelugu &&
      !isHindi &&
      !categories.includes('news') &&
      !categories.includes('religious');

    const collections: CollectionKey[] = [];
    if (isHollywood) collections.push('hollywood');
    if (isEnglishLang && !isTelugu && !isHindi) collections.push('english');
    else if (isEnglishLang && (ENGLISH_COUNTRIES.has(country) || isMovieCategory)) {
      collections.push('english');
    }
    if (isIndiaCountry) collections.push('india');
    if (isTelugu) collections.push('telugu');
    if (isHindi) collections.push('hindi');

    if (collections.length === 0) continue;

    const seenUrls = new Set<string>();
    const processedStreams: ChannelStream[] = [];
    for (const rawStream of rawStreamList) {
      const url = rawStream.url?.trim();
      if (!url || seenUrls.has(url) || !isSafeHttpUrl(url)) continue;
      seenUrls.add(url);

      const matchedFeed = rawStream.feed ? feedByComposite.get(`${channelId}@${rawStream.feed}`) : undefined;
      const qualityInfo = parseQualityRank(rawStream.quality ?? matchedFeed?.format ?? null);
      const referrer = rawStream.referrer ?? rawStream.http_referrer ?? null;
      const userAgent = rawStream.user_agent ?? null;

      processedStreams.push({
        url,
        quality: qualityInfo.label,
        qualityRank: qualityInfo.rank,
        title: rawStream.title ?? matchedFeed?.name ?? null,
        referrer: isSafeHttpUrl(referrer) ? referrer : null,
        userAgent: userAgent ? userAgent.slice(0, 250) : null,
        feedId: rawStream.feed ?? null,
      });

      registerAllowedHost(url);
      if (referrer || userAgent) {
        streamHeaderLookup.set(url, {
          referrer: isSafeHttpUrl(referrer) ? referrer : null,
          userAgent: userAgent ? userAgent.slice(0, 250) : null,
        });
      }
    }

    if (processedStreams.length === 0) continue;

    processedStreams.sort((a, b) => {
      const aHttps = a.url.startsWith('https://') ? 100 : 0;
      const bHttps = b.url.startsWith('https://') ? 100 : 0;
      const aM3u8 = /\.m3u8(\?|$)/i.test(a.url) ? 60 : 0;
      const bM3u8 = /\.m3u8(\?|$)/i.test(b.url) ? 60 : 0;
      const aSimple = !a.referrer && !a.userAgent ? 25 : 0;
      const bSimple = !b.referrer && !b.userAgent ? 25 : 0;
      const aScore = aHttps + aM3u8 + aSimple + a.qualityRank / 10;
      const bScore = bHttps + bM3u8 + bSimple + b.qualityRank / 10;
      return bScore - aScore;
    });

    if (isTelugu && !languageSet.has('tel')) languageSet.add('tel');
    if (isHindi && !languageSet.has('hin')) languageSet.add('hin');
    if (isEnglishLang && !languageSet.has('eng')) languageSet.add('eng');

    const languages = Array.from(languageSet);
    const languageLabels = languages
      .map((code) => LANGUAGE_LABELS[code])
      .filter((label): label is string => Boolean(label));
    if (languageLabels.length === 0) {
      if (isTelugu) languageLabels.push('Telugu');
      else if (isHindi) languageLabels.push('Hindi');
      else if (isEnglishLang) languageLabels.push('English');
      else if (isIndiaCountry) languageLabels.push('Indian');
    }

    const logo = chooseBestLogo(logosByChannel.get(channelId), ch.logo);
    const primaryCategory = pickPrimaryCategory(categories, ch.name);
    const bestStream = processedStreams[0];

    let score = 0;
    if (logo) score += 45;
    if (bestStream.url.startsWith('https://')) score += 40;
    if (/\.m3u8(\?|$)/i.test(bestStream.url)) score += 25;
    if (!bestStream.referrer && !bestStream.userAgent) score += 15;
    score += Math.min(35, bestStream.qualityRank / 40);
    if (categories.includes('movies')) score += 30;
    else if (categories.includes('entertainment')) score += 20;
    else if (categories.includes('music') || categories.includes('sports')) score += 12;
    else if (categories.includes('news')) score += 12;
    if (ENGLISH_COUNTRIES.has(country) || country === 'IN') score += 15;

    const cleanName = ch.name.trim();
    if (isTelugu && TELUGU_FLAGSHIP_REGEX.test(cleanName)) score += 65;
    if (isHindi && HINDI_FLAGSHIP_REGEX.test(cleanName)) score += 65;

    const mergedAltNames = Array.from(
      new Set([...(ch.alt_names ?? []).slice(0, 5), ...getExtraSearchAliases(cleanName)])
    );

    const record: CuratedChannel = {
      id: ch.id,
      name: cleanName,
      altNames: mergedAltNames,
      network: ch.network ?? null,
      country,
      countryName: COUNTRY_NAMES[country] ?? country,
      languages,
      languageLabels: Array.from(new Set(languageLabels)),
      categories,
      primaryCategory,
      logo,
      website: isSafeHttpUrl(ch.website) ? ch.website : null,
      collections,
      streams: processedStreams.slice(0, 5),
      bestQuality: bestStream.quality,
      score: Math.round(score),
      source: 'iptv-org',
    };

    curated.push(record);
    channelByLowerName.set(cleanName.toLowerCase(), record);
  }

  // Merge full Free-TV/IPTV multi-region free-to-air HLS playlists (India, US, UK, Canada, Australia)
  let freeTvAddedCount = 0;
  for (const region of freeTvRegions) {
    for (let i = 0; i < region.entries.length; i++) {
      const entry = region.entries[i];
      if (!/\.m3u8(\?|$)/i.test(entry.url)) continue;
      registerAllowedHost(entry.url);

      const existing = channelByLowerName.get(entry.name.toLowerCase());
      if (existing) {
        if (!existing.streams.some((s) => s.url === entry.url) && existing.streams.length < 5) {
          existing.streams.push({
            url: entry.url,
            quality: entry.quality || '1080p',
            qualityRank: parseQualityRank(entry.quality).rank || 1080,
            title: `${entry.name} (Free-TV)`,
            referrer: null,
            userAgent: null,
            feedId: 'free-tv',
          });
          if (!existing.logo && entry.logo) {
            existing.logo = entry.logo;
          }
        }
        continue;
      }

      const newChannel = classifyM3uEntry(
        entry,
        'free-tv',
        `freetv-${region.country.toLowerCase()}`,
        freeTvAddedCount++,
        region.country,
        region.defaultLang
      );
      curated.push(newChannel);
      channelByLowerName.set(newChannel.name.toLowerCase(), newChannel);
    }
  }

  // Ingest verified unmatched (channel: null) iptv-org HLS streams for Bollywood/Hindi, Telugu & Hollywood Movies
  const seenUnmatchedTitles = new Set<string>();
  for (const s of unmatchedStreams) {
    const rawTitle = (s.title || '').trim();
    const url = (s.url || '').trim();
    if (!rawTitle || !url || NON_ENGLISH_STREAM_MARKERS.test(rawTitle)) continue;
    const normalizedTitle = rawTitle.replace(/\s*\(\d+p\)\s*/gi, '').replace(/\s*\[[^\]]+\]\s*/g, '').trim();
    const titleKey = normalizedTitle.toLowerCase();
    if (!normalizedTitle || channelByLowerName.has(titleKey) || seenUnmatchedTitles.has(titleKey)) {
      continue;
    }

    const isBollywoodUnmatched = /\b(bollywood|eros\s*universe|hindi\s*movies?)\b/i.test(normalizedTitle);
    const isTeluguUnmatched = /\b(telugu|tollywood)\b/i.test(normalizedTitle);
    const isHollywoodUnmatched =
      !isBollywoodUnmatched &&
      !isTeluguUnmatched &&
      /\b(hollywood|movies?|cinema|thrillers?|horror|sci-?fi|action|western|classic\s*films?|filmgold|mytime\s*movies|outflix)\b/i.test(
        normalizedTitle
      );

    if (!isBollywoodUnmatched && !isTeluguUnmatched && !isHollywoodUnmatched) continue;

    seenUnmatchedTitles.add(titleKey);
    registerAllowedHost(url);
    const referrer = s.referrer ?? s.http_referrer ?? null;
    const userAgent = s.user_agent ?? null;
    if (referrer || userAgent) {
      streamHeaderLookup.set(url, {
        referrer: isSafeHttpUrl(referrer) ? referrer : null,
        userAgent: userAgent ? userAgent.slice(0, 250) : null,
      });
    }

    const qualityInfo = parseQualityRank(s.quality ?? rawTitle);
    const collections: CollectionKey[] = [];
    const languages: string[] = [];
    const languageLabels: string[] = [];
    let country = 'INT';

    if (isBollywoodUnmatched) {
      collections.push('hindi', 'india');
      languages.push('hin');
      languageLabels.push('Hindi');
      country = 'IN';
    } else if (isTeluguUnmatched) {
      collections.push('telugu', 'india');
      languages.push('tel');
      languageLabels.push('Telugu');
      country = 'IN';
    } else if (isHollywoodUnmatched) {
      collections.push('hollywood', 'english');
      languages.push('eng');
      languageLabels.push('English');
      country = 'US';
    }

    const idSlug = titleKey.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const isFlagship = HINDI_FLAGSHIP_REGEX.test(normalizedTitle);

    const record: CuratedChannel = {
      id: `iptv-stream-${idSlug}`,
      name: normalizedTitle,
      altNames: isBollywoodUnmatched ? ['Bollywood', 'Hindi Movies'] : [],
      network: null,
      country,
      countryName: COUNTRY_NAMES[country] ?? country,
      languages,
      languageLabels,
      categories: ['movies'],
      primaryCategory: 'Movies',
      logo: null,
      website: null,
      collections,
      streams: [
        {
          url,
          quality: qualityInfo.label,
          qualityRank: qualityInfo.rank,
          title: normalizedTitle,
          referrer: isSafeHttpUrl(referrer) ? referrer : null,
          userAgent: userAgent ? userAgent.slice(0, 250) : null,
          feedId: null,
        },
      ],
      bestQuality: qualityInfo.label,
      score: (url.startsWith('https://') ? 105 : 65) + (isFlagship ? 40 : 0),
      source: 'iptv-org',
    };
    curated.push(record);
    channelByLowerName.set(titleKey, record);
  }

  curated.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const counts = {
    total: curated.length,
    hollywood: curated.filter((c) => c.collections.includes('hollywood')).length,
    english: curated.filter((c) => c.collections.includes('english')).length,
    india: curated.filter((c) => c.collections.includes('india')).length,
    telugu: curated.filter((c) => c.collections.includes('telugu')).length,
    hindi: curated.filter((c) => c.collections.includes('hindi')).length,
  };

  const featuredIds: string[] = [];
  const pickTopFrom = (col: CollectionKey, count: number) => {
    const matches = curated.filter(
      (c) =>
        c.collections.includes(col) &&
        !featuredIds.includes(c.id) &&
        c.logo &&
        c.streams[0]?.url.startsWith('https://')
    );
    for (const m of matches.slice(0, count)) {
      featuredIds.push(m.id);
    }
  };
  pickTopFrom('hollywood', 2);
  pickTopFrom('telugu', 2);
  pickTopFrom('hindi', 2);
  pickTopFrom('english', 1);

  return {
    updatedAt: new Date().toISOString(),
    sourceUrl: IPTV_ORG_HOME,
    sources: ['iptv-org.github.io', 'Free-TV/IPTV'],
    counts,
    featuredIds,
    channels: curated,
  };
}

async function getCatalog(forceRefresh = false): Promise<CatalogResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedCatalog && now - cacheTimestamp < CATALOG_TTL_MS) {
    return cachedCatalog;
  }
  if (forceRefresh && cachedCatalog && now - lastManualRefresh < REFRESH_COOLDOWN_MS) {
    return cachedCatalog;
  }
  if (inflightCatalogPromise) {
    return inflightCatalogPromise;
  }

  inflightCatalogPromise = buildCatalogFromIptvOrg()
    .then((result) => {
      cachedCatalog = result;
      cacheTimestamp = Date.now();
      if (forceRefresh) lastManualRefresh = Date.now();
      return result;
    })
    .finally(() => {
      inflightCatalogPromise = null;
    });

  return inflightCatalogPromise;
}

function rewriteM3u8Manifest(manifestText: string, baseUrl: string): string {
  const toProxyUrl = (relativeOrAbsolute: string): string => {
    try {
      const resolved = new URL(relativeOrAbsolute, baseUrl).toString();
      registerAllowedHost(resolved);
      return `/api/proxy?url=${encodeURIComponent(resolved)}`;
    } catch {
      return relativeOrAbsolute;
    }
  };

  return manifestText
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
          return `URI="${toProxyUrl(uri)}"`;
        });
      }
      return toProxyUrl(trimmed);
    })
    .join('\n');
}

async function fetchWithSafeRedirects(
  initialUrl: string,
  headers: Record<string, string>,
  requireAllowlistOnFirstHop: boolean,
  maxRedirects = 3
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    await validateProxyTarget(currentUrl, hop === 0 && requireAllowlistOnFirstHop);
    const res = await fetch(currentUrl, {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(14000),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location || hop === maxRedirects) {
        return { response: res, finalUrl: currentUrl };
      }
      const nextUrl = new URL(location, currentUrl).toString();
      await validateProxyTarget(nextUrl, false);
      registerAllowedHost(nextUrl);
      currentUrl = nextUrl;
      continue;
    }
    return { response: res, finalUrl: currentUrl };
  }
  throw new Error('Too many redirects');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      catalogLoaded: Boolean(cachedCatalog),
      channelCount: cachedCatalog?.counts.total ?? 0,
      updatedAt: cachedCatalog?.updatedAt ?? null,
    });
  });

  app.get('/api/catalog', async (req: Request, res: Response) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const catalog = await getCatalog(forceRefresh);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(catalog);
    } catch (err) {
      console.error('Catalog fetch error:', err);
      if (cachedCatalog) {
        res.json(cachedCatalog);
        return;
      }
      res.status(502).json({
        error: 'Unable to load the live channel catalog from iptv-org right now. Please try again in a moment.',
      });
    }
  });

  // Safe custom M3U playlist importer (URL or pasted M3U text, SSRF-hardened)
  app.post('/api/import-m3u', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const rawContent = typeof req.body?.content === 'string' ? req.body.content : '';
    const customName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';

    if (!rawUrl && !rawContent.trim()) {
      res.status(400).json({ error: 'Provide a public M3U playlist URL or paste M3U text.' });
      return;
    }

    try {
      let playlistText = rawContent;
      let resolvedName = customName || 'Custom Playlist';

      if (rawUrl) {
        if (rawUrl.length > 2048) {
          res.status(400).json({ error: 'Playlist URL is too long.' });
          return;
        }
        const parsedUrl = await validateProxyTarget(rawUrl, false);
        if (!customName) {
          const base = parsedUrl.pathname.split('/').filter(Boolean).pop() || parsedUrl.hostname;
          resolvedName = base.replace(/\.m3u8?$/i, '').slice(0, 50) || 'Custom Playlist';
        }

        const { response: upstream } = await fetchWithSafeRedirects(
          rawUrl,
          {
            'User-Agent': 'CineStream/1.0 (custom M3U importer)',
            Accept: 'audio/x-mpegurl, application/vnd.apple.mpegurl, text/plain, */*',
          },
          false
        );

        if (!upstream.ok) {
          res.status(502).json({ error: `Could not download playlist (HTTP ${upstream.status}).` });
          return;
        }

        const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
          res.status(415).json({ error: 'That link returned a webpage instead of an M3U playlist.' });
          return;
        }

        playlistText = await upstream.text();
        if (playlistText.length > 4 * 1024 * 1024) {
          res.status(413).json({ error: 'Playlist file is too large (max 4 MB).' });
          return;
        }
      }

      if (!playlistText.includes('#EXTINF')) {
        res.status(400).json({ error: 'No #EXTINF live channels found in this M3U playlist.' });
        return;
      }

      const entries = parseM3uPlaylistText(playlistText).slice(0, MAX_CUSTOM_IMPORT_CHANNELS);
      if (entries.length === 0) {
        res.status(400).json({ error: 'No playable HTTP/HTTPS live streams were found in that playlist.' });
        return;
      }

      const playlistId = `pl-${Date.now().toString(36)}`;
      const channels: CuratedChannel[] = [];
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        try {
          const streamUrlObj = new URL(entry.url);
          const host = streamUrlObj.hostname.toLowerCase();
          if (host === 'localhost' || (net.isIP(host) && isPrivateOrBlockedIP(host))) {
            continue;
          }
          registerAllowedHost(entry.url);
          channels.push(classifyM3uEntry(entry, 'custom', playlistId, i, 'INT', 'eng'));
        } catch {
          // Skip invalid stream entry
        }
      }

      if (channels.length === 0) {
        res.status(400).json({ error: 'No valid public stream URLs were found in that playlist.' });
        return;
      }

      res.json({
        id: playlistId,
        name: resolvedName,
        url: rawUrl || null,
        addedAt: new Date().toISOString(),
        channelCount: channels.length,
        channels,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to import M3U playlist.';
      const status = message.includes('Blocked') || message.includes('private') ? 403 : 400;
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Invalid stream URL' });
      return;
    }

    try {
      if (allowedProxyHosts.size === 0) {
        await getCatalog(false);
      }
      await validateProxyTarget(rawUrl, true);

      const storedHeaders = streamHeaderLookup.get(rawUrl);
      const upstreamHeaders: Record<string, string> = {
        'User-Agent':
          storedHeaders?.userAgent ||
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: '*/*',
      };
      if (storedHeaders?.referrer) {
        upstreamHeaders['Referer'] = storedHeaders.referrer;
      }
      const rangeHeader = req.headers.range;
      if (typeof rangeHeader === 'string' && /^bytes=\d*-\d*$/.test(rangeHeader)) {
        upstreamHeaders['Range'] = rangeHeader;
      }

      const { response: upstream, finalUrl } = await fetchWithSafeRedirects(rawUrl, upstreamHeaders, true);

      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).json({
          error: `Upstream stream returned HTTP ${upstream.status}`,
        });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html') || contentType.includes('application/xhtml') || contentType.includes('image/svg')) {
        res.status(415).json({ error: 'Upstream URL did not return a valid media stream' });
        return;
      }

      const isManifest =
        contentType.includes('mpegurl') ||
        contentType.includes('x-mpegurl') ||
        /\.m3u8?(\?|$)/i.test(finalUrl);

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');

      if (isManifest) {
        const text = await upstream.text();
        if (text.length > 2 * 1024 * 1024) {
          res.status(413).json({ error: 'Playlist exceeds size limit' });
          return;
        }
        if (!text.includes('#EXTM3U')) {
          res.status(415).json({ error: 'Invalid HLS playlist' });
          return;
        }
        const rewritten = rewriteM3u8Manifest(text, finalUrl);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.status(200).send(rewritten);
        return;
      }

      const safeMediaType =
        contentType.startsWith('video/') ||
        contentType.startsWith('audio/') ||
        contentType.startsWith('application/octet-stream') ||
        contentType.includes('mp2t')
          ? contentType
          : 'application/octet-stream';

      res.setHeader('Content-Type', safeMediaType);
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }
      res.status(upstream.status);

      if (!upstream.body) {
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      req.on('close', () => {
        reader.cancel().catch(() => {});
      });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!res.writableEnded) {
          res.write(Buffer.from(value));
        }
      }
      if (!res.writableEnded) {
        res.end();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stream proxy error';
      if (!res.headersSent) {
        res.status(message.includes('not in the verified catalog') || message.includes('Blocked') ? 403 : 502).json({
          error: message,
        });
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // --- Free Legal Movies (Internet Archive Public Domain Feature Films) ---
  type FreeMovieGenre =
    | 'Action & Adventure'
    | 'Sci-Fi & Horror'
    | 'Mystery & Noir'
    | 'Comedy'
    | 'Family & Animation'
    | 'Drama & Classics';

  interface FreeMovieRecord {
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

  interface ArchiveSearchDoc {
    identifier?: string;
    title?: string | string[];
    year?: string | number;
    description?: string | string[];
    subject?: string | string[];
    language?: string | string[];
    downloads?: number;
    runtime?: string | string[];
  }

  const FREE_MOVIES_TTL_MS = 60 * 60 * 1000;
  let cachedFreeMovies: { updatedAt: string; sourceUrl: string; movies: FreeMovieRecord[] } | null = null;
  let freeMoviesTimestamp = 0;
  const resolvedMovieStreamCache = new Map<
    string,
    { streamUrl: string; fallbackUrl: string | null; duration: string | null }
  >();

  const UNSAFE_ARCHIVE_MOVIE_PATTERN =
    /\b(sex|nudist|nude|naked|porn|erotic|hentai|molester|rape|incest|fetish|stripper|playboy|nazi|concentration camp|reefer|marijuana|cocaine|drug|bee girls|camrip|hdrip|yts|x264|1080p\s*hindi|episodes|trailer|promo|commercial|newsreel|psa)\b/i;

  function stripHtmlToPlainText(input: string | string[] | undefined): string {
    const raw = Array.isArray(input) ? input.join(' ') : input || '';
    const cleaned = raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.length > 220 ? `${cleaned.slice(0, 217).trim()}...` : cleaned;
  }

  function classifyFreeMovieGenre(title: string, subjects: string): FreeMovieGenre {
    const hay = `${title} ${subjects}`.toLowerCase();
    if (/\b(animation|animated|cartoon|family|children|fairy|gulliver|jungle book|pied piper|sita sings|popeye|betty boop|christmas|scrooge)\b/.test(hay)) {
      return 'Family & Animation';
    }
    if (/\b(horror|sci-?fi|science fiction|vampire|zombie|haunted|living dead|phantom|dracula|frankenstein|caligari|planet|space|monster|nosferatu|carnival of souls|metropolis|alien)\b/.test(hay)) {
      return 'Sci-Fi & Horror';
    }
    if (/\b(noir|mystery|sherlock|detective|murder|thriller|crime|stranger|suddenly|scarlet street|detour|d\.o\.a|hitchcock|39 steps|charade|dressed to kill)\b/.test(hay)) {
      return 'Mystery & Noir';
    }
    if (/\b(comedy|chaplin|keaton|laurel|hardy|stooges|brunette|his girl friday|godfrey|royal wedding|musical|mclintock|funny|slapstick)\b/.test(hay)) {
      return 'Comedy';
    }
    if (/\b(action|adventure|western|tarzan|leagues under|fast and the furious|pirate|war|john wayne|zorro|robin hood|lost world|furious)\b/.test(hay)) {
      return 'Action & Adventure';
    }
    return 'Drama & Classics';
  }

  function normalizeRuntimeLabel(raw: string | string[] | undefined): string | null {
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (!val) return null;
    const hms = val.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (hms) {
      const h = Number(hms[1]);
      const m = Number(hms[2]);
      if (h > 0 && h < 6) return `${h}h ${m}m`;
      if (h === 0 && m >= 20) return `${m} min`;
      return null;
    }
    const mins = val.match(/(\d{2,3})\s*min/i);
    if (mins) {
      const total = Number(mins[1]);
      if (total >= 35 && total <= 300) {
        const h = Math.floor(total / 60);
        const m = total % 60;
        return h > 0 ? `${h}h ${m}m` : `${m} min`;
      }
    }
    return null;
  }

  async function getFreeLegalMovies(): Promise<{
    updatedAt: string;
    sourceUrl: string;
    movies: FreeMovieRecord[];
  }> {
    const now = Date.now();
    if (cachedFreeMovies && now - freeMoviesTimestamp < FREE_MOVIES_TTL_MS) {
      return cachedFreeMovies;
    }

    const searchUrl =
      'https://archive.org/advancedsearch.php?q=collection%3A(feature_films)+AND+mediatype%3Amovies+AND+format%3A%22MPEG4%22&fl[]=identifier&fl[]=title&fl[]=year&fl[]=description&fl[]=subject&fl[]=language&fl[]=downloads&fl[]=runtime&sort[]=downloads+desc&rows=160&page=1&output=json';

    const data = await fetchJsonWithTimeout<{ response?: { docs?: ArchiveSearchDoc[] } }>(
      searchUrl,
      20000
    );
    const docs = data.response?.docs ?? [];
    const seenNormalizedTitles = new Set<string>();
    const movies: FreeMovieRecord[] = [];

    for (const doc of docs) {
      const id = doc.identifier?.trim();
      if (!id || !/^[a-zA-Z0-9._-]{2,120}$/.test(id)) continue;
      const rawTitle = Array.isArray(doc.title) ? doc.title[0] : doc.title;
      if (!rawTitle) continue;
      const cleanTitle = rawTitle
        .replace(/\.(avi|mp4|mkv|mpeg)$/i, '')
        .replace(/\s*\(\d{4}\)\s*$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleanTitle || cleanTitle.length < 2) continue;

      const subjects = Array.isArray(doc.subject) ? doc.subject.join(' ') : doc.subject || '';
      const desc = stripHtmlToPlainText(doc.description);

      if (UNSAFE_ARCHIVE_MOVIE_PATTERN.test(`${id} ${cleanTitle} ${subjects}`)) {
        continue;
      }

      // Deduplicate similar titles (e.g. "McLintock!" vs "Mclintock", "The House on Haunted Hill" vs "House on Haunted Hill")
      const titleKey = cleanTitle
        .toLowerCase()
        .replace(/^the\s+/i, '')
        .replace(/[^a-z0-9]/g, '');
      if (!titleKey || seenNormalizedTitles.has(titleKey)) continue;
      seenNormalizedTitles.add(titleKey);

      const yearNum = doc.year ? Number(String(doc.year).slice(0, 4)) : null;
      const validYear =
        yearNum && Number.isInteger(yearNum) && yearNum >= 1910 && yearNum <= 2026 ? yearNum : null;

      const rawLang = Array.isArray(doc.language) ? doc.language[0] : doc.language;
      const language =
        rawLang && /^[a-zA-Z\s-]{2,24}$/.test(rawLang.trim())
          ? rawLang.trim().replace(/^eng$/i, 'English').replace(/^hin$/i, 'Hindi')
          : 'English';

      movies.push({
        id,
        title: cleanTitle,
        year: validYear,
        runtime: normalizeRuntimeLabel(doc.runtime),
        genre: classifyFreeMovieGenre(cleanTitle, subjects),
        language,
        description:
          desc ||
          'Public-domain / open-license feature film streamed free and ad-free from the Internet Archive.',
        poster: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        downloads: typeof doc.downloads === 'number' ? doc.downloads : 0,
        archiveUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
      });

      if (movies.length >= 90) break;
    }

    cachedFreeMovies = {
      updatedAt: new Date().toISOString(),
      sourceUrl: 'https://archive.org/details/feature_films',
      movies,
    };
    freeMoviesTimestamp = Date.now();
    return cachedFreeMovies;
  }

  app.get('/api/free-movies', async (_req: Request, res: Response) => {
    try {
      const payload = await getFreeLegalMovies();
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.json(payload);
    } catch (err) {
      console.error('Free movies fetch error:', err);
      if (cachedFreeMovies) {
        res.json(cachedFreeMovies);
        return;
      }
      res.status(502).json({
        error: 'Unable to load the Free Legal Movies archive right now. Please try again shortly.',
      });
    }
  });

  app.get('/api/free-movies/:id/stream', async (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^[a-zA-Z0-9._-]{2,120}$/.test(id)) {
      res.status(400).json({ error: 'Invalid movie identifier' });
      return;
    }

    const cached = resolvedMovieStreamCache.get(id);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const meta = await fetchJsonWithTimeout<{
        files?: { name?: string; size?: string; length?: string; format?: string }[];
      }>(`https://archive.org/metadata/${encodeURIComponent(id)}`, 15000);

      const mp4Files = (meta.files || []).filter(
        (f) => f.name && /\.mp4$/i.test(f.name) && !/trailer|preview|sample/i.test(f.name)
      );

      if (mp4Files.length === 0) {
        res.status(404).json({ error: 'No browser-playable MP4 video file found for this archive film.' });
        return;
      }

      // Prefer standard H.264 MP4 (not tiny thumbnails, prefer full quality over 512kb when available)
      mp4Files.sort((a, b) => {
        const a512 = /512kb/i.test(a.name || '') ? 1 : 0;
        const b512 = /512kb/i.test(b.name || '') ? 1 : 0;
        if (a512 !== b512) return a512 - b512;
        return Number(b.size || 0) - Number(a.size || 0);
      });

      const primary = mp4Files[0];
      const secondary = mp4Files[1] ?? null;

      const encodeFilePath = (name: string) =>
        name
          .split('/')
          .map((seg) => encodeURIComponent(seg))
          .join('/');

      const result = {
        streamUrl: `https://archive.org/download/${encodeURIComponent(id)}/${encodeFilePath(primary.name!)}`,
        fallbackUrl: secondary?.name
          ? `https://archive.org/download/${encodeURIComponent(id)}/${encodeFilePath(secondary.name)}`
          : null,
        duration: primary.length ?? null,
      };

      if (resolvedMovieStreamCache.size > 500) {
        const firstKey = resolvedMovieStreamCache.keys().next().value;
        if (firstKey) resolvedMovieStreamCache.delete(firstKey);
      }
      resolvedMovieStreamCache.set(id, result);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json(result);
    } catch (err) {
      console.error('Archive MP4 resolution error:', err);
      res.status(502).json({ error: 'Could not resolve the video stream from Internet Archive.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CineStream server listening on http://0.0.0.0:${port}`);
    getCatalog(false).catch((err) => {
      console.warn('Initial catalog warmup deferred:', err instanceof Error ? err.message : err);
    });
  });
}

startServer();
