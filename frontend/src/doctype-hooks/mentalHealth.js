// Shared pieces of the Vue ports of the Parivartan form scripts (Common /
// Severe Mental Disorder, Alcohol / Opioids Use Disorder - Mental Health
// Care module). The Desk scripts live in each doctype's .js; these do the
// same things through the hook contract in doctype-hooks/index.js.
//
// Copying the treatment plan's unmet / partially met needs into the
// follow-up rows is done by the server on save as well
// (chw.mental_health_care.parivartan.copy_needs_to_follow_up), so the saved
// record is right whichever app it was filled in.

import { today } from './utils'

// Child table metas, fetched once per session.
const metas = new Map()
function childMeta(doctype) {
  if (!metas.has(doctype)) {
    metas.set(
      doctype,
      fetch(`/api/v2/doctype/${encodeURIComponent(doctype)}/meta`)
        .then((r) => r.json())
        .then((b) => b.data || null)
        .catch(() => null),
    )
  }
  return metas.get(doctype)
}

// Desk: frm.add_child(table) for each line of a child field's Select
// options - the questions of PHQ-9, GAD-7, WHODAS, IDEAS and so on come
// from there. Only into an empty table. `skip(text)` leaves a line out.
export async function loadOptionRows(values, table, childDoctype, field, skip = null) {
  if ((values[table] || []).length) return
  const meta = await childMeta(childDoctype)
  const df = meta?.fields?.find((f) => f.fieldname === field)
  if (!df?.options || (values[table] || []).length) return
  const rows = df.options
    .split('\n')
    .filter((text) => text.trim() && !(skip && skip(text)))
    .map((text) => ({ [field]: text }))
  if (rows.length) values[table] = rows
}

// A fixed list of rows, e.g. OUD's dependence symptoms.
export function loadFixedRows(values, table, field, items) {
  if ((values[table] || []).length) return
  values[table] = items.map((text) => ({ [field]: text }))
}

// Five empty rows for "main current problems" (the `symptoms` table).
export function addBlankRows(values, table, count = 5) {
  if ((values[table] || []).length) return
  values[table] = Array.from({ length: count }, () => ({}))
}

export function setTodayIfEmpty(values, fieldname) {
  if (!values[fieldname]) values[fieldname] = today()
}

export const toInt = (v) => {
  const n = parseInt(v, 10)
  return Number.isNaN(n) ? 0 : n
}

export function setIfChanged(values, fieldname, value) {
  if (values[fieldname] !== value) values[fieldname] = value
}

// Sum of one column of a table, and how many rows it has.
export function tableTotal(values, table, field = 'score', parse = toInt) {
  const rows = values[table] || []
  return { total: rows.reduce((n, r) => n + parse(r[field]), 0), count: rows.length }
}

// Unmet / partially met needs of the treatment plan, as text in every
// follow-up row - Desk's update_needs_data. A follow-up row is added when
// there is none, as Desk does on save.
export function copyNeedsToFollowUp(values, planTable, followTable = 'follow_up_form') {
  const unmet = []
  const partial = []
  for (const row of values[planTable] || []) {
    const need = (row.select_the_pationt_need || '').trim().toLowerCase()
    if (need === 'unmet need') unmet.push(`${row.description} (${row.priority})`)
    if (need === 'partially met') partial.push(`${row.description} (${row.priority})`)
  }
  const unmetText = unmet.join(', ')
  const partialText = partial.join(', ')
  if (!(values[followTable] || []).length) {
    values[followTable] = [{ unmet_needs: unmetText, partially_met_needs: partialText }]
    return
  }
  for (const r of values[followTable]) {
    if (r.unmet_needs !== unmetText) r.unmet_needs = unmetText
    if (r.partially_met_needs !== partialText) r.partially_met_needs = partialText
  }
}

// The fields of a treatment plan row that change the needs text.
export const NEEDS_FIELDS = new Set(['description', 'select_the_pationt_need', 'priority'])
