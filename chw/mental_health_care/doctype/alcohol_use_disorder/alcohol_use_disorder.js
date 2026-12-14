// Copyright (c) 2026, chw and contributors
// For license information, please see license.txt

// ---- Client Script on the Parivartan site: "Auto fetching for AUD" ----
frappe.ui.form.on("Alcohol Used Disorder", {
    refresh(frm) {
        if (frm.doc.patient_name) {
            frm.refresh_field("patient_name");
        }
    }
});

// ---- Client Script on the Parivartan site: "AUD Question Auto Fetch" ----
// ---------- Alcohol Use Disorder Integrated Client Script ----------

const safe_cint = (v) => {
    try { return cint(v) || 0; } 
    catch(e) { return Number(v) || 0; }
};

frappe.ui.form.on("Alcohol Use Disorder", {
    onload(frm) {
        if (frm.is_new()) {
            // Mapping for auto-loading rows based on your JSON structure
            // [Child DocType Name, Fieldname with Options, Target Table Fieldname in Main Form]
            const tables_to_load = [
                ["AUD Dependence history", "symptom", "dependence_history"],
                ["Withdrawal History", "symptoms", "withdrawal_history"],
                ["AUD Impact on Life", "impact_on_life", "impact_on_life"],
                ["AUD WHO Disability Assessment Schedule", "question", "whodas_questions"],
                ["AUD WHO Disability Assessment Schedule Endline", "question", "whodas_questions_endline"],
                ["AUD Needs Assessment", "description", "needs_assessment"],
                ["AUD Need Assessment Endline", "description", "needs_assessment_checklist_endline"],
                ["AUD Social Difficulty", "questions", "social_difficulty_checklist"],
                ["AUD Social Difficulty Endline", "questions", "social_difficulty_checklist_endline"]
            ];

            tables_to_load.forEach(([dt, fn, tf]) => {
                if (!(frm.doc[tf] || []).length) {
                    load_child_rows(frm, dt, fn, tf);
                }
            });
        }
    },

    // 1. ASSIST Lite Baseline Triggers
    drink_containing_alcohol(frm) { frm.trigger("calc_assist_baseline"); },
    occasion(frm) { frm.trigger("calc_assist_baseline"); },
    tried_failed(frm) { frm.trigger("calc_assist_baseline"); },
    concern_about_your_drinking(frm) { frm.trigger("calc_assist_baseline"); },

    calc_assist_baseline(frm) {
        const get_val = (val) => (val && val.toLowerCase().includes("yes")) ? 1 : 0;
        let score = get_val(frm.doc.drink_containing_alcohol) +
                    get_val(frm.doc.occasion) +
                    get_val(frm.doc.tried_failed) +
                    get_val(frm.doc.concern_about_your_drinking);

        frm.set_value("subtotal", score);
        let cat = score <= 1 ? "Low" : score == 2 ? "Moderate" : "High";
        frm.set_value("assist_category", cat);
    },

    // 2. ASSIST Lite Endline Triggers
    containing(frm) { frm.trigger("calc_assist_endline"); },
    occasion_drink(frm) { frm.trigger("calc_assist_endline"); },
    failed(frm) { frm.trigger("calc_assist_endline"); },
    expressed(frm) { frm.trigger("calc_assist_endline"); },

    calc_assist_endline(frm) {
        const get_val = (val) => (val && val.toLowerCase().includes("yes")) ? 1 : 0;
        let score = get_val(frm.doc.containing) +
                    get_val(frm.doc.occasion_drink) +
                    get_val(frm.doc.failed) +
                    get_val(frm.doc.expressed);

        frm.set_value("total_alcohol", score);
        let cat = score <= 1 ? "Low" : score == 2 ? "Moderate" : "High";
        frm.set_value("category", cat);
    },

    // --- ASSIST v3.1 Baseline Triggers ---
    frequency(frm) { frm.trigger("calc_v31_baseline"); },
    desire(frm) { frm.trigger("calc_v31_baseline"); },
    problem(frm) { frm.trigger("calc_v31_baseline"); },
    failed_duties(frm) { frm.trigger("calc_v31_baseline"); },
    concern(frm) { frm.trigger("calc_v31_baseline"); },
    cut_down(frm) { frm.trigger("calc_v31_baseline"); },

    calc_v31_baseline(frm) {
        const get_score = (val) => {
            if (!val) return 0;
            let match = val.match(/-(\d+)$/);
            return match ? parseInt(match[1]) : 0;
        };

        let score = get_score(frm.doc.frequency) +
                    get_score(frm.doc.desire) +
                    get_score(frm.doc.problem) +
                    get_score(frm.doc.failed_duties) +
                    get_score(frm.doc.concern) +
                    get_score(frm.doc.cut_down);

        frm.set_value("sub", score);
        frm.set_value("assist_subtotal_baseline", score);

        let risk = "Lower Risk";
        if (score >= 11 && score <= 26) risk = "Moderate Risk";
        else if (score >= 27) risk = "High Risk";
        frm.set_value("asst_category", risk);
    },

    // --- ASSIST v3.1 Endline Triggers ---
    use_past_3_months(frm) { frm.trigger("calc_v31_endline"); },
    urge(frm) { frm.trigger("calc_v31_endline"); },
    prob(frm) { frm.trigger("calc_v31_endline"); },
    expected_duties(frm) { frm.trigger("calc_v31_endline"); },
    concern_alcohol(frm) { frm.trigger("calc_v31_endline"); },
    cut_down_failed(frm) { frm.trigger("calc_v31_endline"); },

    calc_v31_endline(frm) {
        const get_score = (val) => {
            if (!val) return 0;
            let match = val.match(/-(\d+)$/);
            return match ? parseInt(match[1]) : 0;
        };

        let score = get_score(frm.doc.use_past_3_months) +
                    get_score(frm.doc.urge) +
                    get_score(frm.doc.prob) +
                    get_score(frm.doc.expected_duties) +
                    get_score(frm.doc.concern_alcohol) +
                    get_score(frm.doc.cut_down_failed);

        frm.set_value("total", score);
        frm.set_value("assist_subtotal_endline", score);

        let risk = "Lower Risk";
        if (score >= 11 && score <= 26) risk = "Moderate Risk";
        else if (score >= 27) risk = "High Risk";
        frm.set_value("asst_cat", risk);
    }
});

// Helper function to fetch Select Options and create rows
function load_child_rows(frm, child_dt, child_fn, parent_tf) {
    frappe.model.with_doctype(child_dt, () => {
        let meta = frappe.get_meta(child_dt);
        let df = meta.fields.find(f => f.fieldname === child_fn);
        if (df && df.options) {
            df.options.split("\n").forEach(opt => {
                let cleaned = opt.trim();
                // Skip empty strings and the "Details" helper text
                if (cleaned && !cleaned.includes("Details")) {
                    let row = frm.add_child(parent_tf);
                    row[child_fn] = cleaned;
                }
            });
            frm.refresh_field(parent_tf);
        }
    });
}

// ---------- WHODAS BASELINE TRIGGERS ----------
frappe.ui.form.on("AUD WHO Disability Assessment Schedule", {
    score(frm, cdt, cdn) {
        let total = 0, count = 0;
        (frm.doc.whodas_questions || []).forEach(r => {
            total += safe_cint(r.score);
            count++;
        });
        frm.set_value("whodas_total", total);
        frm.set_value("who_baseline_total_score", total);

        let avg = count ? total / count : 0;
        let cat = avg < 2 ? "None" : avg < 3 ? "Mild" : avg < 4 ? "Moderate" : avg < 5 ? "Severe" : "Extreme";
        frm.set_value("whodas_category", cat); 
    }
});

// ---------- WHODAS ENDLINE TRIGGERS ----------
frappe.ui.form.on("AUD WHO Disability Assessment Schedule Endline", {
    score(frm, cdt, cdn) {
        let total = 0, count = 0;
        (frm.doc.whodas_questions_endline || []).forEach(r => {
            total += safe_cint(r.score);
            count++;
        });
        frm.set_value("whodas_total_score_endline", total);
        frm.set_value("who_endline_total_score", total);

        let avg = count ? total / count : 0;
        let cat = avg < 2 ? "None" : avg < 3 ? "Mild" : avg < 4 ? "Moderate" : avg < 5 ? "Severe" : "Extreme";
        frm.set_value("whodas_category_endline", cat);
    }
});

// ---- Client Script on the Parivartan site: "AUD Treatment plan auto fetch" ----
frappe.ui.form.on("Alcohol Use Disorder", {
    onload(frm) {

        // Questions for AUD Treatment Plan
        let df = frappe.meta.get_docfield(
    "AUD Treatment Plan",
    "description",
    frm.doc.name
);

if (frm.is_new() && !(frm.doc.description_of_needstreatment__domain || []).length) {

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {
            if (q.trim()) {
                let row = frm.add_child("description_of_needstreatment__domain");
                row.description = q;
            }
        });

        frm.refresh_field("description_of_needstreatment__domain");
    }
}
    }
});

// ---- Client Script on the Parivartan site: "Date autofetching for AUD" ----
frappe.ui.form.on("Alcohol Use Disorder", {
    onload: function(frm) {
        if (!frm.doc.assessment_date) {
            frm.set_value("assessment_date", frappe.datetime.get_today());
        }
    }
});

// ---- Client Script on the Parivartan site: "Add a row Automatically for Alcohol" ----
frappe.ui.form.on("Alcohol Use Disorder", {
    onload_post_render(frm) {

        let table_fieldname = "symptoms";   // <-- child table field name

        // Only add rows if table is empty
        if (!frm.doc[table_fieldname] || frm.doc[table_fieldname].length === 0) {

            for (let i = 0; i < 5; i++) {
                frm.add_child(table_fieldname, {
                    main_current_problems: "",
                    symptoms: "",
                    problem_behaviors: ""
                });
            }

            frm.refresh_field(table_fieldname);
        }
    }
});

// ---- Client Script on the Parivartan site: "Treatment Plan Fetching AUD1" ----
// =====================================
// AUD — NEEDS LOGIC (UNMET + PARTIALLY MET)
// =====================================
frappe.ui.form.on("Alcohol Use Disorder", {

    validate(frm) {
        frm.trigger("update_needs_data");
    },

    update_needs_data(frm) {

        let unmet_arr = [];
        let partial_arr = [];

        // STEP 1 — Collect needs from AUD Treatment Plan
        (frm.doc.description_of_needstreatment__domain || []).forEach(row => {

            let need = row.select_the_pationt_need?.trim().toLowerCase();

            if (need === "unmet need") {
                unmet_arr.push(`${row.description} (${row.priority})`);
            }

            if (need === "partially met") {
                partial_arr.push(`${row.description} (${row.priority})`);
            }
        });

        // STEP 2 — Convert lists to string
        let unmet_combined = unmet_arr.join(", ");
        let partial_combined = partial_arr.join(", ");

        // STEP 3 — Assign to ALL rows in Follow Up
        (frm.doc.follow_up_form || []).forEach(r => {
            r.unmet_needs = unmet_combined;
            r.partially_met_needs = partial_combined;
        });

        // STEP 4 — If no follow_up rows exist, add one
        if (!frm.doc.follow_up_form?.length) {
            let child = frm.add_child("follow_up_form");
            child.unmet_needs = unmet_combined;
            child.partially_met_needs = partial_combined;
        }

        // STEP 5 — Refresh UI
        frm.refresh_field("follow_up_form");
    }
});

// =====================================
// CHILD TABLE 1 — AUD Treatment Plan
// =====================================
frappe.ui.form.on("AUD Treatment Plan", {

    form_render(frm) { frm.trigger("update_needs_data"); },
    after_delete_row(frm) { frm.trigger("update_needs_data"); },

    description(frm) { frm.trigger("update_needs_data"); },
    select_the_pationt_need(frm) { frm.trigger("update_needs_data"); },
    priority(frm) { frm.trigger("update_needs_data"); }
});


// =====================================
// CHILD TABLE 2 — AUD Follow Up
// =====================================
frappe.ui.form.on("AUD Follow Up", {

    form_render(frm) { frm.trigger("update_needs_data"); },
    after_delete_row(frm) { frm.trigger("update_needs_data"); }
});
