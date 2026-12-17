// Copyright (c) 2026, tech4socialsector@azimpremjifoundation.org and contributors
// For license information, please see license.txt

frappe.ui.form.on("TB Screening", {
	setup(frm) {
		// Only the members of this household can have the symptoms.
		frm.set_query("symptom_person", () => ({ filters: { hhid: frm.doc.hhid || "" } }));
	},
	hhid(frm) {
		frm.set_value("symptom_person", "");
	},
});
