// Copyright (c) 2026, chw and contributors
// For license information, please see license.txt

// ---- Client Script on the Parivartan site: "date to fill immediately" ----
frappe.ui.form.on("Common Mental Disorder", {
    onload(frm) {
        // Auto-set today's date only when creating a new form
        if (frm.is_new() && !frm.doc.assessment_date) {
            frm.set_value("assessment_date", frappe.datetime.get_today());
        }
    }
});
// for outcome date fill
frappe.ui.form.on("Common Mental Disorder", {
    onload(frm) {
        // Auto-set today's date only when creating a new form
        if (frm.is_new() && !frm.doc.date) {
            frm.set_value("date", frappe.datetime.get_today());
        }
    }
});

// ---- Client Script on the Parivartan site: "treatment plan field autofetch" ----
frappe.ui.form.on("Common Mental Disorder", {

    refresh(frm) {

        if (frm.doc.description_of_needstreatment__domain &&
            frm.doc.description_of_needstreatment__domain.length > 0) {
            return;
        }

        let df = frappe.meta.get_docfield(
            "Treatment Plan Session 1",
            "description",
            frm.doc.name
        );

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

});

// ---- Client Script on the Parivartan site: "Autofetch the Question for Common" ----
// ---------- Common Mental Disorder Client Script ----------

// small helpers
function safe_cint(v) { 
    try { return cint(v) || 0; } catch(e) { return Number(v) || 0; } 
}

function set_if_changed(frm, field, value) {
    if (frm.doc[field] !== value) frm.set_value(field, value);
}

// ---------- Load rows from Select options ----------
function load_rows_from_select(frm, child_doctype, fieldname, table_field) {
    let meta = frappe.get_meta(child_doctype);
    let df = meta.fields.find(f => f.fieldname === fieldname);

    if (df && df.options) {
        let items = df.options.split("\n");
        items.forEach(text => {
            if (text.trim()) {
                let row = frm.add_child(table_field);
                row[fieldname] = text;
            }
        });
        frm.refresh_field(table_field);
    }
}

// ------------------- Adding rows on new document -------------------
frappe.ui.form.on("Common Mental Disorder", {
    onload(frm) {
        if (frm.is_new()) {
            const mappings = [
                ["PHQ9 Question", "question", "phq9_questions"],
                ["GAD7 Question", "question", "gad7_questions"],
                ["WHODAS Question", "question", "whodas_questions"],
                ["PHQ Questions for Endline", "question", "phq_9_questions_for_endline"],
                ["GAD7 Question for Endline", "question", "gad_7_questions_for_endline"],
                ["WHODAS Question Endline", "question", "whodas_questions_endline"],
                ["Social Difficulty Checklist", "questions", "social_difficulty_checklist"],
                ["Social Difficulty Checklist Endline", "questions", "social_difficulty_checklist_endline"],
                ["Needs Assessment", "description", "needs_assessment"],
                ["Need Assessment Endline", "description", "needs_assessment_checklist_endline"]
            ];

            mappings.forEach(m => {
                if (!frm.doc[m[2]]?.length) {
                    load_rows_from_select(frm, m[0], m[1], m[2]);
                }
            });
        }
    }
});

// ------------------- PHQ9 SCORE BASELINE -------------------
frappe.ui.form.on("PHQ9 Question", {
    score(frm) {
        let total = 0;
        (frm.doc.phq9_questions || []).forEach(r => { total += safe_cint(r.score); });

        set_if_changed(frm, "phq_score", total);
        set_if_changed(frm, "phq_baseline_total_score", total);

        let cat = total <= 4 ? "No Depression" : total <= 9 ? "Mild Depression" : total <= 19 ? "Moderate Depression" : "Severe Depression";
        set_if_changed(frm, "phq_category", cat);
        calculate_overall_outcome(frm);
    }
});

// ------------------- PHQ9 SCORE ENDLINE (FIXED) -------------------
frappe.ui.form.on("PHQ Questions for Endline", {
    score(frm) {
        let total = 0;
        // FIXED: Now references endline table
        (frm.doc.phq_9_questions_for_endline || []).forEach(r => { total += safe_cint(r.score); });

        set_if_changed(frm, "phq_9_score_for_endline", total);
        set_if_changed(frm, "phq_9_endline_total_score", total);

        let cat = total <= 4 ? "No Depression" : total <= 9 ? "Mild Depression" : total <= 19 ? "Moderate Depression" : "Severe Depression";
        set_if_changed(frm, "phq_9_category_endline", cat);
        calculate_overall_outcome(frm);
    }
});

// ------------------- GAD7 SCORE BASELINE -------------------
frappe.ui.form.on("GAD7 Question", {
    score(frm) {
        let total = 0;
        (frm.doc.gad7_questions || []).forEach(r => { total += safe_cint(r.score); });

        set_if_changed(frm, "gad7_score", total);
        set_if_changed(frm, "gad_7_baseline_total_score", total);

        let cat = total <= 4 ? "No or Minimal Anxiety" : total <= 9 ? "Mild Anxiety" : total <= 14 ? "Moderate Anxiety" : "Severe Anxiety";
        set_if_changed(frm, "gad7_category", cat);
        calculate_overall_outcome(frm);
    }
});

// ------------------- GAD7 SCORE ENDLINE (FIXED) -------------------
frappe.ui.form.on("GAD7 Question for Endline", {
    score(frm) {
        let total = 0;
        // FIXED: Now references endline table
        (frm.doc.gad_7_questions_for_endline || []).forEach(r => { total += safe_cint(r.score); });

        set_if_changed(frm, "gad_7_score_for_endline", total);
        set_if_changed(frm, "gad_7_endline_total_score", total);

        let cat = total <= 4 ? "No or Minimal Anxiety" : total <= 9 ? "Mild Anxiety" : total <= 14 ? "Moderate Anxiety" : "Severe Anxiety";
        set_if_changed(frm, "gad_7_category_for_endline", cat);
        calculate_overall_outcome(frm);
    }
});

// ------------------- WHODAS SCORE BASELINE -------------------
frappe.ui.form.on("WHODAS Question", {
    score(frm) {
        let total = 0, count = 0;
        (frm.doc.whodas_questions || []).forEach(r => {
            total += safe_cint(r.score);
            count++;
        });

        set_if_changed(frm, "whodas_total", total);
        set_if_changed(frm, "who__baseline_total_score", total); // Verify double underscore in fieldname

        let avg = count ? total / count : 0;
        let cat = avg < 2 ? "None" : avg < 3 ? "Mild difficulty" : avg < 4 ? "Moderate difficulty" : avg < 5 ? "Severe difficulty" : "Extreme difficulty";
        set_if_changed(frm, "whodas_category", cat);
        calculate_overall_outcome(frm);
    }
});

// ------------------- WHODAS SCORE ENDLINE (FIXED) -------------------
frappe.ui.form.on("WHODAS Question Endline", {
    score(frm) {
        let total = 0, count = 0;
        // FIXED: Now references endline table
        (frm.doc.whodas_questions_endline || []).forEach(r => {
            total += safe_cint(r.score);
            count++;
        });

        set_if_changed(frm, "whodas_total_score_endline", total);
        set_if_changed(frm, "who_endline_total_score", total);

        let avg = count ? total / count : 0;
        let cat = avg < 2 ? "None" : avg < 3 ? "Mild difficulty" : avg < 4 ? "Moderate difficulty" : avg < 5 ? "Severe difficulty" : "Extreme difficulty";
        set_if_changed(frm, "whodas_category_endline", cat);
        calculate_overall_outcome(frm);
    }
});

// ------------------- Overall Outcome -------------------
function compare_two(base, end) {
    if (base === null || end === null || base === undefined || end === undefined) return null;
    const nb = Number(base), ne = Number(end);
    if (isNaN(nb) || isNaN(ne)) return null;

    if (ne < nb) return "Improved";
    if (ne > nb) return "Worsened";
    return "No Change";
}

function calculate_overall_outcome(frm) {
    let phq_base = frm.doc.phq_baseline_total_score ?? frm.doc.phq_score;
    let phq_end = frm.doc.phq_9_endline_total_score ?? frm.doc.phq_9_score_for_endline;

    let gad_base = frm.doc.gad_7_baseline_total_score ?? frm.doc.gad7_score;
    let gad_end = frm.doc.gad_7_endline_total_score ?? frm.doc.gad_7_score_for_endline;

    let who_base = frm.doc.who__baseline_total_score ?? frm.doc.whodas_total;
    let who_end = frm.doc.who_endline_total_score ?? frm.doc.whodas_total_score_endline;

    const res = [
        compare_two(phq_base, phq_end),
        compare_two(gad_base, gad_end),
        compare_two(who_base, who_end)
    ].filter(x => x !== null);

    if (!res.length) {
        set_if_changed(frm, "overall_change", "");
        return;
    }

    const improved = res.filter(r => r === "Improved").length;
    const worsened = res.filter(r => r === "Worsened").length;
    const nochange = res.filter(r => r === "No Change").length;

    let overall = "No Change";
    if (improved > worsened) overall = "Improved";
    else if (worsened > improved) overall = "Worsened";

    set_if_changed(frm, "overall_change", overall);
}

// ---- Client Script on the Parivartan site: "Add  a row automatically in common mental disorder" ----
frappe.ui.form.on("Common Mental Disorder", {
    onload_post_render(frm) {

        let fieldname = "symptoms"; // <-- change to your real fieldname

        // Only add rows if empty
        if (!frm.doc[fieldname] || frm.doc[fieldname].length === 0) {

            for (let i = 0; i < 5; i++) {
                frm.add_child(fieldname, {
                    main_current_problems: "",
                    symptoms: "",
                    problem_behaviors: ""
                });
            }

            frm.refresh_field(fieldname);
        }
    }
});

// ---- Client Script on the Parivartan site: "Treatment Plan Fetching CMD1" ----
// =====================================
// COMMON MENTAL DISORDER — NEEDS LOGIC
// =====================================
frappe.ui.form.on("Common Mental Disorder", {

    validate(frm) {
        frm.trigger("update_needs_data");
    },

    update_needs_data(frm) {

       let unmet_arr = [];
let partial_arr = [];

(frm.doc.description_of_needstreatment__domain || []).forEach(row => {

    let need = row.select_the_pationt_need?.trim().toLowerCase();

    if (need === "unmet need") {
        unmet_arr.push(`${row.description} (${row.priority})`);
    }

    if (need === "partially met") {
        partial_arr.push(`${row.description} (${row.priority})`);
    }
});

let unmet_combined = unmet_arr.join(", ");
let partial_combined = partial_arr.join(", ");

(frm.doc.follow_up_form || []).forEach(r => {
    r.unmet_needs = unmet_combined;
    r.partially_met_needs = partial_combined;
});

if (!frm.doc.follow_up_form?.length) {
    let child = frm.add_child("follow_up_form");
    child.unmet_needs = unmet_combined;
    child.partially_met_needs = partial_combined;
}

frm.refresh_field("follow_up_form");

    }
});


// =====================================
// CHILD TABLE 1 — Treatment Plan Session 1
// =====================================
frappe.ui.form.on("Treatment Plan Session 1", {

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


// =====================================
// CHILD TABLE 2 — Follow up Form
// =====================================
frappe.ui.form.on("Follow up Form", {

    form_render(frm) {
        frm.trigger("update_needs_data");
    },

    after_delete_row(frm) {
        frm.trigger("update_needs_data");
    }
});

// ---- Client Script on the Parivartan site: "Auto fetching CMD" ----
frappe.ui.form.on("Common Mental Disorder", {
    refresh(frm) {
        if (frm.doc.patient_name) {
            frm.refresh_field("patient_name");
        }
    }
});
