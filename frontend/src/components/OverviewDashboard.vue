<template>
  <!-- The Overview: households & families, then one section per programme
  switched on in App Setting (chw.overview.get_overview). Every number, bar,
  donut slice and legend row opens the people behind it
  (chw.overview.get_overview_records) - the count and the list come from
  the same rule on the server, so they always agree. -->
  <div class="space-y-8">
    <!-- Stays at the top while the page scrolls -->
    <div class="ov-sticky sticky -top-4 z-20 sm:-top-6 -mx-4 space-y-2 px-4 py-2 sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
      <!-- Phone: one slim bar instead of the whole filter card -->
      <div class="items-center gap-2" :class="stuck ? 'flex' : 'flex sm:hidden'">
        <button type="button" class="ov-press flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-white px-3 text-left text-sm text-gray-800 ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-200 dark:ring-gray-700" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
          <LucideIcon name="sliders-horizontal" class="h-4 w-4 flex-shrink-0 text-gray-500" />
          <span class="truncate">{{ filterText }}</span>
          <LucideIcon name="chevron-down" class="ml-auto h-4 w-4 flex-shrink-0 text-gray-400 transition-transform duration-200" :class="{ 'rotate-180': filtersOpen }" />
        </button>
        <button type="button" :disabled="loading" class="ov-press flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-navy-900 text-white disabled:opacity-60 dark:bg-gray-100 dark:text-gray-900" :aria-label="t('Refresh')" @click="load">
          <LucideIcon name="refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': loading }" />
        </button>
      </div>
    <div class="ov-card flex-wrap items-end gap-3 p-3 sm:p-4" :class="filtersOpen ? 'flex' : stuck ? 'hidden' : 'hidden sm:flex'">
      <div>
        <span :class="ui.FILTER_LABEL">{{ t('Date range') }}</span>
        <div class="inline-flex flex-wrap gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800" role="group" :aria-label="t('Date range')">
          <button
            v-for="opt in DATE_RANGES"
            :key="opt.value"
            type="button"
            :aria-pressed="filters.date_range === opt.value"
            :title="opt.value === 'week' ? t('Monday to Sunday of this week') : undefined"
            class="h-10 rounded-md px-3 text-sm transition sm:h-8"
            :class="filters.date_range === opt.value ? 'bg-navy-900 text-white dark:bg-gray-100 dark:text-gray-900' : 'text-gray-600 [@media(hover:hover)]:hover:bg-white dark:text-gray-300 dark:[@media(hover:hover)]:hover:bg-gray-700'"
            @click="pickRange(opt.value)"
          >
            {{ t(opt.label) }}
          </button>
        </div>
      </div>
      <template v-if="filters.date_range === 'custom'">
        <div class="w-56"><DateField v-model="filters.from_date" :label="t('From date')" /></div>
        <div class="w-56"><DateField v-model="filters.to_date" :label="t('To date')" /></div>
      </template>
      <div :class="ui.FILTER_FIELD">
        <span :class="ui.FILTER_LABEL">{{ t('Panchayat') }}</span>
        <FormControl type="select" class="[&_[data-slot=trigger]]:w-full" :options="panchayatOptions" v-model="filters.panchayat" />
      </div>
      <div :class="ui.FILTER_FIELD">
        <span :class="ui.FILTER_LABEL">{{ t('Village') }}</span>
        <FormControl type="select" class="[&_[data-slot=trigger]]:w-full" :options="villageOptions" v-model="filters.village" />
      </div>
      <div :class="ui.FILTER_FIELD">
        <span :class="ui.FILTER_LABEL">{{ t('Health Worker') }}</span>
        <FormControl type="select" class="[&_[data-slot=trigger]]:w-full" :options="healthWorkerOptions" v-model="filters.health_worker" />
      </div>
      <div>
        <span :class="ui.FILTER_LABEL">{{ t('Gender') }}</span>
        <div class="inline-flex gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800" role="group" :aria-label="t('Gender')">
          <button
            v-for="opt in GENDER_OPTIONS"
            :key="opt.value"
            type="button"
            :aria-pressed="filters.gender === opt.value"
            class="h-10 rounded-md px-3 text-sm transition sm:h-8"
            :class="filters.gender === opt.value ? 'bg-navy-900 text-white dark:bg-gray-100 dark:text-gray-900' : 'text-gray-600 [@media(hover:hover)]:hover:bg-white dark:text-gray-300 dark:[@media(hover:hover)]:hover:bg-gray-700'"
            @click="filters.gender = opt.value"
          >
            {{ t(opt.label) }}
          </button>
        </div>
      </div>
      <div class="flex w-full items-center justify-between gap-3 sm:ml-auto sm:w-auto sm:justify-end">
        <button v-if="hasFilters" type="button" :class="ui.BTN_SECONDARY" @click="clearFilters">
          <LucideIcon name="x" class="h-4 w-4" />
          {{ t('Clear filters') }}
        </button>
        <span v-if="updatedAt" class="text-xs text-gray-600 dark:text-gray-400">{{ t('Updated {0}', [updatedAt]) }}</span>
        <button type="button" :disabled="loading" :class="ui.BTN_PRIMARY" @click="load">
          <LucideIcon name="refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': loading }" />
          {{ t('Refresh') }}
        </button>
      </div>
    </div>
      <nav v-if="!error && sections.length > 1" class="ov-chips -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 sm:flex-wrap sm:overflow-visible" :aria-label="t('Jump to')">
        <span class="hidden text-xs text-gray-600 dark:text-gray-400 sm:inline">{{ t('Jump to') }}:</span>
        <button
          v-for="sec in sections"
          :key="sec.key"
          type="button"
          class="inline-flex h-10 flex-shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-gray-800 ring-1 transition-colors [@media(hover:hover)]:hover:ring-forest-300 dark:bg-gray-900 dark:text-gray-200 dark:ring-gray-700"
          :class="activeKey === sec.key ? 'bg-white ring-2 ring-[var(--chip)]' : 'bg-white ring-gray-200 dark:bg-gray-900 dark:ring-gray-700'" :style="{ '--chip': sectionColor(sec) }" :aria-current="activeKey === sec.key ? 'true' : undefined"
          @click="jumpTo(sec.key)"
        >
          <span class="h-2 w-2 rounded-full" :style="{ background: sectionColor(sec) }" aria-hidden="true" />
          {{ sec.title }}
        </button>
      </nav>
      <div v-if="loading && sections.length" class="ov-bar" aria-hidden="true" />
    </div>

    <div v-if="error" class="space-y-3">
      <ErrorMessage :message="error" />
      <button type="button" :class="ui.BTN_SECONDARY" @click="load"><LucideIcon name="refresh-cw" class="h-4 w-4" />{{ t('Try again') }}</button>
    </div>

    <div v-else-if="loading && !sections.length" class="space-y-8" role="status" :aria-label="t('Loading')">
      <div v-for="n in 2" :key="n" class="ov-section space-y-4 rounded-3xl p-3 sm:p-5">
        <div class="flex items-center gap-3">
          <Skeleton width="2.25rem" height="2.25rem" />
          <div class="flex-1 space-y-1.5"><Skeleton width="11rem" height="1.1rem" /><Skeleton width="16rem" height="0.8rem" /></div>
        </div>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div v-for="k in 5" :key="k" class="ov-card space-y-3 p-4" :class="{ 'col-span-2 sm:col-span-1': k === 5 }">
            <Skeleton width="2.25rem" height="2.25rem" /><Skeleton width="3.5rem" height="1.75rem" /><Skeleton width="70%" height="0.9rem" />
          </div>
        </div>
        <div class="ov-card p-5"><Skeleton width="9rem" height="1rem" /><div class="mt-4 flex h-44 items-end gap-5"><Skeleton v-for="b in 5" :key="b" :height="`${[90, 80, 55, 35, 20][b - 1]}%`" /></div></div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div v-for="d in 2" :key="d" class="ov-card flex items-center gap-5 p-5"><Skeleton width="8rem" height="8rem" round /><div class="flex-1 space-y-3"><Skeleton height="0.9rem" /><Skeleton height="0.9rem" width="80%" /><Skeleton height="0.9rem" width="60%" /></div></div>
        </div>
      </div>
    </div>

    <div v-else class="ov-body space-y-8" :class="{ 'ov-dim': loading }" :aria-busy="loading">

      <section v-for="sec in sections" :id="`overview-${sec.key}`" :key="sec.key" class="ov-section scroll-mt-28 space-y-4 rounded-3xl p-3 sm:p-5" :style="{ '--ov-c': sectionColor(sec) }">
        <!-- Section header -->
        <div class="flex items-center gap-3">
          <span class="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-white" :style="{ background: sectionColor(sec) }" aria-hidden="true">
            <LucideIcon :name="sectionIcon(sec)" class="h-[18px] w-[18px]" />
          </span>
          <div class="min-w-0">
            <h2 class="text-lg font-semibold leading-tight text-navy-900 dark:text-gray-100">{{ sec.title }}</h2>
            <p v-if="sec.subtitle" class="text-sm text-gray-600 dark:text-gray-400">{{ sec.subtitle }}</p>
          </div>
          <span class="ml-2 hidden h-px flex-1 sm:block" :style="{ background: `linear-gradient(90deg, ${sectionColor(sec)}55, transparent)` }" aria-hidden="true" />
          <span v-if="SECTION_LINKS[sec.key]" class="ml-auto flex flex-shrink-0 flex-wrap justify-end gap-1.5">
            <router-link v-for="l in SECTION_LINKS[sec.key]" :key="l.route" :to="`/${l.route}/worklist`" class="ov-press hidden h-9 items-center rounded-full bg-white px-3 text-xs font-semibold text-gray-700 ring-1 ring-gray-200 sm:inline-flex dark:bg-gray-900 dark:text-gray-200 dark:ring-gray-700">{{ t(l.label) }} →</router-link>
          </span>
        </div>

        <!-- Nothing in this period -->
        <div v-if="sectionEmpty(sec)" class="ov-card flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400 dark:bg-gray-800"><LucideIcon name="inbox" class="h-6 w-6" /></span>
          <p class="text-base font-semibold text-navy-900 dark:text-gray-100">{{ t('No records for {0}', [dateLabel.toLowerCase()]) }}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400">{{ t('Try a wider date range, or another village or health worker.') }}</p>
          <button v-if="filters.date_range !== 'all'" type="button" :class="ui.BTN_SECONDARY" @click="pickRange('all')">{{ t('Show all time') }}</button>
        </div>
        <template v-else>

        <!-- Key numbers -->
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-6" :class="LG_COLS[Math.min(sec.kpis.length, 5)]">
          <button v-for="(k, ki) in sec.kpis" :key="k.metric" type="button" :class="kpiSpan(sec.kpis.length, ki)" class="ov-card ov-kpi ov-press group relative flex flex-col gap-2.5 p-4 text-left" :style="{ '--ov-c': sectionColor(sec) }" @click="openList(sec, { metric: k.metric, title: k.label })">
            <span class="flex items-center justify-between">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-[0_1px_2px_rgb(0_0_0/0.08)] dark:bg-gray-900" :style="{ color: sectionColor(sec) }" aria-hidden="true">
                <LucideIcon :name="metricIcon(k.metric)" class="h-[18px] w-[18px]" />
              </span>
              <LucideIcon name="arrow-up-right" class="ov-reveal h-4 w-4 text-gray-400" />
            </span>
            <span class="flex items-baseline gap-2">
              <span class="text-3xl font-semibold leading-none tabular-nums text-navy-900 dark:text-gray-100">{{ k.value }}</span>
              <span v-if="compared && k.delta !== undefined" class="text-xs font-semibold tabular-nums" :class="k.delta > 0 ? 'text-green-700' : k.delta < 0 ? 'text-red-700' : 'text-gray-500'" :title="t('Compared with the period before')">{{ k.delta > 0 ? '▲' : k.delta < 0 ? '▼' : '=' }} {{ Math.abs(k.delta) || '' }}</span>
            </span>
            <span>
              <span class="block text-sm font-medium text-gray-800 dark:text-gray-200">{{ k.label }}</span>
              <span class="block text-xs text-gray-600 dark:text-gray-400">{{ k.note }}</span>
            </span>
            <span v-if="k.parts" class="flex flex-wrap gap-1.5">
              <span
                v-for="part in k.parts"
                :key="part.label"
                class="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                :class="{ 'opacity-50': !part.value, 'cursor-pointer ring-1 ring-transparent [@media(hover:hover)]:hover:ring-gray-300': part.metric && part.value }"
                :role="part.metric && part.value ? 'button' : undefined"
                :tabindex="part.metric && part.value ? 0 : undefined"
                @click.stop="part.metric && part.value && openList(sec, { metric: part.metric, segment: part.segment, title: `${k.label}: ${part.label}` })"
                @keydown.enter.stop.prevent="part.metric && part.value && openList(sec, { metric: part.metric, segment: part.segment, title: `${k.label}: ${part.label}` })"
              >
                <span class="h-2 w-2 rounded-full" :style="{ background: colorFor(part.tone) }" aria-hidden="true" />
                {{ part.label }} <strong class="tabular-nums text-navy-900 dark:text-gray-100">{{ part.value }}</strong>
              </span>
            </span>
          </button>
        </div>

        <!-- Journey: one column per step -->
        <div v-if="sec.journey" class="ov-card p-4 sm:p-5">
          <div class="mb-5 flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 class="text-base font-semibold text-navy-900 dark:text-gray-100">{{ sec.journey.title }}</h3>
            <span class="text-xs text-gray-600 dark:text-gray-400">{{ t('Select a column to see the people') }}</span>
          </div>
          <div class="flex items-end gap-1 sm:gap-5">
            <button
              v-for="(step, i) in sec.journey.steps"
              :key="step.metric"
              type="button"
              class="ov-col group relative flex min-w-0 flex-1 flex-col items-center rounded-xl pb-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-400"
              :aria-label="`${step.label}: ${step.value}`"
              @click="openList(sec, { metric: step.metric, title: step.label })"
            >
              <span class="ov-tip pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-lg bg-navy-900 px-2.5 py-1.5 text-xs text-white shadow-lg dark:bg-gray-100 dark:text-gray-900">
                <strong>{{ step.value }}</strong> {{ stepTip(sec.journey.steps, i) }}
              </span>
              <span class="flex h-52 w-full items-end justify-center border-b border-gray-200 dark:border-gray-700">
                <span class="flex w-full max-w-[5.5rem] flex-col items-center" :style="{ height: columnHeight(step.value, journeyMax(sec.journey)) }">
                  <span class="ov-value mb-1.5 flex-shrink-0 text-xl font-semibold leading-none tabular-nums text-navy-900 dark:text-gray-100" :style="{ animationDelay: `${i * 70 + 220}ms` }">{{ step.value }}</span>
                  <span
                    class="ov-rise block min-h-[3px] w-full flex-1 rounded-t-xl transition-[filter] duration-150"
                    :style="{ background: `linear-gradient(180deg, ${sectionColor(sec)}, color-mix(in srgb, ${sectionColor(sec)} 62%, white))`, animationDelay: `${i * 70}ms` }"
                  />
                </span>
              </span>
              <span class="mt-2 w-full text-center text-[11px] font-medium leading-tight text-gray-800 dark:text-gray-200 sm:text-sm">{{ step.label }}</span>
              <span class="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
                <template v-if="i === 0">{{ t('Start') }}</template>
                <template v-else><span class="sm:hidden">{{ stepShare(sec.journey.steps, i).split(' ')[0] }}</span><span class="hidden sm:inline">{{ stepShare(sec.journey.steps, i) }}</span><span v-if="dropped(sec.journey.steps, i)" class="hidden sm:inline" :title="t('{0} fewer than the step before', [dropped(sec.journey.steps, i)])"> · −{{ dropped(sec.journey.steps, i) }}</span></template>
              </span>
            </button>
          </div>
        </div>

        <!-- The three screenings side by side: every number opens its people -->
        <ScreeningStatusTable
          v-if="matrixFor(sec)"
          :matrix="matrixFor(sec)"
          :color="colorFor"
          @open="({ col, row, cell }) => openList(sec, { metric: col.metric, segment: cell.key, title: `${col.title}: ${row.label}`, from: t('Screening status') })"
          @open-total="(col) => openList(sec, { metric: col.metric, title: col.title, from: t('Screening status') })"
        />

        <!-- Charts -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <article v-for="(d, di) in chartsFor(sec)" :key="d.metric" :class="chartSpan(chartsFor(sec).length, di)" class="ov-card flex flex-col gap-3 p-4 sm:p-5">
            <div>
              <h3 class="text-base font-semibold text-navy-900 dark:text-gray-100">{{ d.title }}</h3>
              <p class="text-xs text-gray-600 dark:text-gray-400">{{ d.note }}</p>
            </div>

            <!-- Reasons: ranked bars -->
            <template v-if="d.style === 'bars'">
              <p v-if="!d.total" class="rounded-lg bg-gray-50 px-3 py-4 text-center text-sm text-gray-500 dark:bg-gray-800">{{ t('Nothing to explain: no records yet.') }}</p>
              <div v-else class="flex flex-col gap-1">
                <button
                  v-for="s in d.segments.filter((x) => x.value)"
                  :key="s.key"
                  type="button"
                  class="ov-press rounded-lg px-2 py-1.5 text-left [@media(hover:hover)]:hover:bg-gray-50 dark:[@media(hover:hover)]:hover:bg-gray-800"
                  @click="openList(sec, { metric: d.metric, segment: s.key, title: s.label, from: d.title })"
                >
                  <span class="flex items-baseline justify-between gap-2 text-sm">
                    <span class="text-gray-800 dark:text-gray-200">{{ s.label }}</span>
                    <span class="whitespace-nowrap"><strong class="tabular-nums text-navy-900 dark:text-gray-100">{{ s.value }}</strong> <span class="text-xs text-gray-500">{{ percent(s.value, d.total) }}</span></span>
                  </span>
                  <span class="mt-1.5 block h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <span class="block h-2 rounded-full" :style="{ width: barWidth(s.value, d.total), background: colorFor(s.tone) }" />
                  </span>
                </button>
              </div>
            </template>

            <!-- Everything else: donut + legend -->
            <div v-else class="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 sm:justify-start xl:justify-center">
              <svg viewBox="0 0 140 140" class="h-32 w-32 flex-shrink-0 overflow-visible" role="img" :aria-label="donutAria(d)">
                <circle cx="70" cy="70" r="54" fill="none" class="stroke-gray-100 dark:stroke-gray-800" stroke-width="18" />
                <circle
                  v-for="s in donutSlices(d)"
                  :key="s.key"
                  cx="70"
                  cy="70"
                  r="54"
                  fill="none"
                  :stroke="s.color"
                  stroke-width="18"
                  :stroke-dasharray="s.dash"
                  :stroke-dashoffset="s.offset"
                  transform="rotate(-90 70 70)"
                  class="cursor-pointer transition-[stroke-width] [@media(hover:hover)]:hover:[stroke-width:22]"
                  @click="openList(sec, { metric: d.metric, segment: s.key, title: s.label, from: d.title })"
                >
                  <title>{{ s.label }}: {{ s.value }}</title>
                </circle>
                <circle cx="70" cy="70" r="40" class="cursor-pointer fill-white dark:fill-gray-900" @click="openList(sec, { metric: d.metric, title: d.title })">
                  <title>{{ t('See all {0}', [d.total]) }}</title>
                </circle>
                <text x="70" y="68" text-anchor="middle" class="pointer-events-none fill-navy-900 text-[22px] font-semibold dark:fill-gray-100">{{ d.total }}</text>
                <text x="70" y="85" text-anchor="middle" class="pointer-events-none fill-gray-500 text-[11px]">{{ d.unit }}</text>
              </svg>
              <div class="flex min-w-0 flex-1 basis-44 flex-col">
                <p v-if="!d.total" class="px-2 text-sm text-gray-600 dark:text-gray-400">{{ t('No records yet.') }}</p>
                <button
                  v-for="s in d.segments.filter((x) => x.value)"
                  :key="s.key"
                  type="button"
                  class="flex min-h-[2.75rem] sm:min-h-[2rem] items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-sm [@media(hover:hover)]:hover:bg-gray-50 dark:[@media(hover:hover)]:hover:bg-gray-800"
                  @click="openList(sec, { metric: d.metric, segment: s.key, title: s.label, from: d.title })"
                >
                  <span class="flex min-w-0 items-center gap-2 text-gray-700 dark:text-gray-300">
                    <span class="h-2.5 w-2.5 flex-shrink-0 rounded-sm" :style="{ background: colorFor(s.tone) }" aria-hidden="true" />
                    <span class="break-words">{{ s.label }}</span>
                  </span>
                  <span class="whitespace-nowrap">
                    <strong class="tabular-nums text-navy-900 dark:text-gray-100">{{ s.value }}</strong>
                    <span class="ml-1 text-xs text-gray-500">{{ percent(s.value, d.total) }}</span>
                  </span>
                </button>
              </div>
            </div>
            <button
              type="button"
              class="mt-auto self-start text-sm font-semibold text-forest-700 [@media(hover:hover)]:hover:underline disabled:cursor-default disabled:text-gray-400 disabled:no-underline dark:text-forest-300"
              :disabled="!d.total"
              @click="openList(sec, { metric: d.metric, title: d.title })"
            >
              {{ t('See all {0}', [d.total]) }} →
            </button>
          </article>
        </div>
        </template>
      </section>

      <p v-if="programmes.length === 0" :class="ui.EMPTY_STATE">
        {{ t('No programme is switched on in App Setting, so only households and family members are shown.') }}
      </p>
    </div>

    <!-- The people behind a number -->
    <Dialog v-model="listOpen" :options="{ size: '6xl' }">
      <template #body-header>
        <div class="mb-5 flex items-start gap-3.5">
          <span class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-white" :style="{ background: list.color }" aria-hidden="true">
            <LucideIcon name="users" class="h-5 w-5" />
          </span>
          <div class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium" :style="{ color: list.color }">{{ list.group }}</span>
            <h3 class="text-xl font-semibold leading-tight text-navy-900 dark:text-gray-100 sm:text-2xl">{{ list.title }}</h3>
            <div class="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span class="rounded-full px-2.5 py-1 font-semibold" :style="{ background: `color-mix(in srgb, ${list.color} 13%, transparent)`, color: list.color }">{{ t('{0} records', [list.total]) }}</span>
              <span v-for="chip in filterChips" :key="chip" class="rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">{{ chip }}</span>
            </div>
          </div>
          <div class="flex flex-shrink-0 items-center gap-2">
            <button type="button" :class="ui.BTN_SECONDARY" :disabled="exporting || !list.total" :aria-label="t('Export')" @click="exportList">
              <LucideIcon name="download" class="h-4 w-4" />
              <span :class="exporting ? '' : 'max-sm:sr-only'">{{ exporting ? t('Preparing…') : t('Export') }}</span>
            </button>
            <button type="button" class="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 sm:h-8 sm:w-8 [@media(hover:hover)]:hover:bg-gray-100 dark:text-gray-300 dark:[@media(hover:hover)]:hover:bg-gray-800" :aria-label="t('Close')" @click="listOpen = false">
              <LucideIcon name="x" class="h-4 w-4" />
            </button>
          </div>
        </div>
      </template>
      <template #body-content>
        <div class="relative mb-3">
          <LucideIcon name="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            v-model="search"
            type="search"
            :placeholder="t('Search by name, ID or village')"
            class="h-10 w-full rounded-xl border border-transparent bg-gray-100 pl-9 pr-3 text-base text-gray-900 placeholder:text-gray-500 focus:border-forest-400 focus:bg-white focus:outline-none dark:bg-gray-800 dark:text-gray-100"
          />
        </div>
        <div class="min-h-[22rem] max-h-[56vh] overflow-y-auto overscroll-contain p-1">
          <ErrorMessage v-if="list.error" :message="list.error" />
          <div v-else-if="list.loading && !list.rows.length" class="space-y-2">
            <Skeleton v-for="i in 5" :key="i" height="4.25rem" />
          </div>
          <p v-else-if="!list.rows.length" class="py-16 text-center text-sm text-gray-500">{{ t('No records.') }}</p>
          <p v-else-if="!shownRows.length" class="py-16 text-center text-sm text-gray-500">{{ t('No one matches "{0}" in the {1} loaded so far.', [search, list.rows.length]) }}</p>
          <template v-else><div class="sticky top-0 z-10 -mt-1 mb-1 flex items-center gap-3.5 bg-white px-3 pb-2 pt-1 text-xs font-semibold text-gray-500 dark:bg-gray-900 dark:text-gray-400" aria-hidden="true">
            <span class="w-11 flex-shrink-0" />
            <span class="min-w-0 flex-1">{{ t('Name and ID') }}</span>
            <span v-if="listHasAge" class="hidden w-28 flex-shrink-0 md:block">{{ t('Age · Gender') }}</span>
            <span class="hidden w-28 flex-shrink-0 md:block">{{ t('Village') }}</span>
            <span v-if="listHasWorker" class="hidden w-36 flex-shrink-0 xl:block">{{ t('Health Worker') }}</span>
            <span v-if="list.hasReason" class="hidden w-44 flex-shrink-0 lg:block">{{ list.reasonLabel }}</span>
            <span v-if="listHasStatus" class="w-36 flex-shrink-0">{{ t('Status') }}</span>
            <span v-if="list.route" class="w-4 flex-shrink-0" />
          </div>
          <ul class="space-y-2">
            <li v-for="r in shownRows" :key="r.name">
              <button
                type="button"
                class="ov-row ov-press flex w-full items-center gap-3.5 rounded-2xl p-3 text-left"
                :disabled="!list.route"
                @click="openRecord(r.name)"
              >
                <span
                  class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                  :style="{ background: `color-mix(in srgb, ${list.color} 14%, transparent)`, color: list.color }"
                  aria-hidden="true"
                ><LucideIcon name="user" class="h-5 w-5" /></span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-base font-semibold text-navy-900 dark:text-gray-100">{{ r.title || t('Name not recorded') }}</span>
                  <span class="block truncate text-xs text-gray-500">{{ r.name }}</span>
                </span>
                <span v-if="listHasAge" class="hidden w-28 flex-shrink-0 items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300 md:flex">
                  <template v-if="r.age || r.gender"><LucideIcon name="user" class="h-3.5 w-3.5 flex-shrink-0 text-gray-400" /><span class="truncate">{{ [r.age, r.gender].filter(Boolean).join(' · ') }}</span></template>
                </span>
                <span class="hidden w-28 flex-shrink-0 items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300 md:flex">
                  <template v-if="r.village"><LucideIcon name="map-pin" class="h-3.5 w-3.5 flex-shrink-0 text-gray-400" /><span class="truncate">{{ r.village }}</span></template>
                </span>
                <span v-if="listHasWorker" class="hidden w-36 flex-shrink-0 items-center gap-1.5 text-sm text-gray-500 xl:flex">
                  <template v-if="r.health_worker"><LucideIcon name="user-check" class="h-3.5 w-3.5 flex-shrink-0 text-gray-400" /><span class="truncate">{{ r.health_worker }}</span></template>
                </span>
                <span v-if="list.hasReason" class="hidden w-44 flex-shrink-0 text-sm font-medium leading-snug text-gray-900 dark:text-gray-100 lg:block">{{ r.reason }}</span>
                <span v-if="listHasStatus" class="w-36 flex-shrink-0">
                  <span
                    v-if="r.status"
                    class="inline-block max-w-full truncate rounded-full px-3 py-1 align-middle text-xs font-semibold"
                    :style="{ background: `color-mix(in srgb, ${list.color} 13%, transparent)`, color: list.color }"
                  >{{ r.status }}</span>
                </span>
                <LucideIcon v-if="list.route" name="chevron-right" class="h-4 w-4 flex-shrink-0 text-gray-400" />
              </button>
            </li>
          </ul></template>
        </div>
      </template>
      <template #actions>
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm text-gray-500">{{ t('Showing {0} of {1}', [shownRows.length, list.total]) }}</span>
          <div class="flex items-center gap-2">
            <button v-if="list.rows.length < list.total" type="button" :class="ui.BTN_SECONDARY" :disabled="list.loading" @click="loadMore">
              {{ t('Show more') }}
            </button>
          </div>
        </div>
      </template>
    </Dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Dialog, ErrorMessage, FormControl, call } from 'frappe-ui'
import Skeleton from '@/components/Skeleton.vue'
import LucideIcon from '@/components/LucideIcon.vue'
import DateField from '@/components/DateField.vue'
import ScreeningStatusTable from '@/components/ScreeningStatusTable.vue'
import { villagesResource, healthWorkersResource, ALL_VILLAGES, ALL_HEALTH_WORKERS } from '@/data/dashboardFilters'
import { useCall } from 'frappe-ui'
import { findModuleByDoctype } from '@/data/modules'
import { t } from '@/data/i18n'
import * as ui from '@/data/ui'

const router = useRouter()
const route = useRoute()

const DATE_RANGES = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom' },
]

// Meaning colours, the same on every chart; each programme has its own.
const TONES = {
  good: '#2f7a4b',
  bad: '#9f1f4f',
  mid: '#5b84b1',
  wait: '#e0a339',
  none: '#c3c9c6',
  grey: '#8a9490',
  oral: '#2563eb',
  breast: '#ea580c',
  cervical: '#7b4aa3',
  mch: '#2b6cb0',
  palliative: '#7c3aed',
  mental_health: '#0f766e',
  ncd: '#b45309',
  tb: '#5f7425',
  cancer: '#9f1f4f',
}
const colorFor = (tone) => TONES[tone] || TONES.grey
const sectionColor = (sec) => (sec.programme ? colorFor(sec.programme) : '#3d4541')

// ---- Filters ----
// The filters live in the address (?range=&from=&to=&village=&worker=), so a
// reload, the Back button and a shared link all keep them.
const RANGE_VALUES = DATE_RANGES.map((d) => d.value)
const q1 = (key) => {
  const v = route.query[key]
  return typeof v === 'string' && v ? v : null
}
const filters = reactive({
  date_range: RANGE_VALUES.includes(q1('range')) ? q1('range') : 'all',
  from_date: q1('from'),
  to_date: q1('to'),
  village: q1('village') || ALL_VILLAGES,
  health_worker: q1('worker') || ALL_HEALTH_WORKERS,
  panchayat: q1('panchayat') || ALL_PANCHAYATS,
  gender: ['Female', 'Male'].includes(q1('gender')) ? q1('gender') : 'All',
})
const filtersOpen = ref(false)
const stuck = ref(false)
const activeKey = ref('')
const compared = computed(() => !!compare.value)
const compare = ref(false)
function syncUrl() {
  const next = { ...route.query }
  const put = (key, value, blank) => {
    if (value && value !== blank) next[key] = value
    else delete next[key]
  }
  put('range', filters.date_range, 'all')
  put('from', filters.from_date, null)
  put('to', filters.to_date, null)
  put('village', filters.village, ALL_VILLAGES)
  put('worker', filters.health_worker, ALL_HEALTH_WORKERS)
  put('panchayat', filters.panchayat, ALL_PANCHAYATS)
  put('gender', filters.gender, 'All')
  router.replace({ query: next })
}
if (!villagesResource.data) villagesResource.fetch()
if (!healthWorkersResource.data) healthWorkersResource.fetch()
const ALL_PANCHAYATS = 'All Panchayats'
const GENDER_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'Female', label: 'Women' },
  { value: 'Male', label: 'Men' },
]
// Panchayats, and which village sits in which (a panchayat narrows the village list).
const placesResource = useCall({ url: '/api/v2/method/chw.overview.get_overview_places', method: 'GET', immediate: true, cacheKey: 'chw-overview-places' })
const panchayatOptions = computed(() => [
  { label: t(ALL_PANCHAYATS), value: ALL_PANCHAYATS },
  ...(placesResource.data?.panchayats || []).map((v) => ({ label: v, value: v })),
])
const villageOptions = computed(() => {
  const inPanchayat = filters.panchayat !== ALL_PANCHAYATS ? new Set((placesResource.data?.villages || []).filter((v) => v.panchayat === filters.panchayat).map((v) => v.name)) : null
  return [
    { label: t(ALL_VILLAGES), value: ALL_VILLAGES },
    ...(villagesResource.data || []).filter((v) => !inPanchayat || inPanchayat.has(v)).map((v) => ({ label: v, value: v })),
  ]
})
const hasFilters = computed(() => filters.village !== ALL_VILLAGES || filters.health_worker !== ALL_HEALTH_WORKERS || filters.panchayat !== ALL_PANCHAYATS || filters.gender !== 'All' || filters.date_range !== 'all')
function clearFilters() {
  filters.date_range = 'all'
  filters.from_date = null
  filters.to_date = null
  filters.village = ALL_VILLAGES
  filters.health_worker = ALL_HEALTH_WORKERS
  filters.panchayat = ALL_PANCHAYATS
  filters.gender = 'All'
}
// A village outside the chosen panchayat is dropped.
watch(() => filters.panchayat, () => {
  if (filters.village !== ALL_VILLAGES && !villageOptions.value.some((o) => o.value === filters.village)) filters.village = ALL_VILLAGES
})
const healthWorkerOptions = computed(() => [
  { label: t(ALL_HEALTH_WORKERS), value: ALL_HEALTH_WORKERS },
  ...(healthWorkersResource.data || []).map((v) => ({ label: v, value: v })),
])
const search = ref('')
const listHasAge = computed(() => list.rows.some((r) => r.age || r.gender))
const listHasWorker = computed(() => list.rows.some((r) => r.health_worker))
const listHasStatus = computed(() => list.rows.some((r) => r.status))
const shownRows = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return list.rows
  return list.rows.filter((r) => [r.title, r.name, r.village, r.health_worker].some((v) => v && String(v).toLowerCase().includes(q)))
})
// Clicking Custom again switches it off: back to all time, dates cleared.
function pickRange(value) {
  if (value === 'custom' && filters.date_range === 'custom') {
    filters.date_range = 'all'
    filters.from_date = null
    filters.to_date = null
    return
  }
  filters.date_range = value
}
const dateLabel = computed(() => {
  if (filters.date_range !== 'custom') return t(DATE_RANGES.find((d) => d.value === filters.date_range)?.label || '')
  const f = (d) => new Date(d + 'T00:00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
  if (filters.from_date && filters.to_date) return `${f(filters.from_date)} – ${f(filters.to_date)}`
  if (filters.from_date) return t('From {0}', [f(filters.from_date)])
  if (filters.to_date) return t('Until {0}', [f(filters.to_date)])
  return t('All time')
})
const filterChips = computed(() => [
  filters.village !== ALL_VILLAGES ? filters.village : null,
  filters.panchayat !== ALL_PANCHAYATS ? filters.panchayat : null,
  filters.gender !== 'All' ? (filters.gender === 'Female' ? t('Women') : t('Men')) : null,
  filters.health_worker !== ALL_HEALTH_WORKERS ? filters.health_worker : null,
  dateLabel.value,
].filter(Boolean))
const filterText = computed(() =>
  [
    filters.village !== ALL_VILLAGES ? filters.village : null,
    filters.panchayat !== ALL_PANCHAYATS ? filters.panchayat : null,
    filters.gender !== 'All' ? (filters.gender === 'Female' ? t('Women') : t('Men')) : null,
    filters.health_worker !== ALL_HEALTH_WORKERS ? filters.health_worker : null,
    dateLabel.value,
  ]
    .filter(Boolean)
    .join(' · '),
)

function errorText(e, fallback) {
  return e?.messages?.join(', ') || e?.message || fallback
}

// ---- The page ----
const sections = ref([])
const programmes = ref([])
const loading = ref(false)
const error = ref(null)
const updatedAt = ref('')
let requestId = 0

async function load() {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const data = await call('chw.overview.get_overview', { ...filters })
    if (id !== requestId) return
    sections.value = data?.sections || []
    programmes.value = data?.programmes || []
    compare.value = !!data?.compared
    updatedAt.value = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch (e) {
    if (id !== requestId) return
    error.value = errorText(e, t('Could not load the Overview.'))
  } finally {
    if (id === requestId) loading.value = false
  }
}
watch(
  () => [filters.date_range, filters.from_date, filters.to_date, filters.village, filters.health_worker, filters.panchayat, filters.gender],
  () => {
    syncUrl()
    load()
  },
  { immediate: true },
)

// Coming back from a record (Back button) puts the page where it was.
const SCROLL_KEY = 'chw.overview.scroll'
const scroller = () => document.querySelector('main')
let restored = false
watch(loading, async (busy) => {
  if (busy || restored || error.value) return
  restored = true
  if (!window.history.state?.forward) return
  const y = Number(sessionStorage.getItem(SCROLL_KEY))
  if (!y) return
  await nextTick()
  scroller()?.scrollTo({ top: y })
})
let spy = null
function onScroll() {
  const top = scroller()?.scrollTop || 0
  if (top > 90 && !stuck.value) stuck.value = true
  else if (top < 30 && stuck.value) {
    stuck.value = false
    filtersOpen.value = false
  }
}
watch(sections, async () => {
  await nextTick()
  spy?.disconnect()
  spy = new IntersectionObserver(
    (entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (hit) activeKey.value = hit.target.id.replace('overview-', '')
    },
    { root: scroller(), rootMargin: '-25% 0px -55% 0px', threshold: [0, 0.1, 0.5] },
  )
  sections.value.forEach((sec) => {
    const el = document.getElementById(`overview-${sec.key}`)
    if (el) spy.observe(el)
  })
})
onMounted(() => scroller()?.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => {
  sessionStorage.setItem(SCROLL_KEY, String(scroller()?.scrollTop || 0))
  scroller()?.removeEventListener('scroll', onScroll)
  spy?.disconnect()
})

function jumpTo(key) {
  document.getElementById(`overview-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function barWidth(value, top) {
  return `${top ? Math.max(Math.round((value / top) * 100), value ? 2 : 0) : 0}%`
}
// A column's height inside the 12rem plot, minus room for its number.
function columnHeight(value, top) {
  return top ? `max(${(value / top) * 100}%, 2.25rem)` : '2.25rem'
}
function stepShare(steps, i) {
  const prev = steps[i - 1].value
  return prev ? t('{0}% of {1}', [Math.round((steps[i].value / prev) * 100), steps[i - 1].label.toLowerCase()]) : '–'
}
function stepTip(steps, i) {
  return i === 0 ? t('in total') : stepShare(steps, i)
}
const SECTION_LINKS = {
  cancer: [
    { route: 'main-screening-form', label: 'Registration' },
    { route: 'screening', label: 'Screening' },
    { route: 'clinical-evaluation', label: 'Clinical Evaluation' },
  ],
}
// No numbers at all under the current filters
function sectionEmpty(sec) {
  return !sec.kpis.some((k) => k.value) && !(sec.journey?.steps || []).some((s) => s.value)
}
function dropped(steps, i) {
  return i > 0 ? Math.max(steps[i - 1].value - steps[i].value, 0) : 0
}
const SECTION_ICONS = { households: 'users', mch: 'baby', palliative: 'heart-handshake', mental_health: 'brain', ncd: 'activity', cancer: 'ribbon', tb: 'wind' }
const sectionIcon = (sec) => SECTION_ICONS[sec.key] || 'activity'
const METRIC_ICONS = {
  'hh.households': 'users', 'hh.members': 'users', 'hh.women': 'venus', 'hh.under5': 'baby', 'hh.multi': 'users',
  'mch.pregnancies': 'baby', 'mch.first_trimester': 'calendar-clock', 'mch.anc4': 'clipboard-check', 'mch.births': 'badge-check', 'mch.children': 'baby',
  'pal.patients': 'heart-handshake', 'pal.followups': 'stethoscope', 'pal.due': 'calendar-clock', 'pal.sores': 'bed', 'pal.low_support': 'users',
  'mh.patients': 'brain', 'mh.active': 'activity', 'mh.stable': 'badge-check', 'mh.relapsed': 'heart-pulse', 'mh.high_risk': 'heart-pulse',
  'ncd.patients': 'activity', 'ncd.high_risk': 'heart-pulse', 'ncd.overdue': 'calendar-clock', 'ncd.deaths': 'skull',
  'ca.eligible': 'user-check', 'ca.consent': 'file-text', 'ca.screened': 'stethoscope', 'ca.referred': 'send', 'ca.evaluated': 'clipboard-check',
}
const metricIcon = (m) => METRIC_ICONS[m] || 'activity'
// Oral, Breast and Cervical share the same statuses, so they read better as one table.
const MATRIX_METRICS = ['ca.oral', 'ca.breast', 'ca.cervical']
const MATRIX_ROWS = [
  { match: ['Completed'], label: 'Completed', tone: 'good' },
  { match: ['Moved to Clinical Evaluation'], label: 'Moved to Clinical Evaluation', tone: 'bad' },
  { match: ['In Progress'], label: 'In progress', tone: 'mid' },
  { match: ['Pending'], label: 'Pending', tone: 'wait' },
  { match: ['Not Screened', 'Not Done'], label: 'Not screened / not done', tone: 'none' },
  { match: [''], label: 'Not recorded', tone: 'grey' },
]
function matrixFor(sec) {
  const cols = MATRIX_METRICS.map((m) => sec.donuts.find((d) => d.metric === m)).filter(Boolean)
  if (cols.length < 2) return null
  const rows = MATRIX_ROWS.map((r) => ({
    label: t(r.label),
    tone: r.tone,
    cells: cols.map((d) => {
      const segs = d.segments.filter((x) => r.match.includes(x.key))
      const value = segs.reduce((n, x) => n + x.value, 0)
      return { value, key: (segs.find((x) => x.value) || segs[0])?.key ?? null, show: segs.length > 0 }
    }),
  })).filter((r) => r.cells.some((c) => c.value))
  return { cols: cols.map((d) => ({ metric: d.metric, title: d.title.replace(/ screening$/i, ''), note: d.note, total: d.total, tone: d.metric.slice(3) })), rows }
}
const chartsFor = (sec) => (matrixFor(sec) ? sec.donuts.filter((d) => !MATRIX_METRICS.includes(d.metric)) : sec.donuts)
// Row sizes that never leave one card alone on a row: 3,3,2 or 2,2 rather than 3,3,1.
function rowSizes(n, max) {
  const rows = []
  while (n > 0) {
    let take = Math.min(max, n)
    if (max === 3 && n === 4) take = 2
    rows.push(take)
    n -= take
  }
  return rows
}
function spanOf(n, i, max) {
  let at = 0
  for (const size of rowSizes(n, max)) {
    if (i < at + size) return size
    at += size
  }
  return 1
}
const SM_SPAN = { 1: 'sm:col-span-6', 2: 'sm:col-span-3', 3: 'sm:col-span-2' }
const XL_SPAN = { 1: 'xl:col-span-6', 2: 'xl:col-span-3', 3: 'xl:col-span-2' }
const LG_COLS = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' }
// Cards fill their row: no gaps at the end of a row at any width
const chartSpan = (n, i) => [SM_SPAN[spanOf(n, i, 2)], XL_SPAN[spanOf(n, i, 3)]]
const kpiSpan = (n, i) => [n % 2 && i === n - 1 ? 'col-span-2' : '', SM_SPAN[spanOf(n, i, 3)], 'lg:col-span-1']
function journeyMax(journey) {
  return Math.max(...journey.steps.map((s) => s.value), 0)
}
function percent(value, total) {
  return total ? `${Math.round((value / total) * 100)}%` : ''
}

// Donut slices as dashes on one circle, a 2px gap between them.
const CIRCUMFERENCE = 2 * Math.PI * 54
function donutSlices(d) {
  let at = 0
  return d.segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const len = (s.value / d.total) * CIRCUMFERENCE
      const slice = { ...s, color: colorFor(s.tone), dash: `${Math.max(len - 2, 0.1)} ${CIRCUMFERENCE}`, offset: -at }
      at += len
      return slice
    })
}
function donutAria(d) {
  return `${d.title}: ${d.segments.map((s) => `${s.label} ${s.value}`).join(', ')}`
}

// ---- The people behind a number ----
const PAGE = 50
const listOpen = ref(false)
const list = reactive({ override: null, group: '', title: '', color: '', metric: '', segment: null, rows: [], total: 0, loading: false, error: null, route: null, hasReason: false, reasonLabel: '' })

function openList(sec, { metric, segment = null, title, from = '', override = null }) {
  Object.assign(list, {
    override,
    group: from ? `${sec.title} · ${from}` : sec.title,
    title,
    color: sectionColor(sec),
    metric,
    segment,
    rows: [],
    total: 0,
    error: null,
    route: null,
    hasReason: false,
    reasonLabel: '',
  })
  search.value = ''
  listOpen.value = true
  fetchRows(0)
}

let listRequest = 0
async function fetchRows(start) {
  const id = ++listRequest
  list.loading = true
  try {
    const args = { metric: list.metric, ...filters, ...(list.override || {}), start, page_length: PAGE }
    if (list.segment !== null) args.segment = list.segment
    const data = await call('chw.overview.get_overview_records', args)
    if (id !== listRequest) return
    list.rows = start ? list.rows.concat(data.records || []) : data.records || []
    list.total = data.total || 0
    list.route = findModuleByDoctype(data.doctype)?.route || null
    list.hasReason = !!data.has_reason
    list.reasonLabel = data.reason_label || t('Reason')
  } catch (e) {
    if (id !== listRequest) return
    list.error = errorText(e, t('Could not load the records.'))
  } finally {
    if (id === listRequest) list.loading = false
  }
}
// Every record behind the number (not just the page on screen) as a CSV that opens in Excel.
const exporting = ref(false)
async function exportList() {
  exporting.value = true
  try {
    const args = { metric: list.metric, ...filters, ...(list.override || {}), start: 0, page_length: Math.max(list.total, 1) }
    if (list.segment !== null) args.segment = list.segment
    const data = await call('chw.overview.get_overview_records', args)
    const cols = [
      [t('Name'), (r) => r.title],
      [t('ID'), (r) => r.name],
      [t('Age'), (r) => r.age],
      [t('Gender'), (r) => r.gender],
      [t('Village'), (r) => r.village],
      [t('Health Worker'), (r) => r.health_worker],
      [t('Status'), (r) => r.status],
    ]
    if (data.has_reason) cols.push([list.reasonLabel || t('Reason'), (r) => r.reason])
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [cols.map(([h]) => cell(h)).join(',')].concat((data.records || []).map((r) => cols.map(([, f]) => cell(f(r))).join(',')))
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${list.title}`.replace(/[^\w\-]+/g, '_').replace(/^_|_$/g, '') + '.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (e) {
    list.error = errorText(e, t('Could not export the records.'))
  } finally {
    exporting.value = false
  }
}
function loadMore() {
  fetchRows(list.rows.length)
}
function openRecord(name) {
  listOpen.value = false
  // Screening popups open the Screening view, at that site's part.
  const site = SITE_OF[list.metric]
  if (site) router.push({ name: 'DoctypeForm', params: { doctypeRoute: 'screening', name }, query: { site } })
  else router.push({ name: 'DoctypeForm', params: { doctypeRoute: list.route, name } })
}
const SITE_OF = { 'ca.oral': 'oral', 'ca.breast': 'breast', 'ca.cervical': 'cervical' }
</script>

<style scoped>
/* Cards: a layered shadow in place of a ring; the transparent border keeps an edge in forced-colors mode. */
.ov-card {
  border: 1px solid transparent;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.04), 0 6px 16px -8px rgb(0 0 0 / 0.08);
  transition: box-shadow 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
}
:global(.dark) .ov-card {
  background: rgb(17 24 39);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.08);
}
button.ov-card:focus-visible {
  outline: 2px solid #2f7a6a;
  outline-offset: 2px;
}
.ov-row {
  border: 1px solid transparent;
  background: #fff;
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.06), 0 1px 2px rgb(0 0 0 / 0.04);
  transition: box-shadow 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
:global(.dark) .ov-row {
  background: rgb(17 24 39);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.08);
}
.ov-row:focus-visible {
  outline: 2px solid #2f7a6a;
  outline-offset: 2px;
}
.ov-row:disabled {
  cursor: default;
}
@media (hover: hover) and (pointer: fine) {
  .ov-row:not(:disabled):hover {
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.12), 0 4px 12px -4px rgb(0 0 0 / 0.14);
  }
}
@media (hover: hover) and (pointer: fine) {
  .ov-cell:hover {
    background: rgb(0 0 0 / 0.04);
  }
}
.ov-cell:focus-visible {
  outline: 2px solid #2f7a6a;
  outline-offset: -2px;
}
/* Key-number cards: a soft wash of the programme colour */
.ov-kpi {
  background: color-mix(in srgb, var(--ov-c) 8%, white);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ov-c) 16%, transparent), 0 1px 2px rgb(0 0 0 / 0.04);
}
:global(.dark) .ov-kpi {
  background: color-mix(in srgb, var(--ov-c) 16%, rgb(17 24 39));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ov-c) 30%, transparent);
}
@media (hover: hover) and (pointer: fine) {
  button.ov-kpi:hover {
    background: color-mix(in srgb, var(--ov-c) 12%, white);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--ov-c) 30%, transparent), 0 10px 22px -12px color-mix(in srgb, var(--ov-c) 55%, transparent);
  }
}
/* Each programme sits on its own faint wash of its colour */
.ov-section {
  background: linear-gradient(180deg, color-mix(in srgb, var(--ov-c) 5%, white), color-mix(in srgb, var(--ov-c) 1.5%, white) 70%);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ov-c) 9%, transparent);
}
:global(.dark) .ov-section {
  background: color-mix(in srgb, var(--ov-c) 7%, rgb(3 7 18));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ov-c) 18%, transparent);
}
.ov-press:active {
  transform: scale(0.98);
}
.ov-reveal {
  opacity: 0;
  transform: translate(-2px, 2px);
  transition: opacity 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.ov-tip {
  opacity: 0;
  transition: opacity 125ms cubic-bezier(0.23, 1, 0.32, 1);
}
@media (hover: hover) and (pointer: fine) {
  button.ov-card:hover {
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.1), 0 2px 4px rgb(0 0 0 / 0.05), 0 12px 24px -10px rgb(0 0 0 / 0.14);
  }
  button.ov-card:hover .ov-reveal {
    opacity: 1;
    transform: none;
  }
  .ov-col:hover .ov-rise {
    filter: brightness(1.08);
  }
  .ov-col:hover .ov-tip {
    opacity: 1;
  }
}
.ov-col:focus-visible .ov-tip {
  opacity: 1;
}
/* The columns grow from the baseline once, when the numbers arrive. */
.ov-rise {
  transform-origin: bottom;
  animation: ov-rise 520ms cubic-bezier(0.23, 1, 0.32, 1) both;
}
.ov-value {
  animation: ov-fade 260ms cubic-bezier(0.23, 1, 0.32, 1) both;
}
@keyframes ov-rise {
  from { transform: scaleY(0.04); opacity: 0.4; }
  to { transform: scaleY(1); opacity: 1; }
}
@keyframes ov-fade {
  from { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ov-rise { animation-name: ov-fade; }
  .ov-press:active { transform: none; }
}

/* Filters + "Jump to" stay put while the page scrolls: a soft frosted layer
   with the content passing under it. */
.ov-sticky {
  background: rgb(249 250 251 / 0.86);
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(14px) saturate(160%);
  box-shadow: 0 1px 0 rgb(0 0 0 / 0.04);
}
:global(.dark) .ov-sticky {
  background: rgb(17 24 39 / 0.86);
}
@media (prefers-reduced-transparency: reduce) {
  .ov-sticky {
    background: rgb(249 250 251);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  :global(.dark) .ov-sticky {
    background: rgb(17 24 39);
  }
}
.ov-chips {
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}
.ov-chips::-webkit-scrollbar {
  display: none;
}
/* While new numbers load, the old ones stay but step back. The short delay
   keeps a fast reply from flickering. */
.ov-body {
  transition: opacity 180ms ease;
}
.ov-dim {
  opacity: 0.5;
  pointer-events: none;
  transition: opacity 200ms ease 150ms;
}
.ov-bar {
  position: absolute;
  inset: auto 0 0 0;
  height: 2px;
  overflow: hidden;
  background: rgb(0 0 0 / 0.04);
}
.ov-bar::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 35%;
  background: #2f7a6a;
  animation: ov-bar 1.1s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}
@keyframes ov-bar {
  from { transform: translateX(-100%); }
  to { transform: translateX(290%); }
}
@media (prefers-reduced-motion: reduce) {
  .ov-bar::after { animation: none; width: 100%; opacity: 0.5; }
  .ov-dim, .ov-body { transition: none; }
}

.sst-cell-lite:focus-visible {
  outline: 2px solid #2f7a6a;
  outline-offset: -2px;
}
.ov-num {
  border-bottom: 1.5px dotted color-mix(in srgb, var(--ov-c) 55%, transparent);
  padding: 0 2px 1px;
}
@media (hover: hover) and (pointer: fine) {
  .sst-cell-lite:hover {
    background: color-mix(in srgb, var(--ov-c) 10%, transparent);
  }
  .sst-cell-lite:hover .ov-num {
    border-bottom-style: solid;
    border-bottom-color: var(--ov-c);
  }
}
</style>
