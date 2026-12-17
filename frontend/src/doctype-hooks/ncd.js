// Ports chw/ncd_care/doctype/ncd/ncd.js (the Desk form script) into the Vue
// app's hook contract - see doctype-hooks/index.js and DoctypeForm.vue.
// The visit schedule (from the Visit Schedule Master) and next-visit date follow ncd.py (generate_visit_schedule,
// set_next_followup_date) so what the form shows is what gets saved: the
// server only fills the schedule when the table is empty, so rows built here
// are kept as they are.

import { addDays, today, warnIfNotDigits } from './utils'

// Interval and number of visits come from the Visit Schedule Master (NCD) -
// nothing is hardcoded here. Returns null when no master record exists.
async function getPolicy(ctx, highRisk) {
  try {
    const res = await ctx.call('chw.chw_master.visit_schedule.get_interval_policy_for_js', {
      applies_to: 'NCD',
      high_risk: highRisk || '',
    })
    return res?.interval_days > 0 ? res : null
  } catch {
    return null
  }
}

// high_risk is fetched from the family member (fetch_from), and that fetch
// lands only after the familymember_id change - building the schedule from
// the old/empty high_risk would save 60-day rows for a high-risk member, and
// the server never rebuilds them. So read it from the member directly.
async function memberHighRisk(values, ctx) {
  try {
    const res = await ctx.call('frappe.client.get_value', {
      doctype: 'Family members',
      filters: values.familymember_id,
      fieldname: 'high_risk',
    })
    return res?.high_risk ?? null
  } catch {
    return values.high_risk
  }
}

// Latest call wins: disease, familymember_id and the fetched high_risk can
// all fire within a moment of each other, and Desk would add the year of
// visits once per event that saw an empty table.
let scheduleSeq = 0

async function generateVisitSchedule(values, ctx) {
  const seq = ++scheduleSeq
  if (!values.familymember_id || (values.ncd_followup || []).length) {
    await calculateNextVisitDate(values, ctx)
    return
  }

  const highRisk = await memberHighRisk(values, ctx)
  const policy = await getPolicy(ctx, highRisk)
  if (!policy) return
  if (seq !== scheduleSeq || !values.familymember_id || (values.ncd_followup || []).length) return

  // Pending visits from the master: first one interval from today.
  const rows = []
  let visitDate = addDays(today(), policy.interval_days)
  for (let i = 0; i < policy.window_count; i++) {
    rows.push({ date: visitDate, status: 'Pending' })
    visitDate = addDays(visitDate, policy.interval_days)
  }
  if (!Array.isArray(values.ncd_followup)) values.ncd_followup = []
  values.ncd_followup.push(...rows)
  await calculateNextVisitDate(values, ctx)
}

let nextDateSeq = 0

function setNextDate(values, date) {
  values.next_followup_date = date
  values.next_followup_date_auto = date
}

async function calculateNextVisitDate(values, ctx) {
  const seq = ++nextDateSeq

  // The server empties both dates on save once the patient has died (and
  // the field is hidden then), so show that straight away.
  if (values.status === 'Death') {
    setNextDate(values, null)
    return
  }

  // next_followup_date differing from the last auto value means the user
  // set it by hand - leave it alone.
  const current = values.next_followup_date
  const lastAuto = values.next_followup_date_auto
  if (current && lastAuto && current !== lastAuto) return

  const datedRows = (values.ncd_followup || []).filter((row) => row.date)
  if (!datedRows.length) return

  // Next visit due is the earliest visit not yet marked Completed.
  const pendingRows = datedRows.filter((row) => row.status !== 'Completed')
  if (pendingRows.length) {
    setNextDate(values, pendingRows.reduce((earliest, row) => (row.date < earliest ? row.date : earliest), pendingRows[0].date))
    return
  }

  // Every visit done: one interval after the latest.
  const lastDate = datedRows.reduce((latest, row) => (row.date > latest ? row.date : latest), datedRows[0].date)
  const policy = await getPolicy(ctx, values.high_risk)
  if (!policy || seq !== nextDateSeq) return
  setNextDate(values, addDays(lastDate, policy.interval_days))
}

export default {
  getLinkQuery(fieldname) {
    // NCD tracking is only for members above 30 (the server refuses others).
    if (fieldname === 'familymember_id') return { filters: { age: ['>', 30] } }
    return null
  },

  async onFieldChange(fieldname, values, ctx) {
    if (fieldname === 'phone_number') warnIfNotDigits(values.phone_number)
    if (fieldname === 'disease' || fieldname === 'high_risk' || fieldname === 'familymember_id') {
      await generateVisitSchedule(values, ctx)
    }
    if (fieldname === 'status') await calculateNextVisitDate(values, ctx)
  },

  async onChildFieldChange(tableField, fieldname, row, values, ctx) {
    if (tableField === 'ncd_followup' && (fieldname === 'date' || fieldname === 'status')) {
      await calculateNextVisitDate(values, ctx)
    }
  },

  async onChildRowRemove(tableField, removedRows, values, ctx) {
    if (tableField === 'ncd_followup') await calculateNextVisitDate(values, ctx)
  },
}
