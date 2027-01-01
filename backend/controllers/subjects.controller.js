
// backend/controllers/subjects.controller.js


const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const sendError = (res, status, message) =>
    res.status(status).json({ success: false, message });

function validateSubject(body, partial = false) {
    const { name, code, description, is_active } = body;

    if (!partial || name !== undefined) {
        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100
        ) {
            return "Subject name is required and must not exceed 100 characters.";
        }
    }

    if (code !== undefined && code !== null &&
        (typeof code !== "string" || code.trim().length > 30)) {
        return "Subject code must not exceed 30 characters.";
    }

    if (description !== undefined && description !== null &&
        typeof description !== "string") {
        return "Description must be text.";
    }

    if (is_active !== undefined && typeof is_active !== "boolean") {
        return "is_active must be true or false.";
    }

    return null;
}

// GET /api/subjects
async function getAllSubjects(req, res) {
    try {
        const { data, error } = await supabase
            .from("subjects")
            .select("*")
            .order("name", { ascending: true });

        if (error) throw error;

        return res.status(200).json({
            success: true,
            count: data.length,
            subjects: data
        });
    } catch (error) {
        console.error("Get subjects error:", error.message);
        return sendError(res, 500, "Unable to retrieve subjects.");
    }
}

// GET /api/subjects/:id
async function getSubjectById(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid subject ID.");
        }

        const { data, error } = await supabase
            .from("subjects")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Subject not found.");
        }

        return res.status(200).json({
            success: true,
            subject: data
        });
    } catch (error) {
        console.error("Get subject error:", error.message);
        return sendError(res, 500, "Unable to retrieve subject.");
    }
}

// POST /api/subjects
async function createSubject(req, res) {
    try {
        const validationError = validateSubject(req.body);

        if (validationError) {
            return sendError(res, 400, validationError);
        }

        const payload = {
            name: req.body.name.trim(),
            code: req.body.code?.trim() || null,
            description: req.body.description?.trim() || null
        };

        if (req.body.is_active !== undefined) {
            payload.is_active = req.body.is_active;
        }

        const { data, error } = await supabase
            .from("subjects")
            .insert(payload)
            .select("*")
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "A subject with this name or code already exists."
                );
            }
            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Subject created successfully.",
            subject: data
        });
    } catch (error) {
        console.error("Create subject error:", error.message);
        return sendError(res, 500, "Unable to create subject.");
    }
}

// PUT /api/subjects/:id
async function updateSubject(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid subject ID.");
        }

        const validationError = validateSubject(req.body, true);

        if (validationError) {
            return sendError(res, 400, validationError);
        }

        const payload = {};

        if (req.body.name !== undefined) {
            payload.name = req.body.name.trim();
        }

        if (req.body.code !== undefined) {
            payload.code = req.body.code?.trim() || null;
        }

        if (req.body.description !== undefined) {
            payload.description = req.body.description?.trim() || null;
        }

        if (req.body.is_active !== undefined) {
            payload.is_active = req.body.is_active;
        }

        if (!Object.keys(payload).length) {
            return sendError(res, 400, "No valid fields supplied for update.");
        }

        const { data, error } = await supabase
            .from("subjects")
            .update(payload)
            .eq("id", id)
            .select("*")
            .maybeSingle();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "A subject with this name or code already exists."
                );
            }
            throw error;
        }

        if (!data) {
            return sendError(res, 404, "Subject not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Subject updated successfully.",
            subject: data
        });
    } catch (error) {
        console.error("Update subject error:", error.message);
        return sendError(res, 500, "Unable to update subject.");
    }
}

// DELETE /api/subjects/:id
async function deleteSubject(req, res) {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid subject ID.");
        }

        const { data, error } = await supabase
            .from("subjects")
            .delete()
            .eq("id", id)
            .select("id")
            .maybeSingle();

        if (error) {
            if (error.code === "23503") {
                return sendError(
                    res,
                    409,
                    "This subject is assigned to classes or examinations and cannot be deleted."
                );
            }
            throw error;
        }

        if (!data) {
            return sendError(res, 404, "Subject not found.");
        }

        return res.status(200).json({
            success: true,
            message: "Subject deleted successfully."
        });
    } catch (error) {
        console.error("Delete subject error:", error.message);

        if (error.code === "23503") {
            return sendError(
                res,
                409,
                "This subject is in use and cannot be deleted."
            );
        }

        return sendError(res, 500, "Unable to delete subject.");
    }
}

module.exports = {
    getAllSubjects,
    getSubjectById,
    createSubject,
    updateSubject,
    deleteSubject
};

