<template>
  <!-- Oral, Breast and Cervical side by side: a summary card per screening on
  top (its total opens everyone), then one row per status. Every number opens
  the people behind it. -->
  <section class="space-y-3" :aria-label="t('Screening status')">
    <div class="grid grid-cols-3 gap-2 sm:gap-3" :class="STRIP_COLS[Math.min(matrix.cols.length, 4)]">
      <button
        v-for="(c, ci) in matrix.cols"
        :key="c.metric"
        type="button"
        class="sst-strip ov-card group flex flex-col gap-2 p-3 text-left sm:gap-3 sm:p-4"
        @click="$emit('open-total', c)"
      >
        <span class="flex items-center gap-2">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-[0_1px_2px_rgb(0_0_0/0.1)] dark:bg-gray-900" :style="{ color: color(c.tone) }" aria-hidden="true">
            <LucideIcon :name="SITE_ICONS[c.tone] || 'stethoscope'" class="h-[18px] w-[18px]" />
          </span>
        </span>
        <span class="text-2xl font-semibold leading-none tabular-nums text-navy-900 dark:text-gray-100 sm:text-3xl">{{ c.total }}</span>
        <span class="text-xs font-medium leading-tight text-gray-800 dark:text-gray-200 sm:text-sm">{{ t('{0} screening', [c.title]) }}</span>
      </button>
    </div>

    <div class="ov-card overflow-hidden">
      <table class="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr class="sst-head">
            <th scope="col" class="w-[34%] px-3 py-3 text-left text-sm font-semibold sm:w-[27%] sm:px-5">{{ t('Status') }}</th>
            <th v-for="c in matrix.cols" :key="c.metric" scope="col" class="px-1 py-3 text-center text-[13px] font-semibold sm:px-4 sm:text-sm">{{ c.title }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in matrix.rows" :key="row.label" class="sst-row border-t border-gray-100 dark:border-gray-800">
            <th scope="row" class="sst-label px-3 py-3 text-left text-sm font-semibold leading-snug text-gray-800 sm:px-5 sm:text-base dark:text-gray-100">{{ row.label }}</th>
            <td v-for="(cell, ci) in row.cells" :key="ci" class="p-0 text-center">
              <button
                v-if="cell && cell.value"
                type="button"
                class="sst-cell h-12 w-full text-lg font-semibold tabular-nums"
                :style="{ color: NUM_COLORS[row.tone] || '#1f2937' }"
                :title="t('View list')"
                @click="$emit('open', { col: matrix.cols[ci], row, cell })"
              ><span class="sst-num">{{ cell.value }}</span></button>
              <div v-else class="flex h-12 items-center justify-center text-lg tabular-nums text-gray-300 dark:text-gray-600">0</div>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="border-t-2 border-gray-200 dark:border-gray-700">
            <th scope="row" class="px-3 py-3 text-left text-sm font-semibold text-gray-800 dark:text-gray-100 sm:px-5 sm:text-base">{{ t('Total') }}</th>
            <td v-for="c in matrix.cols" :key="c.metric" class="py-3 text-center text-lg font-semibold tabular-nums text-navy-900 dark:text-gray-100">{{ c.total }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
</template>

<script setup>
import LucideIcon from '@/components/LucideIcon.vue'
import { t } from '@/data/i18n'

defineProps({
  // { cols: [{ metric, title, note, total, tone }], rows: [{ label, tone, cells: [{ value, key }] }] }
  matrix: { type: Object, required: true },
  color: { type: Function, required: true },
})
defineEmits(['open', 'open-total'])

// Readable text colours per status: green done, red pending, and so on.
const NUM_COLORS = { good: '#15803d', bad: '#b45309', mid: '#2563eb', wait: '#dc2626', none: '#6b7280', grey: '#6b7280' }
const share = (value, total) => (total && value ? Math.max((value / total) * 100, 3) : 0)
const SITE_ICONS = { oral: 'smile', breast: 'scan-heart', cervical: 'stethoscope' }
const STRIP_COLS = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' }
</script>

<style scoped>
.sst-strip {
  background: color-mix(in srgb, var(--ov-c) 5%, white);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ov-c) 15%, transparent);
}
:global(.dark) .sst-strip {
  background: color-mix(in srgb, var(--ov-c) 16%, rgb(17 24 39));
}
.sst-strip:focus-visible,
.sst-cell:focus-visible {
  outline: 2px solid #2f7a6a;
  outline-offset: 2px;
}
.sst-strip:active {
  transform: scale(0.98);
}
@media (hover: hover) and (pointer: fine) {
  .sst-row:hover {
    background: color-mix(in srgb, var(--ov-c) 4%, transparent);
  }
  .sst-strip:hover {
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--ov-c) 32%, transparent), 0 10px 22px -12px color-mix(in srgb, var(--ov-c) 55%, transparent);
  }
  .sst-cell:hover {
    background: color-mix(in srgb, var(--ov-c) 10%, transparent);
  }
  .sst-cell:hover .sst-num {
    border-bottom-style: solid;
    border-bottom-color: var(--ov-c);
  }
}
.sst-cell:active {
  background: rgb(0 0 0 / 0.06);
}
.sst-head {
  background: color-mix(in srgb, var(--ov-c) 82%, black);
  color: #fff;
}
.sst-num {
  border-bottom: 1.5px dotted color-mix(in srgb, var(--ov-c) 55%, transparent);
  padding: 0 2px 1px;
}
@media (prefers-reduced-motion: reduce) {
  .sst-strip:active { transform: none; }
}
</style>
