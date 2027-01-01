
// backend/routes/attendance.routes.js

const express = require("express");
const router = express.Router();

const {
    getAllAttendance,
    getAttendanceById,
    createAttendance,
    updateAttendance,
    deleteAttendance
} = require("../controllers/attendance.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

// Only authenticated administrators and teachers can manage attendance
router.use(
    authenticateToken,
    authorizeRoles("admin", "teacher")
);

// Get all attendance records
router.get("/", getAllAttendance);

// Get one attendance record
router.get("/:id", getAttendanceById);

// Mark attendance
router.post("/", createAttendance);

// Update attendance
router.put("/:id", updateAttendance);

// Delete attendance
router.delete("/:id", deleteAttendance);

module.exports = router;

