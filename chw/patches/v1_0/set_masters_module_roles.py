import frappe

from chw.programmes import MASTERS_MODULE, MASTERS_ROLES

# Cancer roles that no longer exist (or were merged), taken off the Masters menu.
OLD_ROLES = {"Cancer Outreach Clinic Coordinator", "Cancer Doctor", "Cancer Nurse", "Cancer Worker"}


def execute():
	"""The Masters menu is shown to MASTERS_ROLES. The module's roles are only
	set when it is first made, so on a site that already has it: add the roles
	now in the list (Cancer Care Team, Cancer Program Coordinator) and drop the
	old Cancer ones. Roles added by hand are kept."""
	if not frappe.db.exists("App Module Setting", MASTERS_MODULE):
		return
	module = frappe.get_doc("App Module Setting", MASTERS_MODULE)
	roles = [r.role for r in module.get("roles") or [] if r.role not in OLD_ROLES]
	for role in MASTERS_ROLES:
		if role not in roles and frappe.db.exists("Role", role):
			roles.append(role)
	module.set("roles", [{"role": r} for r in roles])
	module.save(ignore_permissions=True)
