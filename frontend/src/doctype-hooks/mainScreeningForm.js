// Ports chw/cancer/doctype/main_screening_form/main_screening_form.js (the
// Desk form script) into the Vue app's hook contract - see
// doctype-hooks/index.js and DoctypeForm.vue.

import { session } from '@/data/session'
import { t } from '@/data/i18n'
import { withLiveRequired } from '@/data/dependsOn'
import { bmi } from './utils'

// Finish sits at the end of each screening's Referral part - boxed in amber
// so it's easy to spot.
const FINISH_FIELDS = new Set(['oral_finished', 'breast_finished', 'cervical_finished'])
const FINISH_BOX =
  'w-fit rounded-lg bg-amber-50 px-3.5 py-2.5 ring-1 ring-amber-300 dark:bg-amber-900/30 dark:ring-amber-700 [&_label]:font-semibold [&_label]:text-amber-900 dark:[&_label]:text-amber-100'

// Each screening's status, worked out as the answers change - the same rule
// as the server's set_*_screening_status (main_screening_form.py), which
// sets it again on save. Same function in the Desk form script.
function screeningStatus(v, site, notScreened, pending, referred) {
  const applies = v.consent_given === 'Yes' && (site === 'oral' || v.gender !== 'Male')
  if (!applies) return v.consent_given === 'Yes' ? 'Not Applicable' : 'Pending'
  const finished = !!Number(v[`${site}_finished`] || 0)
  if (notScreened) return finished ? notScreened : 'In Progress'
  if (pending) return 'Pending'
  if (!finished) return 'In Progress'
  return referred ? 'Moved to Clinical Evaluation' : 'Completed'
}
function setScreeningStatuses(v) {
  const cervicalPending =
    !['Done', 'Not Done'].includes(v.cervical_screening) ||
    (v.cervical_screening === 'Done' && [v.cervical_visual_inspection, v.hr_hpv_dna, v.cytology, v.visual_test].includes('Not now'))
  const statuses = {
    oral_screening_status: screeningStatus(
      v,
      'oral',
      v.oral_examination === 'No' ? 'Not Screened' : null,
      !['Yes', 'No'].includes(v.oral_examination),
      v.refferal === 'Yes',
    ),
    breast_screening_status: screeningStatus(v, 'breast', null, !['Yes', 'No'].includes(v.breast_symptoms), v.breast_referral === 'Yes'),
    cervical_screening_status: screeningStatus(
      v,
      'cervical',
      v.cervical_screening === 'Not Done' ? 'Not Done' : null,
      cervicalPending,
      v.cervical_referral === 'Yes',
    ),
  }
  for (const [field, status] of Object.entries(statuses)) if (v[field] !== status) v[field] = status
}
const STATUS_FIELDS = new Set(['oral_screening_status', 'breast_screening_status', 'cervical_screening_status'])

// The three questionnaires sit on their own tabs, in this order.
const SITE_TABS = {
  oral: ['tab_2_tab', 'breast_screening__questionnaire_tab'],
  breast: ['breast_screening__questionnaire_tab', 'cervical_screening_questionnaire_tab'],
  cervical: ['cervical_screening_questionnaire_tab', null],
}
const SKIP_TYPES = new Set(['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Heading', 'Button'])
function siteFields(fields, site) {
  const [start, end] = SITE_TABS[site]
  const names = fields.map((f) => f.fieldname)
  const a = names.indexOf(start) + 1
  const b = end ? names.indexOf(end) : fields.length
  return fields
    .slice(a, b)
    .filter((f) => !SKIP_TYPES.has(f.fieldtype) && !f.read_only && !f.fieldname.startsWith(`${site}_finish`))
}

// What still stops a screening from being finished - the same rule as the
// server's missing_to_finish: every question on the tab that is required
// right now (Required, or its Mandatory Depends On is true) must be answered,
// and a "Not now" is not an answer. A question added later with a Mandatory
// Depends On is checked the same way.
function missingToFinish(v, site, fields) {
  const missing = []
  for (const f of siteFields(fields, site)) {
    if (!withLiveRequired(f, v).reqd) continue
    const value = v[f.fieldname]
    const label = t(f.label || f.fieldname)
    if (f.fieldtype === 'Select' && value === 'Not now') missing.push({ fieldname: f.fieldname, label: t('{0} ("Not now" can\'t be finished)', [label]) })
    else if (!(Array.isArray(value) ? value.length : value)) missing.push({ fieldname: f.fieldname, label })
  }
  return missing
}

// Frappe's Datetime value, local time: 'YYYY-MM-DD HH:mm:ss'.
function nowDatetime() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// The same form is two desks: Patient Registration (the details and the
// consent) and Screening (the Oral, Breast and Cervical questionnaires, opened
// from the Screening card, route "screening"). Registration leaves the
// questionnaires out - the page, and what it requires, stop at the consent.
const SCREENING_ROUTE = 'screening'

export default {
  hiddenFieldnames({ routeSlug, fields }) {
    const hidden = new Set()
    if (routeSlug === SCREENING_ROUTE) return hidden
    let inScreening = false
    for (const f of fields || []) {
      if (f.fieldname === 'tab_2_tab') inScreening = true
      else if (f.fieldname === 'consent_section') inScreening = false
      if (inScreening) hidden.add(f.fieldname)
    }
    return hidden
  },

  // Saving is allowed half-filled: the questionnaire answers are only
  // checked when a screening is finished (see missingToFinish). The consent
  // and the patient details stay required.
  skipRequired(field, fields) {
    const names = (fields || []).map((f) => f.fieldname)
    return names.indexOf(field.fieldname) > names.indexOf('tab_2_tab') && names.indexOf('tab_2_tab') >= 0
  },

  // Screening desk only: the screenings that apply but aren't finished.
  draftNotice(v, { routeSlug }) {
    if (routeSlug !== SCREENING_ROUTE || v.consent_given !== 'Yes') return []
    return ['oral', 'breast', 'cervical']
      .filter((site) => (site === 'oral' || v.gender !== 'Male') && !Number(v[`${site}_finished`] || 0))
      .map((site) => t({ oral: 'Oral', breast: 'Breast', cervical: 'Cervical' }[site]))
  },

  // A question marked red after the "fill these first" popup is still
  // unanswered (or "Not now"); it goes back to normal once answered.
  isMissing(fieldname, values) {
    const v = values[fieldname]
    return v === 'Not now' || !(Array.isArray(v) ? v.length : v)
  },

  fieldClass(fieldname) {
    return FINISH_FIELDS.has(fieldname) ? FINISH_BOX : ''
  },

  async onAfterLoad(values, ctx) {
    // New screening: Completed By and the consent witness are the person
    // logged in (their full name - "Administrator" for Administrator). The
    // witness can still be changed; the server fills both if left empty.
    if (!ctx.isNew || (values.completed_by && values.consent_witness)) return
    let name = session.full_name
    if (!name && session.user) {
      try {
        const r = await ctx.call('frappe.client.get_value', { doctype: 'User', filters: session.user, fieldname: 'full_name' })
        name = r?.full_name
      } catch {
        // offline - the user ID below
      }
    }
    name = name || session.user
    if (!name) return
    if (!values.completed_by) values.completed_by = name
    if (!values.consent_witness) values.consent_witness = name
  },

  onFieldChange(fieldname, values, ctx) {
    if (fieldname === 'height' || fieldname === 'weight') values.bmi = bmi(values.height, values.weight)
    // Any answer can move a screening's status - keep all three current.
    if (!STATUS_FIELDS.has(fieldname)) setScreeningStatuses(values)

    // Finish ticked: Finished on / by show at once (now, the person logged
    // in); unticked: cleared. The server stamps the same on save.
    if (FINISH_FIELDS.has(fieldname)) {
      const site = fieldname.replace('_finished', '')
      // Ticked before the questions are answered: untick it and say what is missing.
      if (values[fieldname] && !values[`${site}_finished_on`]) {
        const missing = missingToFinish(values, site, ctx.meta?.fields || [])
        if (missing.length) {
          // Untick after the tick has been drawn: set in the same pass, Vue sees
          // no change (off -> off) and leaves the box ticked on screen.
          setTimeout(() => { values[fieldname] = 0 }, 0)
          ctx.alert({
            title: t('Fill the mandatory questions first'),
            message: t('This screening cannot be finished yet. Still needed:'),
            items: missing.map((m) => m.label),
            fields: missing.map((m) => m.fieldname),
          })
          return
        }
      }
      if (values[fieldname]) {
        values[`${site}_finished_on`] = nowDatetime()
        values[`${site}_finished_by`] = session.user
      } else {
        values[`${site}_finished_on`] = null
        values[`${site}_finished_by`] = null
      }
      return
    }
  },
}
