
// backend/routes/examinationSubjects.routes.js

const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles,
} = require("../middleware/auth.middleware");

const controller = require("../controllers/examinationSubjects.controller");

router.use(authenticateToken);

router.get(
    "/",
    authorizeRoles("admin", "teacher"),
    controller.getExaminationSubjects
);

router.post(
    "/",
    authorizeRoles("admin", "teacher"),
    controller.addExaminationSubject
);

router.put(
    "/:id",
    authorizeRoles("admin", "teacher"),
    controller.updateExaminationSubject
);

router.delete(
    "/:id",
    authorizeRoles("admin"),
    controller.deleteExaminationSubject
);

module.exports = router;

