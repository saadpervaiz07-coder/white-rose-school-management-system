
// backend/routes/adminDashboard.routes.js


const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    authorizeRoles,
} = require("../middleware/auth.middleware");

const controller = require("../controllers/adminDashboard.controller");

router.use(authenticateToken);

router.get(
    "/dashboard",
    authorizeRoles("admin"),
    controller.getAdminDashboard
);

module.exports = router;

