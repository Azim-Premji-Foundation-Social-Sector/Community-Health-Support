// Ports the Desk form script of the Socio-Demographic and Identification
// Form (chw/mental_health_care/doctype/socio_demographic_and_identification_form/
// socio_demographic_and_identification_form.js) into the Vue app's hook
// contract - see doctype-hooks/index.js.
//
// The CMD / SMD / AUD / OUD buttons show by the diagnosis tick boxes
// (depends_on in the DocType, SMD > AUD > CMD > OUD); a click saves this
// form if needed, then opens the patient's form of that kind, or a new one
// linked to this patient.

import { findModuleByDoctype } from '@/data/modules'
import { parseDate } from './utils'

const BUTTONS = {
  cmd_button: { doctype: 'Common Mental Disorder', patientField: 'patient_name' },
  smd_button: { doctype: 'Severe Mental Disorder', patientField: 'name_of_the_patient' },
  aud_button: { doctype: 'Alcohol Use Disorder', patientField: 'patient_name' },
  oud_button: { doctype: 'Opioids Use Disorder', patientField: 'name_of_the_patient' },
}

// Same order as the server (socio_demographic_and_identification_form.py).
function diagnosis(values) {
  if (values.smd) return 'SMD'
  if (values.aud) return 'AUD'
  if (values.cmd) return 'CMD'
  if (values.oud) return 'OUD'
  return ''
}

function ageOn(dob) {
  const d = parseDate(dob)
  if (!d) return null
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--
  return age
}

// District and state from India Post's public pincode service, as on Desk.
let pincodeSeq = 0
async function fillFromPincode(values, ctx) {
  const pincode = String(values.pincode || '').trim()
  if (!/^\d{6}$/.test(pincode)) return
  const seq = ++pincodeSeq
  try {
    const data = await fetch(`https://api.postalpincode.in/pincode/${pincode}`).then((r) => r.json())
    if (seq !== pincodeSeq) return
    const post = data?.[0]?.Status === 'Success' ? data[0].PostOffice?.[0] : null
    if (post) {
      values.district = post.District
      values.state = post.State
    } else {
      ctx.toast.error('Invalid Pincode')
      values.district = ''
      values.state = ''
    }
  } catch {
    // offline or the service is down - the boxes stay as typed
  }
}

async function openDiagnosisForm(target, sdif, ctx) {
  const find = async (filters) =>
    (await ctx.call('frappe.client.get_list', { doctype: target.doctype, filters, fields: ['name'], limit_page_length: 1 }))?.[0]?.name
  const existing = (await find({ pid: sdif })) || (await find({ [target.patientField]: sdif }))
  const mod = findModuleByDoctype(target.doctype)
  if (!mod) {
    ctx.toast.error(`${target.doctype} is not in this app's menu`)
    return
  }
  if (existing) ctx.router.push({ name: 'DoctypeForm', params: { doctypeRoute: mod.route, name: existing } })
  else ctx.router.push({ name: 'DoctypeNew', params: { doctypeRoute: mod.route }, query: { pid: sdif, [target.patientField]: sdif } })
}

export default {
  onAfterLoad(values) {
    const d = diagnosis(values)
    if (values.diagnosis !== d) values.diagnosis = d
  },

  onFieldChange(fieldname, values, ctx) {
    if (['cmd', 'smd', 'aud', 'oud'].includes(fieldname)) values.diagnosis = diagnosis(values)
    if (fieldname === 'patient_date_of_birth') {
      const age = ageOn(values.patient_date_of_birth)
      if (age != null) values.patient_age = age
    }
    if (fieldname === 'date_of_birth') {
      const age = ageOn(values.date_of_birth)
      if (age != null) values.age = age
    }
    if (fieldname === 'pincode') return fillFromPincode(values, ctx)
  },

  async onButtonClick(fieldname, values, ctx) {
    const target = BUTTONS[fieldname]
    if (!target) return
    let name = values.name
    if (ctx.isNew || ctx.isDirty) {
      name = await ctx.save()
      if (!name) return
    }
    await openDiagnosisForm(target, name, ctx)
  },
}
