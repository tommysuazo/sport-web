export const NBA_API_BASE_URL = import.meta.env?.VITE_NBA_API_BASE_URL ?? 'http://localhost/api/nba';
export const WNBA_API_BASE_URL = import.meta.env?.VITE_WNBA_API_BASE_URL ?? 'http://localhost/api/wnba';

export const NBA_PLAYER_STATS_BASE_URL =
  import.meta.env?.VITE_NBA_PLAYER_STATS_URL ?? `${NBA_API_BASE_URL.replace(/\/$/, '')}/players`;
export const WNBA_PLAYER_STATS_BASE_URL =
  import.meta.env?.VITE_WNBA_PLAYER_STATS_URL ?? 'http://localhost/wnba/players';

const API_BASE_URLS = {
  nba: NBA_API_BASE_URL,
  wnba: WNBA_API_BASE_URL,
};

const PLAYER_STATS_BASE_URLS = {
  nba: NBA_PLAYER_STATS_BASE_URL,
  wnba: WNBA_PLAYER_STATS_BASE_URL,
};

export function normalizeBasketballLeague(league = 'nba') {
  return String(league).trim().toLowerCase() === 'wnba' ? 'wnba' : 'nba';
}

export function buildLeagueApiUrl(league = 'nba', path = '') {
  const resolvedLeague = normalizeBasketballLeague(league);
  const baseUrl = API_BASE_URLS[resolvedLeague] ?? NBA_API_BASE_URL;
  const trimmed = path.startsWith('/') ? path.slice(1) : path;
  return `${baseUrl.replace(/\/$/, '')}/${trimmed}`;
}

export function buildNbaApiUrl(path = '') {
  return buildLeagueApiUrl('nba', path);
}

export function buildWnbaApiUrl(path = '') {
  return buildLeagueApiUrl('wnba', path);
}

export function buildLeaguePlayerStatsUrl(league = 'nba', playerId) {
  const resolvedLeague = normalizeBasketballLeague(league);
  const baseUrl = PLAYER_STATS_BASE_URLS[resolvedLeague] ?? NBA_PLAYER_STATS_BASE_URL;
  return `${baseUrl.replace(/\/$/, '')}/${encodeURIComponent(playerId)}/stats`;
}
