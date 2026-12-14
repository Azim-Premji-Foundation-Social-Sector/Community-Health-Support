import frappe


def execute():
	"""Household profile and Family members get an on/off switch in every
	programme (Programme setup). Sites that were running before have no
	stored values, and an unset tick reads as off when the settings are
	saved. Store "on" everywhere so nothing disappears until someone
	switches it off."""
	from chw.programmes import CORE_FORMS, PROGRAMMES, core_field

	frappe.reload_doc("chw_master", "doctype", "app_setting")
	for key in PROGRAMMES:
		for doctype in CORE_FORMS:
			field = core_field(key, doctype)
			stored = frappe.db.sql("select 1 from tabSingles where doctype='App Setting' and field=%s", field)
			if not stored:
				frappe.db.set_single_value("App Setting", field, 1)
