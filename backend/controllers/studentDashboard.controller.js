
// backend/controllers/studentDashboard.controller.js


const supabase = require("../config/supabase");

const round2 = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// GET /api/student/dashboard
exports.getStudentDashboard = async (req, res) => {
    try {
        // 1. Find the authenticated student's record.
        const { data: student, error: studentError } = await supabase
            .from("students")
            .select("*")
            .eq("profile_id", req.user.id)
            .maybeSingle();

        if (studentError) throw studentError;

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student record not found.",
            });
        }

        // 2. Retrieve class information.
        const { data: classData, error: classError } = await supabase
            .from("classes")
            .select("*")
            .eq("id", student.class_id)
            .maybeSingle();

        if (classError) throw classError;

        // 3. Retrieve attendance records.
        const { data: attendance, error: attendanceError } =
            await supabase
                .from("attendance")
                .select("id, attendance_date, status, remarks")
                .eq("student_id", student.id)
                .order("attendance_date", { ascending: false });

        if (attendanceError) throw attendanceError;

        const attendanceSummary = {
            total: (attendance || []).length,
            present: 0,
            absent: 0,
            late: 0,
            leave: 0,
            other: 0,
        };

        const attendanceByStatus = {};

        (attendance || []).forEach((record) => {
            const status = String(record.status || "")
                .trim()
                .toLowerCase();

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
        });

        attendanceSummary.attendance_percentage =
            attendanceSummary.total > 0
                ? round2(
                    (attendanceSummary.present /
                        attendanceSummary.total) * 100
                )
                : 0;

        // 4. Retrieve fee invoices.
        const { data: invoices, error: invoiceError } = await supabase
            .from("fee_invoices")
            .select("*")
            .eq("student_id", student.id)
            .order("billing_month", { ascending: false });

        if (invoiceError) throw invoiceError;

        const invoiceIds = (invoices || []).map(
            (invoice) => invoice.id
        );

        // 5. Retrieve payments for those invoices.
        let payments = [];

        if (invoiceIds.length > 0) {
            const { data: paymentData, error: paymentError } =
                await supabase
                    .from("fee_payments")
                    .select("*")
                    .in("invoice_id", invoiceIds)
                    .order("payment_date", { ascending: false });

            if (paymentError) throw paymentError;

            payments = paymentData || [];
        }

        const paidByInvoice = {};

        payments.forEach((payment) => {
            const invoiceId = payment.invoice_id;

            paidByInvoice[invoiceId] =
                (paidByInvoice[invoiceId] || 0) +
                Number(payment.amount_paid || 0);
        });

        let totalInvoiced = 0;
        let totalPaid = 0;

        const invoiceDetails = (invoices || []).map((invoice) => {
            const amountDue = Number(invoice.amount_due || 0);
            const amountPaid = round2(
                paidByInvoice[invoice.id] || 0
            );

            const balance = round2(
                Math.max(0, amountDue - amountPaid)
            );

            totalInvoiced += amountDue;
            totalPaid += amountPaid;

            return {
                id: invoice.id,
                billing_month: invoice.billing_month,
                amount_due: amountDue,
                amount_paid: amountPaid,
                outstanding_balance: balance,
                due_date: invoice.due_date,
                status: invoice.status,
                description: invoice.description,
            };
        });

        totalInvoiced = round2(totalInvoiced);
        totalPaid = round2(totalPaid);

        const feeSummary = {
            total_invoiced: totalInvoiced,
            total_paid: totalPaid,
            outstanding_balance: round2(
                Math.max(0, totalInvoiced - totalPaid)
            ),
            invoice_count: invoiceDetails.length,
            unpaid_invoices: invoiceDetails.filter(
                (invoice) => invoice.outstanding_balance > 0
            ).length,
        };

        // 6. Retrieve only published examination results.
        const { data: examData, error: examError } = await supabase
            .from("exam_results")
            .select(`
                id,
                examination_subject_id,
                marks_obtained,
                result_status,
                remarks,
                examination_subjects!inner (
                    maximum_marks,
                    passing_marks,
                    examinations!inner (
                        id,
                        name,
                        examination_type,
                        start_date,
                        end_date,
                        status
                    )
                )
            `)
            .eq("student_id", student.id)
            .eq("examination_subjects.examinations.status", "published")
            .order("created_at", { ascending: false });

        if (examError) throw examError;

        const examinationResults = (examData || []).map((item) => {
            const subject = item.examination_subjects;
            const examination = subject.examinations;

            let result = "pending";

            if (item.result_status === "absent") {
                result = "fail";
            } else if (item.result_status === "exempt") {
                result = "exempt";
            } else {
                result =
                    item.marks_obtained >= subject.passing_marks
                        ? "pass"
                        : "fail";
            }

            return {
                result_id: item.id,
                marks_obtained: item.marks_obtained,
                maximum_marks: subject.maximum_marks,
                passing_marks: subject.passing_marks,
                result_status: item.result_status,
                result,
                remarks: item.remarks,
                examination: {
                    id: examination.id,
                    name: examination.name,
                    examination_type: examination.examination_type,
                    start_date: examination.start_date,
                    end_date: examination.end_date,
                },
            };
        });

        // 7. Return the complete student dashboard.
        return res.json({
            success: true,
            message: "Student dashboard retrieved successfully.",

            student: {
                id: student.id,
                admission_number: student.admission_number,
                full_name: student.full_name,
                email: student.email,
                phone: student.phone,
                date_of_birth: student.date_of_birth,
                gender: student.gender,
                admission_date: student.admission_date,
                status: student.status,
                guardian_name: student.guardian_name,
                guardian_phone: student.guardian_phone,
                address: student.address,
            },

            class: classData
                ? {
                    id: classData.id,
                    grade_level: classData.grade_level,
                    section: classData.section,
                    room_number: classData.room_number,
                    academic_year_id: classData.academic_year_id,
                }
                : null,

            attendance: {
                summary: attendanceSummary,
                by_status: attendanceByStatus,
                recent_records: (attendance || []).slice(0, 10),
            },

            fees: {
                summary: feeSummary,
                invoices: invoiceDetails,
                recent_payments: payments.slice(0, 10),
            },

            examinations: {
                total_results: examinationResults.length,
                results: examinationResults,
            },
        });
    } catch (error) {
        console.error("getStudentDashboard:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve student dashboard.",
        });
    }
};


