// Ports chw/tb_care/doctype/tb_screening/tb_screening.js (the Desk form
// script) into the Vue app's hook contract - see doctype-hooks/index.js.
// The server (tb_screening.py) recomputes the symptom count and checks the
// action on save; this only keeps the form consistent while it is filled.

const SYMPTOMS = [
  'cough_2_weeks', 'cough_phlegm', 'cough_blood', 'long_fever', 'night_sweats',
  'weight_loss', 'loss_of_appetite', 'weakness', 'chest_pain', 'breathing_difficulty',
]

const ticked = (values) => SYMPTOMS.filter((f) => values[f]).length

export default {
  // Only the members of this household can be the person with symptoms.
  getLinkQuery(fieldname, values) {
    if (fieldname === 'symptom_person') return { filters: { hhid: values.hhid || '' } }
    return null
  },

  async onFieldChange(fieldname, values) {
    if (fieldname === 'hhid') values.symptom_person = ''
    if (SYMPTOMS.includes(fieldname)) {
      values.symptom_count = ticked(values)
      // "No symptoms" can't stand next to a ticked symptom.
      if (values.symptom_count) values.action_no_symptoms = 0
      else values.symptom_person = ''
    }
    if (fieldname === 'action_no_symptoms' && values.action_no_symptoms) {
      // Ticking "No symptoms" means nothing else was done.
      values.action_referred = 0
      values.action_advised = 0
      values.referral_date = null
    }
  },
}
