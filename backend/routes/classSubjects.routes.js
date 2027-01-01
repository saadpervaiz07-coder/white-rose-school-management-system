
// backend/routes/classSubjects.routes.js


const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

const controller = require("../controllers/classSubjects.controller");

router.get("/", authenticateToken, authorizeRoles("admin", "teacher"), controller.getAllClassSubjects);
router.get("/:id", authenticateToken, authorizeRoles("admin", "teacher"), controller.getClassSubjectById);

router.post("/", authenticateToken, authorizeRoles("admin"), controller.createClassSubject);
router.put("/:id", authenticateToken, authorizeRoles("admin"), controller.updateClassSubject);
router.delete("/:id", authenticateToken, authorizeRoles("admin"), controller.deleteClassSubject);

module.exports = router;

