// backend/app.js

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const authRoutes = require("./routes/auth.routes");
const adminDashboardRoutes = require("./routes/adminDashboard.routes");
const studentRoutes = require("./routes/students.routes");
const teacherRoutes = require("./routes/teachers.routes");
const classRoutes = require("./routes/classes.routes");
const attendanceRoutes = require("./routes/attendance.routes");
const feeRoutes = require("./routes/fees.routes");
const academicYearsRoutes = require("./routes/academicYears.routes");
const subjectsRoutes = require("./routes/subjects.routes");
const classSubjectsRoutes = require("./routes/classSubjects.routes");
const examinationsRoutes = require("./routes/examinations.routes");
const examinationSubjectsRoutes = require("./routes/examinationSubjects.routes");
const examResultsRoutes = require("./routes/examResults.routes");


const app = express();

// Global middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(morgan("dev"));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminDashboardRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/academic-years", academicYearsRoutes);
app.use("/api/subjects", subjectsRoutes);
app.use("/api/class-subjects", classSubjectsRoutes);
app.use("/api/examinations", examinationsRoutes);
app.use("/api/examination-subjects", examinationSubjectsRoutes);
app.use("/api/exam-results", examResultsRoutes);
app.use(
    "/api/student",
    require("./routes/studentDashboard.routes")
);
app.use(
    "/api/teacher",
    require("./routes/teacherDashboard.routes")
);

// Welcome route
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to White Rose School Management System API",
        status: "Running"
    });
});

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Backend server is working successfully"
    });
});

// Unknown API route
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// Central error handler
app.use((error, req, res, next) => {
    console.error("Unhandled application error:", error.message);

    if (res.headersSent) return next(error);

    return res.status(error.status || 500).json({
        success: false,
        message: error.status && error.status < 500
            ? error.message
            : "An unexpected server error occurred."
    });
});

module.exports = app;
