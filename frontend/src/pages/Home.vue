<template>
  <AppLayout>
    <div :class="ui.PAGE">
      <!-- Hero: a light forest-tinted gradient (the app's own brand green,
      not a new colour) radiating from the centre, avatar on the left, the
      date pill + greeting centred, Language menu on the right. -->
      <section class="relative z-10 flex items-center gap-4 rounded-2xl bg-[radial-gradient(ellipse_at_center,theme(colors.forest.100),theme(colors.white)_75%)] px-5 py-5 shadow-sm dark:bg-[radial-gradient(ellipse_at_center,theme(colors.forest.900),theme(colors.gray.900)_75%)] sm:px-8 sm:py-6">
        <span class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-forest-700 text-base font-bold text-white dark:bg-forest-600">
          {{ initials }}
        </span>
        <div class="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-forest-800 shadow-sm ring-1 ring-forest-200/70 dark:bg-gray-800 dark:text-forest-200 dark:ring-forest-800">
            <LucideIcon name="calendar" class="h-3.5 w-3.5" />
            {{ todayLabel }}
          </span>
          <h1 class="text-xl font-semibold text-navy-900 dark:text-gray-100 sm:text-2xl">{{ greeting }}</h1>
        </div>
        <!-- Language menu right where the app opens, one tap away. -->
        <LanguageMenu
          align="right"
          class="flex-shrink-0"
          menu-class="[&>button]:!h-9 [&>button]:!rounded-full [&>button]:!bg-white [&>button]:!text-forest-800 [&>button]:!shadow-sm [&>button]:!ring-1 [&>button]:!ring-forest-200/70 [&>button:hover]:!bg-forest-50 dark:[&>button]:!bg-gray-800 dark:[&>button]:!text-forest-200 dark:[&>button]:!ring-forest-800"
        />
      </section>

      <!-- Forms -->
      <div v-if="modulesResource.loading && !modulesResource.data" :class="ui.STAT_GRID">
        <div v-for="i in 8" :key="i" :class="ui.STAT_CARD">
          <Skeleton width="70%" height="0.875rem" />
          <Skeleton width="3rem" height="2rem" />
          <Skeleton width="5.5rem" height="0.875rem" />
        </div>
      </div>
      <ErrorMessage v-else-if="modulesResource.error" :message="modulesResource.error" />
      <div v-else-if="!modules.length" :class="ui.EMPTY_STATE">
        <LucideIcon name="inbox" class="h-8 w-8 text-gray-300 dark:text-gray-600" />
        {{ t('No modules are configured for your account yet. Ask a coordinator to enable modules in App Module Setting.') }}
      </div>
      <template v-else>
        <section v-for="mod in modules" :key="mod.label" class="space-y-6">
          <!-- The module heading ("CHW 13") only shows when there are no
          named sub-sections to carry that job instead - a module split into
          Household/MCH/Palliative Care doesn't need its own "CHW" line on
          top of those; a module with no sections (e.g. the dedicated
          Palliative Care module) still needs one so its cards aren't
          unlabeled. Same accent-bar treatment as a named sub-section, so
          both read as one consistent heading style. -->
          <div v-if="!mod.groups.some((g) => g.section)" class="flex items-center gap-2.5">
            <h2 class="text-xl font-semibold text-navy-900 dark:text-gray-100">{{ t(mod.label) }}</h2>
            <span class="text-sm font-medium tabular-nums text-gray-400 dark:text-gray-500">{{ mod.doctypes.length }}</span>
          </div>
          <!-- Each module's own cards, optionally split into named
          sub-sections (Household / MCH / Palliative Care, ...) via each
          item's "Section" field in App Module Setting - a module with no
          Section set on any item (e.g. the dedicated Palliative Care
          module) renders as one flat group, exactly as before. -->
          <div v-for="group in mod.groups" :key="group.section || '__ungrouped'" class="space-y-3">
            <div v-if="group.section" class="flex items-center gap-2.5">
              <h3 class="text-xl font-semibold text-navy-900 dark:text-gray-100">{{ t(group.section) }}</h3>
              <span class="text-sm font-medium tabular-nums text-gray-400 dark:text-gray-500">{{ group.items.length }}</span>
            </div>
            <div :class="[ui.statGridFor(group.items.length), '!gap-3']">
              <!-- A quiet surface, not a bordered box: a barely-there 1px
              ring + soft shadow at rest (the "squint test" - you shouldn't
              notice the edge until you look for it), with the brand green
              only appearing as emphasis on hover/focus - not printed on
              every card at once. The doctype's own icon (already set per
              item in App Module Setting, just unused on this page before)
              gives each card a visual anchor instead of a wall of identical
              white boxes; the record count is promoted to the clear focal
              point (big, bold, tabular) with the label demoted beneath it. -->
              <div
                v-for="item in group.items"
                :key="item.route"
                class="group relative flex flex-col gap-2.5 rounded-xl border border-white/60 bg-gradient-to-br from-forest-50 to-navy-50 p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-150 hover:-translate-y-0.5 hover:from-forest-100 hover:to-navy-100 hover:shadow-[0_6px_14px_rgba(16,24,40,0.1)] focus-within:-translate-y-0.5 focus-within:from-forest-100 focus-within:to-navy-100 focus-within:shadow-[0_6px_14px_rgba(16,24,40,0.1)] focus-within:ring-2 focus-within:ring-forest-400/40 dark:border-white/5 dark:from-forest-900/30 dark:to-navy-900/30 dark:hover:from-forest-900/50 dark:hover:to-navy-900/50"
              >
                <div class="flex items-start justify-between gap-2">
                  <span class="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-forest-100 text-forest-700 dark:bg-forest-900/60 dark:text-forest-300">
                    <LucideIcon :name="item.icon || 'file-text'" class="h-4 w-4" />
                  </span>
                  <Skeleton v-if="countsLoading" width="2.25rem" height="1.5rem" />
                  <span v-else class="text-xl font-bold leading-none tabular-nums text-navy-900 dark:text-gray-100 sm:text-2xl">
                    <template v-if="countFor(item) != null">{{ countFor(item) }}</template>
                    <span v-else class="text-gray-300 dark:text-gray-600">—</span>
                  </span>
                </div>
                <router-link
                  :to="{ name: 'DoctypeList', params: { doctypeRoute: item.route } }"
                  :title="t(item.displayLabel)"
                  class="line-clamp-2 text-sm font-medium leading-snug text-gray-700 after:absolute after:inset-0 after:rounded-xl focus:outline-none dark:text-gray-300"
                >
                  {{ t(item.displayLabel) }}
                </router-link>
                <span class="mt-auto flex w-full items-center justify-between gap-2 pt-1">
                  <span class="inline-flex items-center gap-1 text-xs font-semibold text-forest-700 dark:text-forest-300">
                    <span class="hidden min-[400px]:inline">{{ t('View records') }}</span>
                    <span class="min-[400px]:hidden">{{ t('View') }}</span>
                    <LucideIcon name="arrow-right" class="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </span>
                  <router-link
                    :to="{ name: 'DoctypeNew', params: { doctypeRoute: item.route } }"
                    :title="t('New {0}', [t(item.displayLabel)])"
                    :aria-label="t('New {0}', [t(item.displayLabel)])"
                    class="relative z-10 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-forest-700 transition hover:bg-forest-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-400 dark:text-forest-300 dark:hover:bg-forest-900/40"
                  >
                    <LucideIcon name="plus" class="h-3.5 w-3.5" />
                  </router-link>
                </span>
              </div>
            </div>
          </div>
        </section>
      </template>
    </div>
  </AppLayout>
</template>

<script setup>
import { computed } from 'vue'
import { ErrorMessage, useCall } from 'frappe-ui'
import AppLayout from '@/layouts/AppLayout.vue'
import Skeleton from '@/components/Skeleton.vue'
import LucideIcon from '@/components/LucideIcon.vue'
import LanguageMenu from '@/components/LanguageMenu.vue'
import { modulesResource } from '@/data/modules'
import { setPageTitle } from '@/data/pageTitle'
import { session } from '@/data/session'
import * as ui from '@/data/ui'
import { t, dateLocale } from '@/data/i18n'

setPageTitle('Home')

// Buckets a module's items by their own "section" (Household / MCH /
// Palliative Care, ...), in the order each section name is first seen - a
// module where nothing sets Section (e.g. the dedicated Palliative Care
// module) collapses to one '' group, which the template renders with no
// sub-heading, same flat grid as before this existed.
function groupBySection(items) {
  const order = []
  const bySection = new Map()
  for (const item of items) {
    const key = item.section || ''
    if (!bySection.has(key)) {
      bySection.set(key, [])
      order.push(key)
    }
    bySection.get(key).push(item)
  }
  return order.map((section) => ({ section, items: bySection.get(section) }))
}

const modules = computed(() =>
  (modulesResource.data || [])
    .filter((mod) => mod.doctypes?.length)
    .map((mod) => {
      const doctypes = mod.doctypes.map((item) => ({
        ...item,
        displayLabel: item.label || item.doctype_name,
      }))
      return { ...mod, doctypes, groups: groupBySection(doctypes) }
    }),
)

const countsResource = useCall({
  url: '/api/v2/method/chw.api.get_module_record_counts',
  method: 'GET',
  cacheKey: 'chw-home-record-counts',
})

const countsLoading = computed(() => countsResource.loading && !countsResource.data)

function countFor(item) {
  const value = countsResource.data?.[item.doctype_name]
  return typeof value === 'number' ? value : null
}

// computed, so the date's language follows the Language menu.
const todayLabel = computed(() =>
  new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
)

const initials = computed(() => (session.full_name || session.user || '?').trim().charAt(0).toUpperCase())

const greeting = computed(() => {
  const hour = new Date().getHours()
  // Whole sentence as one key ("Good morning, {0}") so languages can put
  // the name where their grammar wants it.
  // Written out in full (not built from pieces) so the auto-translate's
  // text collector finds each one.
  const firstName = (session.full_name || '').split(' ')[0] || session.user || ''
  if (hour < 12) return t('Good morning, {0}', [firstName])
  if (hour < 17) return t('Good afternoon, {0}', [firstName])
  return t('Good evening, {0}', [firstName])
})
</script>
