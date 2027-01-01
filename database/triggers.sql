
-- // database/triggers.sql

-- =====================================================
-- WHITE ROSE SCHOOL MANAGEMENT SYSTEM
-- FILE: database/triggers.sql
-- =====================================================


-- =====================================================
-- 1. VALIDATE PAYMENTS BEFORE INSERT OR UPDATE
-- =====================================================

DROP TRIGGER IF EXISTS trg_validate_fee_payment
ON public.fee_payments;

CREATE TRIGGER trg_validate_fee_payment
BEFORE INSERT OR UPDATE OF invoice_id, amount_paid
ON public.fee_payments
FOR EACH ROW
EXECUTE FUNCTION public.validate_fee_payment();


-- =====================================================
-- 2. UPDATE INVOICE STATUS AFTER PAYMENT CHANGES
-- =====================================================

DROP TRIGGER IF EXISTS trg_fee_payment_status
ON public.fee_payments;

CREATE TRIGGER trg_fee_payment_status
AFTER INSERT OR UPDATE OR DELETE
ON public.fee_payments
FOR EACH ROW
EXECUTE FUNCTION public.handle_fee_payment_change();


-- =====================================================
-- 3. RECALCULATE STATUS WHEN INVOICE CHANGES
-- =====================================================

CREATE OR REPLACE FUNCTION public.handle_fee_invoice_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN

    PERFORM public.recalculate_fee_invoice_status(NEW.id);

    RETURN NEW;

END;
$$;


DROP TRIGGER IF EXISTS trg_fee_invoice_recalculate
ON public.fee_invoices;

CREATE TRIGGER trg_fee_invoice_recalculate
AFTER INSERT OR UPDATE OF amount_due, due_date
ON public.fee_invoices
FOR EACH ROW
EXECUTE FUNCTION public.handle_fee_invoice_change();


-- =====================================================
-- END OF TRIGGERS
-- =====================================================

