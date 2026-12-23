# Copyright (c) 2026, TFSS and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt, now_datetime

# Each screening's tab, in the form's field order (see screening_fields).
SITE_TABS = {
	"oral": ("tab_2_tab", "breast_screening__questionnaire_tab"),
	"breast": ("breast_screening__questionnaire_tab", "cervical_screening_questionnaire_tab"),
	"cervical": ("cervical_screening_questionnaire_tab", None),
}
SITE_LABEL = {"oral": _("Oral"), "breast": _("Breast"), "cervical": _("Cervical")}


class MainScreeningForm(Document):
	def before_insert(self):
		# Completed By and the consent witness: the person who made the
		# screening, unless typed (the forms fill both on opening a new one).
		name = frappe.utils.get_fullname(frappe.session.user)
		if not self.completed_by:
			self.completed_by = name
		if self.consent_given == "Yes" and not self.consent_witness:
			self.consent_witness = name

	def validate(self):
		self.check_consent()
		self.calculate_bmi()
		self.check_finish()
		self.check_finished_after_referral()
		self.set_oral_screening_status()
		self.set_breast_screening_status()
		self.set_cervical_screening_status()

	# ---- Consent and who gets which screening ---------------------------

	def is_male(self):
		return self.gender == "Male"

	def site_applies(self, site):
		"""Breast and Cervical are for women only (shown for every gender
		except Male); all three need consent."""
		if self.consent_given != "Yes":
			return False
		return site == "oral" or not self.is_male()

	def site_open(self, site):
		"""All three screenings are open together once consent is Yes (Breast
		and Cervical only for women), and can be filled in any order - the
		form's tab depends_on says the same."""
		return self.site_applies(site)

	def check_consent(self):
		if self.consent_given == "No":
			if any(self.get(f"{site}_finished") for site in SITE_TABS):
				frappe.throw(_("Consent is No, so no screening can be finished."), title=_("No consent"))

	# ---- Finish ----------------------------------------------------------

	def screening_fields(self, site):
		"""The questions on a screening's tab (what Finish checks)."""
		start, end = SITE_TABS[site]
		names = [df.fieldname for df in self.meta.fields]
		a = names.index(start) + 1
		b = names.index(end) if end else len(names)
		skip = {"Section Break", "Column Break", "Tab Break", "HTML", "Heading"}
		return [
			df
			for df in self.meta.fields[a:b]
			if df.fieldtype not in skip and not df.read_only and not df.fieldname.startswith(f"{site}_finish")
		]

	def missing_to_finish(self, site):
		"""What still stops a screening from being finished. Read from the
		form itself: every question on the screening's tab that is required
		right now (Required, or its "Mandatory Depends On" is true) must be
		answered - and a "Not now" is not an answer. A question added later
		in Customize Form with a Mandatory Depends On is checked the same
		way, with no code change."""
		missing = []
		for df in self.screening_fields(site):
			if not self._required_now(df):
				continue
			value = self.get(df.fieldname)
			label = _(self.meta.get_label(df.fieldname))
			if df.fieldtype == "Select" and value == "Not now":
				missing.append(_("{0} (\"Not now\" can't be finished)").format(label))
			elif not value:
				missing.append(label)
		return missing

	def _get_missing_mandatory_fields(self):
		"""A question on a screening tab that is Required is not needed to
		save a draft: it is checked when the screening is finished
		(missing_to_finish). Everything else - consent, patient details -
		is still needed to save."""
		draft = {df.fieldname for site in SITE_TABS for df in self.screening_fields(site)}
		return [m for m in super()._get_missing_mandatory_fields() if m[0] not in draft]

	def _required_now(self, df):
		if df.reqd:
			return True
		rule = df.mandatory_depends_on
		return bool(rule) and _rule_is_true(rule, self)

	def check_finish(self):
		"""Finish is the final check, not a lock. A screening can be saved
		half-filled as long as Finish is not ticked; while it is ticked, every
		save has to pass the check (untick Finish to keep a draft). A finished
		screening can still be edited."""
		before = None if self.is_new() else self.get_doc_before_save()
		for site in SITE_TABS:
			flag = f"{site}_finished"
			was = bool(before and before.get(flag))
			now = bool(self.get(flag))

			if now and not self.site_applies(site):
				self.set(flag, 0)
				now = False

			if now:
				missing = self.missing_to_finish(site)
				if missing:
					frappe.throw(
						_("{0} screening can't be finished yet. Still needed: {1}. Untick Finish to save it as a draft.").format(
							SITE_LABEL[site], ", ".join(missing)
						),
						title=_("Not ready to finish"),
					)
				if not was:
					self.set(f"{site}_finished_on", now_datetime())
					self.set(f"{site}_finished_by", frappe.session.user)
			elif was:
				self.set(f"{site}_finished_on", None)
				self.set(f"{site}_finished_by", None)

	def calculate_bmi(self):
		# kg / m2, 1 decimal; empty without a height and a weight.
		height, weight = flt(self.height), flt(self.weight)
		self.bmi = round(weight / (height / 100) ** 2, 1) if height > 0 and weight > 0 else None

	def on_update(self):
		self.sync_clinical_evaluation()

	def sync_clinical_evaluation(self):
		# Keep an open (draft) Clinical Evaluation in step with the screening:
		# a site shows there only while it's finished with Referral = Yes, so
		# a later referral is added and an unticked / changed one is removed.
		# A submitted evaluation is locked and left alone.
		name = frappe.db.get_value(
			"Clinical Evaluation", {"main_screening_form": self.name, "docstatus": 0}, "name"
		)
		if not name:
			return
		referred = self.referred_sites()
		ce = frappe.db.get_value(
			"Clinical Evaluation",
			name,
			[f"{s}_referred" for s in REFERRAL_FIELDS] + [f"{s}_clinical_evaluation" for s in REFERRAL_FIELDS],
			as_dict=True,
		)
		changes = {}
		for site in REFERRAL_FIELDS:
			now = 1 if site in referred else 0
			question = f"{site}_clinical_evaluation"
			if int(ce[f"{site}_referred"] or 0) != now:
				changes[f"{site}_referred"] = now
				if now and ce[question] == "No":
					changes[question] = ""
			if not now and ce[question] != "No":
				changes[question] = "No"
		if changes:
			frappe.db.set_value("Clinical Evaluation", name, changes, update_modified=False)

	def check_finished_after_referral(self):
		# Once a screening's Referral is answered and nothing else is missing,
		# it's saved finished: Referral and Finish go together. A screening
		# still waiting on something (a "Not now", an empty answer) saves as
		# before; so does the save that reopens it (a coordinator unticking
		# Finish to correct it).
		before = None if self.is_new() else self.get_doc_before_save()
		for site, referral_field in REFERRAL_FIELDS.items():
			if not self.site_open(site) or self.get(f"{site}_finished") or not self.get(referral_field):
				continue
			if before and before.get(f"{site}_finished"):
				continue
			if self.missing_to_finish(site):
				continue
			frappe.throw(
				_("{0} screening: Referral is answered, so tick \"Finish {1} screening\" before saving.").format(
					SITE_LABEL[site], SITE_LABEL[site].lower()
				),
				title=_("Finish the screening"),
			)

	# ---- Status per screening -------------------------------------------

	def _status(self, site, not_screened, pending, referred):
		if not self.site_applies(site):
			return "Not Applicable" if self.consent_given == "Yes" else "Pending"
		if not_screened:
			return not_screened if self.get(f"{site}_finished") else "In Progress"
		if pending:
			return "Pending"
		if not self.get(f"{site}_finished"):
			return "In Progress"
		return "Moved to Clinical Evaluation" if referred else "Completed"

	def set_oral_screening_status(self):
		# "Not now" (or nothing yet) stays Pending until Yes or No is marked;
		# Completed / Moved to Clinical Evaluation only once finished.
		self.oral_screening_status = self._status(
			"oral",
			"Not Screened" if self.oral_examination == "No" else None,
			self.oral_examination != "Yes" and self.oral_examination != "No",
			self.refferal == "Yes",
		)

	def set_breast_screening_status(self):
		self.breast_screening_status = self._status(
			"breast",
			None,
			self.breast_symptoms not in ("Yes", "No"),
			self.breast_referral == "Yes",
		)

	def set_cervical_screening_status(self):
		# "Not now" on any cervical question keeps the screening open so it can be finished later
		pending = self.cervical_screening not in ("Done", "Not Done") or (
			self.cervical_screening == "Done"
			and "Not now" in (self.cervical_visual_inspection, self.hr_hpv_dna, self.cytology, self.visual_test)
		)
		self.cervical_screening_status = self._status(
			"cervical",
			"Not Done" if self.cervical_screening == "Not Done" else None,
			pending,
			self.cervical_referral == "Yes",
		)

	# ---- Clinical evaluation gate ------------------------------------------

	def is_referred(self):
		"""Referred for clinical evaluation: a screening finished with
		Referral = Yes ("Finishing this will move patient to clinical
		evaluation")."""
		return any(self.referred_sites())

	def referred_sites(self):
		return [
			site
			for site, referral_field in REFERRAL_FIELDS.items()
			if self.get(referral_field) == "Yes" and self.get(f"{site}_finished")
		]

	def onload(self):
		# Desk's form script hides the Clinical Evaluation connection with it.
		self.set_onload("clinical_evaluation_allowed", clinical_evaluation_allowed(self))


# Each screening's Referral question.
REFERRAL_FIELDS = {"oral": "refferal", "breast": "breast_referral", "cervical": "cervical_referral"}


def referred_condition(table="`tabMain Screening Form`"):
	"""SQL for is_referred(): at least one screening finished with Referral
	= Yes - for the Clinical Evaluation search (chw.cancer.queries)."""
	return "(" + " or ".join(
		f"({table}.`{field}` = 'Yes' and {table}.`{site}_finished` = 1)" for site, field in REFERRAL_FIELDS.items()
	) + ")"


def clinical_evaluation_allowed(screening):
	"""Show the Clinical Evaluation connection on a saved screening that is
	referred, or that already has a Clinical Evaluation (so existing ones
	stay reachable)."""
	if screening.is_new():
		return False
	return screening.is_referred() or bool(
		frappe.db.exists("Clinical Evaluation", {"main_screening_form": screening.name})
	)


def _differs(old, new, fieldtype):
	if fieldtype in ("Table", "Table MultiSelect"):
		def rows(value):
			return sorted(
				tuple(sorted((k, v) for k, v in (r.as_dict() if hasattr(r, "as_dict") else r).items() if k not in _ROW_META))
				for r in (value or [])
			)
		return rows(old) != rows(new)
	return (old or None) != (new or None) and str(old or "") != str(new or "")


_ROW_META = {"name", "owner", "creation", "modified", "modified_by", "parent", "parentfield", "parenttype", "idx", "docstatus", "doctype", "__islocal", "__unsaved"}


def _rule_is_true(rule, doc):
	"""A Depends On rule ("eval:doc.x==\"Yes\" && ...") worked out on the
	server. Only the forms used on this doctype: doc.field, ==, !=, &&, ||, !
	and ["a","b"].includes(doc.field)."""
	code = rule[5:] if rule.startswith("eval:") else rule
	code = re.sub(r"(\[[^\]]*\])\.includes\(\s*doc\.(\w+)\s*\)", r"(doc.\2 in \1)", code)
	code = code.replace("&&", " and ").replace("||", " or ")
	code = re.sub(r"!(?!=)", " not ", code)
	try:
		return bool(frappe.safe_eval(code, None, {"doc": frappe._dict(doc.as_dict())}))
	except Exception:
		return False
