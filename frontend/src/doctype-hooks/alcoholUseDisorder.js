// Ports the Desk form script of Alcohol Use Disorder
// (chw/mental_health_care/doctype/alcohol_use_disorder/alcohol_use_disorder.js)
// into the Vue app's hook contract - see doctype-hooks/index.js.

import {
  NEEDS_FIELDS,
  addBlankRows,
  copyNeedsToFollowUp,
  loadOptionRows,
  setIfChanged,
  setTodayIfEmpty,
  tableTotal,
} from './mentalHealth'

const PLAN = 'description_of_needstreatment__domain'

// [child doctype, its question field, table on this form]
const QUESTION_TABLES = [
  ['AUD Dependence history', 'symptom', 'dependence_history'],
  ['Withdrawal History', 'symptoms', 'withdrawal_history'],
  ['AUD Impact on Life', 'impact_on_life', 'impact_on_life'],
  ['AUD WHO Disability Assessment Schedule', 'question', 'whodas_questions'],
  ['AUD WHO Disability Assessment Schedule Endline', 'question', 'whodas_questions_endline'],
  ['AUD Needs Assessment', 'description', 'needs_assessment'],
  ['AUD Need Assessment Endline', 'description', 'needs_assessment_checklist_endline'],
  ['AUD Social Difficulty', 'questions', 'social_difficulty_checklist'],
  ['AUD Social Difficulty Endline', 'questions', 'social_difficulty_checklist_endline'],
]

// ASSIST-Lite: one point per "Yes..." answer.
const ASSIST_LITE = {
  baseline: { fields: ['drink_containing_alcohol', 'occasion', 'tried_failed', 'concern_about_your_drinking'], total: 'subtotal', category: 'assist_category' },
  endline: { fields: ['containing', 'occasion_drink', 'failed', 'expressed'], total: 'total_alcohol', category: 'category' },
}
// ASSIST v3.1: each answer ends in "-<score>".
const ASSIST_V31 = {
  baseline: {
    fields: ['frequency', 'desire', 'problem', 'failed_duties', 'concern', 'cut_down'],
    totals: ['sub', 'assist_subtotal_baseline'],
    category: 'asst_category',
  },
  endline: {
    fields: ['use_past_3_months', 'urge', 'prob', 'expected_duties', 'concern_alcohol', 'cut_down_failed'],
    totals: ['total', 'assist_subtotal_endline'],
    category: 'asst_cat',
  },
}

const yesPoint = (v) => (v && String(v).toLowerCase().includes('yes') ? 1 : 0)
const dashScore = (v) => {
  const m = /-(\d+)$/.exec(v || '')
  return m ? parseInt(m[1], 10) : 0
}
const liteCategory = (s) => (s <= 1 ? 'Low' : s === 2 ? 'Moderate' : 'High')
const v31Category = (s) => (s >= 27 ? 'High Risk' : s >= 11 ? 'Moderate Risk' : 'Lower Risk')
const whodasCategory = (avg) => (avg < 2 ? 'None' : avg < 3 ? 'Mild' : avg < 4 ? 'Moderate' : avg < 5 ? 'Severe' : 'Extreme')

const WHODAS = {
  whodas_questions: ['whodas_total', 'who_baseline_total_score', 'whodas_category'],
  whodas_questions_endline: ['whodas_total_score_endline', 'who_endline_total_score', 'whodas_category_endline'],
}

function rescoreWhodas(table, values) {
  if (!WHODAS[table]) return
  const [totalField, scoreField, catField] = WHODAS[table]
  const { total, count } = tableTotal(values, table)
  setIfChanged(values, totalField, total)
  setIfChanged(values, scoreField, total)
  setIfChanged(values, catField, whodasCategory(count ? total / count : 0))
}

export default {
  async onLoad(values) {
    setTodayIfEmpty(values, 'assessment_date')
    addBlankRows(values, 'symptoms')
    await Promise.all([
      ...QUESTION_TABLES.map(([dt, field, table]) => loadOptionRows(values, table, dt, field, (text) => text.includes('Details'))),
      loadOptionRows(values, PLAN, 'AUD Treatment Plan', 'description'),
    ])
  },

  onFieldChange(fieldname, values) {
    for (const c of Object.values(ASSIST_LITE)) {
      if (!c.fields.includes(fieldname)) continue
      const score = c.fields.reduce((n, f) => n + yesPoint(values[f]), 0)
      setIfChanged(values, c.total, score)
      setIfChanged(values, c.category, liteCategory(score))
    }
    for (const c of Object.values(ASSIST_V31)) {
      if (!c.fields.includes(fieldname)) continue
      const score = c.fields.reduce((n, f) => n + dashScore(values[f]), 0)
      for (const f of c.totals) setIfChanged(values, f, score)
      setIfChanged(values, c.category, v31Category(score))
    }
  },

  onChildFieldChange(table, fieldname, row, values) {
    if (fieldname === 'score') rescoreWhodas(table, values)
    if (table === PLAN && NEEDS_FIELDS.has(fieldname)) copyNeedsToFollowUp(values, PLAN)
  },

  onChildRowRemove(table, rows, values) {
    rescoreWhodas(table, values)
    if (table === PLAN) copyNeedsToFollowUp(values, PLAN)
  },
}
