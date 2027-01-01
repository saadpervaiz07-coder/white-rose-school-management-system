
// backend/routes/students.routes.js

const express = require("express");
const router = express.Router();

const {
    getAllStudents,
    getStudentById,
    updateStudent,
    deleteStudent
} = require("../controllers/students.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

// All student management routes require an authenticated admin
router.use(authenticateToken, authorizeRoles("admin"));

// Get all students
router.get("/", getAllStudents);

// Get one student
router.get("/:id", getStudentById);

// Update student
router.put("/:id", updateStudent);

// Deactivate student
router.delete("/:id", deleteStudent);

module.exports = router;

