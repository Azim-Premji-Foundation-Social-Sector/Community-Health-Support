# Copyright (c) 2026, chw and contributors
# For license information, please see license.txt

from frappe.model.document import Document


class SocioDemographicandIdentificationForm(Document):
	def validate(self):
		# One diagnosis from the tick boxes, the most severe first.
		self.diagnosis = next(
			(label for field, label in (("smd", "SMD"), ("aud", "AUD"), ("cmd", "CMD"), ("oud", "OUD")) if self.get(field)),
			"",
		)
