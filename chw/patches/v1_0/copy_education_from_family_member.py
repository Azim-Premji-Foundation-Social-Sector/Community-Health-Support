import frappe


def execute():
	"""One time: Education on the Main Screening Form now comes from the Family
	member (fetch_from fmid.education). Copy it into the records already saved;
	a member with no Education leaves the screening's own value as it is."""
	frappe.db.sql(
		"""
		UPDATE `tabMain Screening Form` m
		JOIN `tabFamily members` f ON f.name = m.fmid
		SET m.education = f.education
		WHERE IFNULL(f.education, '') != ''
		AND IFNULL(m.education, '') != IFNULL(f.education, '')
		"""
	)
