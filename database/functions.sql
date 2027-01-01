
-- // database/functions.sql

-- =====================================================
-- WHITE ROSE SCHOOL MANAGEMENT SYSTEM
-- FILE: database/functions.sql
-- =====================================================


-- =====================================================
-- 1. GET TOTAL PAID AGAINST AN INVOICE
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_invoice_paid_total(
    p_invoice_id UUID
)
RETURNS NUMERIC(12, 2)
LANGUAGE SQL
STABLE
SET search_path = ''
AS $$
    SELECT COALESCE(SUM(fp.amount_paid), 0)::NUMERIC(12, 2)
    FROM public.fee_payments AS fp
    WHERE fp.invoice_id = p_invoice_id;
$$;


-- =====================================================
-- 2. GET REMAINING INVOICE BALANCE
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_invoice_balance(
    p_invoice_id UUID
)
RETURNS NUMERIC(12, 2)
LANGUAGE SQL
STABLE
SET search_path = ''
AS $$
    SELECT GREATEST(
        fi.amount_due - COALESCE(
            (
                SELECT SUM(fp.amount_paid)
                FROM public.fee_payments AS fp
                WHERE fp.invoice_id = fi.id
            ),
            0
        ),
        0
    )::NUMERIC(12, 2)
    FROM public.fee_invoices AS fi
    WHERE fi.id = p_invoice_id;
$$;


-- =====================================================
-- 3. VALIDATE FEE PAYMENT
-- PREVENTS OVERPAYMENTS
-- =====================================================

CREATE OR REPLACE FUNCTION public.validate_fee_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_amount_due NUMERIC(12, 2);
    v_paid_total NUMERIC(12, 2);
BEGIN

    -- Lock the invoice
    SELECT fi.amount_due
    INTO v_amount_due
    FROM public.fee_invoices AS fi
    WHERE fi.id = NEW.invoice_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Fee invoice does not exist.';
    END IF;

    -- Calculate existing payments
    IF TG_OP = 'UPDATE' THEN

        SELECT COALESCE(SUM(fp.amount_paid), 0)
        INTO v_paid_total
        FROM public.fee_payments AS fp
        WHERE fp.invoice_id = NEW.invoice_id
          AND fp.id <> OLD.id;

    ELSE

        SELECT COALESCE(SUM(fp.amount_paid), 0)
        INTO v_paid_total
        FROM public.fee_payments AS fp
        WHERE fp.invoice_id = NEW.invoice_id;

    END IF;

    -- Reject overpayment
    IF NEW.amount_paid > (v_amount_due - v_paid_total) THEN
        RAISE EXCEPTION
            'Payment exceeds outstanding balance. Remaining balance: %',
            (v_amount_due - v_paid_total);
    END IF;

    RETURN NEW;

END;
$$;


-- =====================================================
-- 4. RECALCULATE INVOICE STATUS
-- =====================================================

CREATE OR REPLACE FUNCTION public.recalculate_fee_invoice_status(
    p_invoice_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_amount_due NUMERIC(12, 2);
    v_paid_total NUMERIC(12, 2);
    v_due_date DATE;
    v_status VARCHAR(20);
BEGIN

    SELECT fi.amount_due, fi.due_date
    INTO v_amount_due, v_due_date
    FROM public.fee_invoices AS fi
    WHERE fi.id = p_invoice_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT COALESCE(SUM(fp.amount_paid), 0)
    INTO v_paid_total
    FROM public.fee_payments AS fp
    WHERE fp.invoice_id = p_invoice_id;

    IF v_paid_total >= v_amount_due THEN
        v_status := 'paid';

    ELSIF v_paid_total > 0 THEN
        v_status := 'partial';

    ELSIF v_due_date < CURRENT_DATE THEN
        v_status := 'overdue';

    ELSE
        v_status := 'unpaid';
    END IF;

    UPDATE public.fee_invoices
    SET status = v_status
    WHERE id = p_invoice_id
      AND status IS DISTINCT FROM v_status;

END;
$$;


-- =====================================================
-- 5. HANDLE PAYMENT CHANGES
-- =====================================================

CREATE OR REPLACE FUNCTION public.handle_fee_payment_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN

    IF TG_OP = 'DELETE' THEN

        PERFORM public.recalculate_fee_invoice_status(
            OLD.invoice_id
        );

        RETURN OLD;

    ELSIF TG_OP = 'UPDATE' THEN

        PERFORM public.recalculate_fee_invoice_status(
            OLD.invoice_id
        );

        IF NEW.invoice_id IS DISTINCT FROM OLD.invoice_id THEN

            PERFORM public.recalculate_fee_invoice_status(
                NEW.invoice_id
            );

        END IF;

        RETURN NEW;

    ELSE

        PERFORM public.recalculate_fee_invoice_status(
            NEW.invoice_id
        );

        RETURN NEW;

    END IF;

END;
$$;


-- =====================================================
-- END OF FUNCTIONS
-- =====================================================

