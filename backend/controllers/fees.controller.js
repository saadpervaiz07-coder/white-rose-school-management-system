// backend/controllers/fees.controller.js
// Fee invoice and payment management for White Rose School Management System.

const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PAYMENT_METHODS = ["cash", "bank_transfer", "online", "cheque"];
const INVOICE_FIELDS = ["billing_month", "amount_due", "due_date", "description"];
const PAYMENT_FIELDS = ["amount_paid", "payment_date", "payment_method", "transaction_reference"];

function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidTimestamp(value) {
    return typeof value === "string" && value.trim() !== "" && !Number.isNaN(Date.parse(value));
}

function parsePositiveAmount(value, allowZero = false) {
    if (typeof value !== "number" && typeof value !== "string") return null;
    if (typeof value === "string" && value.trim() === "") return null;

    const amount = Number(value);
    if (!Number.isFinite(amount) || (allowZero ? amount < 0 : amount <= 0)) return null;
    if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7) return null;
    if (amount > 9999999999.99) return null;

    return amount;
}

function isAdmin(req) {
    return req.user && req.user.role === "admin";
}

async function getStudentIdForProfile(profileId) {
    const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profileId)
        .maybeSingle();

    if (error) throw error;
    return data ? data.id : null;
}

function sendDatabaseError(res, error, context) {
    console.error(`${context}:`, error.message);

    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "A fee invoice already exists for this student and billing month."
        });
    }

    if (error.code === "23503") {
        return res.status(400).json({
            success: false,
            message: "The referenced student or invoice does not exist."
        });
    }

    if (error.code === "23514" || error.code === "22P02" || error.code === "22007" || error.code === "22003") {
        return res.status(400).json({
            success: false,
            message: "One or more supplied fee values are invalid."
        });
    }

    if (/exceeds outstanding balance|remaining balance/i.test(error.message || "")) {
        return res.status(409).json({
            success: false,
            message: "Payment exceeds the invoice's outstanding balance."
        });
    }

    return res.status(500).json({
        success: false,
        message: "A database error occurred while processing the fee request."
    });
}

async function ensureInvoiceAccess(req, res, invoiceId) {
    if (!UUID_REGEX.test(invoiceId)) {
        res.status(400).json({ success: false, message: "Invalid invoice ID." });
        return null;
    }

    const { data: invoice, error } = await supabase
        .from("fee_invoices")
        .select("*")
        .eq("id", invoiceId)
        .maybeSingle();

    if (error) {
        sendDatabaseError(res, error, "Invoice access lookup error");
        return null;
    }

    if (!invoice) {
        res.status(404).json({ success: false, message: "Fee invoice not found." });
        return null;
    }

    if (!isAdmin(req)) {
        const studentId = await getStudentIdForProfile(req.user.id);
        if (!studentId || studentId !== invoice.student_id) {
            res.status(403).json({
                success: false,
                message: "You do not have permission to access this fee invoice."
            });
            return null;
        }
    }

    return invoice;
}

// GET /api/fees/invoices
// Administrators see all invoices; students see only their own.
async function getAllInvoices(req, res) {
    try {
        let query = supabase
            .from("fee_invoices")
            .select("*, students(id, admission_number, full_name)")
            .order("created_at", { ascending: false });

        if (!isAdmin(req)) {
            const studentId = await getStudentIdForProfile(req.user.id);
            if (!studentId) {
                return res.status(200).json({ success: true, count: 0, invoices: [] });
            }
            query = query.eq("student_id", studentId);
        }

        const { data, error } = await query;
        if (error) return sendDatabaseError(res, error, "Get invoices error");

        return res.status(200).json({ success: true, count: data.length, invoices: data });
    } catch (error) {
        console.error("Get invoices error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to retrieve fee invoices." });
    }
}

// GET /api/fees/invoices/:id
async function getInvoiceById(req, res) {
    try {
        const invoice = await ensureInvoiceAccess(req, res, req.params.id);
        if (!invoice) return;

        const { data: student, error: studentError } = await supabase
            .from("students")
            .select("id, admission_number, full_name, class_id")
            .eq("id", invoice.student_id)
            .maybeSingle();

        if (studentError) return sendDatabaseError(res, studentError, "Get invoice student error");

        const { data: payments, error: paymentError } = await supabase
            .from("fee_payments")
            .select("*")
            .eq("invoice_id", invoice.id)
            .order("payment_date", { ascending: false });

        if (paymentError) return sendDatabaseError(res, paymentError, "Get invoice payments error");

        const paidTotal = payments.reduce((total, payment) => total + Number(payment.amount_paid), 0);

        return res.status(200).json({
            success: true,
            invoice: {
                ...invoice,
                student,
                paid_total: Number(paidTotal.toFixed(2)),
                balance: Number(Math.max(Number(invoice.amount_due) - paidTotal, 0).toFixed(2)),
                payments
            }
        });
    } catch (error) {
        console.error("Get invoice error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to retrieve fee invoice." });
    }
}

// POST /api/fees/invoices (administrator only)
async function createInvoice(req, res) {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({ success: false, message: "Only administrators can create fee invoices." });
        }

        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: "A valid invoice object is required." });
        }

        const allowed = ["student_id", ...INVOICE_FIELDS];
        const unknown = Object.keys(body).filter(field => !allowed.includes(field));
        if (unknown.length) {
            return res.status(400).json({ success: false, message: `Unsupported fields: ${unknown.join(", ")}` });
        }

        if (typeof body.student_id !== "string" || !UUID_REGEX.test(body.student_id)) {
            return res.status(400).json({ success: false, message: "A valid student_id is required." });
        }
        if (!isValidDate(body.billing_month) || !body.billing_month.endsWith("-01")) {
            return res.status(400).json({ success: false, message: "billing_month must be the first day of a month in YYYY-MM-01 format." });
        }
        if (!isValidDate(body.due_date)) {
            return res.status(400).json({ success: false, message: "due_date must use the YYYY-MM-DD format." });
        }

        const amountDue = parsePositiveAmount(body.amount_due, true);
        if (amountDue === null) {
            return res.status(400).json({ success: false, message: "amount_due must be a valid non-negative amount with up to two decimal places." });
        }

        if (body.description !== undefined && body.description !== null && typeof body.description !== "string") {
            return res.status(400).json({ success: false, message: "description must be a string or null." });
        }

        const { data: student, error: studentError } = await supabase
            .from("students")
            .select("id")
            .eq("id", body.student_id)
            .maybeSingle();

        if (studentError) return sendDatabaseError(res, studentError, "Validate invoice student error");
        if (!student) return res.status(404).json({ success: false, message: "Student not found." });

        const invoice = {
            student_id: body.student_id,
            billing_month: body.billing_month,
            amount_due: amountDue,
            due_date: body.due_date,
            description: typeof body.description === "string" ? body.description.trim() || null : null
        };

        const { data, error } = await supabase
            .from("fee_invoices")
            .insert(invoice)
            .select("*")
            .single();

        if (error) return sendDatabaseError(res, error, "Create invoice error");

        return res.status(201).json({ success: true, message: "Fee invoice created successfully.", invoice: data });
    } catch (error) {
        console.error("Create invoice error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to create fee invoice." });
    }
}

// PUT /api/fees/invoices/:id (administrator only)
async function updateInvoice(req, res) {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({ success: false, message: "Only administrators can update fee invoices." });
        }

        const { id } = req.params;
        if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: "Invalid invoice ID." });

        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: "A valid update object is required." });
        }

        const unknown = Object.keys(body).filter(field => !INVOICE_FIELDS.includes(field));
        if (unknown.length) {
            return res.status(400).json({ success: false, message: `Unsupported fields: ${unknown.join(", ")}` });
        }
        if (Object.keys(body).length === 0) {
            return res.status(400).json({ success: false, message: "At least one invoice field is required." });
        }

        const { data: existing, error: existingError } = await supabase
            .from("fee_invoices")
            .select("id, amount_due")
            .eq("id", id)
            .maybeSingle();

        if (existingError) return sendDatabaseError(res, existingError, "Find invoice for update error");
        if (!existing) return res.status(404).json({ success: false, message: "Fee invoice not found." });

        const updates = {};
        if (Object.prototype.hasOwnProperty.call(body, "billing_month")) {
            if (!isValidDate(body.billing_month) || !body.billing_month.endsWith("-01")) {
                return res.status(400).json({ success: false, message: "billing_month must be the first day of a month in YYYY-MM-01 format." });
            }
            updates.billing_month = body.billing_month;
        }
        if (Object.prototype.hasOwnProperty.call(body, "due_date")) {
            if (!isValidDate(body.due_date)) {
                return res.status(400).json({ success: false, message: "due_date must use the YYYY-MM-DD format." });
            }
            updates.due_date = body.due_date;
        }
        if (Object.prototype.hasOwnProperty.call(body, "amount_due")) {
            const amountDue = parsePositiveAmount(body.amount_due, true);
            if (amountDue === null) {
                return res.status(400).json({ success: false, message: "amount_due must be a valid non-negative amount with up to two decimal places." });
            }

            const { data: payments, error: paymentsError } = await supabase
                .from("fee_payments")
                .select("amount_paid")
                .eq("invoice_id", id);

            if (paymentsError) return sendDatabaseError(res, paymentsError, "Check invoice payments error");
            const paidTotal = payments.reduce((total, payment) => total + Number(payment.amount_paid), 0);
            if (amountDue < paidTotal) {
                return res.status(409).json({
                    success: false,
                    message: "Invoice amount cannot be reduced below the total payments already received.",
                    paid_total: Number(paidTotal.toFixed(2))
                });
            }
            updates.amount_due = amountDue;
        }
        if (Object.prototype.hasOwnProperty.call(body, "description")) {
            if (body.description !== null && typeof body.description !== "string") {
                return res.status(400).json({ success: false, message: "description must be a string or null." });
            }
            updates.description = typeof body.description === "string" ? body.description.trim() || null : null;
        }

        const { data, error } = await supabase
            .from("fee_invoices")
            .update(updates)
            .eq("id", id)
            .select("*")
            .maybeSingle();

        if (error) return sendDatabaseError(res, error, "Update invoice error");
        if (!data) return res.status(404).json({ success: false, message: "Fee invoice not found." });

        return res.status(200).json({ success: true, message: "Fee invoice updated successfully.", invoice: data });
    } catch (error) {
        console.error("Update invoice error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update fee invoice." });
    }
}

// DELETE /api/fees/invoices/:id (administrator only; invoices with payments are protected)
async function deleteInvoice(req, res) {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({ success: false, message: "Only administrators can delete fee invoices." });
        }

        const { id } = req.params;
        if (!UUID_REGEX.test(id)) return res.status(400).json({ success: false, message: "Invalid invoice ID." });

        const { data: invoice, error: invoiceError } = await supabase
            .from("fee_invoices")
            .select("id, student_id, billing_month")
            .eq("id", id)
            .maybeSingle();

        if (invoiceError) return sendDatabaseError(res, invoiceError, "Find invoice for deletion error");
        if (!invoice) return res.status(404).json({ success: false, message: "Fee invoice not found." });

        const { count, error: paymentError } = await supabase
            .from("fee_payments")
            .select("id", { count: "exact", head: true })
            .eq("invoice_id", id);

        if (paymentError) return sendDatabaseError(res, paymentError, "Check invoice payments before deletion error");
        if (count > 0) {
            return res.status(409).json({
                success: false,
                message: "This invoice has payment records. Delete or reconcile its payments before deleting the invoice."
            });
        }

        const { data, error } = await supabase
            .from("fee_invoices")
            .delete()
            .eq("id", id)
            .select("id, student_id, billing_month")
            .maybeSingle();

        if (error) return sendDatabaseError(res, error, "Delete invoice error");
        if (!data) return res.status(404).json({ success: false, message: "Fee invoice not found." });

        return res.status(200).json({ success: true, message: "Fee invoice deleted successfully.", invoice: data });
    } catch (error) {
        console.error("Delete invoice error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to delete fee invoice." });
    }
}

// GET /api/fees/invoices/:invoiceId/payments
// Administrators and the invoice's own student can view payment history.
async function getInvoicePayments(req, res) {
    try {
        const invoice = await ensureInvoiceAccess(req, res, req.params.invoiceId);
        if (!invoice) return;

        const { data, error } = await supabase
            .from("fee_payments")
            .select("*")
            .eq("invoice_id", invoice.id)
            .order("payment_date", { ascending: false });

        if (error) return sendDatabaseError(res, error, "Get invoice payments error");

        return res.status(200).json({ success: true, count: data.length, payments: data });
    } catch (error) {
        console.error("Get invoice payments error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to retrieve payment history." });
    }
}

// POST /api/fees/invoices/:invoiceId/payments (administrator only)
async function createPayment(req, res) {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({ success: false, message: "Only administrators can record fee payments." });
        }

        const invoiceId = req.params.invoiceId;
        if (!UUID_REGEX.test(invoiceId)) return res.status(400).json({ success: false, message: "Invalid invoice ID." });

        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: "A valid payment object is required." });
        }

        const allowed = ["amount_paid", "payment_date", "payment_method", "transaction_reference"];
        const unknown = Object.keys(body).filter(field => !allowed.includes(field));
        if (unknown.length) return res.status(400).json({ success: false, message: `Unsupported fields: ${unknown.join(", ")}` });

        const amountPaid = parsePositiveAmount(body.amount_paid, false);
        if (amountPaid === null) {
            return res.status(400).json({ success: false, message: "amount_paid must be a positive amount with up to two decimal places." });
        }
        if (!PAYMENT_METHODS.includes(body.payment_method)) {
            return res.status(400).json({ success: false, message: `payment_method must be one of: ${PAYMENT_METHODS.join(", ")}.` });
        }
        if (body.payment_date !== undefined && !isValidTimestamp(body.payment_date)) {
            return res.status(400).json({ success: false, message: "payment_date must be a valid date or timestamp." });
        }
        if (body.transaction_reference !== undefined && body.transaction_reference !== null && typeof body.transaction_reference !== "string") {
            return res.status(400).json({ success: false, message: "transaction_reference must be a string or null." });
        }

        const { data: invoice, error: invoiceError } = await supabase
            .from("fee_invoices")
            .select("id")
            .eq("id", invoiceId)
            .maybeSingle();

        if (invoiceError) return sendDatabaseError(res, invoiceError, "Find invoice for payment error");
        if (!invoice) return res.status(404).json({ success: false, message: "Fee invoice not found." });

        const payment = {
            invoice_id: invoiceId,
            amount_paid: amountPaid,
            payment_method: body.payment_method,
            received_by: req.user.id,
            ...(body.payment_date !== undefined ? { payment_date: body.payment_date } : {}),
            transaction_reference: typeof body.transaction_reference === "string" ? body.transaction_reference.trim() || null : null
        };

        const { data, error } = await supabase
            .from("fee_payments")
            .insert(payment)
            .select("*")
            .single();

        if (error) return sendDatabaseError(res, error, "Create payment error");

        return res.status(201).json({ success: true, message: "Fee payment recorded successfully.", payment: data });
    } catch (error) {
        console.error("Create payment error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to record fee payment." });
    }
}

// PUT /api/fees/payments/:paymentId (administrator only)
async function updatePayment(req, res) {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({ success: false, message: "Only administrators can update fee payments." });
        }

        const { paymentId } = req.params;
        if (!UUID_REGEX.test(paymentId)) return res.status(400).json({ success: false, message: "Invalid payment ID." });

        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({ success: false, message: "A valid payment update object is required." });
        }
        const unknown = Object.keys(body).filter(field => !PAYMENT_FIELDS.includes(field));
        if (unknown.length) return res.status(400).json({ success: false, message: `Unsupported fields: ${unknown.join(", ")}` });
        if (Object.keys(body).length === 0) return res.status(400).json({ success: false, message: "At least one payment field is required." });

        const updates = {};
        if (Object.prototype.hasOwnProperty.call(body, "amount_paid")) {
            const amountPaid = parsePositiveAmount(body.amount_paid, false);
            if (amountPaid === null) return res.status(400).json({ success: false, message: "amount_paid must be a positive amount with up to two decimal places." });
            updates.amount_paid = amountPaid;
        }
        if (Object.prototype.hasOwnProperty.call(body, "payment_method")) {
            if (!PAYMENT_METHODS.includes(body.payment_method)) {
                return res.status(400).json({ success: false, message: `payment_method must be one of: ${PAYMENT_METHODS.join(", ")}.` });
            }
            updates.payment_method = body.payment_method;
        }
        if (Object.prototype.hasOwnProperty.call(body, "payment_date")) {
            if (!isValidTimestamp(body.payment_date)) return res.status(400).json({ success: false, message: "payment_date must be a valid date or timestamp." });
            updates.payment_date = body.payment_date;
        }
        if (Object.prototype.hasOwnProperty.call(body, "transaction_reference")) {
            if (body.transaction_reference !== null && typeof body.transaction_reference !== "string") {
                return res.status(400).json({ success: false, message: "transaction_reference must be a string or null." });
            }
            updates.transaction_reference = typeof body.transaction_reference === "string" ? body.transaction_reference.trim() || null : null;
        }

        const { data, error } = await supabase
            .from("fee_payments")
            .update(updates)
            .eq("id", paymentId)
            .select("*")
            .maybeSingle();

        if (error) return sendDatabaseError(res, error, "Update payment error");
        if (!data) return res.status(404).json({ success: false, message: "Fee payment not found." });

        return res.status(200).json({ success: true, message: "Fee payment updated successfully.", payment: data });
    } catch (error) {
        console.error("Update payment error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update fee payment." });
    }
}

// DELETE /api/fees/payments/:paymentId (administrator only)
async function deletePayment(req, res) {
    try {
        if (!isAdmin(req)) {
            return res.status(403).json({ success: false, message: "Only administrators can delete fee payments." });
        }

        const { paymentId } = req.params;
        if (!UUID_REGEX.test(paymentId)) return res.status(400).json({ success: false, message: "Invalid payment ID." });

        const { data, error } = await supabase
            .from("fee_payments")
            .delete()
            .eq("id", paymentId)
            .select("*")
            .maybeSingle();

        if (error) return sendDatabaseError(res, error, "Delete payment error");
        if (!data) return res.status(404).json({ success: false, message: "Fee payment not found." });

        return res.status(200).json({ success: true, message: "Fee payment deleted successfully. Invoice status was recalculated automatically.", payment: data });
    } catch (error) {
        console.error("Delete payment error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to delete fee payment." });
    }
}

module.exports = {
    getAllInvoices,
    getInvoiceById,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    getInvoicePayments,
    createPayment,
    updatePayment,
    deletePayment
};
