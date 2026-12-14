// Ports the Desk form script of Opioids Use Disorder
// (chw/mental_health_care/doctype/opioids_use_disorder/opioids_use_disorder.js)
// into the Vue app's hook contract - see doctype-hooks/index.js.

import {
  NEEDS_FIELDS,
  addBlankRows,
  copyNeedsToFollowUp,
  loadFixedRows,
  loadOptionRows,
  setIfChanged,
  setTodayIfEmpty,
  tableTotal,
} from './mentalHealth'

const PLAN = 'description_of_needstreatment__domain'

const DEPENDENCE = ['Craving', 'Physical', 'Psychological', 'Tolerance', 'Preoccupation', 'Control of opioid use', 'Withdrawal', 'Neglect']
const WITHDRAWAL = [
  '<b>Simple</b>',
  'Sleep disturbances',
  'Body Ache',
  'Stretching of Limbs',
  'Abdominal Pain',
  'Sweating/ Perspiration',
  'Fatigue',
  'Restlessness',
  '<b>Complicated</b>',
  'Severe diarrhoea/vomiting',
  'Lacrymation',
  'Goosebumps',
  'Severe cramps',
]
const IMPACT = ['Health', 'Family', 'Occupation', 'Financial', 'Social', 'Legal']

// [child doctype, its question field, table on this form]
const QUESTION_TABLES = [
  ['OUD WHO Disability Assessment Schedule', 'question', 'whodas_questions'],
  ['OUD WHO Disability Assessment Endline', 'question', 'whodas_questions_endline'],
  ['OUD Social Difficulty', 'questions', 'social_difficulty_checklist'],
  ['OUD Social Difficulty Endline', 'questions', 'social_difficulty_checklist_endline'],
  ['OUD Need Assessment', 'description', 'needs_assessment'],
  ['OUD Need Assessment Endline', 'description', 'needs_assessment_checklist_endline'],
  ['OUD Treatment Plan', 'description', PLAN],
]

// ASSIST-Lite: one point per answer starting "Yes".
const ASSIST_LITE = [
  { fields: ['street_opioid', 'occasion', 'tried_failed'], totals: ['subtotal', 'assist_subtotal_baseline'], category: 'assist_category' },
  { fields: ['prescribed', 'opioid', 'expressed'], totals: ['total_opioids', 'assist_subtotal_endline'], category: 'category_opioids' },
]
// ASSIST v3.1: the number after the last "-" of each answer.
const ASSIST_V31 = [
  { fields: ['use_ops', 'desire', 'problems', 'expected', 'concern', 'cut_down'], total: 'sub', category: 'asst_category' },
  {
    fields: ['in_the_past_three_months_how_often_have_you_used_opioids', 'urge', 'prob', 'failed_expectation', 'relative_concern', 'cut_down_failed'],
    total: 'total',
    category: 'cat_assist',
  },
]

const yesPoint = (v) => (typeof v === 'string' ? (v.startsWith('Yes') ? 1 : 0) : Number(v) || 0)
const dashScore = (v) => (v ? parseInt(String(v).split('-').pop(), 10) || 0 : 0)
const liteCategory = (s) => (s <= 1 ? 'Low' : s === 2 ? 'Moderate' : 'High')
const v31Category = (s) => (s >= 27 ? 'High Risk' : s >= 11 ? 'Moderate Risk' : 'Lower Risk')
// Desk divides by the 12 WHODAS questions, whatever the table holds.
const whodasCategory = (avg) =>
  avg < 2 ? 'None' : avg < 3 ? 'Mild difficulty' : avg < 4 ? 'Moderate difficulty' : avg < 5 ? 'Severe difficulty' : 'Extreme difficulty'

const WHODAS = {
  whodas_questions: ['whodas_total', 'who__baseline_total_score', 'whodas_category'],
  whodas_questions_endline: ['whodas_total_score_endline', 'who_endline_total_score', 'whodas_category_endline'],
}

function rescoreWhodas(table, values) {
  if (!WHODAS[table]) return
  const [totalField, scoreField, catField] = WHODAS[table]
  const { total } = tableTotal(values, table)
  setIfChanged(values, totalField, total)
  setIfChanged(values, scoreField, total)
  setIfChanged(values, catField, whodasCategory(total / 12))
}

export default {
  async onLoad(values) {
    setTodayIfEmpty(values, 'assessment_date')
    addBlankRows(values, 'symptoms')
    loadFixedRows(values, 'dependence_history', 'symptom', DEPENDENCE)
    loadFixedRows(values, 'withdrawal_history', 'symptoms', WITHDRAWAL)
    loadFixedRows(values, 'impact_on_life', 'impact_on_life', IMPACT)
    await Promise.all(QUESTION_TABLES.map(([dt, field, table]) => loadOptionRows(values, table, dt, field)))
  },

  onFieldChange(fieldname, values) {
    for (const c of ASSIST_LITE) {
      if (!c.fields.includes(fieldname)) continue
      const score = c.fields.reduce((n, f) => n + yesPoint(values[f]), 0)
      for (const f of c.totals) setIfChanged(values, f, score)
      setIfChanged(values, c.category, liteCategory(score))
    }
    for (const c of ASSIST_V31) {
      if (!c.fields.includes(fieldname)) continue
      const score = c.fields.reduce((n, f) => n + dashScore(values[f]), 0)
      setIfChanged(values, c.total, score)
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
