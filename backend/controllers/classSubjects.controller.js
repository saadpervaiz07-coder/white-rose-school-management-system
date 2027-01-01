
// backend/controllers/classSubjects.controller.js


const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const sendError = (res, status, message) =>
    res.status(status).json({ success: false, message });

async function getTeacherId(profileId) {
    const { data, error } = await supabase
        .from("teachers")
        .select("id")
        .eq("profile_id", profileId)
        .eq("status", "active")
        .maybeSingle();

    if (error) throw error;

    return data?.id || null;
}

// GET /api/class-subjects
async function getAllClassSubjects(req, res) {
    try {
        let query = supabase
            .from("class_subjects")
            .select("*")
            .order("created_at", { ascending: false });

        if (req.user.role === "teacher") {
            const teacherId = await getTeacherId(req.user.id);

            if (!teacherId) {
                return sendError(res, 403, "Active teacher account not found.");
            }

            query = query.eq("teacher_id", teacherId);
        }

        const { data, error } = await query;

        if (error) throw error;

        return res.status(200).json({
            success: true,
            count: data.length,
            class_subjects: data
        });
    } catch (error) {
        console.error("Get class subjects error:", error.message);
        return sendError(res, 500, "Unable to retrieve class subjects.");
    }
}

// GET /api/class-subjects/:id
async function getClassSubjectById(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid class subject ID.");
        }

        let query = supabase
            .from("class_subjects")
            .select("*")
            .eq("id", id);

        if (req.user.role === "teacher") {
            const teacherId = await getTeacherId(req.user.id);

            if (!teacherId) {
                return sendError(res, 403, "Active teacher account not found.");
            }

            query = query.eq("teacher_id", teacherId);
        }

        const { data, error } = await query.maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Class subject not found.");
        }

        return res.status(200).json({
            success: true,
            class_subject: data
        });
    } catch (error) {
        console.error("Get class subject error:", error.message);
        return sendError(res, 500, "Unable to retrieve class subject.");
    }
}

// POST /api/class-subjects
async function createClassSubject(req, res) {
    try {
        const { class_id, subject_id, teacher_id = null } = req.body;

        if (
            !UUID_REGEX.test(class_id || "") ||
            !UUID_REGEX.test(subject_id || "") ||
            (teacher_id !== null && !UUID_REGEX.test(teacher_id))
        ) {
            return sendError(res, 400, "Valid class, subject and optional teacher IDs are required.");
        }

        const { data: classData, error: classError } = await supabase
            .from("classes")
            .select("id")
            .eq("id", class_id)
            .maybeSingle();

        if (classError) throw classError;

        if (!classData) {
            return sendError(res, 404, "Class not found.");
        }

        const { data: subjectData, error: subjectError } = await supabase
            .from("subjects")
            .select("id, is_active")
            .eq("id", subject_id)
            .maybeSingle();

        if (subjectError) throw subjectError;

        if (!subjectData || !subjectData.is_active) {
            return sendError(res, 400, "Subject does not exist or is inactive.");
        }

        if (teacher_id) {
            const { data: teacher, error: teacherError } = await supabase
                .from("teachers")
                .select("id, status")
                .eq("id", teacher_id)
                .maybeSingle();

            if (teacherError) throw teacherError;

            if (!teacher || teacher.status !== "active") {
                return sendError(res, 400, "An active teacher must be selected.");
            }
        }

        const { data, error } = await supabase
            .from("class_subjects")
            .insert({
                class_id,
                subject_id,
                teacher_id
            })
            .select("*")
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(res, 409, "This subject is already assigned to the class.");
            }
            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Subject assigned to class successfully.",
            class_subject: data
        });
    } catch (error) {
        console.error("Create class subject error:", error.message);
        return sendError(res, 500, "Unable to assign subject to class.");
    }
}

// PUT /api/class-subjects/:id
async function updateClassSubject(req, res) {
    try {
        const { id } = req.params;
        const { teacher_id } = req.body;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid class subject ID.");
        }

        if (
            teacher_id !== null &&
            (teacher_id === undefined || !UUID_REGEX.test(teacher_id))
        ) {
            return sendError(res, 400, "Provide a valid teacher ID or null.");
        }

        if (teacher_id) {
            const { data: teacher, error: teacherError } = await supabase
                .from("teachers")
                .select("id, status")
                .eq("id", teacher_id)
                .maybeSingle();

            if (teacherError) throw teacherError;

            if (!teacher || teacher.status !== "active") {
                return sendError(res, 400, "An active teacher must be selected.");
            }
        }

        const { data, error } = await supabase
            .from("class_subjects")
            .update({ teacher_id })
            .eq("id", id)
            .select("*")
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Class subject assignment not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Class subject assignment updated successfully.",
            class_subject: data
        });
    } catch (error) {
        console.error("Update class subject error:", error.message);
        return sendError(res, 500, "Unable to update class subject.");
    }
}

// DELETE /api/class-subjects/:id
async function deleteClassSubject(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid class subject ID.");
        }

        const { data, error } = await supabase
            .from("class_subjects")
            .delete()
            .eq("id", id)
            .select("id")
            .maybeSingle();

        if (error) {
            if (error.code === "23503") {
                return sendError(
                    res,
                    409,
                    "This assignment is used in an examination and cannot be deleted."
                );
            }
            throw error;
        }

        if (!data) {
            return sendError(res, 404, "Class subject assignment not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Class subject assignment deleted successfully."
        });
    } catch (error) {
        console.error("Delete class subject error:", error.message);
        return sendError(res, 500, "Unable to delete class subject.");
    }
}

module.exports = {
    getAllClassSubjects,
    getClassSubjectById,
    createClassSubject,
    updateClassSubject,
    deleteClassSubject
};

