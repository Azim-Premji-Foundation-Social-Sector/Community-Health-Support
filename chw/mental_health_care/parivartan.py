"""Server side of the Parivartan forms (Mental Health Care module): what
their Desk scripts did on save, done here so a record saved from the CHW
app (Vue), Desk or the API comes out the same."""


def copy_needs_to_follow_up(doc, plan_table, follow_table="follow_up_form"):
	"""The treatment plan's unmet and partially met needs, as text in every
	follow-up row ("<need> (<priority>)", comma separated). A follow-up row
	is added when there is none, as the Desk script did."""
	unmet, partial = [], []
	for row in doc.get(plan_table) or []:
		need = (row.get("select_the_pationt_need") or "").strip().lower()
		text = f"{row.get('description')} ({row.get('priority')})"
		if need == "unmet need":
			unmet.append(text)
		elif need == "partially met":
			partial.append(text)
	unmet_text, partial_text = ", ".join(unmet), ", ".join(partial)
	if not doc.get(follow_table):
		doc.append(follow_table, {})
	for row in doc.get(follow_table):
		row.unmet_needs = unmet_text
		row.partially_met_needs = partial_text
