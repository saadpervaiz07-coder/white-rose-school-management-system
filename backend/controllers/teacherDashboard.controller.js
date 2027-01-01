
// backend/controllers/teacherDashboard.controller.js


const supabase = require("../config/supabase");

exports.getTeacherDashboard = async (req, res) => {
    try {
        // Find the logged-in teacher.
        const { data: teacher, error: teacherError } = await supabase
            .from("teachers")
            .select("*")
            .eq("profile_id", req.user.id)
            .eq("status", "active")
            .single();

        if (teacherError || !teacher) {
            return res.status(404).json({
                success: false,
                message: "Active teacher profile not found."
            });
        }

        // Get classes where this teacher is the class teacher.
        const {
            data: classTeacherClasses,
            error: classTeacherError
        } = await supabase
            .from("classes")
            .select("*")
            .eq("class_teacher_id", teacher.id);

        if (classTeacherError) throw classTeacherError;

        // Get subjects assigned to this teacher.
        const {
            data: classSubjects,
            error: classSubjectsError
        } = await supabase
            .from("class_subjects")
            .select("id, class_id, subject_id, teacher_id")
            .eq("teacher_id", teacher.id);

        if (classSubjectsError) throw classSubjectsError;

        const classTeacherClassIds = [
            ...new Set((classTeacherClasses || []).map(item => item.id))
        ];

        const subjectClassIds = [
            ...new Set((classSubjects || []).map(item => item.class_id))
        ];

        // Combine class-teacher and subject-teacher assignments.
        const assignedClassIds = [
            ...new Set([...classTeacherClassIds, ...subjectClassIds])
        ];

        let assignedClasses = [];

        if (assignedClassIds.length > 0) {
            const { data, error } = await supabase
                .from("classes")
                .select("*")
                .in("id", assignedClassIds);

            if (error) throw error;
            assignedClasses = data || [];
        }

        // Retrieve assigned subjects.
        const subjectIds = [
            ...new Set((classSubjects || []).map(item => item.subject_id))
        ];

        let subjects = [];

        if (subjectIds.length > 0) {
            const { data, error } = await supabase
                .from("subjects")
                .select("id, name, code, description, is_active")
                .in("id", subjectIds);

            if (error) throw error;
            subjects = data || [];
        }

        const subjectMap = new Map(
            subjects.map(subject => [subject.id, subject])
        );

        const assignedSubjects = (classSubjects || []).map(assignment => ({
            assignment_id: assignment.id,
            class_id: assignment.class_id,
            subject: subjectMap.get(assignment.subject_id) || null
        }));

        // Retrieve active students from assigned classes.
        let students = [];

        if (assignedClassIds.length > 0) {
            const { data, error } = await supabase
                .from("students")
                .select(`
                    id,
                    class_id,
                    admission_number,
                    full_name,
                    gender,
                    status
                `)
                .in("class_id", assignedClassIds)
                .eq("status", "active")
                .order("full_name", { ascending: true });

            if (error) throw error;
            students = data || [];
        }

        const studentsByClass = {};

        for (const student of students) {
            studentsByClass[student.class_id] =
                (studentsByClass[student.class_id] || 0) + 1;
        }

        const classesWithCounts = assignedClasses.map(classItem => ({
            ...classItem,
            assignment_type: classTeacherClassIds.includes(classItem.id)
                ? "class_teacher"
                : "subject_teacher",
            student_count: studentsByClass[classItem.id] || 0
        }));

        // Attendance summary is limited to classes where this teacher
        // is the assigned class teacher.
        const classTeacherStudentIds = students
            .filter(student =>
                classTeacherClassIds.includes(student.class_id)
            )
            .map(student => student.id);

        let attendanceRecords = [];

        if (classTeacherStudentIds.length > 0) {
            const { data, error } = await supabase
                .from("attendance")
                .select(`
                    id,
                    student_id,
                    attendance_date,
                    status,
                    remarks,
                    marked_by
                `)
                .in("student_id", classTeacherStudentIds)
                .order("attendance_date", { ascending: false });

            if (error) throw error;
            attendanceRecords = data || [];
        }

        const attendanceSummary = {
            total: attendanceRecords.length,
            present: 0,
            absent: 0,
            late: 0,
            leave: 0,
            other: 0
        };

        const attendanceByStatus = {};

        for (const record of attendanceRecords) {
            const status = String(record.status || "")
                .toLowerCase()
                .trim();

            attendanceByStatus[status] =
                (attendanceByStatus[status] || 0) + 1;

            if (status === "present") {
                attendanceSummary.present++;
            } else if (status === "absent") {
                attendanceSummary.absent++;
            } else if (status === "late") {
                attendanceSummary.late++;
            } else if (
                ["leave", "on_leave", "excused"].includes(status)
            ) {
                attendanceSummary.leave++;
            } else {
                attendanceSummary.other++;
            }
        }

        // Retrieve examinations for assigned classes.
        let examinations = [];

        if (assignedClassIds.length > 0) {
            const { data, error } = await supabase
                .from("examinations")
                .select(`
                    id,
                    class_id,
                    name,
                    examination_type,
                    start_date,
                    end_date,
                    status
                `)
                .in("class_id", assignedClassIds)
                .order("start_date", { ascending: false });

            if (error) throw error;
            examinations = data || [];
        }

        const examinationIds = examinations.map(item => item.id);

        // Retrieve examination subject configurations.
        let examinationSubjects = [];

        if (examinationIds.length > 0) {
            const { data, error } = await supabase
                .from("examination_subjects")
                .select(`
                    id,
                    examination_id,
                    class_subject_id,
                    class_id,
                    maximum_marks,
                    passing_marks
                `)
                .in("examination_id", examinationIds);

            if (error) throw error;
            examinationSubjects = data || [];
        }

        // Only include examination subjects assigned to this teacher,
        // or subjects belonging to classes where they are class teacher.
        const assignedSubjectAssignmentIds = new Set(
            (classSubjects || []).map(item => item.id)
        );

        const classTeacherExamSubjectIds = examinationSubjects
            .filter(item =>
                classTeacherClassIds.includes(item.class_id)
            )
            .map(item => item.id);

        const assignedExamSubjectIds = new Set([
            ...classTeacherExamSubjectIds,
            ...examinationSubjects
                .filter(item =>
                    assignedSubjectAssignmentIds.has(item.class_subject_id)
                )
                .map(item => item.id)
        ]);

        // Retrieve marks entered for the teacher's assigned scope.
        let examResults = [];

        if (assignedClassIds.length > 0) {
            const { data, error } = await supabase
                .from("exam_results")
                .select(`
                    id,
                    examination_subject_id,
                    student_id,
                    class_id,
                    marks_obtained,
                    result_status,
                    remarks,
                    entered_by,
                    created_at
                `)
                .in("class_id", assignedClassIds)
                .order("created_at", { ascending: false });

            if (error) throw error;

            examResults = (data || []).filter(result =>
                assignedExamSubjectIds.has(result.examination_subject_id)
            );
        }

        const examinationMap = new Map(
            examinations.map(item => [item.id, item])
        );

        const examinationSubjectMap = new Map(
            examinationSubjects.map(item => [item.id, item])
        );

        const studentMap = new Map(
            students.map(item => [item.id, item])
        );

        const subjectAssignmentMap = new Map(
            (classSubjects || []).map(item => [item.id, item])
        );

        const marksEntries = examResults.map(result => {
            const examSubject = examinationSubjectMap.get(
                result.examination_subject_id
            );

            const examination = examSubject
                ? examinationMap.get(examSubject.examination_id)
                : null;

            const assignment = examSubject
                ? subjectAssignmentMap.get(examSubject.class_subject_id)
                : null;

            return {
                ...result,
                maximum_marks: examSubject?.maximum_marks ?? null,
                passing_marks: examSubject?.passing_marks ?? null,
                subject: assignment
                    ? subjectMap.get(assignment.subject_id) || null
                    : null,
                student: studentMap.get(result.student_id) || null,
                examination: examination || null
            };
        });

        const marksSummary = {
            total_entries: marksEntries.length,
            present: marksEntries.filter(
                item => item.result_status === "present"
            ).length,
            absent: marksEntries.filter(
                item => item.result_status === "absent"
            ).length,
            exempt: marksEntries.filter(
                item => item.result_status === "exempt"
            ).length
        };

        return res.status(200).json({
            success: true,
            message: "Teacher dashboard retrieved successfully.",

            teacher: {
                id: teacher.id,
                employee_id: teacher.employee_id,
                full_name: teacher.full_name,
                email: teacher.email,
                phone: teacher.phone,
                qualification: teacher.qualification,
                joining_date: teacher.joining_date,
                status: teacher.status
            },

            summary: {
                assigned_classes: assignedClasses.length,
                class_teacher_classes: classTeacherClassIds.length,
                subject_assignments: classSubjects.length,
                active_students: students.length,
                examinations: examinations.length
            },

            classes: classesWithCounts,

            assigned_subjects: assignedSubjects,

            students,

            attendance: {
                summary: attendanceSummary,
                by_status: attendanceByStatus,
                recent_records: attendanceRecords.slice(0, 10)
            },

            examinations,

            marks: {
                summary: marksSummary,
                recent_entries: marksEntries.slice(0, 10)
            }
        });

    } catch (error) {
        console.error("Teacher dashboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve teacher dashboard.",
            error: error.message
        });
    }
};

