import frappe


def execute():
	"""Same as enable_my_work_setting, for the TB programme: an unset tick
	reads as off once App Setting is saved, so store "on" for sites that
	were running before the TB switch existed."""
	frappe.reload_doc("chw_master", "doctype", "app_setting")
	stored = frappe.db.sql("select 1 from tabSingles where doctype='App Setting' and field='my_work_tb'")
	if not stored:
		frappe.db.set_single_value("App Setting", "my_work_tb", 1)
