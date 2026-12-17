// Copyright (c) 2026, tech4socialsector@azimpremjifoundation.org and contributors
// For license information, please see license.txt

frappe.ui.form.on("NCD", {
	onload(frm) {
		if (frm.is_new() && !frm.doc.health_worker_name) {
			frappe.call({
				method: "chw.api.get_current_health_worker",
			}).then((r) => {
				if (r.message) {
					frm.set_value("health_worker_name", r.message);
				}
			});
		}

		frm.set_query("familymember_id", () => {
			return {
				filters: {
					age: [">", 30],
				},
			};
		});
	},
	phone_number(frm) {
		if (frm.doc.phone_number && !/^\d*$/.test(frm.doc.phone_number)) {
			frappe.msgprint({
				title: __("Invalid Phone Number"),
				message: __("Letters are not allowed. Please enter numbers only."),
				indicator: "red",
			});
		}
	},
	disease(frm) {
		generate_visit_schedule(frm);
	},
	high_risk(frm) {
		generate_visit_schedule(frm);
	},
	familymember_id(frm) {
		generate_visit_schedule(frm);
	},
	ncd_followup_remove(frm) {
		calculate_next_ncd_visit_date(frm);
	},
});

frappe.ui.form.on("NCD Followup Child", {
	date(frm) {
		calculate_next_ncd_visit_date(frm);
	},
	status(frm) {
		calculate_next_ncd_visit_date(frm);
	},
});

// Interval and visit count come from the Visit Schedule Master (NCD).
function get_policy(frm) {
	return frappe
		.call({
			method: "chw.chw_master.visit_schedule.get_interval_policy_for_js",
			args: { applies_to: "NCD", high_risk: frm.doc.high_risk || "" },
		})
		.then((r) => r.message || null);
}

function generate_visit_schedule(frm) {
	if (!frm.doc.familymember_id || (frm.doc.ncd_followup || []).length) {
		calculate_next_ncd_visit_date(frm);
		return;
	}

	get_policy(frm).then((policy) => {
		if (!policy) {
			return;
		}
		let visit_date = frappe.datetime.add_days(frappe.datetime.get_today(), policy.interval_days);
		for (let i = 0; i < policy.window_count; i++) {
			frm.add_child("ncd_followup", { date: visit_date, status: "Pending" });
			visit_date = frappe.datetime.add_days(visit_date, policy.interval_days);
		}
		frm.refresh_field("ncd_followup");
		calculate_next_ncd_visit_date(frm);
	});
}

function calculate_next_ncd_visit_date(frm) {
	const current = frm.doc.next_followup_date;
	const last_auto = frm.doc.next_followup_date_auto;
	if (current && last_auto && current !== last_auto) {
		// user has manually overridden the date; leave it alone
		return;
	}

	const dated_rows = (frm.doc.ncd_followup || []).filter((row) => row.date);
	if (!dated_rows.length) {
		return;
	}

	const pending_rows = dated_rows.filter((row) => row.status !== "Completed");

	const set_next_date = (calculated_date) => {
		frm.set_value("next_followup_date", calculated_date);
		frm.set_value("next_followup_date_auto", calculated_date);
	};

	if (pending_rows.length) {
		// next visit due is the earliest visit not yet marked Completed
		const next_date = pending_rows.reduce((earliest, row) => (row.date < earliest ? row.date : earliest), pending_rows[0].date);
		set_next_date(next_date);
		return;
	}

	const last_date = dated_rows.reduce((latest, row) => (row.date > latest ? row.date : latest), dated_rows[0].date);
	get_policy(frm).then((policy) => {
		if (policy) {
			set_next_date(frappe.datetime.add_days(last_date, policy.interval_days));
		}
	});
}
