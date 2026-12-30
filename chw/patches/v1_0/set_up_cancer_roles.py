import frappe

ROLES = ["Cancer Social Worker", "Cancer Care Team", "Cancer Program Coordinator"]


def execute():
	"""The Cancer app has three roles: Cancer Social Worker, Cancer Care Team and
	Cancer Program Coordinator. "Cancer Worker" (the old field-worker role) becomes
	Cancer Social Worker - merged into it if that role already exists, so every
	user who had it keeps their access. Runs before the model sync so the
	permissions in the doctypes have the roles to point at."""
	if frappe.db.exists("Role", "Cancer Worker"):
		if frappe.db.exists("Role", "Cancer Social Worker"):
			frappe.rename_doc("Role", "Cancer Worker", "Cancer Social Worker", force=True, merge=True)
		else:
			frappe.rename_doc("Role", "Cancer Worker", "Cancer Social Worker", force=True)
	for role in ROLES:
		if not frappe.db.exists("Role", role):
			frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": 1}).insert(
				ignore_permissions=True
			)
