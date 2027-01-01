
// backend/routes/examResults.routes.js

const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles,
} = require("../middleware/auth.middleware");

const controller = require("../controllers/examResults.controller");

router.use(authenticateToken);

router.get(
    "/",
    authorizeRoles("admin", "teacher"),
    controller.getExamResults
);

router.post(
    "/",
    authorizeRoles("admin", "teacher"),
    controller.createExamResult
);

router.put(
    "/:id",
    authorizeRoles("admin", "teacher"),
    controller.updateExamResult
);

router.delete(
    "/:id",
    authorizeRoles("admin"),
    controller.deleteExamResult
);

router.post(
    "/:examinationId/publish",
    authorizeRoles("admin"),
    controller.publishExamination
);

router.get(
    "/my-results",
    authorizeRoles("student"),
    controller.getMyExamResults
);

module.exports = router;

