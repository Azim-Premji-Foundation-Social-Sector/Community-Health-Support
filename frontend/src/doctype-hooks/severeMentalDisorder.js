// Ports the Desk form script of Severe Mental Disorder
// (chw/mental_health_care/doctype/severe_mental_disorder/severe_mental_disorder.js)
// into the Vue app's hook contract - see doctype-hooks/index.js.

import {
  NEEDS_FIELDS,
  addBlankRows,
  copyNeedsToFollowUp,
  loadOptionRows,
  setIfChanged,
  setTodayIfEmpty,
  toInt,
} from './mentalHealth'

const PLAN = 'treatment_plan'
const SOCIAL_TABLES = new Set(['social_difficulty_checklist', 'social_difficulty_checklist_endline'])

// [child doctype, its question field, table on this form]
const QUESTION_TABLES = [
  ['IDEAS', 'domain_to_evaluate', 'ideas'],
  ['IDEAS Endline', 'domain_to_evaluate', 'ideas_for_endline'],
  ['SMD Social Difficulty Checklist', 'social_difficulties', 'social_difficulty_checklist'],
  ['SMD Social Dificulty for Endline', 'social_difficulties', 'social_difficulty_checklist_endline'],
  ['SMD Need Assessment', 'description', 'need_assessment'],
  ['SMD Need Assessment Endline', 'description', 'need_assessment_for_endline'],
  ['SMD Treatment Plan', 'description', PLAN],
]

// IDEAS: the domain scores plus a score for the duration of illness.
const IDEAS = {
  ideas: {
    duration: 'duration_of_illness',
    scores: ['global_disability_score', 'baseline_global_disability_score'],
    category: 'global_disability_category',
  },
  ideas_for_endline: {
    duration: 'duration_of_illness_in_years_for_endline',
    scores: ['global_disability_score_for_endline', 'endline_global_disability_score'],
    category: 'global_disability_category_for_endline',
  },
}

// Under 2 years 1, 2-5 years 2, 6-10 years 3, over 10 ("10+") 4.
function durationScore(raw) {
  if (raw == null || raw === '') return 0
  let years = 0
  if (typeof raw === 'number' && Number.isFinite(raw)) years = raw
  else {
    const m = /(\d+(\.\d+)?)/.exec(String(raw).trim())
    if (m) years = parseFloat(m[1]) || 0
    if (String(raw).includes('+') && years === 10) years = 11
  }
  if (years < 2) return 1
  if (years <= 5) return 2
  if (years <= 10) return 3
  return 4
}

function disabilityCategory(score) {
  if (score === 0) return 'No Disability'
  if (score <= 6) return 'Mild Disability (< 40%)'
  if (score <= 13) return 'Moderate Disability (40–70%)'
  if (score <= 19) return 'Severe Disability (71–99%)'
  return 'Profound Disability (100%)'
}

function rescoreIdeas(table, values) {
  const c = IDEAS[table]
  if (!c) return
  const domains = (values[table] || []).reduce((n, r) => n + toInt(r.optionsscoring), 0)
  const score = domains + durationScore(values[c.duration])
  for (const f of c.scores) setIfChanged(values, f, score)
  setIfChanged(values, c.category, disabilityCategory(score))
}

export default {
  async onLoad(values) {
    setTodayIfEmpty(values, 'assessment_date')
    addBlankRows(values, 'symptoms')
    await Promise.all(QUESTION_TABLES.map(([dt, field, table]) => loadOptionRows(values, table, dt, field)))
  },

  onFieldChange(fieldname, values) {
    for (const [table, c] of Object.entries(IDEAS)) if (fieldname === c.duration) rescoreIdeas(table, values)
  },

  onChildFieldChange(table, fieldname, row, values) {
    if (fieldname === 'optionsscoring') rescoreIdeas(table, values)
    // A difficulty answered "No" has nothing to describe.
    if (SOCIAL_TABLES.has(table) && fieldname === 'select_yes_or_no' && String(row.select_yes_or_no || '').trim().toLowerCase() === 'no') {
      row.brief_description = ''
      row.intervention_details = ''
    }
    if (table === PLAN && NEEDS_FIELDS.has(fieldname)) copyNeedsToFollowUp(values, PLAN)
  },

  onChildRowRemove(table, rows, values) {
    rescoreIdeas(table, values)
    if (table === PLAN) copyNeedsToFollowUp(values, PLAN)
  },
}
