
// backend/routes/teacherDashboard.routes.js


const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

const controller = require("../controllers/teacherDashboard.controller");

router.use(authenticateToken);

router.get(
    "/dashboard",
    authorizeRoles("teacher"),
    controller.getTeacherDashboard
);

module.exports = router;

