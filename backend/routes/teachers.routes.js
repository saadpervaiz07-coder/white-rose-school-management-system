
// backend/routes/teachers.routes.js

const express = require("express");
const router = express.Router();

const {
    getAllTeachers,
    getTeacherById,
    updateTeacher,
    deleteTeacher
} = require("../controllers/teachers.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

// All teacher management routes require admin access.
router.use(authenticateToken, authorizeRoles("admin"));

router.get("/", getAllTeachers);
router.get("/:id", getTeacherById);
router.put("/:id", updateTeacher);
router.delete("/:id", deleteTeacher);

module.exports = router;

