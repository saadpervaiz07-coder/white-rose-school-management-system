
// backend/controllers/attendance.controller.js

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_STATUSES = ["present", "absent", "late", "leave"];

const CREATE_FIELDS = [
    "student_id",
    "attendance_date",
    "status",
    "remarks"
];

const UPDATE_FIELDS = [
    "attendance_date",
    "status",
    "remarks"
];

// Validate UUID
function isValidUUID(value) {
    return typeof value === "string" && UUID_REGEX.test(value);
}

// Validate YYYY-MM-DD date
function isValidDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

// Handle Supabase database errors
function handleDatabaseError(res, error) {
    console.error("Attendance database error:", error.message);

    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message:
                "Attendance has already been recorded for this student on this date."
        });
    }

    if (error.code === "23503") {
        return res.status(400).json({
            success: false,
            message: "The selected student or profile does not exist."
        });
    }

    if (error.code === "23514" || error.code === "22P02") {
        return res.status(400).json({
            success: false,
            message: "The supplied attendance information is invalid."
        });
    }

    return res.status(500).json({
        success: false,
        message:
            "A database error occurred while processing attendance."
    });
}

// Get classes assigned to the authenticated teacher
async function getTeacherClassIds(req) {
    const { data: teacher, error: teacherError } = await supabase
        .from("teachers")
        .select("id")
        .eq("profile_id", req.user.id)
        .eq("status", "active")
        .maybeSingle();

    if (teacherError) {
        return { error: teacherError };
    }

    if (!teacher) {
        return {
            error: {
                message: "Active teacher record not found."
            }
        };
    }

    const { data: classes, error: classError } = await supabase
        .from("classes")
        .select("id")
        .eq("class_teacher_id", teacher.id);

    if (classError) {
        return { error: classError };
    }

    return {
        classIds: (classes || []).map(item => item.id)
    };
}

// Check whether a student belongs to an assigned teacher's class
async function canAccessStudent(req, studentId) {
    if (req.user.role === "admin") {
        return { allowed: true };
    }

    const { data: student, error: studentError } = await supabase
        .from("students")
        .select("class_id")
        .eq("id", studentId)
        .maybeSingle();

    if (studentError) {
        return { error: studentError };
    }

    if (!student) {
        return {
            allowed: false,
            notFound: true
        };
    }

    const result = await getTeacherClassIds(req);

    if (result.error) {
        return { error: result.error };
    }

    return {
        allowed: Boolean(
            student.class_id &&
            result.classIds.includes(student.class_id)
        )
    };
}

// Validate request body
function validateBody(req, res, allowedFields) {
    if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
    ) {
        res.status(400).json({
            success: false,
            message: "A valid request object is required."
        });

        return false;
    }

    const unknownFields = Object.keys(req.body).filter(
        field => !allowedFields.includes(field)
    );

    if (unknownFields.length > 0) {
        res.status(400).json({
            success: false,
            message: `Unsupported fields: ${unknownFields.join(", ")}`
        });

        return false;
    }

    return true;
}

// GET /api/attendance
// Retrieve attendance records with optional filters
async function getAllAttendance(req, res) {
    try {
        const {
            student_id,
            class_id,
            attendance_date,
            status
        } = req.query;

        // Validate filters
        if (student_id && !isValidUUID(student_id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID."
            });
        }

        if (class_id && !isValidUUID(class_id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid class ID."
            });
        }

        if (attendance_date && !isValidDate(attendance_date)) {
            return res.status(400).json({
                success: false,
                message: "Attendance date must use YYYY-MM-DD format."
            });
        }

        if (status && !ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance status."
            });
        }

        let allowedStudentIds = null;

        // Teacher access restrictions
        if (req.user.role === "teacher") {
            const result = await getTeacherClassIds(req);

            if (result.error) {
                console.error(
                    "Teacher class lookup error:",
                    result.error.message
                );

                return res.status(500).json({
                    success: false,
                    message: "Unable to retrieve assigned classes."
                });
            }

            if (
                class_id &&
                !result.classIds.includes(class_id)
            ) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You cannot access attendance for this class."
                });
            }

            if (result.classIds.length === 0) {
                return res.status(200).json({
                    success: true,
                    count: 0,
                    attendance: []
                });
            }

            let studentQuery = supabase
                .from("students")
                .select("id")
                .in("class_id", result.classIds);

            if (class_id) {
                studentQuery = studentQuery.eq(
                    "class_id",
                    class_id
                );
            }

            const {
                data: students,
                error: studentError
            } = await studentQuery;

            if (studentError) {
                return handleDatabaseError(res, studentError);
            }

            allowedStudentIds = (students || []).map(
                student => student.id
            );

            // A teacher cannot filter for another teacher's student
            if (
                student_id &&
                !allowedStudentIds.includes(student_id)
            ) {
                return res.status(403).json({
                    success: false,
                    message:
                        "You cannot access this student's attendance."
                });
            }
        }

        // Admin class filter
        else if (class_id) {
            const {
                data: students,
                error: studentError
            } = await supabase
                .from("students")
                .select("id")
                .eq("class_id", class_id);

            if (studentError) {
                return handleDatabaseError(res, studentError);
            }

            allowedStudentIds = (students || []).map(
                student => student.id
            );
        }

        // Return empty result when no authorized students exist
        if (
            allowedStudentIds !== null &&
            allowedStudentIds.length === 0
        ) {
            return res.status(200).json({
                success: true,
                count: 0,
                attendance: []
            });
        }

        // Build attendance query
        let query = supabase
            .from("attendance")
            .select("*")
            .order("attendance_date", {
                ascending: false
            });

        // Apply authorized student restrictions
        if (allowedStudentIds !== null) {
            query = query.in(
                "student_id",
                allowedStudentIds
            );
        }

        // IMPORTANT: Apply student_id independently.
        // This fixes the previous combined-filter bug.
        if (student_id) {
            query = query.eq("student_id", student_id);
        }

        if (attendance_date) {
            query = query.eq(
                "attendance_date",
                attendance_date
            );
        }

        if (status) {
            query = query.eq("status", status);
        }

        const { data, error } = await query;

        if (error) {
            return handleDatabaseError(res, error);
        }

        return res.status(200).json({
            success: true,
            count: data.length,
            attendance: data
        });

    } catch (error) {
        console.error(
            "Get attendance error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to retrieve attendance records."
        });
    }
}

// GET /api/attendance/:id
// Retrieve one attendance record
async function getAttendanceById(req, res) {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance ID."
            });
        }

        const { data, error } = await supabase
            .from("attendance")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) {
            return handleDatabaseError(res, error);
        }

        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Attendance record not found."
            });
        }

        const access = await canAccessStudent(
            req,
            data.student_id
        );

        if (access.error) {
            return handleDatabaseError(res, access.error);
        }

        if (!access.allowed) {
            return res.status(
                access.notFound ? 404 : 403
            ).json({
                success: false,
                message: access.notFound
                    ? "Student not found."
                    : "You cannot access this student's attendance."
            });
        }

        return res.status(200).json({
            success: true,
            attendance: data
        });

    } catch (error) {
        console.error(
            "Get attendance record error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve attendance record."
        });
    }
}

// POST /api/attendance
// Mark student attendance
async function createAttendance(req, res) {
    try {
        if (!validateBody(req, res, CREATE_FIELDS)) {
            return;
        }

        const {
            student_id,
            attendance_date,
            status,
            remarks
        } = req.body;

        if (!isValidUUID(student_id)) {
            return res.status(400).json({
                success: false,
                message: "A valid student ID is required."
            });
        }

        if (
            attendance_date !== undefined &&
            !isValidDate(attendance_date)
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Attendance date must use YYYY-MM-DD format."
            });
        }

        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message:
                    "Status must be present, absent, late, or leave."
            });
        }

        if (
            remarks !== undefined &&
            remarks !== null &&
            typeof remarks !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Remarks must be a string or null."
            });
        }

        // Verify student exists and is active
        const {
            data: student,
            error: studentError
        } = await supabase
            .from("students")
            .select("id, status")
            .eq("id", student_id)
            .maybeSingle();

        if (studentError) {
            return handleDatabaseError(res, studentError);
        }

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found."
            });
        }

        if (student.status !== "active") {
            return res.status(400).json({
                success: false,
                message:
                    "Attendance cannot be marked for an inactive student."
            });
        }

        // Verify user access
        const access = await canAccessStudent(
            req,
            student_id
        );

        if (access.error) {
            return handleDatabaseError(res, access.error);
        }

        if (!access.allowed) {
            return res.status(403).json({
                success: false,
                message:
                    "You cannot mark attendance for this student."
            });
        }

        // Prepare attendance record
        const attendanceRecord = {
            student_id,
            status,
            marked_by: req.user.id
        };

        if (attendance_date !== undefined) {
            attendanceRecord.attendance_date =
                attendance_date;
        }

        if (remarks !== undefined) {
            attendanceRecord.remarks =
                typeof remarks === "string"
                    ? remarks.trim() || null
                    : null;
        }

        const {
            data,
            error
        } = await supabase
            .from("attendance")
            .insert(attendanceRecord)
            .select("*")
            .single();

        if (error) {
            return handleDatabaseError(res, error);
        }

        return res.status(201).json({
            success: true,
            message: "Attendance marked successfully.",
            attendance: data
        });

    } catch (error) {
        console.error(
            "Create attendance error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to mark attendance."
        });
    }
}

// PUT /api/attendance/:id
// Update attendance information
async function updateAttendance(req, res) {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance ID."
            });
        }

        if (!validateBody(req, res, UPDATE_FIELDS)) {
            return;
        }

        const updates = {};

        // Validate status
        if (
            Object.prototype.hasOwnProperty.call(
                req.body,
                "status"
            )
        ) {
            if (!ALLOWED_STATUSES.includes(req.body.status)) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Status must be present, absent, late, or leave."
                });
            }

            updates.status = req.body.status;
        }

        // Validate attendance date
        if (
            Object.prototype.hasOwnProperty.call(
                req.body,
                "attendance_date"
            )
        ) {
            if (!isValidDate(req.body.attendance_date)) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Attendance date must use YYYY-MM-DD format."
                });
            }

            updates.attendance_date =
                req.body.attendance_date;
        }

        // Validate remarks
        if (
            Object.prototype.hasOwnProperty.call(
                req.body,
                "remarks"
            )
        ) {
            const value = req.body.remarks;

            if (
                value !== null &&
                typeof value !== "string"
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Remarks must be a string or null."
                });
            }

            updates.remarks =
                typeof value === "string"
                    ? value.trim() || null
                    : null;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message:
                    "No valid attendance fields were provided for update."
            });
        }

        // Find existing record
        const {
            data: existing,
            error: fetchError
        } = await supabase
            .from("attendance")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) {
            return handleDatabaseError(res, fetchError);
        }

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Attendance record not found."
            });
        }

        // Verify access to the student
        const access = await canAccessStudent(
            req,
            existing.student_id
        );

        if (access.error) {
            return handleDatabaseError(res, access.error);
        }

        if (!access.allowed) {
            return res.status(403).json({
                success: false,
                message:
                    "You cannot update this student's attendance."
            });
        }

        // Do not overwrite marked_by.
        // It must retain the identity of the original marker.
        const {
            data,
            error
        } = await supabase
            .from("attendance")
            .update(updates)
            .eq("id", id)
            .select("*")
            .maybeSingle();

        if (error) {
            return handleDatabaseError(res, error);
        }

        // Handle a record deleted between fetch and update
        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Attendance record not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Attendance updated successfully.",
            attendance: data
        });

    } catch (error) {
        console.error(
            "Update attendance error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update attendance."
        });
    }
}

// DELETE /api/attendance/:id
// Delete an attendance record
async function deleteAttendance(req, res) {
    try {
        const { id } = req.params;

        if (!isValidUUID(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid attendance ID."
            });
        }

        // Find existing record
        const {
            data: existing,
            error: fetchError
        } = await supabase
            .from("attendance")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (fetchError) {
            return handleDatabaseError(res, fetchError);
        }

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Attendance record not found."
            });
        }

        // Verify access to the student
        const access = await canAccessStudent(
            req,
            existing.student_id
        );

        if (access.error) {
            return handleDatabaseError(res, access.error);
        }

        if (!access.allowed) {
            return res.status(403).json({
                success: false,
                message:
                    "You cannot delete this student's attendance."
            });
        }

        const {
            data: deleted,
            error
        } = await supabase
            .from("attendance")
            .delete()
            .eq("id", id)
            .select("id, student_id, attendance_date")
            .maybeSingle();

        if (error) {
            return handleDatabaseError(res, error);
        }

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Attendance record not found."
            });
        }

        return res.status(200).json({
            success: true,
            message:
                "Attendance record deleted successfully.",
            attendance: deleted
        });

    } catch (error) {
        console.error(
            "Delete attendance error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to delete attendance record."
        });
    }
}

module.exports = {
    getAllAttendance,
    getAttendanceById,
    createAttendance,
    updateAttendance,
    deleteAttendance
};

