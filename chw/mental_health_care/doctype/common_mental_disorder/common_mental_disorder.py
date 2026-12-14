# Copyright (c) 2026, chw and contributors
# For license information, please see license.txt

from frappe.model.document import Document

from chw.mental_health_care.parivartan import copy_needs_to_follow_up


class CommonMentalDisorder(Document):
	def validate(self):
		copy_needs_to_follow_up(self, "description_of_needstreatment__domain")
