// backend/routes/fees.routes.js

const express = require("express");
const router = express.Router();

const {
    getAllInvoices,
    getInvoiceById,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    getInvoicePayments,
    createPayment,
    updatePayment,
    deletePayment
} = require("../controllers/fees.controller");

const { authenticateToken } = require("../middleware/auth.middleware");

// All fee endpoints require a valid Supabase access token.
// Controllers enforce administrator-only writes and student-owned reads.
router.use(authenticateToken);

// Invoice endpoints
router.get("/invoices", getAllInvoices);
router.post("/invoices", createInvoice);
router.get("/invoices/:id", getInvoiceById);
router.put("/invoices/:id", updateInvoice);
router.delete("/invoices/:id", deleteInvoice);

// Payment endpoints scoped to a specific invoice
router.get("/invoices/:invoiceId/payments", getInvoicePayments);
router.post("/invoices/:invoiceId/payments", createPayment);

// Individual payment endpoints
router.put("/payments/:paymentId", updatePayment);
router.delete("/payments/:paymentId", deletePayment);

module.exports = router;
