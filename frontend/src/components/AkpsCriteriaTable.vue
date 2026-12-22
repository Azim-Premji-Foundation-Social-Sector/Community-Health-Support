<template>
  <div>
    <label class="mb-1.5 block text-xs text-ink-gray-5">
      {{ t(field.label) }}<span v-if="field.reqd" class="text-red-500"> *</span>
    </label>
    <div class="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
      <table class="w-full text-sm">
        <thead>
          <tr class="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
            <th class="w-10 px-3 py-2"></th>
            <th class="px-3 py-2">{{ t('AKPS Assessment Criteria') }}</th>
            <th class="w-16 px-3 py-2 text-right">{{ t('Score') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in ROWS"
            :key="row.value"
            class="cursor-pointer border-t border-gray-100 dark:border-gray-800"
            :class="row.value === modelValue ? 'bg-forest-50 dark:bg-forest-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-800/60'"
            @click="pick(row.value)"
          >
            <td class="px-3 py-2.5">
              <input
                type="radio"
                :name="`akps-${field.fieldname}`"
                :checked="row.value === modelValue"
                :disabled="readOnly"
                class="h-4 w-4 text-forest-600 focus:ring-forest-500"
                @click.stop="pick(row.value)"
              />
            </td>
            <td class="px-3 py-2.5 text-gray-700 dark:text-gray-200">{{ t(row.label) }}</td>
            <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-gray-900 dark:text-gray-100">{{ row.score }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { t } from '@/data/i18n'

// Options come from the field's own Select definition (first line blank,
// one "<score> - <criteria>" string per line) - reusing it, rather than a
// second hard-coded copy, so this table can never drift out of sync with
// what the doctype actually accepts.
const props = defineProps({
  field: { type: Object, required: true },
  modelValue: { type: String, default: '' },
  readOnly: Boolean,
})
const emit = defineEmits(['update:modelValue'])

const ROWS = (props.field.options || '')
  .split('\n')
  .filter(Boolean)
  .map((value) => ({
    value,
    score: value.split(' - ')[0],
    label: value.split(' - ').slice(1).join(' - '),
  }))

function pick(value) {
  if (props.readOnly) return
  emit('update:modelValue', value)
}
</script>
