
// backend/routes/academicYears.routes.js

const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

const academicYearsController = require("../controllers/academicYears.controller");

// =====================================================
// ACADEMIC YEARS ROUTES
// =====================================================

// GET all academic years
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin", "teacher"),
    academicYearsController.getAllAcademicYears
);

// GET academic year by ID
router.get(
    "/:id",
    authenticateToken,
    authorizeRoles("admin", "teacher"),
    academicYearsController.getAcademicYearById
);

// CREATE academic year (Admin only)
router.post(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    academicYearsController.createAcademicYear
);

// UPDATE academic year (Admin only)
router.put(
    "/:id",
    authenticateToken,
    authorizeRoles("admin"),
    academicYearsController.updateAcademicYear
);

// DELETE academic year (Admin only)
router.delete(
    "/:id",
    authenticateToken,
    authorizeRoles("admin"),
    academicYearsController.deleteAcademicYear
);

module.exports = router;

