
// backend/controllers/adminDashboard.controller.js


const supabase = require("../config/supabase");

const getPakistanDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Karachi",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date());

    const values = {};
    parts.forEach((part) => {
        values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day}`;
};

const sendError = (res, status, message) => {
    return res.status(status).json({
        success: false,
        message,
    });
};

exports.getAdminDashboard = async (req, res) => {
    try {
        const today = getPakistanDate();

        // Fetch dashboard data
        const [
            profilesResult,
            studentsResult,
            teachersResult,
            classesResult,
            academicYearsResult,
            attendanceResult,
            invoicesResult,
            paymentsResult,
            examinationsResult,
            recentAdmissionsResult,
            recentPaymentsResult,
            recentExaminationsResult,
        ] = await Promise.all([
            supabase
                .from("profiles")
                .select("id, role"),

            supabase
                .from("students")
                .select("id, status, class_id, admission_number, full_name, admission_date")
                .order("created_at", { ascending: false }),

            supabase
                .from("teachers")
                .select("id, status, employee_id, full_name"),

            supabase
                .from("classes")
                .select("id, grade_level, section, capacity"),

            supabase
                .from("academic_years")
                .select("*")
                .eq("is_active", true),

            supabase
                .from("attendance")
                .select("id, status, attendance_date"),

            supabase
                .from("fee_invoices")
                .select("id, student_id, amount_due, due_date, status, billing_month"),

            supabase
                .from("fee_payments")
                .select("id, invoice_id, amount_paid, payment_date, payment_method, transaction_reference"),

            supabase
                .from("examinations")
                .select("id, status"),

            supabase
                .from("students")
                .select("id, admission_number, full_name, admission_date, class_id")
                .order("created_at", { ascending: false })
                .limit(5),

            supabase
                .from("fee_payments")
                .select("id, invoice_id, amount_paid, payment_date, payment_method, transaction_reference")
                .order("payment_date", { ascending: false })
                .limit(10),

            supabase
                .from("examinations")
                .select("id, name, examination_type, start_date, end_date, status")
                .order("start_date", { ascending: false })
                .limit(5),
        ]);

        // Check database errors
        const results = [
            profilesResult,
            studentsResult,
            teachersResult,
            classesResult,
            academicYearsResult,
            attendanceResult,
            invoicesResult,
            paymentsResult,
            examinationsResult,
            recentAdmissionsResult,
            recentPaymentsResult,
            recentExaminationsResult,
        ];

        const failedQuery = results.find((result) => result.error);

        if (failedQuery) {
            console.error(
                "Admin dashboard database error:",
                failedQuery.error
            );

            return sendError(
                res,
                500,
                "Unable to retrieve admin dashboard data."
            );
        }

        const profiles = profilesResult.data || [];
        const students = studentsResult.data || [];
        const teachers = teachersResult.data || [];
        const classes = classesResult.data || [];
        const academicYears = academicYearsResult.data || [];
        const attendanceRecords = attendanceResult.data || [];
        const invoices = invoicesResult.data || [];
        const payments = paymentsResult.data || [];
        const examinations = examinationsResult.data || [];

        // ---------------------------------------
        // USER STATISTICS
        // ---------------------------------------

        const studentCount = students.length;
        const activeStudents = students.filter(
            (student) => student.status === "active"
        ).length;

        const inactiveStudents = studentCount - activeStudents;

        const teacherCount = teachers.length;
        const activeTeachers = teachers.filter(
            (teacher) => teacher.status === "active"
        ).length;

        const inactiveTeachers = teacherCount - activeTeachers;

        const adminCount = profiles.filter(
            (profile) => profile.role === "admin"
        ).length;

        // ---------------------------------------
        // CLASS STATISTICS
        // ---------------------------------------

        const totalCapacity = classes.reduce(
            (total, classroom) => total + Number(classroom.capacity || 0),
            0
        );

        // ---------------------------------------
        // ATTENDANCE STATISTICS
        // ---------------------------------------

        const attendanceSummary = {
            total: attendanceRecords.length,
            present: 0,
            absent: 0,
            late: 0,
            leave: 0,
            other: 0,
            attendance_percentage: 0,
        };

        const attendanceByStatus = {};

        attendanceRecords.forEach((record) => {
            const status = String(record.status || "other").toLowerCase();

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

        if (attendanceSummary.total > 0) {
            attendanceSummary.attendance_percentage = Number(
                (
                    (attendanceSummary.present /
                        attendanceSummary.total) *
                    100
                ).toFixed(2)
            );
        }

        // Today's attendance
        const todayAttendance = attendanceRecords.filter(
            (record) => record.attendance_date === today
        );

        const todayAttendanceSummary = {
            total: todayAttendance.length,
            present: 0,
            absent: 0,
            late: 0,
            leave: 0,
            other: 0,
        };

        todayAttendance.forEach((record) => {
            const status = String(record.status || "other").toLowerCase();

            if (status === "present") {
                todayAttendanceSummary.present++;
            } else if (status === "absent") {
                todayAttendanceSummary.absent++;
            } else if (status === "late") {
                todayAttendanceSummary.late++;
            } else if (
                ["leave", "on_leave", "excused"].includes(status)
            ) {
                todayAttendanceSummary.leave++;
            } else {
                todayAttendanceSummary.other++;
            }
        });

        // ---------------------------------------
        // FEE STATISTICS
        // ---------------------------------------

        const totalInvoiced = invoices.reduce(
            (total, invoice) => total + Number(invoice.amount_due || 0),
            0
        );

        const totalCollected = payments.reduce(
            (total, payment) => total + Number(payment.amount_paid || 0),
            0
        );

        const paymentsByInvoice = {};

        payments.forEach((payment) => {
            const invoiceId = payment.invoice_id;

            paymentsByInvoice[invoiceId] =
                (paymentsByInvoice[invoiceId] || 0) +
                Number(payment.amount_paid || 0);
        });

        let outstandingBalance = 0;
        let unpaidInvoices = 0;
        let overdueInvoices = 0;
        let partiallyPaidInvoices = 0;
        let paidInvoices = 0;

        invoices.forEach((invoice) => {
            const amountDue = Number(invoice.amount_due || 0);

            const amountPaid =
                paymentsByInvoice[invoice.id] || 0;

            const outstanding = Math.max(0, amountDue - amountPaid);

            outstandingBalance += outstanding;

            if (outstanding > 0) {
                unpaidInvoices++;
            }

            if (
                outstanding > 0 &&
                invoice.due_date &&
                invoice.due_date < today
            ) {
                overdueInvoices++;
            }

            if (amountPaid > 0 && outstanding > 0) {
                partiallyPaidInvoices++;
            }

            if (amountDue > 0 && outstanding === 0) {
                paidInvoices++;
            }
        });

        const feeSummary = {
            total_invoiced: Number(totalInvoiced.toFixed(2)),
            total_collected: Number(totalCollected.toFixed(2)),
            outstanding_balance: Number(outstandingBalance.toFixed(2)),
            invoice_count: invoices.length,
            paid_invoices: paidInvoices,
            unpaid_invoices: unpaidInvoices,
            partially_paid_invoices: partiallyPaidInvoices,
            overdue_invoices: overdueInvoices,
            payment_count: payments.length,
        };

        // ---------------------------------------
        // PAYMENT METHOD STATISTICS
        // ---------------------------------------

        const paymentMethods = {};

        payments.forEach((payment) => {
            const method = payment.payment_method || "unknown";

            paymentMethods[method] =
                (paymentMethods[method] || 0) +
                Number(payment.amount_paid || 0);
        });

        // ---------------------------------------
        // EXAMINATION STATISTICS
        // ---------------------------------------

        const examinationSummary = {
            total: examinations.length,
            draft: 0,
            scheduled: 0,
            completed: 0,
            published: 0,
            other: 0,
        };

        examinations.forEach((exam) => {
            const status = String(exam.status || "other").toLowerCase();

            if (Object.prototype.hasOwnProperty.call(
                examinationSummary,
                status
            ) && status !== "total") {
                examinationSummary[status]++;
            } else {
                examinationSummary.other++;
            }
        });

        // ---------------------------------------
        // RECENT ADMISSIONS
        // ---------------------------------------

        const recentAdmissions = (
            recentAdmissionsResult.data || []
        ).map((student) => ({
            id: student.id,
            admission_number: student.admission_number,
            full_name: student.full_name,
            admission_date: student.admission_date,
            class_id: student.class_id,
        }));

        // ---------------------------------------
        // RECENT PAYMENTS
        // ---------------------------------------

        const invoiceMap = {};

        invoices.forEach((invoice) => {
            invoiceMap[invoice.id] = invoice;
        });

        const recentPayments = (
            recentPaymentsResult.data || []
        ).map((payment) => {
            const invoice = invoiceMap[payment.invoice_id];

            return {
                id: payment.id,
                invoice_id: payment.invoice_id,
                student_id: invoice ? invoice.student_id : null,
                amount_paid: Number(payment.amount_paid || 0),
                payment_date: payment.payment_date,
                payment_method: payment.payment_method,
                transaction_reference: payment.transaction_reference,
            };
        });

        // ---------------------------------------
        // ACTIVE ACADEMIC YEAR
        // ---------------------------------------

        const activeAcademicYear =
            academicYears.length > 0 ? academicYears[0] : null;

        // ---------------------------------------
        // FINAL RESPONSE
        // ---------------------------------------

        return res.status(200).json({
            success: true,
            message: "Admin dashboard retrieved successfully.",

            generated_at: new Date().toISOString(),

            academic_year: activeAcademicYear,

            summary: {
                total_users: profiles.length,
                total_students: studentCount,
                active_students: activeStudents,
                inactive_students: inactiveStudents,
                total_teachers: teacherCount,
                active_teachers: activeTeachers,
                inactive_teachers: inactiveTeachers,
                total_admins: adminCount,
                total_classes: classes.length,
                total_class_capacity: totalCapacity,
            },

            attendance: {
                summary: attendanceSummary,
                by_status: attendanceByStatus,
                today: todayAttendanceSummary,
            },

            fees: {
                summary: feeSummary,
                payment_methods: paymentMethods,
            },

            examinations: {
                summary: examinationSummary,
                recent: recentExaminationsResult.data || [],
            },

            recent_admissions: recentAdmissions,

            recent_payments: recentPayments,
        });

    } catch (error) {
        console.error("Admin dashboard error:", error);

        return sendError(
            res,
            500,
            "An unexpected error occurred while retrieving the admin dashboard."
        );
    }
};

