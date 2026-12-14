// Copyright (c) 2026, chw and contributors
// For license information, please see license.txt

// ---- Client Script on the Parivartan site: "Based on the pincode District Should fetch" ----
frappe.ui.form.on("Socio-Demographic and Identification Form", {
    pincode(frm) {

        let pincode = frm.doc.pincode;

        if (pincode && pincode.length === 6) {

            fetch(`https://api.postalpincode.in/pincode/${pincode}`)
                .then(res => res.json())
                .then(data => {

                    if (data[0].Status === "Success") {

                        let post = data[0].PostOffice[0];

                        console.log("STATE FROM API:", post.State);

                        frm.set_value("district", post.District);

                        // 🔴 Replace "state" with your correct fieldname!
                        frm.set_value("state", post.State);
                    } 
                    else {
                        frappe.msgprint(__("Invalid Pincode"));
                        frm.set_value("district", "");
                        frm.set_value("state", "");
                    }
                });
        }
    }
});

// ---- Client Script on the Parivartan site: "Age calculation for patient" ----
frappe.ui.form.on('Socio-Demographic and Identification Form', {
    patient_date_of_birth: function(frm) {
        if (frm.doc.patient_date_of_birth) {
            let dob = new Date(frm.doc.patient_date_of_birth);
            let today = new Date();

            let age = today.getFullYear() - dob.getFullYear();
            let month = today.getMonth() - dob.getMonth();
            let day = today.getDate() - dob.getDate();

            // Adjust if birthday has not come this year
            if (month < 0 || (month === 0 && day < 0)) {
                age--;
            }

            frm.set_value('patient_age', age);
        }
    }
});

// Age Calculation for caregiver
frappe.ui.form.on('Socio-Demographic and Identification Form', {
    date_of_birth: function(frm) {
        if (frm.doc.date_of_birth) {
            let dob = new Date(frm.doc.date_of_birth);
            let today = new Date();

            let age = today.getFullYear() - dob.getFullYear();
            let month = today.getMonth() - dob.getMonth();
            let day = today.getDate() - dob.getDate();

            // Adjust if birthday hasn't come yet this year
            if (month < 0 || (month === 0 && day < 0)) {
                age--;
            }

            frm.set_value('age', age);
        }
    }
});

// ---- Client Script on the Parivartan site: "Button Redirection Script" ----
frappe.ui.form.on("Socio-Demographic and Identification Form", {

    // --------------------------------------------------
    // REFRESH
    // --------------------------------------------------
    refresh(frm) {

        // Always keep SDIF ID synced
        frm.trigger("sync_sdif_id");

        // Diagnosis field must NEVER hide
        frm.toggle_display("diagnosis", true);

        // Delay UI logic to avoid layout issues
        setTimeout(() => {
            frm.trigger("set_diagnosis_button");
            frm.trigger("bind_buttons");
        }, 100);
    },

    // --------------------------------------------------
    // CHECKBOX EVENTS
    // --------------------------------------------------
    cmd(frm) { frm.trigger("sync_diagnosis"); frm.trigger("set_diagnosis_button"); },
    smd(frm) { frm.trigger("sync_diagnosis"); frm.trigger("set_diagnosis_button"); },
    aud(frm) { frm.trigger("sync_diagnosis"); frm.trigger("set_diagnosis_button"); },
    oud(frm) { frm.trigger("sync_diagnosis"); frm.trigger("set_diagnosis_button"); },

    // --------------------------------------------------
    // KEEP SDIF ID = DOCUMENT NAME
    // --------------------------------------------------
    // sync_sdif_id(frm) {
    //     if (frm.doc.name && frm.doc.sdif_id !== frm.doc.name) {
    //         frm.set_value("sdif_id", frm.doc.name);
    //     }
    // },

    // --------------------------------------------------
    // ✅ PRIORITY-BASED CHECKBOX → DIAGNOSIS LOGIC (FIXED)
    // --------------------------------------------------
    sync_diagnosis(frm) {

        let diagnosis = "";

        // Priority order: SMD > AUD > CMD > OUD
        if (frm.doc.smd) {
            diagnosis = "SMD";
        }
        else if (frm.doc.aud) {
            diagnosis = "AUD";
        }
        else if (frm.doc.cmd) {
            diagnosis = "CMD";
        }
        else if (frm.doc.oud) {
            diagnosis = "OUD";
        }

        frm.set_value("diagnosis", diagnosis);
    },

    // --------------------------------------------------
    // SHOW ONLY RELEVANT BUTTON
    // --------------------------------------------------
    set_diagnosis_button(frm) {

        const buttons = ["cmd_button", "smd_button", "aud_button", "oud_button"];
        buttons.forEach(b => frm.toggle_display(b, false));

        if (frm.doc.smd) frm.toggle_display("smd_button", true);
        else if (frm.doc.aud) frm.toggle_display("aud_button", true);
        else if (frm.doc.cmd) frm.toggle_display("cmd_button", true);
        else if (frm.doc.oud) frm.toggle_display("oud_button", true);
    },

    // --------------------------------------------------
    // REDIRECTION LOGIC (UNCHANGED)
    // --------------------------------------------------
    bind_buttons(frm) {

        ["cmd_button", "smd_button", "aud_button", "oud_button"].forEach(btn => {
            frm.fields_dict[btn]?.$input?.off("click");
        });

        const PATIENT_FIELD = {
            "Common Mental Disorder": "patient_name",
            "Severe Mental Disorder": "name_of_the_patient",
            "Alcohol Use Disorder": "patient_name",
            "Opioids Use Disorder": "name_of_the_patient"
        };

        function openDiagnosis(doctype, sdif_name) {

            const link_field = PATIENT_FIELD[doctype];

            frappe.db.get_list(doctype, {
                filters: { pid: sdif_name },
                fields: ["name"],
                limit: 1
            }).then(res => {

                if (res.length) {
                    frappe.set_route("Form", doctype, res[0].name);
                } else {
                    frappe.db.get_list(doctype, {
                        filters: { [link_field]: sdif_name },
                        fields: ["name"],
                        limit: 1
                    }).then(res2 => {

                        if (res2.length) {
                            frappe.set_route("Form", doctype, res2[0].name);
                        } else {
                            frappe.new_doc(doctype, {
                                pid: sdif_name,
                                [link_field]: sdif_name
                            });
                        }
                    });
                }
            });
        }

        function saveAndOpen(doctype) {
            if (frm.is_new() || frm.is_dirty()) {
                frm.save().then(() => openDiagnosis(doctype, frm.doc.name));
            } else {
                openDiagnosis(doctype, frm.doc.name);
            }
        }

        frm.fields_dict.cmd_button?.$input.on("click", () =>
            saveAndOpen("Common Mental Disorder")
        );
        frm.fields_dict.smd_button?.$input.on("click", () =>
            saveAndOpen("Severe Mental Disorder")
        );
        frm.fields_dict.aud_button?.$input.on("click", () =>
            saveAndOpen("Alcohol Use Disorder")
        );
        frm.fields_dict.oud_button?.$input.on("click", () =>
            saveAndOpen("Opioids Use Disorder")
        );
    }
});
