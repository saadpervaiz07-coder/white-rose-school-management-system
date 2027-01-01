
// backend/routes/subjects.routes.js


const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

const controller = require("../controllers/subjects.controller");

router.get("/", authenticateToken, authorizeRoles("admin", "teacher"), controller.getAllSubjects);
router.get("/:id", authenticateToken, authorizeRoles("admin", "teacher"), controller.getSubjectById);

router.post("/", authenticateToken, authorizeRoles("admin"), controller.createSubject);
router.put("/:id", authenticateToken, authorizeRoles("admin"), controller.updateSubject);
router.delete("/:id", authenticateToken, authorizeRoles("admin"), controller.deleteSubject);

module.exports = router;

