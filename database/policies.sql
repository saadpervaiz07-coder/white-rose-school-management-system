
-- // database/policies.sql

-- =====================================================
-- WHITE ROSE SCHOOL MANAGEMENT SYSTEM
-- FILE: database/policies.sql
-- SUPABASE ROW LEVEL SECURITY
-- =====================================================


-- =====================================================
-- 1. HELPER FUNCTIONS
-- =====================================================

CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p.role
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
    LIMIT 1;
$$;


CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(
        public.current_app_role() = 'admin',
        FALSE
    );
$$;


CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(
        public.current_app_role() = 'teacher',
        FALSE
    );
$$;


-- Allow authenticated users to evaluate these helpers
GRANT EXECUTE ON FUNCTION public.current_app_role()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_teacher()
TO authenticated;


-- =====================================================
-- 2. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;


-- =====================================================
-- 3. PROFILES POLICIES
-- =====================================================

DROP POLICY IF EXISTS profiles_read_own
ON public.profiles;

CREATE POLICY profiles_read_own
ON public.profiles
FOR SELECT
TO authenticated
USING (id = (SELECT auth.uid()));


DROP POLICY IF EXISTS profiles_admin_all
ON public.profiles;

CREATE POLICY profiles_admin_all
ON public.profiles
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 4. ACADEMIC YEARS POLICIES
-- =====================================================

DROP POLICY IF EXISTS academic_years_read
ON public.academic_years;

CREATE POLICY academic_years_read
ON public.academic_years
FOR SELECT
TO authenticated
USING (TRUE);


DROP POLICY IF EXISTS academic_years_admin_all
ON public.academic_years;

CREATE POLICY academic_years_admin_all
ON public.academic_years
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 5. TEACHERS POLICIES
-- =====================================================

DROP POLICY IF EXISTS teachers_read_own
ON public.teachers;

CREATE POLICY teachers_read_own
ON public.teachers
FOR SELECT
TO authenticated
USING (
    profile_id = (SELECT auth.uid())
);


DROP POLICY IF EXISTS teachers_admin_all
ON public.teachers;

CREATE POLICY teachers_admin_all
ON public.teachers
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 6. CLASSES POLICIES
-- =====================================================

DROP POLICY IF EXISTS classes_read
ON public.classes;

CREATE POLICY classes_read
ON public.classes
FOR SELECT
TO authenticated
USING (TRUE);


DROP POLICY IF EXISTS classes_admin_all
ON public.classes;

CREATE POLICY classes_admin_all
ON public.classes
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 7. STUDENTS POLICIES
-- =====================================================

DROP POLICY IF EXISTS students_read_own
ON public.students;

CREATE POLICY students_read_own
ON public.students
FOR SELECT
TO authenticated
USING (
    profile_id = (SELECT auth.uid())
);


DROP POLICY IF EXISTS students_teacher_read
ON public.students;

CREATE POLICY students_teacher_read
ON public.students
FOR SELECT
TO authenticated
USING (
    public.is_teacher()
    AND EXISTS (
        SELECT 1
        FROM public.classes AS c
        JOIN public.teachers AS t
            ON t.id = c.class_teacher_id
        WHERE c.id = students.class_id
          AND t.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS students_admin_all
ON public.students;

CREATE POLICY students_admin_all
ON public.students
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 8. ATTENDANCE POLICIES
-- =====================================================

DROP POLICY IF EXISTS attendance_student_read
ON public.attendance;

CREATE POLICY attendance_student_read
ON public.attendance
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.students AS s
        WHERE s.id = attendance.student_id
          AND s.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS attendance_teacher_read
ON public.attendance;

CREATE POLICY attendance_teacher_read
ON public.attendance
FOR SELECT
TO authenticated
USING (
    public.is_teacher()
    AND EXISTS (
        SELECT 1
        FROM public.students AS s
        JOIN public.classes AS c
            ON c.id = s.class_id
        JOIN public.teachers AS t
            ON t.id = c.class_teacher_id
        WHERE s.id = attendance.student_id
          AND t.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS attendance_teacher_insert
ON public.attendance;

CREATE POLICY attendance_teacher_insert
ON public.attendance
FOR INSERT
TO authenticated
WITH CHECK (
    public.is_teacher()
    AND marked_by = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.students AS s
        JOIN public.classes AS c
            ON c.id = s.class_id
        JOIN public.teachers AS t
            ON t.id = c.class_teacher_id
        WHERE s.id = attendance.student_id
          AND t.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS attendance_teacher_update
ON public.attendance;

CREATE POLICY attendance_teacher_update
ON public.attendance
FOR UPDATE
TO authenticated
USING (
    public.is_teacher()
    AND EXISTS (
        SELECT 1
        FROM public.students AS s
        JOIN public.classes AS c
            ON c.id = s.class_id
        JOIN public.teachers AS t
            ON t.id = c.class_teacher_id
        WHERE s.id = attendance.student_id
          AND t.profile_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    public.is_teacher()
    AND marked_by = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.students AS s
        JOIN public.classes AS c
            ON c.id = s.class_id
        JOIN public.teachers AS t
            ON t.id = c.class_teacher_id
        WHERE s.id = attendance.student_id
          AND t.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS attendance_teacher_delete
ON public.attendance;

CREATE POLICY attendance_teacher_delete
ON public.attendance
FOR DELETE
TO authenticated
USING (
    public.is_teacher()
    AND EXISTS (
        SELECT 1
        FROM public.students AS s
        JOIN public.classes AS c
            ON c.id = s.class_id
        JOIN public.teachers AS t
            ON t.id = c.class_teacher_id
        WHERE s.id = attendance.student_id
          AND t.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS attendance_admin_all
ON public.attendance;

CREATE POLICY attendance_admin_all
ON public.attendance
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 9. FEE INVOICE POLICIES
-- =====================================================

DROP POLICY IF EXISTS fee_invoices_student_read
ON public.fee_invoices;

CREATE POLICY fee_invoices_student_read
ON public.fee_invoices
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.students AS s
        WHERE s.id = fee_invoices.student_id
          AND s.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS fee_invoices_admin_all
ON public.fee_invoices;

CREATE POLICY fee_invoices_admin_all
ON public.fee_invoices
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- 10. FEE PAYMENT POLICIES
-- =====================================================

DROP POLICY IF EXISTS fee_payments_student_read
ON public.fee_payments;

CREATE POLICY fee_payments_student_read
ON public.fee_payments
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.fee_invoices AS fi
        JOIN public.students AS s
            ON s.id = fi.student_id
        WHERE fi.id = fee_payments.invoice_id
          AND s.profile_id = (SELECT auth.uid())
    )
);


DROP POLICY IF EXISTS fee_payments_admin_all
ON public.fee_payments;

CREATE POLICY fee_payments_admin_all
ON public.fee_payments
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());


-- =====================================================
-- END OF RLS POLICIES
-- =====================================================

