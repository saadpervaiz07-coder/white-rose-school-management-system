
// backend/routes/studentDashboard.routes.js

const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles,
} = require("../middleware/auth.middleware");

const controller = require("../controllers/studentDashboard.controller");

router.use(authenticateToken);

router.get(
    "/dashboard",
    authorizeRoles("student"),
    controller.getStudentDashboard
);

module.exports = router;

