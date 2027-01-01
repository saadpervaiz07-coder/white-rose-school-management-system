
// backend/routes/classes.routes.js

const express = require("express");
const router = express.Router();

const {
    getAllClasses,
    getClassById,
    createClass,
    updateClass,
    deleteClass
} = require("../controllers/classes.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/auth.middleware");

// All class routes require an authenticated admin
router.use(authenticateToken, authorizeRoles("admin"));

router.get("/", getAllClasses);
router.get("/:id", getClassById);
router.post("/", createClass);
router.put("/:id", updateClass);
router.delete("/:id", deleteClass);

module.exports = router;

