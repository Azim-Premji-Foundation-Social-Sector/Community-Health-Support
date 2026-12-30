import json

import frappe


def execute():
	"""The Main Screening Form table is close to MariaDB's row-size limit
	(65,535 bytes): its many Select columns were each varchar(140). The doctype
	now gives each Select a `length`, but Frappe adds new columns before it
	shrinks old ones, so on a site that is already near the limit the sync fails
	with "Row size too large". Shrink the existing columns first (this runs
	before the model sync) to the size the doctype JSON asks for, so the sync
	then finds nothing to resize and has room for new columns."""
	table = "Main Screening Form"
	if not frappe.db.table_exists(table):
		return

	path = frappe.get_app_path("chw", "cancer", "doctype", "main_screening_form", "main_screening_form.json")
	with open(path) as f:
		fields = json.load(f)["fields"]

	columns = {
		row[0]: row[1]
		for row in frappe.db.sql(
			"""select column_name, character_maximum_length from information_schema.columns
			where table_schema = database() and table_name = %s and data_type = 'varchar'""",
			f"tab{table}",
		)
	}

	changes = []
	for field in fields:
		if field.get("fieldtype") != "Select" or not field.get("length"):
			continue
		name = field["fieldname"]
		# Frappe never makes a varchar narrower than 64.
		size = max(int(field["length"]), 64)
		current = columns.get(name)
		if not current or current <= size:
			continue
		longest = frappe.db.sql(f"select max(char_length(`{name}`)) from `tab{table}`")[0][0] or 0
		if longest > size:
			# A value that long would be cut: leave the column, the sync reports it.
			continue
		changes.append(f"MODIFY COLUMN `{name}` varchar({size}) DEFAULT NULL")

	if changes:
		frappe.db.sql_ddl(f"ALTER TABLE `tab{table}` " + ", ".join(changes))
