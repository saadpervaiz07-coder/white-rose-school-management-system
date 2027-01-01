
-- // database/seed.sql

-- =====================================================
-- WHITE ROSE SCHOOL MANAGEMENT SYSTEM
-- FILE: database/seed.sql
-- INITIAL DATABASE DATA
-- =====================================================

-- =====================================================
-- 1. INITIAL ACADEMIC YEAR
-- =====================================================

-- Example session: 2026-2027
-- Change the dates if the school's actual academic
-- calendar uses a different start or end date.

INSERT INTO public.academic_years (
    name,
    start_date,
    end_date,
    is_active
)
VALUES (
    '2026-2027',
    DATE '2026-04-01',
    DATE '2027-03-31',
    TRUE
)
ON CONFLICT (name) DO NOTHING;


-- =====================================================
-- 2. VERIFY INITIAL DATA
-- =====================================================

SELECT
    id,
    name,
    start_date,
    end_date,
    is_active
FROM public.academic_years
ORDER BY start_date;


-- =====================================================
-- END OF SEED DATA
-- =====================================================

