
// backend/controllers/examinations.controller.js

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_TYPES = [
    "monthly",
    "midterm",
    "final",
    "quiz",
    "assessment",
    "other",
];

const VALID_STATUSES = [
    "draft",
    "scheduled",
    "completed",
    "published",
];

const isValidUUID = (value) =>
    typeof value === "string" && UUID_REGEX.test(value);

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

async function canManageClass(user, classId) {
    if (user.role === "admin") return true;
    if (user.role !== "teacher") return false;

    const teacherId = await getTeacherId(user.id);
    if (!teacherId) return false;

    const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("id, class_teacher_id")
        .eq("id", classId)
        .maybeSingle();

    if (classError) throw classError;
    if (!classData) return false;

    if (classData.class_teacher_id === teacherId) return true;

    const { data, error } = await supabase
        .from("class_subjects")
        .select("id")
        .eq("class_id", classId)
        .eq("teacher_id", teacherId)
        .limit(1);

    if (error) throw error;
    return Array.isArray(data) && data.length > 0;
}

async function canAccessExamination(user, examination) {
    return canManageClass(user, examination.class_id);
}

// GET /api/examinations
exports.getAllExaminations = async (req, res) => {
    try {
        let query = supabase
            .from("examinations")
            .select("*")
            .order("start_date", { ascending: false });

        if (req.user.role === "teacher") {
            const teacherId = await getTeacherId(req.user.id);

            if (!teacherId) {
                return res.json({
                    success: true,
                    count: 0,
                    examinations: [],
                });
            }

            const { data: assignments, error: assignmentError } =
                await supabase
                    .from("class_subjects")
                    .select("class_id")
                    .eq("teacher_id", teacherId);

            if (assignmentError) throw assignmentError;

            const { data: classes, error: classError } = await supabase
                .from("classes")
                .select("id")
                .eq("class_teacher_id", teacherId);

            if (classError) throw classError;

            const classIds = [
                ...new Set([
                    ...(assignments || []).map((item) => item.class_id),
                    ...(classes || []).map((item) => item.id),
                ]),
            ];

            if (classIds.length === 0) {
                return res.json({
                    success: true,
                    count: 0,
                    examinations: [],
                });
            }

            query = query.in("class_id", classIds);
        }

        const { data, error } = await query;
        if (error) throw error;

        return res.json({
            success: true,
            count: data.length,
            examinations: data,
        });
    } catch (error) {
        console.error("getAllExaminations:", error);
        return sendError(res, 500, "Unable to retrieve examinations.");
    }
};

// GET /api/examinations/:id
exports.getExaminationById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination ID.");
        }

        const { data, error } = await supabase
            .from("examinations")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Examination not found.");
        }

        if (!(await canAccessExamination(req.user, data))) {
            return sendError(
                res,
                403,
                "You are not authorized to access this examination."
            );
        }

        return res.json({
            success: true,
            examination: data,
        });
    } catch (error) {
        console.error("getExaminationById:", error);
        return sendError(res, 500, "Unable to retrieve examination.");
    }
};

// POST /api/examinations
exports.createExamination = async (req, res) => {
    try {
        const {
            academic_year_id,
            class_id,
            name,
            examination_type,
            start_date,
            end_date,
            status,
            description,
        } = req.body;

        if (
            !isValidUUID(academic_year_id) ||
            !isValidUUID(class_id)
        ) {
            return sendError(
                res,
                400,
                "Valid academic_year_id and class_id are required."
            );
        }

        if (typeof name !== "string" || !name.trim()) {
            return sendError(res, 400, "Examination name is required.");
        }

        if (!VALID_TYPES.includes(examination_type)) {
            return sendError(res, 400, "Invalid examination type.");
        }

        if (
            typeof start_date !== "string" ||
            typeof end_date !== "string" ||
            Number.isNaN(Date.parse(start_date)) ||
            Number.isNaN(Date.parse(end_date))
        ) {
            return sendError(
                res,
                400,
                "Valid start and end dates are required."
            );
        }

        if (new Date(end_date) < new Date(start_date)) {
            return sendError(
                res,
                400,
                "End date cannot be earlier than start date."
            );
        }

        // New examinations must always begin as drafts.
        if (status !== undefined && status !== "draft") {
            return sendError(
                res,
                400,
                "New examinations must be created as drafts."
            );
        }

        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            return sendError(res, 400, "Description must be text or null.");
        }

        if (description && description.length > 2000) {
            return sendError(
                res,
                400,
                "Description cannot exceed 2000 characters."
            );
        }

        if (!(await canManageClass(req.user, class_id))) {
            return sendError(
                res,
                403,
                "You are not assigned to manage this class."
            );
        }

        const { data: classData, error: classError } = await supabase
            .from("classes")
            .select("id, academic_year_id")
            .eq("id", class_id)
            .maybeSingle();

        if (classError) throw classError;

        if (!classData) {
            return sendError(res, 404, "Class not found.");
        }

        if (classData.academic_year_id !== academic_year_id) {
            return sendError(
                res,
                400,
                "The selected academic year does not belong to this class."
            );
        }

        const { data, error } = await supabase
            .from("examinations")
            .insert({
                academic_year_id,
                class_id,
                name: name.trim(),
                examination_type,
                start_date,
                end_date,
                status: "draft",
                description: description?.trim() || null,
                created_by: req.user.id,
            })
            .select("*")
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "An examination with this name already exists for this class and academic year."
                );
            }

            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Examination created successfully.",
            examination: data,
        });
    } catch (error) {
        console.error("createExamination:", error);
        return sendError(res, 500, "Unable to create examination.");
    }
};

// PUT /api/examinations/:id
exports.updateExamination = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination ID.");
        }

        const { data: existing, error: fetchError } = await supabase
            .from("examinations")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existing) {
            return sendError(res, 404, "Examination not found.");
        }

        if (!(await canAccessExamination(req.user, existing))) {
            return sendError(
                res,
                403,
                "You are not authorized to update this examination."
            );
        }

        const allowedFields = [
            "name",
            "examination_type",
            "start_date",
            "end_date",
            "status",
            "description",
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return sendError(res, 400, "No valid fields provided for update.");
        }

        if (
            updates.name !== undefined &&
            (typeof updates.name !== "string" || !updates.name.trim())
        ) {
            return sendError(res, 400, "Examination name cannot be empty.");
        }

        if (updates.name !== undefined) {
            updates.name = updates.name.trim();
        }

        if (
            updates.examination_type !== undefined &&
            !VALID_TYPES.includes(updates.examination_type)
        ) {
            return sendError(res, 400, "Invalid examination type.");
        }

        if (
            updates.status !== undefined &&
            !VALID_STATUSES.includes(updates.status)
        ) {
            return sendError(res, 400, "Invalid examination status.");
        }

        if (
            updates.status !== undefined &&
            updates.status !== existing.status
        ) {
            return sendError(
                res,
                400,
                "Examination status transitions must use the dedicated workflow."
            );
        }

        const startDate = updates.start_date ?? existing.start_date;
        const endDate = updates.end_date ?? existing.end_date;

        if (
            typeof startDate !== "string" ||
            typeof endDate !== "string" ||
            Number.isNaN(Date.parse(startDate)) ||
            Number.isNaN(Date.parse(endDate)) ||
            new Date(endDate) < new Date(startDate)
        ) {
            return sendError(res, 400, "Invalid examination date range.");
        }

        if (updates.start_date !== undefined &&
            typeof updates.start_date !== "string") {
            return sendError(res, 400, "Start date must be text.");
        }

        if (updates.end_date !== undefined &&
            typeof updates.end_date !== "string") {
            return sendError(res, 400, "End date must be text.");
        }

        if (updates.description !== undefined) {
            if (
                updates.description !== null &&
                typeof updates.description !== "string"
            ) {
                return sendError(res, 400, "Description must be text or null.");
            }

            if (
                typeof updates.description === "string" &&
                updates.description.length > 2000
            ) {
                return sendError(
                    res,
                    400,
                    "Description cannot exceed 2000 characters."
                );
            }

            updates.description =
                typeof updates.description === "string"
                    ? updates.description.trim() || null
                    : null;
        }

        const { data, error } = await supabase
            .from("examinations")
            .update(updates)
            .eq("id", id)
            .select("*")
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "An examination with this name already exists."
                );
            }

            throw error;
        }

        return res.json({
            success: true,
            message: "Examination updated successfully.",
            examination: data,
        });
    } catch (error) {
        console.error("updateExamination:", error);
        return sendError(res, 500, "Unable to update examination.");
    }
};

// DELETE /api/examinations/:id
exports.deleteExamination = async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return sendError(
                res,
                403,
                "Only administrators can delete examinations."
            );
        }

        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination ID.");
        }

        const { data: existing, error: fetchError } = await supabase
            .from("examinations")
            .select("id, class_id, status")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existing) {
            return sendError(res, 404, "Examination not found.");
        }

        if (existing.status !== "draft") {
            return sendError(
                res,
                400,
                "Only draft examinations can be deleted."
            );
        }

        const { error } = await supabase
            .from("examinations")
            .delete()
            .eq("id", id);

        if (error) {
            if (error.code === "23503") {
                return sendError(
                    res,
                    409,
                    "This examination contains subject assignments or results and cannot be deleted."
                );
            }

            throw error;
        }

        return res.json({
            success: true,
            message: "Examination deleted successfully.",
        });
    } catch (error) {
        console.error("deleteExamination:", error);
        return sendError(res, 500, "Unable to delete examination.");
    }
};

