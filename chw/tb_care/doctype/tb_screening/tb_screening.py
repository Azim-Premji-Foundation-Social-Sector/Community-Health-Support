# Copyright (c) 2026, tech4socialsector@azimpremjifoundation.org and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from chw.api import fill_data_collector

SYMPTOM_FIELDS = [
	"cough_2_weeks", "cough_phlegm", "cough_blood", "long_fever", "night_sweats",
	"weight_loss", "loss_of_appetite", "weakness", "chest_pain", "breathing_difficulty",
]
ACTION_FIELDS = ["action_no_symptoms", "action_referred", "action_advised", "action_already_on_treatment"]


class TBScreening(Document):
	def validate(self):
		fill_data_collector(self)
		self.symptom_count = sum(1 for f in SYMPTOM_FIELDS if self.get(f))
		self.validate_actions()
		self.validate_symptom_person()

	def validate_actions(self):
		if self.symptom_count and self.action_no_symptoms:
			frappe.throw(_("\"No symptoms\" can't be ticked while symptoms are ticked above."))
		if not self.symptom_count and (self.action_referred or self.action_advised):
			frappe.throw(_("Tick the symptoms first. A referral needs at least one symptom."))
		if (self.action_referred or self.action_advised) and not self.referral_date:
			frappe.throw(_("Enter the date of referral."))
		if not any(self.get(f) for f in ACTION_FIELDS):
			frappe.throw(_("Tick the action taken by the CHW."))
		if not self.symptom_count and not self.action_no_symptoms and not self.action_already_on_treatment:
			frappe.throw(_("No symptoms ticked: tick \"No symptoms\" as the action."))

	def validate_symptom_person(self):
		if not self.symptom_count:
			self.symptom_person = None
			return
		if self.symptom_person and self.hhid:
			household = frappe.db.get_value("Family members", self.symptom_person, "hhid")
			if household and household != self.hhid:
				frappe.throw(_("{0} is not a member of household {1}.").format(self.symptom_person, self.hhid))
