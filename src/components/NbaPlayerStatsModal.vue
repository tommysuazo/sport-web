<template>
  <div class="modal-backdrop" @click.self="close">
    <div class="modal-content player-modal" :class="{ 'nba-player-modal': isNba }">
      <header class="player-modal-header">
        <div class="player-modal-heading">
          <h3 class="player-modal-title">{{ playerName }}</h3>
          <p v-if="playerSubtitle" class="player-modal-subtitle">{{ playerSubtitle }}</p>
        </div>
        <button type="button" class="modal-close-button" @click="close">×</button>
      </header>

      <section class="player-modal-body">
        <div class="modal-summary-row">
          <section class="modal-summary-card">
            <header class="modal-summary-title">{{ defenseTitle }}</header>
            <div v-if="defenseStats.length" class="modal-summary-table-wrapper market-table-wrapper">
              <table class="modal-summary-table market-table rank-table">
                <thead>
                  <tr>
                    <th v-for="stat in defenseStats" :key="`def-head-${stat.label}`">
                      {{ stat.label }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td v-for="stat in defenseStats" :key="`def-val-${stat.label}`">
                      <span class="rank-value">{{ stat.value }}</span>
                      <span v-if="stat.rank" class="rank-meta">#{{ stat.rank }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="modal-placeholder">Sin datos defensivos.</p>
          </section>

          <section class="modal-summary-card">
            <header class="modal-summary-title">Mercados</header>
            <div v-if="marketColumns.length" class="modal-summary-table-wrapper market-table-wrapper">
              <table class="modal-summary-table market-table">
                <thead>
                  <tr>
                    <th v-for="column in marketColumns" :key="`market-head-${column.key}`">
                      {{ column.label }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td v-for="column in marketColumns" :key="`market-val-${column.key}`">
                      <span class="market-value">{{ marketRow[column.key] ?? '-' }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="modal-placeholder">Sin mercados activos.</p>
          </section>
        </div>

        <h4 class="modal-section-title">{{ sectionTitle }}</h4>

        <div v-if="isNba && (normalizedOpponentId || normalizedTeamId)" class="stats-filter-controls">
          <button
            v-if="normalizedOpponentId"
            type="button"
            class="stats-filter-button"
            :aria-pressed="againstOpponent"
            @click="againstOpponent = !againstOpponent"
          >
            vs {{ opponentCode || normalizedOpponentId }}
          </button>
          <details v-if="normalizedTeamId" ref="teammateFilter" class="teammate-filter">
            <summary class="stats-filter-button" :class="{ 'is-active': without }">
              Sin compañeros{{ selectedTeammateIds.length ? ` (${selectedTeammateIds.length})` : '' }}
            </summary>
            <div class="teammate-filter-options">
              <p v-if="loadingTeammates" class="modal-placeholder" role="status">Cargando compañeros...</p>
              <p v-else-if="teammatesError" class="modal-placeholder" role="status">{{ teammatesError }}</p>
              <template v-else-if="teammates.length">
                <label v-for="teammate in teammates" :key="teammate.id" class="teammate-filter-option">
                  <input v-model="selectedTeammateIds" type="checkbox" :value="teammate.id" />
                  {{ teammate.name }}
                </label>
              </template>
              <p v-else class="modal-placeholder">Sin compañeros disponibles.</p>
            </div>
          </details>
        </div>

        <div class="modal-stats-table-wrapper games-table-wrapper">
          <div v-if="loading" class="modal-state" role="status">Cargando estadísticas...</div>
          <div v-else-if="error" class="modal-state error" role="status">{{ error }}</div>
          <template v-else>
            <table v-if="performanceRows.length" class="modal-stats-table games-table">
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>VS</th>
                  <th>MIN</th>
                  <th>ST</th>
                  <th v-for="stat in STAT_TYPES" :key="`stat-head-${stat}`">
                    {{ STAT_LABELS[stat] }}
                  </th>
                  <th>FG</th>
                  <th>FT</th>
                  <th>FOULS</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in performanceRows"
                  :key="row.id"
                  class="game-row"
                  @click="handleGameRowClick(row, $event)"
                >
                  <td>{{ row.date }}</td>
                  <td>{{ row.versus }}</td>
                  <td>{{ row.minutes }}</td>
                  <td>{{ row.starterMarker }}</td>
                  <td
                    v-for="stat in STAT_TYPES"
                    :key="`metric-${row.id}-${stat}`"
                    :class="['value-cell', resolveMetricClass(stat, row.metrics[stat])]"
                  >
                    {{ row.metrics[stat]?.display ?? '-' }}
                  </td>
                  <td class="value-cell stat-neutral-text">{{ row.fieldGoals }}</td>
                  <td class="value-cell stat-neutral-text">{{ row.freeThrows }}</td>
                  <td :class="['value-cell', resolveFoulsClass(row.foulsRaw)]">{{ row.fouls }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else class="modal-placeholder" role="status">
              {{ against || without ? 'Sin partidos para los filtros seleccionados.' : 'Sin registros de juegos.' }}
            </p>
          </template>
        </div>
      </section>

      <div
        v-if="tooltipVisible && activeTooltipRow"
        class="team-comparison-tooltip"
        :style="tooltipStyle"
      >
        <button type="button" class="team-comparison-tooltip__close" @click.stop="resetTooltipState">×</button>
        <p class="team-comparison-tooltip__title">
          {{ activeTooltipRow.teamComparison.teamLabel }} vs {{ activeTooltipRow.teamComparison.opponentLabel }}
        </p>
        <table class="team-comparison-tooltip__table">
          <thead>
            <tr>
              <th>STAT</th>
              <th>{{ activeTooltipRow.teamComparison.teamLabel }}</th>
              <th>{{ activeTooltipRow.teamComparison.opponentLabel }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in activeTooltipRow.teamComparison.rows" :key="`team-cmp-${row.label}`">
              <th>{{ row.label }}</th>
              <td>{{ row.team }}</td>
              <td>{{ row.opponent }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="activeTooltipRow.injuries" class="team-comparison-tooltip__injuries">
          <div class="injury-column">
            <p class="injury-column-title">{{ activeTooltipRow.injuries.team.label }}</p>
            <ul class="injury-list">
              <li v-if="!activeTooltipRow.injuries.team.players.length" class="injury-item injury-item--empty">
                Sin reportes
              </li>
              <li
                v-for="player in activeTooltipRow.injuries.team.players"
                :key="`inj-team-${player}`"
                class="injury-item"
              >
                {{ player }}
              </li>
            </ul>
          </div>
          <div class="injury-column">
            <p class="injury-column-title">{{ activeTooltipRow.injuries.opponent.label }}</p>
            <ul class="injury-list">
              <li v-if="!activeTooltipRow.injuries.opponent.players.length" class="injury-item injury-item--empty">
                Sin reportes
              </li>
              <li
                v-for="player in activeTooltipRow.injuries.opponent.players"
                :key="`inj-opp-${player}`"
                class="injury-item"
              >
                {{ player }}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>




<script setup>
import { computed, ref, watch } from 'vue';
import axios from 'axios';

import { buildLeaguePlayerStatsUrl, buildNbaApiUrl, normalizeBasketballLeague } from '../utils/nbaApi';

const STAT_TYPES = ['points', 'rebounds', 'assists', 'pra', 'pt3'];

const STAT_LABELS = {
  points: 'PTS',
  rebounds: 'REB',
  assists: 'AST',
  pra: 'PRA',
  pt3: 'PT3',
};

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  playerId: {
    type: [Number, String],
    required: true,
  },
  teamId: {
    type: [Number, String],
    default: null,
  },
  teamCode: {
    type: String,
    default: '',
  },
  opponentId: {
    type: [Number, String],
    default: null,
  },
  opponentCode: {
    type: String,
    default: '',
  },
  playerName: {
    type: String,
    default: '',
  },
  playerPosition: {
    type: String,
    default: '',
  },
  market: {
    type: Object,
    default: () => ({}),
  },
  initialStats: {
    type: Array,
    default: () => [],
  },
  opponentDefense: {
    type: Array,
    default: () => [],
  },
  league: {
    type: String,
    default: 'nba',
  },
});

const emit = defineEmits(['close']);

const playerStats = ref([]);
const loading = ref(false);
const error = ref('');
const againstOpponent = ref(false);
const teammateFilter = ref(null);
const selectedTeammateIds = ref([]);
const roster = ref([]);
const loadingTeammates = ref(false);
const teammatesError = ref('');
const activeTooltipRow = ref(null);
const tooltipVisible = ref(false);
const tooltipPosition = ref({ x: 0, y: 0 });

const TOOLTIP_OFFSET = 16;
const TOOLTIP_WIDTH = 320;
const TOOLTIP_HEIGHT = 300;

const normalizedLeague = computed(() => normalizeBasketballLeague(props.league));
const isNba = computed(() => normalizedLeague.value === 'nba');
const normalizedPlayerId = computed(() => normalizeId(props.playerId));
const normalizedTeamId = computed(() => normalizeId(props.teamId));
const normalizedOpponentId = computed(() => normalizeId(props.opponentId));
const against = computed(() => (isNba.value && againstOpponent.value ? normalizedOpponentId.value : null));
const without = computed(() => (isNba.value ? selectedTeammateIds.value.join(',') : ''));
const teammates = computed(() =>
  roster.value.filter((player) => normalizeId(player.id) !== normalizedPlayerId.value)
);

const playerSubtitle = computed(() => {
  const tokens = [];
  const team = formatCode(props.teamCode);
  const opponent = formatCode(props.opponentCode);
  if (team && opponent) {
    tokens.push(`${team} vs ${opponent}`);
  } else if (team) {
    tokens.push(team);
  } else if (opponent) {
    tokens.push(`vs ${opponent}`);
  }
  if (props.playerPosition) {
    tokens.push(props.playerPosition.toUpperCase());
  }
  return tokens.join(' • ');
});

const currentMarkets = computed(() => {
  const snapshot = {};
  STAT_TYPES.forEach((key) => {
    const rawValue = props.market?.[key];
    const numeric = parseNumeric(
      typeof rawValue === 'object' && rawValue !== null ? rawValue.value ?? rawValue.line : rawValue
    );
    if (numeric !== null) {
      snapshot[key] = numeric;
    }
  });
  return snapshot;
});

const defenseTitle = computed(() => {
  const code = (props.opponentCode ?? '').toString().trim().toUpperCase();
  return code ? `${code} Defensive Ranks` : 'Defensive Ranks';
});

const defenseStats = computed(() =>
  toArray(props.opponentDefense)
    .map((entry, index) => ({
      key: entry.label ?? `def-${index}`,
      label: (entry.label ?? 'STAT').toUpperCase(),
      value: formatNumericDisplay(parseNumeric(entry.value)),
      rank: entry.rank ?? null,
    }))
    .filter((entry) => entry.value !== '-')
);

const marketColumns = computed(() =>
  STAT_TYPES.map((key) => ({
    key,
    label: STAT_LABELS[key] ?? key.toUpperCase(),
  }))
);

const marketRow = computed(() => {
  const row = {};
  STAT_TYPES.forEach((key) => {
    const rawValue = props.market?.[key];
    const valueToUse =
      typeof rawValue === 'object' && rawValue !== null ? rawValue.value ?? rawValue.line : rawValue;
    row[key] = formatNumericDisplay(parseNumeric(valueToUse));
  });
  return row;
});

const sectionTitle = computed(() => 'Last 16 games');

const resolvedStats = computed(() => {
  if (against.value || without.value || playerStats.value.length) return playerStats.value;
  return toArray(props.initialStats);
});

const performanceRows = computed(() =>
  resolvedStats.value
    .map((entry) => transformStatEntry(entry, currentMarkets.value))
    .filter(Boolean)
    .sort((a, b) => {
      if (a.timestamp && b.timestamp) return b.timestamp - a.timestamp;
      if (a.timestamp) return -1;
      if (b.timestamp) return 1;
      return 0;
    })
);

const tooltipStyle = computed(() => ({
  top: `${tooltipPosition.value.y}px`,
  left: `${tooltipPosition.value.x}px`,
}));

watch(teammateFilter, (filter, _, onCleanup) => {
  if (!filter) return;

  const { ownerDocument } = filter;
  function closeOnOutsideClick(event) {
    if (filter.open && !filter.contains(event.target)) filter.open = false;
  }

  ownerDocument.addEventListener('click', closeOnOutsideClick, true);
  onCleanup(() => ownerDocument.removeEventListener('click', closeOnOutsideClick, true));
});

watch(
  [() => props.visible, normalizedLeague, normalizedPlayerId, normalizedTeamId, normalizedOpponentId],
  () => {
    againstOpponent.value = false;
    selectedTeammateIds.value = [];
  }
);

watch(
  [() => props.visible, normalizedLeague, normalizedPlayerId, against, without],
  ([visible, league, playerId, opponentId, teammateIds], _, onCleanup) => {
    resetTooltipState();
    playerStats.value = [];
    error.value = '';
    loading.value = Boolean(visible && playerId);
    if (!loading.value) return;

    const params = {};
    if (opponentId) params.against = opponentId;
    if (teammateIds) params.without = teammateIds;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    void loadPlayerStats(league, playerId, params, controller.signal);
  },
  { immediate: true }
);

watch(
  [() => props.visible, isNba, normalizedTeamId],
  ([visible, canFilter, teamId], _, onCleanup) => {
    roster.value = [];
    teammatesError.value = '';
    loadingTeammates.value = Boolean(visible && canFilter && teamId);
    if (!loadingTeammates.value) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    void loadTeammates(teamId, controller.signal);
  },
  { immediate: true }
);

watch(
  () => performanceRows.value,
  () => {
    if (
      activeTooltipRow.value &&
      !performanceRows.value.some((row) => row.id === activeTooltipRow.value.id)
    ) {
      resetTooltipState();
    }
  }
);

async function loadPlayerStats(league, playerId, params, signal) {
  try {
    const { data } = await axios.get(buildLeaguePlayerStatsUrl(league, playerId), { params, signal });
    if (!signal.aborted) playerStats.value = toArray(data?.stats ?? data);
  } catch (err) {
    if (signal.aborted) return;
    console.warn(`Unable to load ${league.toUpperCase()} player stats`, playerId, err);
    error.value = 'No se pudieron cargar las estadísticas del jugador.';
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

async function loadTeammates(teamId, signal) {
  try {
    const { data } = await axios.get(buildNbaApiUrl(`teams/${encodeURIComponent(teamId)}`), { signal });
    if (!signal.aborted) roster.value = toArray(data?.data?.players ?? data?.players);
  } catch (err) {
    if (signal.aborted) return;
    console.warn('Unable to load NBA teammates', teamId, err);
    teammatesError.value = 'No se pudieron cargar los compañeros.';
  } finally {
    if (!signal.aborted) loadingTeammates.value = false;
  }
}

function transformStatEntry(entry, markets) {
  if (!entry) return null;
  const game = entry.game ?? {};
  const isAway = entry.is_away === 1 || entry.is_away === true;

  const opponentTeam = isAway ? game.home_team ?? {} : game.away_team ?? {};
  const opponentCode = formatCode(opponentTeam.short_name ?? opponentTeam.code ?? opponentTeam.name);
  const opponentLabel = opponentCode ? (isAway ? `@${opponentCode}` : opponentCode) : '-';

  const playerTeam = isAway ? game.away_team ?? {} : game.home_team ?? {};
  const playerTeamCode = formatCode(playerTeam.short_name ?? playerTeam.code ?? playerTeam.name);
  const teamTotals = findTeamTotals(game, entry.team_id, true);
  const opponentTotals = findTeamTotals(game, entry.team_id, false);
  const timestamp = readTimestamp(game.start_at ?? entry.updated_at ?? entry.created_at);
  const date = formatShortDate(game.start_at ?? entry.updated_at ?? entry.created_at);
  const minutes = formatMinutes(entry.mins ?? entry.minutes);
  const isStarter = parseBoolean(entry.is_starter);

  const points = parseNumeric(entry.points);
  const rebounds = parseNumeric(entry.rebounds);
  const assists = parseNumeric(entry.assists);
  const threesMade = parseNumeric(entry.three_pointers_made);
  const pra = safeSum(points, rebounds, assists);
  const fouls = parseNumeric(entry.fouls);

  const metrics = {
    points: buildMetric(points, markets.points),
    rebounds: buildMetric(rebounds, markets.rebounds),
    assists: buildMetric(assists, markets.assists),
    pt3: buildMetric(threesMade, markets.pt3),
    pra: buildMetric(pra, markets.pra),
  };

  const fieldGoals = formatAttemptLine(entry.field_goals_made, entry.field_goals_attempted);
  const threePointers = formatAttemptLine(entry.three_pointers_made, entry.three_pointers_attempted);
  const freeThrows = formatAttemptLine(entry.free_throws_made, entry.free_throws_attempted);
  if (threePointers !== '-') {
    metrics.pt3.display = threePointers;
  }

  const teamComparison = buildTeamComparison(
    playerTeamCode || 'TEAM',
    opponentCode || '-',
    teamTotals,
    opponentTotals
  );

  const injuries = buildInjuryReport(
    game,
    entry.team_id,
    playerTeamCode || 'TEAM',
    opponentCode || '-'
  );

  return {
    id: entry.id ?? entry.game_id ?? `${opponentLabel}-${timestamp ?? Math.random()}`,
    versus: opponentLabel,
    date,
    minutes,
    starterMarker: isStarter ? '*' : '',
    metrics,
    fieldGoals,
    freeThrows,
    foulsRaw: fouls,
    fouls: formatNumericDisplay(fouls),
    timestamp,
    teamComparison,
    injuries,
  };
}

function handleGameRowClick(row, event) {
  if (!row?.teamComparison) {
    resetTooltipState();
    return;
  }
  const alreadyOpen = tooltipVisible.value && activeTooltipRow.value?.id === row.id;
  if (alreadyOpen) {
    resetTooltipState();
    return;
  }
  activeTooltipRow.value = row;
  tooltipVisible.value = true;
  updateTooltipPosition(event);
}

function updateTooltipPosition(event) {
  if (!event) return;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 768;
  let left = (event.clientX ?? 0) + TOOLTIP_OFFSET;
  let top = (event.clientY ?? 0) + TOOLTIP_OFFSET;
  if (left + TOOLTIP_WIDTH > viewportWidth) {
    left = viewportWidth - TOOLTIP_WIDTH - TOOLTIP_OFFSET;
  }
  if (top + TOOLTIP_HEIGHT > viewportHeight) {
    top = viewportHeight - TOOLTIP_HEIGHT - TOOLTIP_OFFSET;
  }
  tooltipPosition.value = {
    x: Math.max(TOOLTIP_OFFSET, left),
    y: Math.max(TOOLTIP_OFFSET, top),
  };
}

function resetTooltipState() {
  tooltipVisible.value = false;
  activeTooltipRow.value = null;
}

function buildMetric(value, market) {
  if (value === null || value === undefined) {
    return { value: null, market, display: '-' };
  }
  return {
    value,
    market: market ?? null,
    display: formatNumericDisplay(value),
  };
}

function resolveMetricClass(_statKey, metric) {
  if (!metric || metric.value === null || metric.value === undefined) return 'stat-neutral-text';
  if (metric.market === null || metric.market === undefined) return 'stat-neutral-text';
  if (metric.value > metric.market) return 'stat-hit-text';
  if (metric.value < metric.market) return 'stat-miss-text';
  return 'stat-push-text';
}

function resolveFoulsClass(foulsValue) {
  if (foulsValue !== null && foulsValue !== undefined && foulsValue > 3) return 'stat-miss-text';
  return 'stat-neutral-text';
}

function formatNumericDisplay(value) {
  if (value === null || value === undefined) return '-';
  if (!Number.isFinite(value)) return String(value);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function findTeamTotals(game, playerTeamId, sameTeam) {
  const totals = Array.isArray(game.stats) ? game.stats : [];
  const normalizedPlayerTeam = normalizeId(playerTeamId);
  const entry = totals.find((teamStat) => {
    const normalizedTeamId = normalizeId(teamStat?.team_id);
    if (normalizedPlayerTeam === null) {
      return sameTeam ? normalizedTeamId === null : normalizedTeamId !== null;
    }
    return sameTeam ? normalizedTeamId === normalizedPlayerTeam : normalizedTeamId !== normalizedPlayerTeam;
  });
  return {
    points: parseNumeric(entry?.points),
    rebounds: parseNumeric(entry?.rebounds),
    assists: parseNumeric(entry?.assists),
    turnovers: parseNumeric(entry?.turnovers),
    fieldGoals: formatAttemptLine(entry?.field_goals_made, entry?.field_goals_attempted),
    threePointers: formatAttemptLine(entry?.three_pointers_made, entry?.three_pointers_attempted),
    freeThrows: formatAttemptLine(entry?.free_throws_made, entry?.free_throws_attempted),
  };
}

function formatMinutes(value) {
  if (!value) return '-';
  if (typeof value === 'number') {
    const minutes = Math.floor(value);
    const seconds = Math.round((value - minutes) * 60);
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }
  return String(value);
}

function formatAttemptLine(made, attempted) {
  const madeValue = parseNumeric(made);
  const attemptedValue = parseNumeric(attempted);
  if (madeValue === null || attemptedValue === null) return '-';
  return `${formatNumericDisplay(madeValue)}-${formatNumericDisplay(attemptedValue)}`;
}

function buildTeamComparison(teamLabel, opponentLabel, teamTotals, opponentTotals) {
  const metricMap = [
    { key: 'points', label: 'PTS' },
    { key: 'rebounds', label: 'REB' },
    { key: 'assists', label: 'AST' },
    { key: 'turnovers', label: 'TOV' },
    { key: 'fieldGoals', label: 'FG' },
    { key: 'threePointers', label: '3P' },
    { key: 'freeThrows', label: 'FT' },
  ];

  const rows = metricMap.map(({ key, label }) => ({
    label,
    team: formatComparisonValue(teamTotals, key),
    opponent: formatComparisonValue(opponentTotals, key),
  }));

  return {
    teamLabel,
    opponentLabel,
    rows,
  };
}

function formatComparisonValue(source, key) {
  if (!source) return '-';
  const rawValue = source[key];
  if (rawValue === null || rawValue === undefined) return '-';
  if (typeof rawValue === 'number') return formatNumericDisplay(rawValue);
  return String(rawValue);
}

function buildInjuryReport(game, playerTeamId, playerTeamLabel, opponentLabel) {
  const injuries = Array.isArray(game?.injuries) ? game.injuries : [];
  const normalizedPlayerTeam = normalizeId(playerTeamId);
  const teamPlayers = [];
  const opponentPlayers = [];

  injuries.forEach((injury) => {
    const formatted = formatInjuryLabel(injury);
    const normalizedTeamId = normalizeId(injury?.team_id);
    if (normalizedTeamId === normalizedPlayerTeam) {
      teamPlayers.push(formatted);
    } else {
      opponentPlayers.push(formatted);
    }
  });

  return {
    team: {
      label: formatInjuryColumnLabel(playerTeamLabel, true),
      players: teamPlayers,
    },
    opponent: {
      label: formatInjuryColumnLabel(opponentLabel, false),
      players: opponentPlayers,
    },
  };
}

function formatInjuryLabel(injury) {
  if (!injury) return 'Jugador sin datos';
  const resolvedName = resolveInjuryPlayerName(injury);
  if (resolvedName) return resolvedName;
  const fallbackId =
    injury.player_id ??
    injury.player?.player_id ??
    injury.player?.id ??
    injury.id ??
    injury.player_info?.id;
  if (fallbackId !== null && fallbackId !== undefined) {
    return `Jugador ${fallbackId}`;
  }
  return 'Jugador sin datos';
}

function formatInjuryColumnLabel(label, isPlayerTeam) {
  const base = label && label !== '-' ? label : isPlayerTeam ? 'Equipo' : 'Rival';
  return `Lesionados ${base}`;
}

function resolveInjuryPlayerName(injury) {
  const nestedPlayer = injury.player ?? injury.player_info ?? null;
  const candidates = [
    formatFullName(injury.first_name, injury.last_name),
    injury.player_name,
    injury.name,
    formatFullName(injury.player_first_name, injury.player_last_name),
  ];
  if (nestedPlayer) {
    candidates.push(formatFullName(nestedPlayer.first_name, nestedPlayer.last_name));
    candidates.push(nestedPlayer.full_name);
    candidates.push(nestedPlayer.name);
  }
  return candidates
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .find((value) => value.length) || '';
}

function formatFullName(first, last) {
  const firstName = typeof first === 'string' ? first.trim() : '';
  const lastName = typeof last === 'string' ? last.trim() : '';
  if (firstName && lastName) return `${firstName} ${lastName}`;
  return firstName || lastName || '';
}

function safeSum(...values) {
  let total = 0;
  let hasValue = false;
  values.forEach((value) => {
    const numeric = parseNumeric(value);
    if (numeric !== null) {
      total += numeric;
      hasValue = true;
    }
  });
  return hasValue ? total : null;
}

function close() {
  resetTooltipState();
  emit('close');
}

function normalizeId(value) {
  if (value === null || value === undefined || value === '') return null;
  return String(value);
}

function toArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  return [];
}

function parseNumeric(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function parseBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['1', 'true', 'yes', 'y', 'si', 'sí'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'n'].includes(normalized)) return false;
  }
  return false;
}

function formatShortDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
  });
}

function readTimestamp(value) {
  if (!value) return null;
  const date = new Date(value);
  const timestamp = date.getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

function formatCode(value) {
  if (!value) return '';
  return String(value).toUpperCase();
}
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.8);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 70;
}

.modal-content {
  background: #0a0e1a;
  color: #e2e8f0;
  padding: 24px;
  border-radius: 12px;
  max-height: 85vh;
  overflow-y: auto;
  width: 900px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.8);
}

.player-modal-header {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.player-modal-header::before {
  content: '';
  width: 24px;
  height: 24px;
}

.player-modal-heading {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}

.player-modal-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.player-modal-subtitle {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
}

.modal-close-button {
  position: absolute;
  right: 0;
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 24px;
  cursor: pointer;
}

.player-modal-body {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.modal-summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.modal-summary-card {
  flex: 1 1 0;
  min-width: 320px;
  background: rgba(15, 23, 42, 0.5);
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 12px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-x: auto;
}

.modal-summary-title {
  margin: 0 0 8px;
  font-size: 14px;
  text-transform: uppercase;
  color: #38bdf8;
  text-align: center;
  font-weight: bold;
}

.modal-summary-table-wrapper {
  overflow-x: auto;
}

.modal-summary-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.modal-summary-table thead {
  background: rgba(30, 41, 59, 0.8);
}

.modal-summary-table th,
.modal-summary-table td {
  border: 1px solid rgba(71, 85, 105, 0.4);
  padding: 6px;
  text-align: center;
}

.modal-summary-table th {
  text-transform: uppercase;
  color: #cbd5f5;
}

.modal-summary-table td {
  font-weight: 600;
  color: #f8fafc;
}

.market-table-wrapper {
  display: flex;
  justify-content: center;
}

.market-table {
  width: 100%;
  border-collapse: collapse;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(56, 189, 248, 0.12);
  border-radius: 12px;
  table-layout: fixed;
}

.market-table thead {
  text-transform: uppercase;
  background: #111b31;
}

.market-table th,
.market-table td {
  padding: 10px 12px;
  font-size: 12px;
  color: #cbd5f5;
  text-align: center;
  letter-spacing: 0.04em;
  border: none;
}

.market-value {
  font-weight: 700;
  color: #facc15;
  font-size: 14px;
}

.rank-table td {
  color: #f8fafc;
}

.rank-value {
  font-weight: 600;
  color: #facc15;
}

.rank-meta {
  margin-left: 4px;
  font-size: 11px;
  color: #38bdf8;
}

.modal-placeholder {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  font-style: italic;
}

.modal-section-title {
  margin: 0;
  font-size: 14px;
  text-transform: uppercase;
  color: #38bdf8;
  text-align: center;
  font-weight: bold;
}

.stats-filter-controls {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 180px);
  justify-content: center;
  gap: 8px;
}

.stats-filter-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 1px solid #475569;
  border-radius: 8px;
  background: #111b31;
  color: #e2e8f0;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  cursor: pointer;
}

.stats-filter-button:hover,
.stats-filter-button[aria-pressed='true'],
.stats-filter-button.is-active {
  border-color: #38bdf8;
  color: #7dd3fc;
}

.teammate-filter {
  position: relative;
}

.teammate-filter summary::-webkit-details-marker {
  display: none;
}

.teammate-filter summary::after {
  content: '';
  width: 5px;
  height: 5px;
  border: solid currentColor;
  border-width: 0 1px 1px 0;
  transform: translateY(-1px) rotate(45deg);
}

.teammate-filter[open] summary::after {
  transform: translateY(1px) rotate(225deg);
}

.teammate-filter-options {
  position: absolute;
  z-index: 1;
  top: calc(100% + 6px);
  right: 0;
  box-sizing: border-box;
  width: 220px;
  max-width: 75vw;
  max-height: min(220px, 35vh);
  overflow-y: auto;
  padding: 6px 10px;
  border: 1px solid #475569;
  border-radius: 8px;
  background: #111b31;
  box-shadow: 0 8px 20px rgba(2, 6, 23, 0.55);
}

.teammate-filter-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 0;
  font-size: 13px;
  cursor: pointer;
}

.teammate-filter-option input {
  margin: 0;
  accent-color: #38bdf8;
}

.modal-stats-table-wrapper {
  --game-cell-line-height: 18px;
  --game-cell-padding-block: 10px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  padding-top: 12px;
}

.nba-player-modal .games-table-wrapper {
  /* Header and 16 game rows, including the collapsed table borders. */
  min-height: calc(17 * (var(--game-cell-line-height) + 2 * var(--game-cell-padding-block)) + 16px);
}

.modal-stats-table,
.games-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.games-table {
  min-width: 720px;
  line-height: var(--game-cell-line-height);
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(56, 189, 248, 0.12);
  border-radius: 12px;
  table-layout: fixed;
  overflow: hidden;
}

.modal-stats-table thead,
.games-table thead {
  background: #111b31;
}

.modal-stats-table th,
.modal-stats-table td,
.games-table th,
.games-table td {
  padding: var(--game-cell-padding-block) 12px;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border: none;
  color: #cbd5f5;
}

.games-table tbody tr {
  border-top: 1px solid rgba(56, 189, 248, 0.12);
}

.games-table tbody tr:first-child {
  border-top: none;
}

.games-table tbody tr:hover {
  background: rgba(59, 130, 246, 0.08);
}

.game-row {
  cursor: pointer;
  transition: background 0.2s ease;
}

.value-cell {
  font-weight: 600;
}

.value-cell.stat-hit-text {
  color: #22c55e;
}

.value-cell.stat-miss-text {
  color: #ef4444;
}

.value-cell.stat-push-text {
  color: #facc15;
}

.value-cell.stat-neutral-text {
  color: #cbd5f5;
}

.modal-state {
  padding: 16px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
}

.modal-state.error {
  color: #ef4444;
}

.team-comparison-tooltip {
  position: fixed;
  z-index: 90;
  min-width: 240px;
  background: rgba(8, 12, 25, 0.98);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 12px;
  padding: 12px;
  box-shadow: 0 15px 35px rgba(2, 6, 23, 0.8);
  pointer-events: none;
  backdrop-filter: blur(8px);
}

.team-comparison-tooltip__close {
  position: absolute;
  top: 4px;
  right: 6px;
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 16px;
  cursor: pointer;
}

.team-comparison-tooltip__title {
  margin: 0 0 8px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  text-align: center;
  color: #38bdf8;
  font-weight: 600;
}

.team-comparison-tooltip__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.team-comparison-tooltip__table thead th {
  text-align: center;
  padding: 4px 6px;
  color: #94a3b8;
  font-weight: 600;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
}

.team-comparison-tooltip__table tbody th,
.team-comparison-tooltip__table tbody td {
  padding: 4px 6px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.12);
}

.team-comparison-tooltip__table tbody th {
  text-align: left;
  color: #94a3b8;
  font-weight: 600;
  width: 30%;
}

.team-comparison-tooltip__table tbody td {
  text-align: center;
  color: #f8fafc;
  font-weight: 700;
  width: 35%;
}

.team-comparison-tooltip__table tbody tr:last-child th,
.team-comparison-tooltip__table tbody tr:last-child td {
  border-bottom: none;
}

.team-comparison-tooltip__injuries {
  display: flex;
  gap: 12px;
  margin-top: 12px;
}

.injury-column {
  flex: 1;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(56, 189, 248, 0.18);
  border-radius: 8px;
  padding: 8px;
}

.injury-column-title {
  margin: 0 0 6px;
  font-size: 11px;
  text-transform: uppercase;
  color: #38bdf8;
  text-align: center;
  letter-spacing: 0.06em;
}

.injury-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.injury-item {
  font-size: 12px;
  color: #f8fafc;
  text-align: center;
}

.injury-item--empty {
  color: #94a3b8;
  font-style: italic;
}

@media (max-width: 1024px) {
  .modal-content {
    width: 95vw;
  }

  .modal-summary-row {
    flex-direction: column;
  }
}
</style>
