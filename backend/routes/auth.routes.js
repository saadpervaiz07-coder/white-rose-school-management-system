
// backend/routes/auth.routes.js

const express = require("express");
const router = express.Router();

const {
    login,
    logout,
    createTeacher,
    createStudent
} = require("../controllers/auth.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

// --------------------------------------------------
// PUBLIC ROUTE
// --------------------------------------------------

// Login for admin, teacher and student
router.post("/login", login);

// --------------------------------------------------
// AUTHENTICATED ROUTE
// --------------------------------------------------

// Logout the currently authenticated user
router.post(
    "/logout",
    authenticateToken,
    logout
);

// --------------------------------------------------
// ADMIN-ONLY ROUTES
// --------------------------------------------------

// Create a teacher account
router.post(
    "/create-teacher",
    authenticateToken,
    authorizeRoles("admin"),
    createTeacher
);

// Create a student account
router.post(
    "/create-student",
    authenticateToken,
    authorizeRoles("admin"),
    createStudent
);

module.exports = router;

