# Database Design — White Rose School Management System

## 1. DBMS platform

The supplied SQL targets PostgreSQL on Supabase. It uses UUID identifiers, relational constraints, indexes, SQL/PLpgSQL functions, triggers and Row Level Security (RLS).

## 2. Core relational schema

| Table | Primary key | Important foreign keys | Purpose |
|---|---|---|---|
| `profiles` | `id` | `id` → `auth.users(id)` | Application profile and role for an authenticated user |
| `academic_years` | `id` | — | Academic year name, date range and active flag |
| `teachers` | `id` | `profile_id` → `profiles.id` | Teacher employment/contact record |
| `classes` | `id` | `academic_year_id` → `academic_years.id`; `class_teacher_id` → `teachers.id` | Grade/section, room, capacity and assigned class teacher |
| `students` | `id` | `profile_id` → `profiles.id`; `class_id` → `classes.id` | Student/admission, guardian and class details |
| `attendance` | `id` | `student_id` → `students.id`; `marked_by` → `profiles.id` | Daily attendance record for a student |
| `fee_invoices` | `id` | `student_id` → `students.id` | Monthly fee obligation and current payment status |
| `fee_payments` | `id` | `invoice_id` → `fee_invoices.id`; `received_by` → `profiles.id` | Payments made against an invoice |

### Relationship summary

- One authenticated user may have one profile; `profiles.id` references `auth.users.id`.
- A teacher profile can be linked to one teacher record (`teachers.profile_id` is unique).
- An academic year can contain many classes.
- A teacher may be assigned as class teacher to multiple classes; each class has at most one class teacher.
- A class can contain many students; each student has at most one current `class_id` in this schema.
- A student can have many attendance records, but only one record per date due to `UNIQUE(student_id, attendance_date)`.
- A student can have many fee invoices, but only one invoice per billing month due to `UNIQUE(student_id, billing_month)`.
- A fee invoice can have many fee payments.

## 3. Integrity constraints

The schema enforces data validity using:

- **Primary keys:** unique row identity for each table.
- **Foreign keys:** valid references between profiles, teachers, classes, students, attendance and fee records.
- **Unique constraints:** profile email, employee ID, admission number, academic-year name, class section per academic year, one attendance entry per student/date, and one invoice per student/billing month.
- **Check constraints:** valid role values; valid academic-year date range; positive class capacity; permitted gender/status/attendance/payment-method values; non-negative invoice amount; positive payment amount; and first-day-of-month billing dates.
- **Referential actions:** selected relationships use `CASCADE` or `SET NULL` where defined in the schema.

## 4. Indexes

`database/schema.sql` creates indexes for frequently joined or filtered columns, including student class/profile, teacher profile, attendance student/date and date, class academic year, invoice student/due date, and payment invoice/date. These indexes are intended to support common lookups; their performance impact should be measured against real workload and data volume.

## 5. Database functions

The supplied SQL includes fee-related functions:

- `get_invoice_paid_total(p_invoice_id)`: returns the sum of payments for an invoice, defaulting to zero.
- `get_invoice_balance(p_invoice_id)`: calculates the outstanding balance without returning a negative value.
- `validate_fee_payment()`: trigger function that locks the invoice row and rejects a payment exceeding the remaining balance.
- `recalculate_fee_invoice_status(p_invoice_id)`: calculates `paid`, `partial`, `overdue` or `unpaid` based on the invoice amount, payments and due date.
- `handle_fee_payment_change()`: responds to fee-payment changes by recalculating the related invoice status.
- `handle_fee_invoice_change()`: trigger function for invoice changes, as defined in `database/triggers.sql`.
- `validate_fee_invoice_amount()`: fee invoice validation function in `database/fee-safety.sql`.

## 6. Triggers

The SQL defines triggers to:

- Validate fee payment amounts before insertion/update.
- Recalculate invoice status after fee payment changes.
- Recalculate/validate invoice information when invoice records change.

This moves important financial integrity checks into PostgreSQL rather than relying only on browser-side validation.

## 7. Row Level Security

`database/policies.sql` enables RLS on all eight core tables and defines helper functions `current_app_role()`, `is_admin()` and `is_teacher()`.

The policies include:

- Users can read their own profile; admins have broader profile access.
- Authenticated users can read academic-year and class information; admins have management access.
- Teachers can read their linked teacher record; admins have management access.
- Students can read their own student record; teachers can read students in classes assigned to them; admins have management access.
- Students can read their own attendance and fee information.
- Teacher attendance permissions and admin management permissions are defined by the attendance policies.
- Fee invoice/payment management is restricted to admins, with student read access scoped to the student's records.

Always inspect and test the deployed policies with real role-specific accounts. A policy file in a repository does not prove that it has been applied to the live Supabase project.

## 8. Normalisation discussion

The core schema separates user identity (`profiles`) from teacher/student domain records, separates academic years/classes/students, and separates fee invoices from individual payments. This reduces repeated data and supports one-to-many relationships.

For a formal DBMS submission, present the functional dependencies and demonstrate 1NF, 2NF and 3NF table-by-table. Do not claim a formal normal-form proof without documenting the candidate keys and dependencies. Some business data (for example a student's current class assignment) is intentionally represented as a direct foreign key and may need a separate enrolment-history relation if historical class movement is required.

## 9. ER diagram (Mermaid)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : authenticates
    PROFILES ||--o| TEACHERS : links
    PROFILES ||--o| STUDENTS : links
    ACADEMIC_YEARS ||--o{ CLASSES : contains
    TEACHERS o|--o{ CLASSES : teaches_as_class_teacher
    CLASSES o|--o{ STUDENTS : contains
    STUDENTS ||--o{ ATTENDANCE : has
    PROFILES o|--o{ ATTENDANCE : marks
    STUDENTS ||--o{ FEE_INVOICES : billed
    FEE_INVOICES ||--o{ FEE_PAYMENTS : receives
    PROFILES o|--o{ FEE_PAYMENTS : receives_as_staff

    PROFILES {
      uuid id PK
      varchar full_name
      varchar email UK
      varchar role
    }
    ACADEMIC_YEARS {
      uuid id PK
      varchar name UK
      date start_date
      date end_date
      boolean is_active
    }
    TEACHERS {
      uuid id PK
      uuid profile_id FK
      varchar employee_id UK
      varchar full_name
    }
    CLASSES {
      uuid id PK
      uuid academic_year_id FK
      uuid class_teacher_id FK
      varchar grade_level
      varchar section
    }
    STUDENTS {
      uuid id PK
      uuid profile_id FK
      uuid class_id FK
      varchar admission_number UK
      varchar full_name
    }
    ATTENDANCE {
      uuid id PK
      uuid student_id FK
      date attendance_date
      varchar status
      uuid marked_by FK
    }
    FEE_INVOICES {
      uuid id PK
      uuid student_id FK
      date billing_month
      numeric amount_due
      varchar status
    }
    FEE_PAYMENTS {
      uuid id PK
      uuid invoice_id FK
      numeric amount_paid
      timestamptz payment_date
      varchar payment_method
    }
```

`AUTH_USERS` represents Supabase's managed `auth.users` table and is not created by this project's `schema.sql`.

## 10. SQL files and execution order

Review the files and execute them in the intended order for a fresh Supabase project: `database/schema.sql`, then `database/functions.sql`, `database/triggers.sql`, `database/fee-safety.sql`, and `database/policies.sql`. Check dependencies and existing objects before rerunning scripts in a database containing data. `seed.sql` is optional sample data and should only be used in a non-production environment after review.
