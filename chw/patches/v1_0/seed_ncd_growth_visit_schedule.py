import frappe


def execute():
	"""NCD and Child Growth Monitoring now read their visit cadence from the
	Visit Schedule Master instead of values hardcoded in their code. Register
	both programs and, only where a program has no record yet, seed the same
	cadence the code used before so nothing changes until someone edits it."""
	frappe.reload_doc("chw_master", "doctype", "visit_schedule_program")
	frappe.reload_doc("chw_master", "doctype", "visit_schedule_row")
	frappe.reload_doc("chw_master", "doctype", "visit_schedule_master")

	for doctype in ("NCD", "Child Growth Monitoring"):
		if not frappe.db.exists("Visit Schedule Program", doctype):
			frappe.get_doc({"doctype": "Visit Schedule Program", "target_doctype": doctype}).insert(
				ignore_permissions=True
			)

	if not frappe.db.exists("Visit Schedule Master", {"applies_to": "NCD"}):
		# Normal: every 60 days for a year (6 visits); High Risk: every 30 days (12 visits).
		for high_risk, days, count in (("No", 60, 6), ("Yes", 30, 12)):
			frappe.get_doc({
				"doctype": "Visit Schedule Master",
				"applies_to": "NCD",
				"schedule_type": "Continue",
				"high_risk": high_risk,
				"window_opens_day": days,
				"automatic_window_count": count,
				"risk_alert_within_days": 7,
			}).insert(ignore_permissions=True)

	if not frappe.db.exists("Visit Schedule Master", {"applies_to": "Child Growth Monitoring"}):
		doc = frappe.get_doc({
			"doctype": "Visit Schedule Master",
			"applies_to": "Child Growth Monitoring",
			"schedule_type": "Specific",
			"risk_alert_within_days": 7,
		})
		n = 0
		# Monthly (30 days) up to 5 years, then yearly from 6 to 11 years.
		for i in range(1, 61):
			n += 1
			day = i * 30
			doc.append("visit_rows", {
				"visit_number": n, "window_opens_day": day, "window_closes_day": day,
				"milestone_label": f"{i} Month" if i == 1 else f"{i} Months",
			})
		for years in range(6, 12):
			n += 1
			day = round(years * 365.25)
			doc.append("visit_rows", {
				"visit_number": n, "window_opens_day": day, "window_closes_day": day,
				"milestone_label": f"{years} Years",
			})
		doc.insert(ignore_permissions=True)
