
// backend/controllers/classes.controller.js

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_UPDATE_FIELDS = [
    "academic_year_id",
    "class_teacher_id",
    "grade_level",
    "section",
    "room_number",
    "capacity"
];

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

// Validate academic year
async function validateAcademicYear(academicYearId) {
    if (
        typeof academicYearId !== "string" ||
        !UUID_REGEX.test(academicYearId)
    ) {
        return { valid: false };
    }

    const { data, error } = await supabase
        .from("academic_years")
        .select("id")
        .eq("id", academicYearId)
        .maybeSingle();

    if (error) throw error;

    return { valid: Boolean(data) };
}

// Validate assigned teacher
async function validateClassTeacher(teacherId) {
    if (teacherId === null) {
        return { valid: true };
    }

    if (
        typeof teacherId !== "string" ||
        !UUID_REGEX.test(teacherId)
    ) {
        return { valid: false, message: "Invalid class teacher ID." };
    }

    const { data, error } = await supabase
        .from("teachers")
        .select("id, status")
        .eq("id", teacherId)
        .maybeSingle();

    if (error) throw error;

    if (!data) {
        return { valid: false, message: "Class teacher not found." };
    }

    if (data.status !== "active") {
        return {
            valid: false,
            message: "Only active teachers can be assigned to a class."
        };
    }

    return { valid: true };
}

// Validate class fields
function validateClassFields(fields, isCreate = false) {
    if (
        isCreate &&
        (!fields.academic_year_id ||
         !fields.grade_level ||
         !fields.section)
    ) {
        return "Academic year, grade level, and section are required.";
    }

    if (
        "grade_level" in fields &&
        (
            typeof fields.grade_level !== "string" ||
            !fields.grade_level.trim()
        )
    ) {
        return "Please provide a valid grade level.";
    }

    if (
        "section" in fields &&
        (
            typeof fields.section !== "string" ||
            !fields.section.trim()
        )
    ) {
        return "Please provide a valid section.";
    }

    if ("room_number" in fields && fields.room_number !== null) {
        if (typeof fields.room_number !== "string") {
            return "Room number must be a string or null.";
        }

        fields.room_number = fields.room_number.trim() || null;
    }

    if (
        "capacity" in fields &&
        (
            !Number.isInteger(fields.capacity) ||
            fields.capacity <= 0
        )
    ) {
        return "Class capacity must be a positive integer.";
    }

    if ("grade_level" in fields) {
        fields.grade_level = fields.grade_level.trim();
    }

    if ("section" in fields) {
        fields.section = fields.section.trim();
    }

    return null;
}

// GET ALL CLASSES
async function getAllClasses(req, res) {
    try {
        const { data, error } = await supabase
            .from("classes")
            .select("*")
            .order("grade_level", { ascending: true })
            .order("section", { ascending: true });

        if (error) throw error;

        return res.status(200).json({
            success: true,
            count: data.length,
            classes: data
        });
    } catch (error) {
        console.error("Get classes error:", error.message);
        return sendError(res, 500, "Unable to retrieve classes.");
    }
}

// GET CLASS BY ID
async function getClassById(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid class ID.");
        }

        const { data, error } = await supabase
            .from("classes")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Class not found.");
        }

        return res.status(200).json({
            success: true,
            class: data
        });
    } catch (error) {
        console.error("Get class error:", error.message);
        return sendError(res, 500, "Unable to retrieve class.");
    }
}

// CREATE CLASS
async function createClass(req, res) {
    try {
        if (
            !req.body ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {
            return sendError(res, 400, "A valid request body is required.");
        }

        const allowedFields = [
            "academic_year_id",
            "class_teacher_id",
            "grade_level",
            "section",
            "room_number",
            "capacity"
        ];

        const unexpectedFields = Object.keys(req.body).filter(
            field => !allowedFields.includes(field)
        );

        if (unexpectedFields.length > 0) {
            return sendError(res, 400, "Request contains unsupported fields.");
        }

        const classData = { ...req.body };

        const validationError = validateClassFields(classData, true);

        if (validationError) {
            return sendError(res, 400, validationError);
        }

        // Check academic year
        const academicYear = await validateAcademicYear(
            classData.academic_year_id
        );

        if (!academicYear.valid) {
            return sendError(res, 400, "Academic year not found or invalid.");
        }

        // Check assigned teacher
        if ("class_teacher_id" in classData) {
            const teacher = await validateClassTeacher(
                classData.class_teacher_id
            );

            if (!teacher.valid) {
                return sendError(res, 400, teacher.message);
            }
        }

        const { data, error } = await supabase
            .from("classes")
            .insert(classData)
            .select()
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "This grade and section already exist for the selected academic year."
                );
            }

            if (error.code === "23503") {
                return sendError(res, 400, "Invalid academic year or teacher reference.");
            }

            if (error.code === "23514") {
                return sendError(res, 400, "Class data violates a database constraint.");
            }

            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Class created successfully.",
            class: data
        });
    } catch (error) {
        console.error("Create class error:", error.message);
        return sendError(res, 500, "Unable to create class.");
    }
}

// UPDATE CLASS
async function updateClass(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid class ID.");
        }

        if (
            !req.body ||
            typeof req.body !== "object" ||
            Array.isArray(req.body)
        ) {
            return sendError(res, 400, "A valid request body is required.");
        }

        const unexpectedFields = Object.keys(req.body).filter(
            field => !ALLOWED_UPDATE_FIELDS.includes(field)
        );

        if (unexpectedFields.length > 0) {
            return sendError(res, 400, "Request contains unsupported fields.");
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

        const validationError = validateClassFields(updates);

        if (validationError) {
            return sendError(res, 400, validationError);
        }

        // Check class existence
        const { data: existingClass, error: fetchError } = await supabase
            .from("classes")
            .select("id")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existingClass) {
            return sendError(res, 404, "Class not found.");
        }

        // Check academic year if being changed
        if ("academic_year_id" in updates) {
            const academicYear = await validateAcademicYear(
                updates.academic_year_id
            );

            if (!academicYear.valid) {
                return sendError(res, 400, "Academic year not found or invalid.");
            }
        }

        // Check teacher if being changed
        if ("class_teacher_id" in updates) {
            const teacher = await validateClassTeacher(
                updates.class_teacher_id
            );

            if (!teacher.valid) {
                return sendError(res, 400, teacher.message);
            }
        }

        const { data, error } = await supabase
            .from("classes")
            .update(updates)
            .eq("id", id)
            .select()
            .maybeSingle();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "This grade and section already exist for the selected academic year."
                );
            }

            if (error.code === "23503") {
                return sendError(res, 400, "Invalid academic year or teacher reference.");
            }

            if (error.code === "23514") {
                return sendError(res, 400, "Class data violates a database constraint.");
            }

            throw error;
        }

        if (!data) {
            return sendError(res, 404, "Class not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Class updated successfully.",
            class: data
        });
    } catch (error) {
        console.error("Update class error:", error.message);
        return sendError(res, 500, "Unable to update class.");
    }
}

// DELETE CLASS
async function deleteClass(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid class ID.");
        }

        // Check whether class exists
        const { data: existingClass, error: fetchError } = await supabase
            .from("classes")
            .select("id, grade_level, section")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existingClass) {
            return sendError(res, 404, "Class not found.");
        }

        // Prevent deletion when students are assigned
        const { count, error: studentsError } = await supabase
            .from("students")
            .select("id", { count: "exact", head: true })
            .eq("class_id", id);

        if (studentsError) throw studentsError;

        if (count > 0) {
            return sendError(
                res,
                409,
                "This class has assigned students. Reassign them before deleting the class."
            );
        }

        const { data, error } = await supabase
            .from("classes")
            .delete()
            .eq("id", id)
            .select("id, grade_level, section")
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Class not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Class deleted successfully.",
            class: data
        });
    } catch (error) {
        console.error("Delete class error:", error.message);
        return sendError(res, 500, "Unable to delete class.");
    }
}

module.exports = {
    getAllClasses,
    getClassById,
    createClass,
    updateClass,
    deleteClass
};

