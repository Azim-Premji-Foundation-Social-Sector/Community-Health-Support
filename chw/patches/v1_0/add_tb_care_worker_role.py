import frappe


def execute():
	"""Role for someone who works in the TB programme only. Created before
	the model sync so the TB Screening permissions (and the TB Care Worker
	rows added to the shared forms and masters) have a role to point at."""
	if not frappe.db.exists("Role", "TB Care Worker"):
		frappe.get_doc({"doctype": "Role", "role_name": "TB Care Worker", "desk_access": 1}).insert(
			ignore_permissions=True
		)
