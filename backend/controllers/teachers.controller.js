
// backend/controllers/teachers.controller.js

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_UPDATE_FIELDS = [
    "employee_id",
    "full_name",
    "email",
    "phone",
    "qualification",
    "joining_date",
    "status"
];

const ALLOWED_STATUSES = ["active", "inactive"];

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

// GET ALL TEACHERS
async function getAllTeachers(req, res) {
    try {
        const { data, error } = await supabase
            .from("teachers")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        return res.status(200).json({
            success: true,
            count: data.length,
            teachers: data
        });
    } catch (error) {
        console.error("Get teachers error:", error.message);
        return sendError(res, 500, "Unable to retrieve teachers.");
    }
}

// GET TEACHER BY ID
async function getTeacherById(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid teacher ID.");
        }

        const { data, error } = await supabase
            .from("teachers")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Teacher not found.");
        }

        return res.status(200).json({
            success: true,
            teacher: data
        });
    } catch (error) {
        console.error("Get teacher error:", error.message);
        return sendError(res, 500, "Unable to retrieve teacher.");
    }
}


// UPDATE TEACHER
async function updateTeacher(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid teacher ID.");
        }

        if (
            !req.body ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {
            return sendError(res, 400, "A valid request body is required.");
        }

        const updates = {};

        for (const field of ALLOWED_UPDATE_FIELDS) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return sendError(res, 400, "No valid fields provided for update.");
        }

        // Validate full name
        if ("full_name" in updates) {
            if (
                typeof updates.full_name !== "string" ||
                !updates.full_name.trim() ||
                updates.full_name.trim().length > 150
            ) {
                return sendError(res, 400, "Please provide a valid full name.");
            }

            updates.full_name = updates.full_name.trim();
        }

        // Validate employee ID
        if ("employee_id" in updates) {
            if (
                typeof updates.employee_id !== "string" ||
                !updates.employee_id.trim() ||
                updates.employee_id.trim().length > 50
            ) {
                return sendError(res, 400, "Please provide a valid employee ID.");
            }

            updates.employee_id = updates.employee_id.trim();
        }

        // Validate email
        if ("email" in updates && updates.email !== null) {
            if (
                typeof updates.email !== "string" ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email.trim())
            ) {
                return sendError(res, 400, "Please provide a valid email address.");
            }

            updates.email = updates.email.trim().toLowerCase();
        }

        // Validate phone and qualification
        for (const field of ["phone", "qualification"]) {
            if (field in updates && updates[field] !== null) {
                if (
                    typeof updates[field] !== "string" ||
                    updates[field].length > (field === "phone" ? 30 : 100)
                ) {
                    return sendError(res, 400, `Invalid ${field}.`);
                }

                updates[field] = updates[field].trim() || null;
            }
        }

        // Validate joining date
        if (
            "joining_date" in updates &&
            updates.joining_date !== null &&
            updates.joining_date !== ""
        ) {
            const date = updates.joining_date;
            const parsed = new Date(`${date}T00:00:00.000Z`);

            if (
                typeof date !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                Number.isNaN(parsed.getTime()) ||
                parsed.toISOString().slice(0, 10) !== date
            ) {
                return sendError(res, 400, "Invalid joining date. Use YYYY-MM-DD.");
            }
        } else if ("joining_date" in updates) {
            updates.joining_date = null;
        }

        // Validate status
        if (
            "status" in updates &&
            !ALLOWED_STATUSES.includes(updates.status)
        ) {
            return sendError(res, 400, "Status must be active or inactive.");
        }

        // Get existing teacher record
        const { data: existingTeacher, error: fetchError } = await supabase
            .from("teachers")
            .select("id, profile_id")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existingTeacher) {
            return sendError(res, 404, "Teacher not found.");
        }

        // Update teacher record
        const { data, error } = await supabase
            .from("teachers")
            .update(updates)
            .eq("id", id)
            .select()
            .maybeSingle();

        if (error) {
            if (error.code === "23505") {
                return sendError(res, 409, "Employee ID or email is already in use.");
            }

            throw error;
        }

        // Synchronize linked profile
        if (existingTeacher.profile_id) {
            const profileUpdates = {};

            if ("full_name" in updates) {
                profileUpdates.full_name = updates.full_name;
            }

            if ("email" in updates) {
                profileUpdates.email = updates.email;
            }

            if (Object.keys(profileUpdates).length > 0) {
                const { error: profileError } = await supabase
                    .from("profiles")
                    .update(profileUpdates)
                    .eq("id", existingTeacher.profile_id);

                if (profileError) {
                    console.error(
                        "Teacher profile synchronization error:",
                        profileError.message
                    );

                    return res.status(500).json({
                        success: false,
                        message: "Teacher record updated, but profile synchronization failed."
                    });
                }
            }
        }

        return res.status(200).json({
            success: true,
            message: "Teacher and linked profile updated successfully.",
            teacher: data
        });

    } catch (error) {
        console.error("Update teacher error:", error.message);
        return sendError(res, 500, "Unable to update teacher.");
    }
}

// SOFT DELETE TEACHER
async function deleteTeacher(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid teacher ID.");
        }

        const { data, error } = await supabase
            .from("teachers")
            .update({ status: "inactive" })
            .eq("id", id)
            .select("id, full_name, employee_id, status")
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Teacher not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Teacher deactivated successfully.",
            teacher: data
        });
    } catch (error) {
        console.error("Delete teacher error:", error.message);
        return sendError(res, 500, "Unable to deactivate teacher.");
    }
}

module.exports = {
    getAllTeachers,
    getTeacherById,
    updateTeacher,
    deleteTeacher
};

