
// backend/controllers/students.controller.js

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_GENDERS = ["male", "female", "other"];
const ALLOWED_STATUSES = ["active", "inactive", "graduated"];

const ALLOWED_FIELDS = [
    "class_id",
    "admission_number",
    "full_name",
    "date_of_birth",
    "gender",
    "email",
    "phone",
    "guardian_name",
    "guardian_phone",
    "address",
    "admission_date",
    "status"
];

function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

function handleDatabaseError(res, error) {
    console.error("Students database error:", error.message);

    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "A student with this admission number or email already exists."
        });
    }

    if (error.code === "23503") {
        return res.status(400).json({
            success: false,
            message: "The selected class or related record does not exist."
        });
    }

    if (error.code === "23514" || error.code === "22P02") {
        return res.status(400).json({
            success: false,
            message: "The supplied student information is invalid."
        });
    }

    return res.status(500).json({
        success: false,
        message: "A database error occurred while processing the student."
    });
}

// GET /api/students
// Retrieve all students
async function getAllStudents(req, res) {
    try {
        const { data, error } = await supabase
            .from("students")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            return handleDatabaseError(res, error);
        }

        return res.status(200).json({
            success: true,
            count: data.length,
            students: data
        });

    } catch (error) {
        console.error("Get students error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve students."
        });
    }
}

// GET /api/students/:id
// Retrieve a single student
async function getStudentById(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        const { data, error } = await supabase
            .from("students")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) {
            return handleDatabaseError(res, error);
        }

        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        return res.status(200).json({
            success: true,
            student: data
        });

    } catch (error) {
        console.error("Get student error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve student."
        });
    }
}

// PUT /api/students/:id
// Update student information
async function updateStudent(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        if (
            !req.body ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid update object is required."
            });
        }

        const updates = {};
        const unknownFields = Object.keys(req.body).filter(
            field => !ALLOWED_FIELDS.includes(field)
        );

        if (unknownFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Unsupported fields: ${unknownFields.join(", ")}`
            });
        }

        for (const field of ALLOWED_FIELDS) {
            if (!Object.prototype.hasOwnProperty.call(req.body, field)) {
                continue;
            }

            const value = req.body[field];

            if (field === "class_id") {
                if (value !== null &&
                    (typeof value !== "string" || !UUID_REGEX.test(value))) {
                    return res.status(400).json({
                        success: false,
                        message: "Class ID must be a valid UUID or null."
                    });
                }

                updates[field] = value;
                continue;
            }

            if (field === "date_of_birth" || field === "admission_date") {
                if (value !== null && !isValidDate(value)) {
                    return res.status(400).json({
                        success: false,
                        message: `${field} must use the YYYY-MM-DD date format.`
                    });
                }

                updates[field] = value;
                continue;
            }

            if (field === "gender") {
                if (
                    value !== null &&
                    !ALLOWED_GENDERS.includes(value)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Gender must be male, female, other, or null."
                    });
                }

                updates[field] = value;
                continue;
            }

            if (field === "status") {
                if (!ALLOWED_STATUSES.includes(value)) {
                    return res.status(400).json({
                        success: false,
                        message: "Status must be active, inactive, or graduated."
                    });
                }

                updates[field] = value;
                continue;
            }

            if (field === "admission_number" || field === "full_name") {
                if (typeof value !== "string" || !value.trim()) {
                    return res.status(400).json({
                        success: false,
                        message: `${field} cannot be empty.`
                    });
                }

                updates[field] = value.trim();
                continue;
            }

            if (value !== null && typeof value !== "string") {
                return res.status(400).json({
                    success: false,
                    message: `${field} must be a string or null.`
                });
            }

            updates[field] =
                typeof value === "string" ? value.trim() || null : value;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid student fields were provided for update."
            });
        }

        const { data, error } = await supabase
            .from("students")
            .update(updates)
            .eq("id", id)
            .select("*")
            .maybeSingle();

        if (error) {
            return handleDatabaseError(res, error);
        }

        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Student updated successfully.",
            student: data
        });

    } catch (error) {
        console.error("Update student error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update student."
        });
    }
}

// DELETE /api/students/:id
// Soft-delete: deactivate the student and preserve their history
async function deleteStudent(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        const { data, error } = await supabase
            .from("students")
            .update({ status: "inactive" })
            .eq("id", id)
            .select("id, admission_number, full_name, status")
            .maybeSingle();

        if (error) {
            return handleDatabaseError(res, error);
        }

        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Student deactivated successfully. Their attendance and fee history have been preserved.",
            student: data
        });

    } catch (error) {
        console.error("Delete student error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to deactivate student."
        });
    }
}

module.exports = {
    getAllStudents,
    getStudentById,
    updateStudent,
    deleteStudent
};

