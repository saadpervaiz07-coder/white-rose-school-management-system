
// backend/controllers/examinationSubjects.controller.js


const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

async function canAccessClassExamination(user, classId) {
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

    // Class teachers can access all examination subjects in their class.
    if (classData.class_teacher_id === teacherId) return true;

    // Subject teachers can access examinations in classes
    // where they have at least one subject assignment.
    const { data: assignment, error: assignmentError } = await supabase
        .from("class_subjects")
        .select("id")
        .eq("class_id", classId)
        .eq("teacher_id", teacherId)
        .limit(1)
        .maybeSingle();

    if (assignmentError) throw assignmentError;

    return Boolean(assignment);
}

async function canManageClassSubject(user, classSubjectId, classId) {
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

    // Class teachers can manage all subjects in their own class.
    if (classData.class_teacher_id === teacherId) return true;

    // Subject teachers can manage only their own assignment.
    const { data, error } = await supabase
        .from("class_subjects")
        .select("id")
        .eq("id", classSubjectId)
        .eq("class_id", classId)
        .eq("teacher_id", teacherId)
        .maybeSingle();

    if (error) throw error;
    return Boolean(data);
}

async function getExamination(examinationId) {
    const { data, error } = await supabase
        .from("examinations")
        .select("*")
        .eq("id", examinationId)
        .maybeSingle();

    if (error) throw error;
    return data;
}

function isLockedExamination(examination) {
    return (
        examination.status === "completed" ||
        examination.status === "published"
    );
}

// GET /api/examination-subjects?examination_id=UUID
exports.getExaminationSubjects = async (req, res) => {
    try {
        const { examination_id } = req.query;

        if (!isValidUUID(examination_id)) {
            return sendError(
                res,
                400,
                "A valid examination_id query parameter is required."
            );
        }

        const examination = await getExamination(examination_id);

        if (!examination) {
            return sendError(res, 404, "Examination not found.");
        }

        if (!(await canAccessClassExamination(req.user, examination.class_id))) {
            return sendError(
                res,
                403,
                "You are not authorized to access this examination."
            );
        }

        let query = supabase
            .from("examination_subjects")
            .select(`
                *,
                class_subjects (
                    id,
                    subject_id,
                    teacher_id,
                    subjects (
                        id,
                        name,
                        code
                    )
                )
            `)
            .eq("examination_id", examination_id)
            .order("created_at", { ascending: true });

        // Subject teachers can view only their own subject assignments.
        if (req.user.role === "teacher") {
            const teacherId = await getTeacherId(req.user.id);

            if (!teacherId) {
                return res.json({
                    success: true,
                    count: 0,
                    examination_subjects: [],
                });
            }

            const { data: classData, error: classError } = await supabase
                .from("classes")
                .select("class_teacher_id")
                .eq("id", examination.class_id)
                .maybeSingle();

            if (classError) throw classError;

            if (!classData) {
                return sendError(res, 404, "Class not found.");
            }

            if (classData.class_teacher_id !== teacherId) {
                const { data: assignments, error: assignmentError } =
                    await supabase
                        .from("class_subjects")
                        .select("id")
                        .eq("class_id", examination.class_id)
                        .eq("teacher_id", teacherId);

                if (assignmentError) throw assignmentError;

                const assignmentIds = (assignments || []).map(
                    (item) => item.id
                );

                if (assignmentIds.length === 0) {
                    return res.json({
                        success: true,
                        count: 0,
                        examination_subjects: [],
                    });
                }

                query = query.in("class_subject_id", assignmentIds);
            }
        }

        const { data, error } = await query;
        if (error) throw error;

        return res.json({
            success: true,
            count: data.length,
            examination_subjects: data,
        });
    } catch (error) {
        console.error("getExaminationSubjects:", error);
        return sendError(
            res,
            500,
            "Unable to retrieve examination subjects."
        );
    }
};

// POST /api/examination-subjects
exports.addExaminationSubject = async (req, res) => {
    try {
        const {
            examination_id,
            class_subject_id,
            maximum_marks,
            passing_marks,
        } = req.body;

        if (
            !isValidUUID(examination_id) ||
            !isValidUUID(class_subject_id)
        ) {
            return sendError(
                res,
                400,
                "Valid examination_id and class_subject_id are required."
            );
        }

        if (
            maximum_marks === undefined ||
            passing_marks === undefined ||
            maximum_marks === null ||
            passing_marks === null ||
            maximum_marks === "" ||
            passing_marks === "" ||
            !Number.isFinite(Number(maximum_marks)) ||
            !Number.isFinite(Number(passing_marks))
        ) {
            return sendError(
                res,
                400,
                "Valid maximum_marks and passing_marks are required."
            );
        }

        const maxMarks = Number(maximum_marks);
        const passMarks = Number(passing_marks);

        if (
            maxMarks <= 0 ||
            passMarks < 0 ||
            passMarks > maxMarks
        ) {
            return sendError(
                res,
                400,
                "Maximum marks must be greater than zero and passing marks must be between zero and maximum marks."
            );
        }

        const examination = await getExamination(examination_id);

        if (!examination) {
            return sendError(res, 404, "Examination not found.");
        }

        if (isLockedExamination(examination)) {
            return sendError(
                res,
                400,
                "Subjects cannot be added to a completed or published examination."
            );
        }

        const { data: classSubject, error: classSubjectError } =
            await supabase
                .from("class_subjects")
                .select("id, class_id")
                .eq("id", class_subject_id)
                .maybeSingle();

        if (classSubjectError) throw classSubjectError;

        if (!classSubject) {
            return sendError(res, 404, "Class subject assignment not found.");
        }

        if (classSubject.class_id !== examination.class_id) {
            return sendError(
                res,
                400,
                "This subject is not assigned to the examination's class."
            );
        }

        if (
            !(await canManageClassSubject(
                req.user,
                class_subject_id,
                examination.class_id
            ))
        ) {
            return sendError(
                res,
                403,
                "You are not authorized to manage this subject assignment."
            );
        }

        const { data, error } = await supabase
            .from("examination_subjects")
            .insert({
                examination_id,
                class_subject_id,
                class_id: examination.class_id,
                maximum_marks: maxMarks,
                passing_marks: passMarks,
            })
            .select("*")
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "This subject has already been added to the examination."
                );
            }

            if (error.code === "23503") {
                return sendError(
                    res,
                    400,
                    "The examination or class subject reference is invalid."
                );
            }

            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Subject added to examination successfully.",
            examination_subject: data,
        });
    } catch (error) {
        console.error("addExaminationSubject:", error);
        return sendError(
            res,
            500,
            "Unable to add subject to examination."
        );
    }
};

// PUT /api/examination-subjects/:id
exports.updateExaminationSubject = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination subject ID.");
        }

        const { data: existing, error: fetchError } = await supabase
            .from("examination_subjects")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existing) {
            return sendError(
                res,
                404,
                "Examination subject assignment not found."
            );
        }

        if (
            !(await canManageClassSubject(
                req.user,
                existing.class_subject_id,
                existing.class_id
            ))
        ) {
            return sendError(
                res,
                403,
                "You are not authorized to update this subject assignment."
            );
        }

        const examination = await getExamination(existing.examination_id);

        if (!examination) {
            return sendError(res, 404, "Examination not found.");
        }

        if (isLockedExamination(examination)) {
            return sendError(
                res,
                400,
                "Marks configuration cannot be changed for a completed or published examination."
            );
        }

        const hasMaximum = Object.prototype.hasOwnProperty.call(
            req.body,
            "maximum_marks"
        );

        const hasPassing = Object.prototype.hasOwnProperty.call(
            req.body,
            "passing_marks"
        );

        if (!hasMaximum && !hasPassing) {
            return sendError(
                res,
                400,
                "Provide maximum_marks or passing_marks to update."
            );
        }

        if (
            (hasMaximum &&
                (req.body.maximum_marks === null ||
                    req.body.maximum_marks === "" ||
                    !Number.isFinite(Number(req.body.maximum_marks)))) ||
            (hasPassing &&
                (req.body.passing_marks === null ||
                    req.body.passing_marks === "" ||
                    !Number.isFinite(Number(req.body.passing_marks))))
        ) {
            return sendError(res, 400, "Marks configuration must be numeric.");
        }

        const maximumMarks = hasMaximum
            ? Number(req.body.maximum_marks)
            : Number(existing.maximum_marks);

        const passingMarks = hasPassing
            ? Number(req.body.passing_marks)
            : Number(existing.passing_marks);

        if (
            maximumMarks <= 0 ||
            passingMarks < 0 ||
            passingMarks > maximumMarks
        ) {
            return sendError(
                res,
                400,
                "Invalid maximum marks or passing marks."
            );
        }

        const { data: results, error: resultsError } = await supabase
            .from("exam_results")
            .select("id, marks_obtained")
            .eq("examination_subject_id", id);

        if (resultsError) throw resultsError;

        if (
            (results || []).some(
                (result) => Number(result.marks_obtained) > maximumMarks
            )
        ) {
            return sendError(
                res,
                400,
                "Maximum marks cannot be reduced below an already recorded student mark."
            );
        }

        // Do not silently change the pass threshold after marks are recorded.
        if (hasPassing && (results || []).length > 0) {
            return sendError(
                res,
                400,
                "Passing marks cannot be changed after student results have been recorded."
            );
        }

        const { data, error } = await supabase
            .from("examination_subjects")
            .update({
                maximum_marks: maximumMarks,
                passing_marks: passingMarks,
            })
            .eq("id", id)
            .select("*")
            .single();

        if (error) throw error;

        return res.json({
            success: true,
            message: "Examination subject updated successfully.",
            examination_subject: data,
        });
    } catch (error) {
        console.error("updateExaminationSubject:", error);
        return sendError(
            res,
            500,
            "Unable to update examination subject."
        );
    }
};

// DELETE /api/examination-subjects/:id
exports.deleteExaminationSubject = async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return sendError(
                res,
                403,
                "Only administrators can delete examination subjects."
            );
        }

        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination subject ID.");
        }

        const { data: existing, error: fetchError } = await supabase
            .from("examination_subjects")
            .select("id, examination_id")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existing) {
            return sendError(
                res,
                404,
                "Examination subject assignment not found."
            );
        }

        const examination = await getExamination(existing.examination_id);

        if (!examination) {
            return sendError(res, 404, "Examination not found.");
        }

        if (isLockedExamination(examination)) {
            return sendError(
                res,
                400,
                "This examination subject cannot be deleted."
            );
        }

        const { error } = await supabase
            .from("examination_subjects")
            .delete()
            .eq("id", id);

        if (error) {
            if (error.code === "23503") {
                return sendError(
                    res,
                    409,
                    "This subject has recorded results and cannot be deleted."
                );
            }

            throw error;
        }

        return res.json({
            success: true,
            message: "Examination subject deleted successfully.",
        });
    } catch (error) {
        console.error("deleteExaminationSubject:", error);
        return sendError(
            res,
            500,
            "Unable to delete examination subject."
        );
    }
};


