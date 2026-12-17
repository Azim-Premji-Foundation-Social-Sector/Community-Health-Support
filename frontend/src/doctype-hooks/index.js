import alcoholUseDisorder from './alcoholUseDisorder'
import ancFollowUp from './ancFollowUp'
import birthRegistration from './birthRegistration'
import child6wTo1Year from './child6wTo1Year'
import childGrowthMonitoring from './childGrowthMonitoring'
import clinicalEvaluation from './clinicalEvaluation'
import commonMentalDisorder from './commonMentalDisorder'
import familyMembers from './familyMembers'
import householdProfile from './householdProfile'
import mainScreeningForm from './mainScreeningForm'
import ncd from './ncd'
import opioidsUseDisorder from './opioidsUseDisorder'
import outreachClinic from './outreachClinic'
import pnc from './pnc'
import postpartum from './postpartum'
import preconception from './preconception'
import tbScreening from './tbScreening'
import pregnancyRegistration from './pregnancyRegistration'
import severeMentalDisorder from './severeMentalDisorder'
import socioDemographicForm from './socioDemographicForm'

// Registry mapping doctype name -> hook module. Each module re-implements
// the doctype's Desk form script (frappe.ui.form.on(...)), which doesn't
// run in this Vue app. DoctypeForm.vue calls, when present:
//
//   onLoad(values, ctx)              new record, once, before defaults
//   onAfterLoad(values, ctx)         Desk "refresh": form opened (new or
//                                    saved record) and again after each save
//   onFieldChange(fieldname, values, ctx)
//                                    a field of the record changed (typed,
//                                    fetched, or set by another hook)
//   onChildFieldChange(tableField, fieldname, row, values, ctx)
//                                    a field of an existing row changed;
//                                    `row` is the live row - set values on it
//   onChildRowAdd(tableField, row, idx, values, ctx)
//                                    Desk <table>_add; row already has its
//                                    field defaults (e.g. status "Pending")
//   onChildRowRemove(tableField, removedRows, values, ctx)
//                                    Desk <table>_remove
//   getLinkQuery(fieldname, values, { row, tableField })
//                                    Desk set_query -> { filters } / { query }
//   rowClass(tableField, row, values) CSS class for a grid row (highlighting)
//   fieldClass(fieldname, values)     CSS class for a field's wrapper
//   onButtonClick(fieldname, values, ctx)
//                                    a Button field clicked; ctx also has
//                                    save() -> name | null, router, isDirty
//   submitLabel, submittedLabel       (strings) a submittable form's Submit
//                                    button and its locked badge, e.g.
//                                    "Finish evaluation" / "Finished"
//
// `values` is the reactive record (set fields on it directly); ctx is
// { isNew, call, toast, meta, getField(fieldname) }. Hooks may be async;
// values set after an await are picked up like any other change.
const HOOKS = {
  'Alcohol Use Disorder': alcoholUseDisorder,
  'ANC Follow-up': ancFollowUp,
  'Birth Registration': birthRegistration,
  'Child 6w to 1 Year Reg and Followup': child6wTo1Year,
  'Child Growth Monitoring': childGrowthMonitoring,
  'Clinical Evaluation': clinicalEvaluation,
  'Common Mental Disorder': commonMentalDisorder,
  'Family members': familyMembers,
  'Household profile': householdProfile,
  'Main Screening Form': mainScreeningForm,
  NCD: ncd,
  'Opioids Use Disorder': opioidsUseDisorder,
  'TB Screening': tbScreening,
  'Outreach Clinic': outreachClinic,
  PNC: pnc,
  'Postpartum Reg and Followup': postpartum,
  'Preconception Reg and Followup': preconception,
  'Pregnancy Registration': pregnancyRegistration,
  'Severe Mental Disorder': severeMentalDisorder,
  'Socio-Demographic and Identification Form': socioDemographicForm,
}

export function getDoctypeHooks(doctype) {
  return HOOKS[doctype] || null
}
