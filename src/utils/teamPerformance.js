function normalizeId(value) {
  if (value === null || value === undefined || value === '') return null;
  return String(value);
}

function parseRecordValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = Number(String(value).replace(/[^\d.-]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeRecordKey(key) {
  return String(key ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function findRecordEntry(records = {}, variants = []) {
  if (!records || typeof records !== 'object') return null;
  const normalizedEntries = new Map();
  Object.entries(records).forEach(([key, value]) => {
    normalizedEntries.set(normalizeRecordKey(key), value);
  });
  for (const variant of variants) {
    const normalizedVariant = normalizeRecordKey(variant);
    if (normalizedEntries.has(normalizedVariant)) {
      return normalizedEntries.get(normalizedVariant);
    }
  }
  return null;
}

function resolveStatValue(source, keys, fallback) {
  for (const key of keys) {
    const numeric = parseRecordValue(source?.[key]);
    if (numeric !== null) return numeric;
  }
  if (fallback && typeof fallback === 'object') {
    for (const key of keys) {
      const numeric = parseRecordValue(fallback?.[key]);
      if (numeric !== null) return numeric;
    }
  } else if (fallback !== undefined) {
    const numeric = parseRecordValue(fallback);
    if (numeric !== null) return numeric;
  }
  return null;
}

function extractWinLossRecord(record, fallback = {}) {
  const wins = resolveStatValue(record, ['wins', 'win', 'w', 'victories', 'success', 'successes'], fallback);
  const losses = resolveStatValue(record, ['losses', 'loss', 'l', 'defeats', 'failures'], fallback);
  const ties = resolveStatValue(record, ['ties', 'tie', 't', 'draws', 'draw', 'push', 'pushes', 'd'], fallback);
  if (wins === null && losses === null && ties === null) return null;
  return { wins: wins ?? 0, losses: losses ?? 0, ties: ties ?? 0 };
}

function extractOverUnderRecord(record, fallback = {}) {
  const overs = resolveStatValue(record, ['overs', 'over', 'o', 'wins', 'win', 'w'], fallback);
  const unders = resolveStatValue(record, ['unders', 'under', 'u', 'losses', 'loss', 'l'], fallback);
  const pushes = resolveStatValue(record, ['pushes', 'push', 'ties', 'tie', 't', 'p'], fallback);
  if (overs === null && unders === null && pushes === null) return null;
  return { overs: overs ?? 0, unders: unders ?? 0, pushes: pushes ?? 0 };
}

function normalizePerformanceWinLoss(source, fallbackGames) {
  if (!source || typeof source !== 'object') return null;
  const normalized = extractWinLossRecord(source);
  if (!normalized) return null;
  const gamesEvaluated = parseRecordValue(
    source.games_evaluated ?? source.gamesEvaluated ?? source.games ?? fallbackGames
  );
  return { ...normalized, games_evaluated: gamesEvaluated };
}

function normalizePerformanceOverUnder(source, fallbackGames) {
  if (!source || typeof source !== 'object') return null;
  const normalized = extractOverUnderRecord(source);
  if (!normalized) return null;
  const gamesEvaluated = parseRecordValue(
    source.games_evaluated ?? source.gamesEvaluated ?? source.games ?? fallbackGames
  );
  return {
    over: normalized.overs,
    under: normalized.unders,
    pushes: normalized.pushes,
    games_evaluated: gamesEvaluated,
  };
}

export function extractTeamPerformance(payload) {
  const source = payload?.data && !Array.isArray(payload) ? payload.data : payload;
  if (Array.isArray(source)) return source;
  if (!Array.isArray(source?.teams)) return [];

  return source.teams.map((entry) => ({
    ...entry,
    requested_games: entry.requested_games ?? entry.requestedGames ?? source.requested_games ?? source.requestedGames,
    last_games_taken: entry.last_games_taken ?? entry.lastGamesTaken ?? source.last_games_taken ?? source.lastGamesTaken,
  }));
}

export function buildTeamPerformanceMap(entries) {
  const map = new Map();
  entries.forEach((entry) => {
    const teamId = normalizeId(entry?.team?.id ?? entry?.team_id ?? entry?.teamId ?? entry?.team);
    if (!teamId) return;
    const sourceRecords = entry.records && typeof entry.records === 'object' ? entry.records : {};
    const lastGamesTaken = parseRecordValue(
      entry.last_games_taken ??
        entry.lastGamesTaken ??
        entry.requested_games ??
        sourceRecords.last_games?.games_evaluated ??
        sourceRecords.last_games?.gamesEvaluated ??
        sourceRecords.lastGames?.games_evaluated ??
        sourceRecords.lastGames?.gamesEvaluated ??
        sourceRecords.games_evaluated
    );
    const records = {};
    const overallRecord = normalizePerformanceWinLoss(
      sourceRecords.overall ?? sourceRecords.season ?? sourceRecords.record ?? entry.overall ?? entry.record,
      null
    );
    if (overallRecord) records.overall = overallRecord;

    const lastGamesRecord = normalizePerformanceWinLoss(
      sourceRecords.last_games ?? sourceRecords.lastGames ?? sourceRecords.recent ?? entry.last_games ?? entry.lastGames,
      lastGamesTaken
    );
    if (lastGamesRecord) records.last_games = lastGamesRecord;

    const atsRecord = normalizePerformanceWinLoss(
      sourceRecords.ats ?? sourceRecords.recent_ats ?? entry.ats,
      lastGamesTaken
    );
    if (atsRecord) records.ats = atsRecord;

    const overUnderRecord = normalizePerformanceOverUnder(
      sourceRecords.over_under ??
        sourceRecords.overUnder ??
        sourceRecords.ou ??
        sourceRecords.recent_over_under ??
        entry.over_under ??
        entry.overUnder ??
        entry.ou,
      lastGamesTaken
    );
    if (overUnderRecord) records.over_under = overUnderRecord;

    map.set(teamId, {
      summary: entry.summary ?? '',
      lastGamesTaken,
      requestedGames: parseRecordValue(entry.requested_games ?? entry.requestedGames) ?? lastGamesTaken,
      records,
    });
  });
  return map;
}

function resolveRecordState(positive, negative) {
  if (positive > negative) return 'positive';
  if (positive < negative) return 'negative';
  return 'neutral';
}

function buildRecordPlaceholder(key, header) {
  return { key, header, text: '-', state: 'neutral' };
}

function buildWinLossColumn({ key, header, record, fallback, showTies = false }) {
  const normalized = extractWinLossRecord(record, fallback);
  if (!normalized) return buildRecordPlaceholder(key, header);
  const { wins, losses, ties } = normalized;
  const text = showTies || ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
  return { key, header, text, state: resolveRecordState(wins, losses) };
}

function buildOverUnderColumn({ key, header, record }) {
  const normalized = extractOverUnderRecord(record);
  if (!normalized) return buildRecordPlaceholder(key, header);
  const { overs, unders, pushes } = normalized;
  return {
    key,
    header,
    text: `${overs}-${unders}-${pushes}`,
    state: resolveRecordState(overs, unders),
  };
}

export function buildTeamRecordInfo(team = {}, performance) {
  const records = performance?.records ?? {};
  const overallRecord = findRecordEntry(records, ['overall', 'season', 'record', 'wd']);
  const recentRecord = findRecordEntry(records, [
    'last_games',
    'recent',
    'recentgames',
    'lastgames',
    'lastgameswd',
    'last_7',
    'last7',
    'l7',
    'last10',
    'last_10',
    'l10',
    'recentwd',
  ]);
  const atsRecord = findRecordEntry(records, ['ats', 'recent_ats', 'ats_recent', 'l7_ats', 'last_7_ats']);
  const overUnderRecord = findRecordEntry(records, [
    'over_under',
    'overunder',
    'ou',
    'recent_over_under',
    'recentou',
    'last7_over_under',
    'last_7_over_under',
  ]);
  const baseRecord = team.record && typeof team.record === 'object' ? team.record : {};
  const requestedGames = parseRecordValue(performance?.requestedGames ?? performance?.lastGamesTaken);
  const recentGames = parseRecordValue(recentRecord?.games_evaluated ?? recentRecord?.gamesEvaluated);
  const recentHeader = requestedGames || recentGames ? `L${requestedGames ?? recentGames}` : 'L7';

  return {
    columns: [
      buildWinLossColumn({
        key: 'overall',
        header: 'W/L',
        record: overallRecord,
        fallback: {
          wins: team.wins ?? baseRecord.wins,
          losses: team.losses ?? baseRecord.losses,
          ties: team.ties ?? baseRecord.ties,
        },
      }),
      buildWinLossColumn({ key: 'recent-wl', header: recentHeader, record: recentRecord }),
      buildWinLossColumn({ key: 'recent-ats', header: 'ATS', record: atsRecord, showTies: true }),
      buildOverUnderColumn({ key: 'recent-ou', header: 'O/U', record: overUnderRecord }),
    ],
  };
}
