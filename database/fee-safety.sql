-- White Rose School Management System
-- Fee invoice safety guard: prevents an invoice amount from being reduced
-- below payments already received, including concurrent payment operations.

CREATE OR REPLACE FUNCTION public.validate_fee_invoice_amount()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_paid_total NUMERIC(12, 2);
BEGIN
    SELECT COALESCE(SUM(fp.amount_paid), 0)::NUMERIC(12, 2)
    INTO v_paid_total
    FROM public.fee_payments AS fp
    WHERE fp.invoice_id = NEW.id;

    IF NEW.amount_due < v_paid_total THEN
        RAISE EXCEPTION
            'Invoice amount cannot be lower than payments already received. Paid total: %',
            v_paid_total;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_fee_invoice_amount
ON public.fee_invoices;

CREATE TRIGGER trg_validate_fee_invoice_amount
BEFORE UPDATE OF amount_due
ON public.fee_invoices
FOR EACH ROW
EXECUTE FUNCTION public.validate_fee_invoice_amount();
