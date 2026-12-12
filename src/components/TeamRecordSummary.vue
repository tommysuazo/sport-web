<script setup>
defineProps({
  columns: {
    type: Array,
    default: () => [],
  },
});
</script>

<template>
  <div v-if="columns.length" class="team-summary">
    <table class="team-summary-table">
      <thead>
        <tr>
          <th v-for="column in columns" :key="`summary-head-${column.key}`">
            {{ column.header }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td
            v-for="column in columns"
            :key="`summary-value-${column.key}`"
            :class="['team-record', `team-record--${column.state}`]"
          >
            {{ column.text }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.team-summary {
  width: 100%;
  overflow-x: auto;
}

.team-summary-table {
  width: 100%;
  min-width: 260px;
  border: 1px solid rgba(56, 189, 248, 0.12);
  border-radius: 10px;
  border-collapse: collapse;
  overflow: hidden;
  table-layout: fixed;
  background: rgba(15, 23, 42, 0.45);
}

.team-summary-table th,
.team-summary-table td {
  padding: 6px 10px;
  font-size: 12px;
  text-align: center;
}

.team-summary-table th {
  background: rgba(15, 23, 42, 0.55);
  color: #cbd5e1;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.team-record {
  font-weight: 700;
}

.team-record--positive {
  color: #22c55e;
}

.team-record--negative {
  color: #ef4444;
}

.team-record--neutral {
  color: #fff;
}
</style>
