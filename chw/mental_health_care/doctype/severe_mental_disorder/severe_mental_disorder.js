// Copyright (c) 2026, chw and contributors
// For license information, please see license.txt

// ---- Client Script on the Parivartan site: "IDEAS Autofill" ----
// Severe Mental Disorder - Client Script (full working)
// Copy this entire block into your Severe Mental Disorder client script file.

/* Helpers */
function smd_safe_cint(v) {
    try { return cint(v) || 0; } catch(e) { return Number(v) || 0; }
}
function smd_set_if_changed(frm, fieldname, value) {
    // Avoid extra set_value calls when not necessary
    if (frm.doc[fieldname] !== value) {
        frm.set_value(fieldname, value);
    }
}

/* DOI scoring helper (IDEAS Duration of Illness) */
function smd_get_doi_score(raw_doi) {
    if (raw_doi === undefined || raw_doi === null || raw_doi === "") return 0;

    let years = 0;

    if (typeof raw_doi === "number" && isFinite(raw_doi)) {
        years = raw_doi;
    } else {
        // extract first number (handles "10+", "3.5", etc.)
        const m = String(raw_doi).trim().match(/(\d+(\.\d+)?)/);
        if (m) years = parseFloat(m[1]) || 0;
        if (String(raw_doi).includes("+") && years === 10) {
            years = 11; // treat "10+" as > 10
        }
    }

    if (years < 2) return 1;
    if (years >= 2 && years <= 5) return 2;
    if (years >= 6 && years <= 10) return 3;
    if (years > 10) return 4;
    return 0;
}

/* ------------------------------------------------------------------
   IDEAS Baseline: calculate global disability score & category
   - reads `ideas` child table (field optionsscoring)
   - uses duration_of_illness for DOI score
   - writes global_disability_score, global_disability_category, baseline_global_disability_score
   ------------------------------------------------------------------ */
function smd_calculate_ideas_baseline(frm) {
    let domain_total = 0;
    (frm.doc.ideas || []).forEach(row => {
        if (row.optionsscoring !== undefined && row.optionsscoring !== null && row.optionsscoring !== "") {
            domain_total += smd_safe_cint(row.optionsscoring);
        }
    });

    let doi_score = smd_get_doi_score(frm.doc.duration_of_illness);
    let global_score = domain_total + doi_score;

    smd_set_if_changed(frm, "global_disability_score", global_score);
    smd_set_if_changed(frm, "baseline_global_disability_score", global_score);

    let category = "";
    if (global_score === 0) category = "No Disability";
    else if (global_score >= 1 && global_score <= 6) category = "Mild Disability (< 40%)";
    else if (global_score >= 7 && global_score <= 13) category = "Moderate Disability (40–70%)";
    else if (global_score >= 14 && global_score <= 19) category = "Severe Disability (71–99%)";
    else if (global_score >= 20) category = "Profound Disability (100%)";

    smd_set_if_changed(frm, "global_disability_category", category);
}

/* ------------------------------------------------------------------
   IDEAS Endline: same logic but uses ideas_for_endline child table and
   duration_of_illness_in_years_for_endline field
   ------------------------------------------------------------------ */
function smd_calculate_ideas_endline(frm) {
    let domain_total = 0;
    (frm.doc.ideas_for_endline || []).forEach(row => {
        if (row.optionsscoring !== undefined && row.optionsscoring !== null && row.optionsscoring !== "") {
            domain_total += smd_safe_cint(row.optionsscoring);
        }
    });

    let doi_score = smd_get_doi_score(frm.doc.duration_of_illness_in_years_for_endline);
    let global_score = domain_total + doi_score;

    smd_set_if_changed(frm, "global_disability_score_for_endline", global_score);
    smd_set_if_changed(frm, "endline_global_disability_score", global_score);

    let category = "";
    if (global_score === 0) category = "No Disability";
    else if (global_score >= 1 && global_score <= 6) category = "Mild Disability (< 40%)";
    else if (global_score >= 7 && global_score <= 13) category = "Moderate Disability (40–70%)";
    else if (global_score >= 14 && global_score <= 19) category = "Severe Disability (71–99%)";
    else if (global_score >= 20) category = "Profound Disability (100%)";

    smd_set_if_changed(frm, "global_disability_category_for_endline", category);
}

/* ------------------------------------------------------------------
   Calculate overall change (Baseline vs Endline)
   - only computes when baseline exists (baseline_global_disability_score)
   - if baseline missing -> overall_change left blank
   ------------------------------------------------------------------ */
// function smd_calculate_overall_change(frm) {
//     const base = smd_safe_cint(frm.doc.baseline_global_disability_score);
//     const end = smd_safe_cint(frm.doc.endline_global_disability_score);

//     if (!base && !end) {
//         smd_set_if_changed(frm, "overall_change", "");
//         return;
//     }
//     // If baseline missing but end exists, we do not set overall_change (prevent misleading)
//     if (!base && end) {
//         // Keep blank (user must complete baseline before relying on this)
//         smd_set_if_changed(frm, "overall_change", "");
//         return;
//     }

//     let text = "No Change";
//     if (end < base) text = "Improved";
//     else if (end > base) text = "Worsened";

//     smd_set_if_changed(frm, "overall_change", text);
// }

/* ------------------------------------------------------------------
   Social Difficulty toggle helper
   - table_fieldname is the child table fieldname on the parent (e.g. "social_difficulty_checklist")
   - expects child field 'select_yes_or_no' to be a Select with string values "Yes"/"No" or similar
   ------------------------------------------------------------------ */
function smd_toggle_social_row(frm, table_fieldname, cdt, cdn) {
    const row = locals[cdt] && locals[cdt][cdn];
    if (!row) return;

    const sel = (row.select_yes_or_no || "").toString().trim();
    const grid = frm.fields_dict && frm.fields_dict[table_fieldname] && frm.fields_dict[table_fieldname].grid;
    const grid_row = grid ? grid.get_row(cdn) : null;
    if (!grid_row) return;

    if (sel.toLowerCase() === "no") {
        grid_row.toggle_editable("brief_description", false);
        grid_row.toggle_editable("intervention_details", false);
        frappe.model.set_value(cdt, cdn, "brief_description", "");
        frappe.model.set_value(cdt, cdn, "intervention_details", "");
    } else {
        // "Yes" or empty => editable
        grid_row.toggle_editable("brief_description", true);
        grid_row.toggle_editable("intervention_details", true);
    }

    grid_row.refresh();
}

/* ------------------------------------------------------------------
   Needs Assessment: ensure only one checkbox per row (not_relevant, met_need, unmet_need)
   table_fieldname example: "need_assessment" or "need_assessment_for_endline"
   ------------------------------------------------------------------ */
function smd_needs_only_one(frm, cdt, cdn, table_fieldname) {
    const row = locals[cdt] && locals[cdt][cdn];
    if (!row) return;

    if (row.not_relevant) {
        row.met_need = 0;
        row.unmet_need = 0;
    } else if (row.met_need) {
        row.not_relevant = 0;
        row.unmet_need = 0;
    } else if (row.unmet_need) {
        row.not_relevant = 0;
        row.met_need = 0;
    }

    frm.refresh_field(table_fieldname);
}

/* ------------------------------------------------------------------
   Auto-add lists for baseline & endline child tables
   These names come from your confirmation:
     ideas, ideas_for_endline,
     social_difficulty_checklist, social_difficulty_checklist_endline,
     need_assessment, need_assessment_for_endline
   ------------------------------------------------------------------ */
function smd_auto_add_rows_if_empty(frm) {
    // Only auto-add on NEW doc (prevents adding when editing existing doc)
    if (!frm.is_new()) return;

    // IDEAS baseline
   if (!frm.doc.ideas || !frm.doc.ideas.length) {

    let df = frappe.meta.get_docfield(
        "IDEAS",
        "domain_to_evaluate",
        frm.doc.name
    );

    if (df && df.options) {

        let items = df.options.split("\n");

        items.forEach(text => {

            if (text.trim()) {

                let r = frm.add_child("ideas");
                r.domain_to_evaluate = text;

            }

        });

        frm.refresh_field("ideas");

    }
}

    // IDEAS endline (ideas_for_endline)
    if (!frm.doc.ideas_for_endline || !frm.doc.ideas_for_endline.length) {

    let df = frappe.meta.get_docfield(
        "IDEAS Endline",
        "domain_to_evaluate",
        frm.doc.name
    );

    if (df && df.options) {

        let items = df.options.split("\n");

        items.forEach(text => {

            if (text.trim()) {

                let r = frm.add_child("ideas_for_endline");
                r.domain_to_evaluate = text;

            }

        });

        frm.refresh_field("ideas_for_endline");

    }
}

    // Social difficulty baseline
    if (!frm.doc.social_difficulty_checklist || !frm.doc.social_difficulty_checklist.length) {

    let df = frappe.meta.get_docfield(
        "SMD Social Difficulty Checklist",
        "social_difficulties",
        frm.doc.name
    );

    if (df && df.options) {

        let items = df.options.split("\n");

        items.forEach(text => {

            if (text.trim()) {

                let r = frm.add_child("social_difficulty_checklist");
                r.social_difficulties = text;

            }

        });

        frm.refresh_field("social_difficulty_checklist");

    }
}

    // Social difficulty endline
    if (!frm.doc.social_difficulty_checklist_endline || !frm.doc.social_difficulty_checklist_endline.length) {

    let df = frappe.meta.get_docfield(
        "SMD Social Dificulty for Endline",
        "social_difficulties",
        frm.doc.name
    );

    if (df && df.options) {

        let items = df.options.split("\n");

        items.forEach(text => {

            if (text.trim()) {

                let r = frm.add_child("social_difficulty_checklist_endline");
                r.social_difficulties = text;

            }

        });

        frm.refresh_field("social_difficulty_checklist_endline");

    }
}

    // Needs assessment baseline
    if (!frm.doc.need_assessment || !frm.doc.need_assessment.length) {

    let df = frappe.meta.get_docfield(
        "SMD Need Assessment",
        "description",
        frm.doc.name
    );

    if (df && df.options) {

        let items = df.options.split("\n");

        items.forEach(text => {

            if (text.trim()) {

                let r = frm.add_child("need_assessment");
                r.description = text;

            }

        });

        frm.refresh_field("need_assessment");

    }
}

    // Needs assessment endline
    if (!frm.doc.need_assessment_for_endline || !frm.doc.need_assessment_for_endline.length) {

    let df = frappe.meta.get_docfield(
        "SMD Need Assessment Endline",
        "description",
        frm.doc.name
    );

    if (df && df.options) {

        let items = df.options.split("\n");

        items.forEach(text => {

            if (text.trim()) {

                let r = frm.add_child("need_assessment_for_endline");
                r.description = text;

            }

        });

        frm.refresh_field("need_assessment_for_endline");

    }
}
}

/* ------------------------------------------------------------------
   Main doctype handlers
   ------------------------------------------------------------------ */
frappe.ui.form.on("Severe Mental Disorder", {

    onload(frm) {
        // Only auto-add rows on NEW docs
        smd_auto_add_rows_if_empty(frm);
    },

    refresh(frm) {
        // Do NOT recalculate here — only toggle editable
        (frm.doc.social_difficulty_checklist || []).forEach(r => {
            smd_toggle_social_row(frm, "social_difficulty_checklist", r.doctype, r.name);
        });
        (frm.doc.social_difficulty_checklist_endline || []).forEach(r => {
            smd_toggle_social_row(frm, "social_difficulty_checklist_endline", r.doctype, r.name);
        });
    },

    // Run calculations only when user saves
    validate(frm) {
        smd_calculate_ideas_baseline(frm);
        smd_calculate_ideas_endline(frm);
        // smd_calculate_overall_change(frm); // if you re-enable it later
    },

    // Recalculate baseline when DOI changed
    duration_of_illness(frm) {
        smd_calculate_ideas_baseline(frm);
    },

    // Recalculate endline when DOI changed
    duration_of_illness_in_years_for_endline(frm) {
        smd_calculate_ideas_endline(frm);
    }
});


/* ------------------------------------------------------------------
   Child table handlers: IDEAS baseline
   ------------------------------------------------------------------ */
frappe.ui.form.on("IDEAS", {
    optionsscoring(frm, cdt, cdn) {
        smd_calculate_ideas_baseline(frm);
        // smd_calculate_overall_change(frm);
    },
    form_render(frm, cdt, cdn) {
        // safe recalc if row rendered
        smd_calculate_ideas_baseline(frm);
    }
});

/* ------------------------------------------------------------------
   Child table handlers: IDEAS Endline
   ------------------------------------------------------------------ */
frappe.ui.form.on("IDEAS Endline", {
    optionsscoring(frm, cdt, cdn) {
        smd_calculate_ideas_endline(frm);
        // smd_calculate_overall_change(frm);
    },
    form_render(frm, cdt, cdn) {
        // safe recalc if row rendered
        smd_calculate_ideas_endline(frm);
    }
});

/* ------------------------------------------------------------------
   Child table handlers: Social Difficulty baseline
   ------------------------------------------------------------------ */
frappe.ui.form.on("SMD Social Difficulty Checklist", {
    select_yes_or_no(frm, cdt, cdn) {
        try { smd_toggle_social_row(frm, "social_difficulty_checklist", cdt, cdn); } catch(e){}
    },
    form_render(frm, cdt, cdn) {
        try { smd_toggle_social_row(frm, "social_difficulty_checklist", cdt, cdn); } catch(e){}
    }
});

/* ------------------------------------------------------------------
   Child table handlers: Social Difficulty endline
   ------------------------------------------------------------------ */
frappe.ui.form.on("SMD Social Dificulty for Endline", {
    select_yes_or_no(frm, cdt, cdn) {
        try { smd_toggle_social_row(frm, "social_difficulty_checklist_endline", cdt, cdn); } catch(e){}
    },
    form_render(frm, cdt, cdn) {
        try { smd_toggle_social_row(frm, "social_difficulty_checklist_endline", cdt, cdn); } catch(e){}
    }
});

// /* ------------------------------------------------------------------
//   Child table handlers: Needs Assessment baseline
//   ------------------------------------------------------------------ */
// frappe.ui.form.on("SMD Needs Assessment", {
//     not_relevant(frm, cdt, cdn) {
//         smd_needs_only_one(frm, cdt, cdn, "need_assessment");
//     },
//     met_need(frm, cdt, cdn) {
//         smd_needs_only_one(frm, cdt, cdn, "need_assessment");
//     },
//     unmet_need(frm, cdt, cdn) {
//         smd_needs_only_one(frm, cdt, cdn, "need_assessment");
//     }
// });

// /* ------------------------------------------------------------------
//   Child table handlers: Needs Assessment endline
//   ------------------------------------------------------------------ */
// frappe.ui.form.on("SMD Need Assessment Endline", {
//     not_relevant(frm, cdt, cdn) {
//         smd_needs_only_one(frm, cdt, cdn, "need_assessment_for_endline");
//     },
//     met_need(frm, cdt, cdn) {
//         smd_needs_only_one(frm, cdt, cdn, "need_assessment_for_endline");
//     },
//     unmet_need(frm, cdt, cdn) {
//         smd_needs_only_one(frm, cdt, cdn, "need_assessment_for_endline");
//     }
// });

// ---- Client Script on the Parivartan site: "Auto Fetching SMD" ----
frappe.ui.form.on("Severe Mental Disorder", {
    refresh(frm) {
        if (frm.doc.name_of_the_patient) {
            frm.refresh_field("name_of_the_patient");
        }
    }
});

// ---- Client Script on the Parivartan site: "Date Auto Fill" ----
frappe.ui.form.on("Severe Mental Disorder", {
    onload(frm) {

        // Fill only if empty
        if (!frm.doc.assessment_date) {
            frm.set_value("assessment_date", frappe.datetime.get_today());
        }

       
    }
});

// ---- Client Script on the Parivartan site: "SMD Treatment autofill" ----
frappe.ui.form.on("Severe Mental Disorder", {
    onload(frm) {
        // Run ONLY when creating a new document
        if (frm.is_new()) {

    if (!frm.doc.treatment_plan || !frm.doc.treatment_plan.length) {

        let df = frappe.meta.get_docfield(
            "SMD Treatment Plan",
            "description",
            frm.doc.name
        );

        if (df && df.options) {

            let items = df.options.split("\n");

            items.forEach(text => {

                if (text.trim()) {

                    let row = frm.add_child("treatment_plan");
                    row.description = text;

                }

            });

            frm.refresh_field("treatment_plan");

        }
    }
}
    }
});

// ---- Client Script on the Parivartan site: "Add a row automatically for Severe" ----
frappe.ui.form.on("Severe Mental Disorder", {
    onload(frm) {
        // Delay to bypass other failing scripts
        setTimeout(() => {
            add_symptom_rows(frm);
        }, 300); 
    },

    refresh(frm) {
        // Also try during refresh
        setTimeout(() => {
            add_symptom_rows(frm);
        }, 300);
    }
});

function add_symptom_rows(frm) {
    try {
        let fieldname = "symptoms";

        // if child table is empty → add 5 rows
        if (!frm.doc[fieldname] || frm.doc[fieldname].length === 0) {
            for (let i = 0; i < 5; i++) {
                frm.add_child(fieldname);
            }
            frm.refresh_field(fieldname);
            console.log("✔ 5 symptoms rows added");
        }
    } catch (e) {
        console.error("Row adding failed:", e);
    }
}

// ---- Client Script on the Parivartan site: "Treatment Plan Fetching SMD1" ----
// =======================================
// SMD — NEEDS SYNC LOGIC
// =======================================
frappe.ui.form.on("Severe Mental Disorder", {

    validate(frm) {
        frm.trigger("update_needs_data");
    },

    update_needs_data(frm) {

        let unmet_arr = [];
        let partial_arr = [];

        // STEP 1 — Collect needs from Treatment Plan
        (frm.doc.treatment_plan || []).forEach(row => {

            let need = row.select_the_pationt_need?.trim().toLowerCase();

            if (need === "unmet need") {
                unmet_arr.push(`${row.description} (${row.priority})`);
            }

            if (need === "partially met") {
                partial_arr.push(`${row.description} (${row.priority})`);
            }
        });

        // STEP 2 — Convert to combined text
        let unmet_combined = unmet_arr.join(", ");
        let partial_combined = partial_arr.join(", ");

        // STEP 3 — Assign to ALL rows in Follow Up Form
        (frm.doc.follow_up_form || []).forEach(r => {
            r.unmet_needs = unmet_combined;
            r.partially_met_needs = partial_combined;
        });

        // STEP 4 — Add 1 row if none exist
        if (!frm.doc.follow_up_form?.length) {
            let child = frm.add_child("follow_up_form");
            child.unmet_needs = unmet_combined;
            child.partially_met_needs = partial_combined;
        }

        // STEP 5 — Refresh UI
        frm.refresh_field("follow_up_form");
    }
});


// =======================================
// CHILD TABLE — SMD Treatment Plan
// =======================================
frappe.ui.form.on("SMD Treatment Plan", {

    form_render(frm) {
        frm.trigger("update_needs_data");
    },

    after_delete_row(frm) {
        frm.trigger("update_needs_data");
    },

    description(frm) {
        frm.trigger("update_needs_data");
    },

    select_the_pationt_need(frm) {
        frm.trigger("update_needs_data");
    },

    priority(frm) {
        frm.trigger("update_needs_data");
    }
});


// =======================================
// CHILD TABLE — SMD Follow Up Form
// =======================================
frappe.ui.form.on("SMD Follow Up Form", {

    form_render(frm) {
        frm.trigger("update_needs_data");
    },

    after_delete_row(frm) {
        frm.trigger("update_needs_data");
    }
});
