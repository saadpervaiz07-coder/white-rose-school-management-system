
// backend/controllers/examResults.controller.js

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_STATUSES = ["present", "absent", "exempt"];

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

async function getExamSubject(id) {
    const { data, error } = await supabase
        .from("examination_subjects")
        .select(`
            id,
            examination_id,
            class_subject_id,
            class_id,
            maximum_marks,
            passing_marks,
            examinations (
                id,
                status
            )
        `)
        .eq("id", id)
        .maybeSingle();

    if (error) throw error;
    return data;
}

async function canManageExamSubject(user, examSubject) {
    if (user.role === "admin") return true;
    if (user.role !== "teacher") return false;

    const teacherId = await getTeacherId(user.id);
    if (!teacherId) return false;

    const { data: classData, error: classError } = await supabase
        .from("classes")
        .select("id, class_teacher_id")
        .eq("id", examSubject.class_id)
        .maybeSingle();

    if (classError) throw classError;
    if (!classData) return false;

    if (classData.class_teacher_id === teacherId) return true;

    const { data, error } = await supabase
        .from("class_subjects")
        .select("id")
        .eq("id", examSubject.class_subject_id)
        .eq("teacher_id", teacherId)
        .maybeSingle();

    if (error) throw error;
    return Boolean(data);
}

async function getExamSubjectAndAuthorize(user, id) {
    if (!isValidUUID(id)) {
        return { error: "Invalid examination subject ID.", status: 400 };
    }

    const examSubject = await getExamSubject(id);

    if (!examSubject) {
        return { error: "Examination subject not found.", status: 404 };
    }

    if (!(await canManageExamSubject(user, examSubject))) {
        return {
            error: "You are not authorized to manage marks for this subject.",
            status: 403,
        };
    }

    if (
        examSubject.examinations?.status === "completed" ||
        examSubject.examinations?.status === "published"
    ) {
        return {
            error: "Marks cannot be changed for a completed or published examination.",
            status: 400,
        };
    }

    return { examSubject };
}

function validateMarks(marks, status, maximumMarks) {
    if (!VALID_STATUSES.includes(status)) {
        return "Result status must be present, absent or exempt.";
    }

    if (
        marks === undefined ||
        marks === null ||
        marks === "" ||
        !Number.isFinite(Number(marks))
    ) {
        return "Valid marks_obtained are required.";
    }

    const numericMarks = Number(marks);

    if (numericMarks < 0 || numericMarks > Number(maximumMarks)) {
        return `Marks must be between 0 and ${maximumMarks}.`;
    }

    if (status === "absent" && numericMarks !== 0) {
        return "Absent students must have zero marks.";
    }

    if (status === "exempt" && numericMarks !== 0) {
        return "Exempt students must have zero marks.";
    }

    return null;
}

// GET /api/exam-results?examination_subject_id=UUID
exports.getExamResults = async (req, res) => {
    try {
        const { examination_subject_id } = req.query;

        if (!isValidUUID(examination_subject_id)) {
            return sendError(
                res,
                400,
                "A valid examination_subject_id is required."
            );
        }

        const examSubject = await getExamSubject(examination_subject_id);

        if (!examSubject) {
            return sendError(res, 404, "Examination subject not found.");
        }

        if (!(await canManageExamSubject(req.user, examSubject))) {
            return sendError(res, 403, "You are not authorized to view these marks.");
        }

        const { data, error } = await supabase
            .from("exam_results")
            .select(`
                *,
                students (
                    id,
                    admission_number,
                    full_name
                )
            `)
            .eq("examination_subject_id", examination_subject_id)
            .order("created_at", { ascending: true });

        if (error) throw error;

        return res.json({
            success: true,
            count: data.length,
            exam_results: data,
        });
    } catch (error) {
        console.error("getExamResults:", error);
        return sendError(res, 500, "Unable to retrieve examination results.");
    }
};

// POST /api/exam-results
exports.createExamResult = async (req, res) => {
    try {
        const {
            examination_subject_id,
            student_id,
            marks_obtained,
            result_status = "present",
            remarks,
        } = req.body;

        if (!isValidUUID(examination_subject_id) || !isValidUUID(student_id)) {
            return sendError(
                res,
                400,
                "Valid examination_subject_id and student_id are required."
            );
        }

        const access = await getExamSubjectAndAuthorize(
            req.user,
            examination_subject_id
        );

        if (access.error) {
            return sendError(res, access.status, access.error);
        }

        const examSubject = access.examSubject;

        const validationError = validateMarks(
            marks_obtained,
            result_status,
            examSubject.maximum_marks
        );

        if (validationError) {
            return sendError(res, 400, validationError);
        }

        const { data: student, error: studentError } = await supabase
            .from("students")
            .select("id, class_id")
            .eq("id", student_id)
            .maybeSingle();

        if (studentError) throw studentError;

        if (!student) {
            return sendError(res, 404, "Student not found.");
        }

        if (student.class_id !== examSubject.class_id) {
            return sendError(
                res,
                400,
                "This student does not belong to the examination class."
            );
        }

        const { data, error } = await supabase
            .from("exam_results")
            .insert({
                examination_subject_id,
                student_id,
                class_id: examSubject.class_id,
                marks_obtained: Number(marks_obtained),
                result_status,
                remarks: typeof remarks === "string" ? remarks.trim() || null : null,
                entered_by: req.user.id,
            })
            .select("*")
            .single();

        if (error) {
            if (error.code === "23505") {
                return sendError(
                    res,
                    409,
                    "Marks have already been recorded for this student in this subject."
                );
            }

            if (error.code === "23503") {
                return sendError(
                    res,
                    400,
                    "The student or examination subject reference is invalid."
                );
            }

            if (error.code === "23514") {
                return sendError(res, 400, "The submitted marks violate a database constraint.");
            }

            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Student marks recorded successfully.",
            exam_result: data,
        });
    } catch (error) {
        console.error("createExamResult:", error);
        return sendError(res, 500, "Unable to record student marks.");
    }
};

// PUT /api/exam-results/:id
exports.updateExamResult = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination result ID.");
        }

        const { data: existing, error: fetchError } = await supabase
            .from("exam_results")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existing) {
            return sendError(res, 404, "Examination result not found.");
        }

        const access = await getExamSubjectAndAuthorize(
            req.user,
            existing.examination_subject_id
        );

        if (access.error) {
            return sendError(res, access.status, access.error);
        }

        const marks = req.body.marks_obtained ?? existing.marks_obtained;
        const status = req.body.result_status ?? existing.result_status;

        const validationError = validateMarks(
            marks,
            status,
            access.examSubject.maximum_marks
        );

        if (validationError) {
            return sendError(res, 400, validationError);
        }

        const updates = {
            marks_obtained: Number(marks),
            result_status: status,
        };

        if (Object.prototype.hasOwnProperty.call(req.body, "remarks")) {
            if (
                req.body.remarks !== null &&
                typeof req.body.remarks !== "string"
            ) {
                return sendError(res, 400, "Remarks must be text or null.");
            }

            updates.remarks =
                typeof req.body.remarks === "string"
                    ? req.body.remarks.trim() || null
                    : null;
        }

        const { data, error } = await supabase
            .from("exam_results")
            .update(updates)
            .eq("id", id)
            .select("*")
            .single();

        if (error) throw error;

        return res.json({
            success: true,
            message: "Student marks updated successfully.",
            exam_result: data,
        });
    } catch (error) {
        console.error("updateExamResult:", error);
        return sendError(res, 500, "Unable to update student marks.");
    }
};

// DELETE /api/exam-results/:id
exports.deleteExamResult = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return sendError(res, 400, "Invalid examination result ID.");
        }

        const { data: existing, error: fetchError } = await supabase
            .from("exam_results")
            .select("id, examination_subject_id")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) throw fetchError;

        if (!existing) {
            return sendError(res, 404, "Examination result not found.");
        }

        const access = await getExamSubjectAndAuthorize(
            req.user,
            existing.examination_subject_id
        );

        if (access.error) {
            return sendError(res, access.status, access.error);
        }

        if (req.user.role !== "admin") {
            return sendError(res, 403, "Only administrators can delete recorded marks.");
        }

        const { error } = await supabase
            .from("exam_results")
            .delete()
            .eq("id", id);

        if (error) throw error;

        return res.json({
            success: true,
            message: "Examination result deleted successfully.",
        });
    } catch (error) {
        console.error("deleteExamResult:", error);
        return sendError(res, 500, "Unable to delete examination result.");
    }
};

// POST /api/exam-results/:examinationId/publish
exports.publishExamination = async (req, res) => {
    try {
        const { examinationId } = req.params;

        if (!isValidUUID(examinationId)) {
            return sendError(res, 400, "Invalid examination ID.");
        }

        const { data: examination, error: examError } = await supabase
            .from("examinations")
            .select("*")
            .eq("id", examinationId)
            .maybeSingle();

        if (examError) throw examError;

        if (!examination) {
            return sendError(res, 404, "Examination not found.");
        }

        if (examination.status === "published") {
            return sendError(res, 400, "This examination is already published.");
        }

        const { data: examSubjects, error: subjectsError } = await supabase
            .from("examination_subjects")
            .select("id, maximum_marks, passing_marks")
            .eq("examination_id", examinationId);

        if (subjectsError) throw subjectsError;

        if (!examSubjects || examSubjects.length === 0) {
            return sendError(
                res,
                400,
                "Add at least one subject before publishing results."
            );
        }

        const { data: students, error: studentsError } = await supabase
            .from("students")
            .select("id, class_id")
            .eq("class_id", examination.class_id);

        if (studentsError) throw studentsError;

        if (!students || students.length === 0) {
            return sendError(
                res,
                400,
                "No students are assigned to this examination class."
            );
        }

        const resultRows = [];

        for (const subject of examSubjects) {
            const { data: marks, error: marksError } = await supabase
                .from("exam_results")
                .select("student_id, marks_obtained, result_status")
                .eq("examination_subject_id", subject.id);

            if (marksError) throw marksError;

            const marksByStudent = new Map(
                (marks || []).map((item) => [item.student_id, item])
            );

            for (const student of students) {
                if (!marksByStudent.has(student.id)) {
                    return sendError(
                        res,
                        400,
                        `Results are incomplete. A student is missing marks for an examination subject.`
                    );
                }
            }

            for (const mark of marks || []) {
                if (
                    !students.some((student) => student.id === mark.student_id)
                ) {
                    return sendError(
                        res,
                        400,
                        "Results contain a student who is no longer assigned to this class."
                    );
                }

                resultRows.push({
                    subject_id: subject.id,
                    maximum_marks: Number(subject.maximum_marks),
                    passing_marks: Number(subject.passing_marks),
                    ...mark,
                });
            }
        }

        const studentReports = students.map((student) => {
            const studentMarks = resultRows.filter(
                (row) => row.student_id === student.id
            );

            let obtained = 0;
            let maximum = 0;
            let failedSubjects = 0;
            let assessedSubjects = 0;

            for (const mark of studentMarks) {
                if (mark.result_status === "exempt") {
                    continue;
                }

                assessedSubjects++;
                maximum += mark.maximum_marks;
                obtained += Number(mark.marks_obtained);

                if (
                    mark.result_status === "absent" ||
                    Number(mark.marks_obtained) < mark.passing_marks
                ) {
                    failedSubjects++;
                }
            }

            const percentage =
                maximum > 0
                    ? Number(((obtained / maximum) * 100).toFixed(2))
                    : null;

            return {
                student_id: student.id,
                total_marks: obtained,
                maximum_marks: maximum,
                percentage,
                assessed_subjects: assessedSubjects,
                failed_subjects: failedSubjects,
                result:
                    assessedSubjects === 0
                        ? "not_assessed"
                        : failedSubjects === 0
                            ? "pass"
                            : "fail",
            };
        });

        const { data: updated, error: updateError } = await supabase
            .from("examinations")
            .update({ status: "published" })
            .eq("id", examinationId)
            .select("*")
            .single();

        if (updateError) throw updateError;

        return res.json({
            success: true,
            message: "Examination results published successfully.",
            examination: updated,
            summary: {
                total_students: studentReports.length,
                total_subjects: examSubjects.length,
                passed: studentReports.filter(
                    (item) => item.result === "pass"
                ).length,
                failed: studentReports.filter(
                    (item) => item.result === "fail"
                ).length,
                not_assessed: studentReports.filter(
                    (item) => item.result === "not_assessed"
                ).length,
            },
            student_results: studentReports,
        });
    } catch (error) {
        console.error("publishExamination:", error);
        return sendError(res, 500, "Unable to publish examination results.");
    }
};


// GET /api/exam-results/my-results
// Students can view only their own results from published examinations.
exports.getMyExamResults = async (req, res) => {
    try {
        // Find the student linked to the authenticated profile.
        const { data: student, error: studentError } = await supabase
            .from("students")
            .select("id, profile_id, admission_number, full_name, class_id")
            .eq("profile_id", req.user.id)
            .maybeSingle();

        if (studentError) throw studentError;

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student record not found for this account.",
            });
        }

        // Retrieve only this student's results for published examinations.
        const { data: results, error: resultsError } = await supabase
            .from("exam_results")
            .select(`
                id,
                examination_subject_id,
                student_id,
                class_id,
                marks_obtained,
                result_status,
                remarks,
                created_at,
                examination_subjects!inner (
                    id,
                    maximum_marks,
                    passing_marks,
                    examinations!inner (
                        id,
                        name,
                        examination_type,
                        start_date,
                        end_date,
                        academic_year_id,
                        status
                    )
                )
            `)
            .eq("student_id", student.id)
            .eq("examination_subjects.examinations.status", "published")
            .order("created_at", { ascending: false });

        if (resultsError) throw resultsError;

        const examResults = (results || []).map((item) => {
            const subject = item.examination_subjects;
            const examination = subject.examinations;

            let subjectResult = "pending";

            if (item.result_status === "absent") {
                subjectResult = "fail";
            } else if (item.result_status === "exempt") {
                subjectResult = "exempt";
            } else {
                subjectResult =
                    item.marks_obtained >= subject.passing_marks
                        ? "pass"
                        : "fail";
            }

            return {
                id: item.id,
                marks_obtained: item.marks_obtained,
                maximum_marks: subject.maximum_marks,
                passing_marks: subject.passing_marks,
                result_status: item.result_status,
                subject_result: subjectResult,
                remarks: item.remarks,
                examination: {
                    id: examination.id,
                    name: examination.name,
                    examination_type: examination.examination_type,
                    start_date: examination.start_date,
                    end_date: examination.end_date,
                    academic_year_id: examination.academic_year_id,
                    status: examination.status,
                },
            };
        });

        return res.json({
            success: true,
            student: {
                id: student.id,
                admission_number: student.admission_number,
                full_name: student.full_name,
                class_id: student.class_id,
            },
            count: examResults.length,
            exam_results: examResults,
        });
    } catch (error) {
        console.error("getMyExamResults:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve your examination results.",
        });
    }
};

