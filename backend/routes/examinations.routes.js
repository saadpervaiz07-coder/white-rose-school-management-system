
// backend/routes/examinations.routes.js


const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles,
} = require("../middleware/auth.middleware");

const examinationsController = require("../controllers/examinations.controller");
const examResultsController = require("../controllers/examResults.controller");

router.use(authenticateToken);

// Get all examinations
router.get(
    "/",
    authorizeRoles("admin", "teacher"),
    examinationsController.getAllExaminations
);

// Get examination by ID
router.get(
    "/:id",
    authorizeRoles("admin", "teacher"),
    examinationsController.getExaminationById
);

// Create examination
router.post(
    "/",
    authorizeRoles("admin", "teacher"),
    examinationsController.createExamination
);

// Publish examination (admin only)
router.post(
    "/:examinationId/publish",
    authorizeRoles("admin"),
    examResultsController.publishExamination
);

// Update examination
router.put(
    "/:id",
    authorizeRoles("admin", "teacher"),
    examinationsController.updateExamination
);

// Delete examination (admin only)
router.delete(
    "/:id",
    authorizeRoles("admin"),
    examinationsController.deleteExamination
);

module.exports = router;

