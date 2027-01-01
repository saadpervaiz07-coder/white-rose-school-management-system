
-- // database/schema.sql

-- =====================================================
-- WHITE ROSE SCHOOL MANAGEMENT SYSTEM
-- FILE: database/schema.sql
-- DATABASE: SUPABASE POSTGRESQL
-- =====================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =====================================================
-- 1. PROFILES
-- =====================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,

    role VARCHAR(30) NOT NULL DEFAULT 'student'
        CHECK (role IN ('admin', 'teacher', 'student')),

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 2. ACADEMIC YEARS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.academic_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(50) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,

    is_active BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT valid_academic_year
        CHECK (end_date > start_date)
);

-- =====================================================
-- 3. TEACHERS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    profile_id UUID UNIQUE
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    employee_id VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,

    email VARCHAR(255),
    phone VARCHAR(30),
    qualification VARCHAR(150),
    joining_date DATE,

    status VARCHAR(20) DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 4. CLASSES
-- =====================================================

CREATE TABLE IF NOT EXISTS public.classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    academic_year_id UUID NOT NULL
        REFERENCES public.academic_years(id),

    class_teacher_id UUID
        REFERENCES public.teachers(id) ON DELETE SET NULL,

    grade_level VARCHAR(50) NOT NULL,
    section VARCHAR(20) NOT NULL,
    room_number VARCHAR(30),

    capacity INTEGER DEFAULT 40
        CHECK (capacity > 0),

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_class_section
        UNIQUE (academic_year_id, grade_level, section)
);

-- =====================================================
-- 5. STUDENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    profile_id UUID UNIQUE
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    class_id UUID
        REFERENCES public.classes(id) ON DELETE SET NULL,

    admission_number VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,

    date_of_birth DATE,

    gender VARCHAR(20)
        CHECK (gender IN ('male', 'female', 'other')),

    email VARCHAR(255),
    phone VARCHAR(30),

    guardian_name VARCHAR(150),
    guardian_phone VARCHAR(30),

    address TEXT,

    admission_date DATE DEFAULT CURRENT_DATE,

    status VARCHAR(20) DEFAULT 'active'
        CHECK (status IN ('active', 'inactive', 'graduated')),

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 6. ATTENDANCE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES public.students(id) ON DELETE CASCADE,

    attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,

    status VARCHAR(20) NOT NULL
        CHECK (status IN ('present', 'absent', 'late', 'leave')),

    remarks TEXT,

    marked_by UUID
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_student_attendance
        UNIQUE (student_id, attendance_date)
);

-- =====================================================
-- 7. FEE INVOICES
-- =====================================================

CREATE TABLE IF NOT EXISTS public.fee_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES public.students(id),

    billing_month DATE NOT NULL,

    amount_due NUMERIC(12, 2) NOT NULL
        CHECK (amount_due >= 0),

    due_date DATE NOT NULL,

    status VARCHAR(20) DEFAULT 'unpaid'
        CHECK (status IN ('unpaid', 'partial', 'paid', 'overdue')),

    description TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_student_invoice_month
        UNIQUE (student_id, billing_month),

    CONSTRAINT valid_billing_month
        CHECK (EXTRACT(DAY FROM billing_month) = 1)
);

-- =====================================================
-- 8. FEE PAYMENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.fee_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    invoice_id UUID NOT NULL
        REFERENCES public.fee_invoices(id) ON DELETE CASCADE,

    amount_paid NUMERIC(12, 2) NOT NULL
        CHECK (amount_paid > 0),

    payment_date TIMESTAMPTZ DEFAULT NOW(),

    payment_method VARCHAR(30) NOT NULL
        CHECK (payment_method IN (
            'cash',
            'bank_transfer',
            'online',
            'cheque'
        )),

    transaction_reference VARCHAR(100),

    received_by UUID
        REFERENCES public.profiles(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_students_class
    ON public.students(class_id);

CREATE INDEX IF NOT EXISTS idx_students_profile
    ON public.students(profile_id);

CREATE INDEX IF NOT EXISTS idx_teachers_profile
    ON public.teachers(profile_id);

CREATE INDEX IF NOT EXISTS idx_attendance_student_date
    ON public.attendance(student_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_attendance_date
    ON public.attendance(attendance_date);

CREATE INDEX IF NOT EXISTS idx_classes_academic_year
    ON public.classes(academic_year_id);

CREATE INDEX IF NOT EXISTS idx_fee_invoices_student
    ON public.fee_invoices(student_id);

CREATE INDEX IF NOT EXISTS idx_fee_invoices_due_date
    ON public.fee_invoices(due_date);

CREATE INDEX IF NOT EXISTS idx_fee_payments_invoice
    ON public.fee_payments(invoice_id);

CREATE INDEX IF NOT EXISTS idx_fee_payments_date
    ON public.fee_payments(payment_date);

-- =====================================================
-- END OF SCHEMA
-- =====================================================

