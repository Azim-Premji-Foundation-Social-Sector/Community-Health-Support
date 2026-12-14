// Ports the Desk form script of Common Mental Disorder
// (chw/mental_health_care/doctype/common_mental_disorder/common_mental_disorder.js)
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
  ['PHQ9 Question', 'question', 'phq9_questions'],
  ['GAD7 Question', 'question', 'gad7_questions'],
  ['WHODAS Question', 'question', 'whodas_questions'],
  ['PHQ Questions for Endline', 'question', 'phq_9_questions_for_endline'],
  ['GAD7 Question for Endline', 'question', 'gad_7_questions_for_endline'],
  ['WHODAS Question Endline', 'question', 'whodas_questions_endline'],
  ['Social Difficulty Checklist', 'questions', 'social_difficulty_checklist'],
  ['Social Difficulty Checklist Endline', 'questions', 'social_difficulty_checklist_endline'],
  ['Needs Assessment', 'description', 'needs_assessment'],
  ['Need Assessment Endline', 'description', 'needs_assessment_checklist_endline'],
  ['Treatment Plan Session 1', 'description', PLAN],
]

const phqCategory = (t) => (t <= 4 ? 'No Depression' : t <= 9 ? 'Mild Depression' : t <= 19 ? 'Moderate Depression' : 'Severe Depression')
const gadCategory = (t) => (t <= 4 ? 'No or Minimal Anxiety' : t <= 9 ? 'Mild Anxiety' : t <= 14 ? 'Moderate Anxiety' : 'Severe Anxiety')
const whodasCategory = (avg) =>
  avg < 2 ? 'None' : avg < 3 ? 'Mild difficulty' : avg < 4 ? 'Moderate difficulty' : avg < 5 ? 'Severe difficulty' : 'Extreme difficulty'

// table -> how its score total is written back
const SCORES = {
  phq9_questions: (v, { total }) => {
    setIfChanged(v, 'phq_score', total)
    setIfChanged(v, 'phq_baseline_total_score', total)
    setIfChanged(v, 'phq_category', phqCategory(total))
  },
  phq_9_questions_for_endline: (v, { total }) => {
    setIfChanged(v, 'phq_9_score_for_endline', total)
    setIfChanged(v, 'phq_9_endline_total_score', total)
    setIfChanged(v, 'phq_9_category_endline', phqCategory(total))
  },
  gad7_questions: (v, { total }) => {
    setIfChanged(v, 'gad7_score', total)
    setIfChanged(v, 'gad_7_baseline_total_score', total)
    setIfChanged(v, 'gad7_category', gadCategory(total))
  },
  gad_7_questions_for_endline: (v, { total }) => {
    setIfChanged(v, 'gad_7_score_for_endline', total)
    setIfChanged(v, 'gad_7_endline_total_score', total)
    setIfChanged(v, 'gad_7_category_for_endline', gadCategory(total))
  },
  whodas_questions: (v, { total, count }) => {
    setIfChanged(v, 'whodas_total', total)
    setIfChanged(v, 'who__baseline_total_score', total)
    setIfChanged(v, 'whodas_category', whodasCategory(count ? total / count : 0))
  },
  whodas_questions_endline: (v, { total, count }) => {
    setIfChanged(v, 'whodas_total_score_endline', total)
    setIfChanged(v, 'who_endline_total_score', total)
    setIfChanged(v, 'whodas_category_endline', whodasCategory(count ? total / count : 0))
  },
}

function compare(base, end) {
  if (base == null || end == null || base === '' || end === '') return null
  const b = Number(base)
  const e = Number(end)
  if (Number.isNaN(b) || Number.isNaN(e)) return null
  return e < b ? 'Improved' : e > b ? 'Worsened' : 'No Change'
}

// Baseline vs endline of PHQ-9, GAD-7 and WHODAS: the majority wins.
function overallOutcome(v) {
  const res = [
    compare(v.phq_baseline_total_score ?? v.phq_score, v.phq_9_endline_total_score ?? v.phq_9_score_for_endline),
    compare(v.gad_7_baseline_total_score ?? v.gad7_score, v.gad_7_endline_total_score ?? v.gad_7_score_for_endline),
    compare(v.who__baseline_total_score ?? v.whodas_total, v.who_endline_total_score ?? v.whodas_total_score_endline),
  ].filter((x) => x !== null)
  if (!res.length) return setIfChanged(v, 'overall_change', '')
  const improved = res.filter((r) => r === 'Improved').length
  const worsened = res.filter((r) => r === 'Worsened').length
  setIfChanged(v, 'overall_change', improved > worsened ? 'Improved' : worsened > improved ? 'Worsened' : 'No Change')
}

function rescore(table, values) {
  if (!SCORES[table]) return
  SCORES[table](values, tableTotal(values, table))
  overallOutcome(values)
}

export default {
  async onLoad(values) {
    setTodayIfEmpty(values, 'assessment_date')
    setTodayIfEmpty(values, 'date')
    addBlankRows(values, 'symptoms')
    await Promise.all(QUESTION_TABLES.map(([dt, field, table]) => loadOptionRows(values, table, dt, field)))
  },

  onChildFieldChange(table, fieldname, row, values) {
    if (fieldname === 'score') rescore(table, values)
    if (table === PLAN && NEEDS_FIELDS.has(fieldname)) copyNeedsToFollowUp(values, PLAN)
  },

  onChildRowRemove(table, rows, values) {
    rescore(table, values)
    if (table === PLAN) copyNeedsToFollowUp(values, PLAN)
  },
}
