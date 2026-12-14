// Copyright (c) 2026, chw and contributors
// For license information, please see license.txt

// ---- Client Script on the Parivartan site: "OUD clinical detail autofill" ----
frappe.ui.form.on("Opioids Use Disorder", {

    onload(frm) {

        // Only run before first save
        if (!frm.is_new()) return;

        // Prevent re-running inside onload
        if (frm._oudo_init_done) return;
        frm._oudo_init_done = true;

        // ============================================================
        // 1️⃣ Dependence History
        // ============================================================
        const dependence_items = [
            "Craving",
            "Physical",
            "Psychological",
            "Tolerance",
            "Preoccupation",
            "Control of opioid use",
            "Withdrawal",
            "Neglect",
        ];

        if (!(frm.doc.dependence_history || []).length) {
            dependence_items.forEach(q => {
                let row = frm.add_child("dependence_history");
                row.symptom = q;
            });
            frm.refresh_field("dependence_history");
        }

        // ============================================================
        // 2️⃣ Withdrawal History
        // ============================================================
        const withdrawal_items = [
            "<b>Simple</b>",
            "Sleep disturbances",
            "Body Ache",
            "Stretching of Limbs",
            "Abdominal Pain",
            "Sweating/ Perspiration",
            "Fatigue",
            "Restlessness",
            "<b>Complicated</b>",
            "Severe diarrhoea/vomiting",
            "Lacrymation",
            "Goosebumps",
            "Severe cramps",
        ];

        if (!(frm.doc.withdrawal_history || []).length) {
            withdrawal_items.forEach(q => {
                let row = frm.add_child("withdrawal_history");
                row.symptoms = q;
            });
            frm.refresh_field("withdrawal_history");
        }

        // ============================================================
        // 3️⃣ Impact On Life
        // ============================================================
        const impact_items = [
            "Health",
            "Family",
            "Occupation",
            "Financial",
            "Social",
            "Legal",
        ];

        if (!(frm.doc.impact_on_life || []).length) {
            impact_items.forEach(q => {
                let row = frm.add_child("impact_on_life");
                row.impact_on_life = q;
            });
            frm.refresh_field("impact_on_life");
        }

        // 👉 NO auto-save here.
        // User will save manually once they fill the form.
    }
});

// ---- Client Script on the Parivartan site: "OUD Questions Auto Fetch" ----
// Script 3 - OUD Questions Auto Fetch (FIXED)

// ---------- Helpers ----------
function get_score_value(v) {
    if (!v) return 0;
    if (typeof v === "string") {
        if (v.startsWith("Yes")) return 1;
        if (v.startsWith("No")) return 0;
    }
    return Number(v) || 0;
}

function get_assist_category(score) {
    if (score <= 1) return "Low";
    if (score === 2) return "Moderate";
    return "High";
}

function parse_score(v) {
    if (!v) return 0;
    if (typeof v === "string") {
        let n = parseInt(v.trim(), 10);
        return isNaN(n) ? 0 : n;
    }
    return Number(v) || 0;
}

function get_whodas_category(avg) {
    if (avg < 2) return "None";
    if (avg < 3) return "Mild difficulty";
    if (avg < 4) return "Moderate difficulty";
    if (avg < 5) return "Severe difficulty";
    return "Extreme difficulty";
}

// Only change field if value actually changed
function set_if_changed(frm, fieldname, value) {
    if (frm.doc[fieldname] !== value) {
        frm.set_value(fieldname, value);
    }
}

// ---------- ASSIST ----------
function calculate_assist_baseline(frm) {
    let subtotal =
        get_score_value(frm.doc.street_opioid) +
        get_score_value(frm.doc.occasion) +
        get_score_value(frm.doc.tried_failed);

    set_if_changed(frm, "subtotal", subtotal);
    set_if_changed(frm, "assist_category", get_assist_category(subtotal));
    set_if_changed(frm, "assist_subtotal_baseline", subtotal);
}

function calculate_assist_endline(frm) {
    let total =
        get_score_value(frm.doc.prescribed) +
        get_score_value(frm.doc.opioid) +
        get_score_value(frm.doc.expressed);

    set_if_changed(frm, "total_opioids", total);
    set_if_changed(frm, "category_opioids", get_assist_category(total));
    set_if_changed(frm, "assist_subtotal_endline", total);
}

// ---------- WHODAS ----------
function calculate_whodas_baseline(frm) {
    let total = 0;
    (frm.doc.whodas_questions || []).forEach(r => total += parse_score(r.score));
    set_if_changed(frm, "whodas_total", total);
    set_if_changed(frm, "whodas_category", get_whodas_category(total / 12));
    set_if_changed(frm, "who__baseline_total_score", total);
}

function calculate_whodas_endline(frm) {
    let total = 0;
    (frm.doc.whodas_questions_endline || []).forEach(r => total += parse_score(r.score));
    set_if_changed(frm, "whodas_total_score_endline", total);
    set_if_changed(frm, "whodas_category_endline", get_whodas_category(total / 12));
    set_if_changed(frm, "who_endline_total_score", total);
}

// ---------- Data loaders ----------
function load_whodas(frm) {

    let df = frappe.meta.get_docfield(
        "OUD WHO Disability Assessment Schedule",
        "question",
        frm.doc.name
    );

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {

            if (q.trim()) {

                let row = frm.add_child("whodas_questions");
                row.question = q;

            }

        });

        frm.refresh_field("whodas_questions");

    }
}

function load_whodas_endline(frm) {

    let df = frappe.meta.get_docfield(
        "OUD WHO Disability Assessment Endline",
        "question",
        frm.doc.name
    );

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {

            if (q.trim()) {

                let row = frm.add_child("whodas_questions_endline");
                row.question = q;

            }

        });

        frm.refresh_field("whodas_questions_endline");

    }
}

function load_social(frm) {

    let df = frappe.meta.get_docfield(
        "OUD Social Difficulty",
        "questions",
        frm.doc.name
    );

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {

            if (q.trim()) {

                let row = frm.add_child("social_difficulty_checklist");
                row.questions = q;

            }

        });

        frm.refresh_field("social_difficulty_checklist");

    }
}

function load_social_endline(frm) {

    let df = frappe.meta.get_docfield(
        "OUD Social Difficulty Endline",
        "questions",
        frm.doc.name
    );

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {

            if (q.trim()) {

                let row = frm.add_child("social_difficulty_checklist_endline");
                row.questions = q;

            }

        });

        frm.refresh_field("social_difficulty_checklist_endline");

    }
}

function load_needs(frm) {

    let df = frappe.meta.get_docfield(
        "OUD Need Assessment",
        "description",
        frm.doc.name
    );

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {

            if (q.trim()) {

                let row = frm.add_child("needs_assessment");
                row.description = q;

            }

        });

        frm.refresh_field("needs_assessment");

    }
}

function load_needs_endline(frm) {

    let df = frappe.meta.get_docfield(
        "OUD Need Assessment Endline",
        "description",
        frm.doc.name
    );

    if (df && df.options) {

        let questions = df.options.split("\n");

        questions.forEach(q => {

            if (q.trim()) {

                let row = frm.add_child("needs_assessment_checklist_endline");
                row.description = q;

            }

        });

        frm.refresh_field("needs_assessment_checklist_endline");

    }
}

// ---------- Main Doctype events ----------
frappe.ui.form.on("Opioids Use Disorder", {

    street_opioid: calculate_assist_baseline,
    occasion: calculate_assist_baseline,
    tried_failed: calculate_assist_baseline,

    prescribed: calculate_assist_endline,
    opioid: calculate_assist_endline,
    expressed: calculate_assist_endline,

    whodas_questions_remove: calculate_whodas_baseline,
    whodas_questions_endline_remove: calculate_whodas_endline,

    // Load static questions only once
    refresh(frm) {

        // Only run on NEW form and only once
        if (frm.is_new() && !frm._loaded_initial) {

            if (!frm.doc.whodas_questions?.length) load_whodas(frm);
            if (!frm.doc.whodas_questions_endline?.length) load_whodas_endline(frm);
            if (!frm.doc.social_difficulty_checklist?.length) load_social(frm);
            if (!frm.doc.social_difficulty_checklist_endline?.length) load_social_endline(frm);
            if (!frm.doc.needs_assessment?.length) load_needs(frm);
            if (!frm.doc.needs_assessment_checklist_endline?.length) load_needs_endline(frm);

            frm._loaded_initial = true;

            frm.refresh_fields();
        }
    },

    // CALCULATIONS happen only on save, not refresh
    validate(frm) {
        calculate_assist_baseline(frm);
        calculate_assist_endline(frm);
        calculate_whodas_baseline(frm);
        calculate_whodas_endline(frm);
    }

});

// Child table score events
frappe.ui.form.on("OUD WHO Disability Assessment Schedule", {
    score(frm) {
        calculate_whodas_baseline(frm);
    }
});
frappe.ui.form.on("OUD WHO Disability Assessment Endline", {
    score(frm) {
        calculate_whodas_endline(frm);
    }
});

// ---- Client Script on the Parivartan site: "Add a row automatically in Opioids" ----
// Script 6 - Add a row automatically in Opioids (FIXED)
frappe.ui.form.on("Opioids Use Disorder", {

    onload(frm) {
        if (!frm.is_new()) return;

        let table_fieldname = "symptoms";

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

// ---- Client Script on the Parivartan site: "Treatment Plan Fetching OUD1" ----
// =====================================
// OPIOIDS USED DISORDER — NEEDS LOGIC
// =====================================
frappe.ui.form.on("Opioids Use Disorder", {

    validate(frm) {
        frm.trigger("update_needs_data");
    },

    update_needs_data(frm) {

        let unmet_arr = [];
        let partial_arr = [];

        // STEP 1 — Collect data from OUD Treatment Plan
        (frm.doc.description_of_needstreatment__domain || []).forEach(row => {

            let need = row.select_the_pationt_need?.trim().toLowerCase();

            if (need === "unmet need") {
                unmet_arr.push(`${row.description} (${row.priority})`);
            }

            if (need === "partially met") {
                partial_arr.push(`${row.description} (${row.priority})`);
            }
        });

        // STEP 2 — Convert arrays to string
        let unmet_combined = unmet_arr.join(", ");
        let partial_combined = partial_arr.join(", ");

        // STEP 3 — Assign to ALL rows in OUD FollowUp
        (frm.doc.follow_up_form || []).forEach(r => {
            r.unmet_needs = unmet_combined;
            r.partially_met_needs = partial_combined;
        });

        // STEP 4 — If no rows, add one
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
// CHILD TABLE 1 — OUD Treatment Plan
// =====================================
frappe.ui.form.on("OUD Treatment Plan", {

    form_render(frm) { frm.trigger("update_needs_data"); },
    after_delete_row(frm) { frm.trigger("update_needs_data"); },

    description(frm) { frm.trigger("update_needs_data"); },
    select_the_pationt_need(frm) { frm.trigger("update_needs_data"); },
    priority(frm) { frm.trigger("update_needs_data"); }
});


// =====================================
// CHILD TABLE 2 — OUD FollowUp
// =====================================
frappe.ui.form.on("OUD FollowUp", {

    form_render(frm) { frm.trigger("update_needs_data"); },
    after_delete_row(frm) { frm.trigger("update_needs_data"); }
});

// ---- Client Script on the Parivartan site: "OUD treatment plan autofetch" ----
// Script 5 - OUD treatment plan autofetch (Dynamic)
frappe.ui.form.on("Opioids Use Disorder", {

    onload(frm) {

        if (!frm.is_new()) return;

        let table_field = "description_of_needstreatment__domain";

        if (frm.doc[table_field] && frm.doc[table_field].length > 0) {
            return;
        }

        let df = frappe.meta.get_docfield(
            "OUD Treatment Plan",
            "description",
            frm.doc.name
        );

        if (df && df.options) {

            let questions = df.options.split("\n");

            questions.forEach(q => {

                if (q.trim()) {

                    let row = frm.add_child(table_field);
                    row.description = q;

                }

            });

            frm.refresh_field(table_field);

        }

    }
});

// ---- Client Script on the Parivartan site: "Opioids Used Disorder Date Fetch" ----
frappe.ui.form.on('Opioids Use Disorder', {
onload(frm) {

        // Set today's date only for NEW forms
        if (frm.is_new() && !frm.doc.assessment_date) {
            frm.set_value("assessment_date", frappe.datetime.get_today());
        }

        // Always keep assessment_date read-only
        frm.set_df_property("assessment_date", "read_only", 1);
    }
})

// ---- Client Script on the Parivartan site: "Auto fetch OUD" ----
frappe.ui.form.on("Alcohol Use Disorder", {
    onload(frm) {
        if (frm.doc.patient_name && frm.is_new()) {
            frm.set_value("patient_name", frm.doc.patient_name);
        }
    }
});

// ---- Client Script on the Parivartan site: "Opioids Assist baseline and endline" ----
frappe.ui.form.on('Opioids Use Disorder', {

    refresh(frm) {
        calculate_baseline(frm);
        calculate_endline(frm);
    },

    // 🔹 BASELINE TRIGGERS
    use_ops(frm) { calculate_baseline(frm); },
    desire(frm) { calculate_baseline(frm); },
    problems(frm) { calculate_baseline(frm); },
    expected(frm) { calculate_baseline(frm); },
    concern(frm) { calculate_baseline(frm); },
    cut_down(frm) { calculate_baseline(frm); },

    // 🔹 ENDLINE TRIGGERS
    in_the_past_three_months_how_often_have_you_used_opioids(frm) { calculate_endline(frm); },
    urge(frm) { calculate_endline(frm); },
    prob(frm) { calculate_endline(frm); },
    failed_expectation(frm) { calculate_endline(frm); },
    relative_concern(frm) { calculate_endline(frm); },
    cut_down_failed(frm) { calculate_endline(frm); }
});


// COMMON FUNCTION
function get_score(value) {
    if (!value) return 0;

    let parts = value.split("-");
    return parseInt(parts[parts.length - 1]) || 0;
}


// 🔹 BASELINE
function calculate_baseline(frm) {

    let total = 0;

    total += get_score(frm.doc.use_ops);
    total += get_score(frm.doc.desire);
    total += get_score(frm.doc.problems);
    total += get_score(frm.doc.expected);
    total += get_score(frm.doc.concern);
    total += get_score(frm.doc.cut_down);

    frm.set_value("sub", total);
    frm.set_value("asst_category", get_category(total));
}


// 🔹 ENDLINE
function calculate_endline(frm) {

    let total = 0;

    total += get_score(frm.doc.in_the_past_three_months_how_often_have_you_used_opioids);
    total += get_score(frm.doc.urge);
    total += get_score(frm.doc.prob);
    total += get_score(frm.doc.failed_expectation);
    total += get_score(frm.doc.relative_concern);
    total += get_score(frm.doc.cut_down_failed);

    frm.set_value("total", total);
    frm.set_value("cat_assist", get_category(total));
}


// CATEGORY
function get_category(total) {

    if (total >= 0 && total <= 10) {
        return "Lower Risk";
    } else if (total >= 11 && total <= 26) {
        return "Moderate Risk";
    } else if (total >= 27) {
        return "High Risk";
    }

    return "";
}
