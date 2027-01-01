# White Rose School Management System — Project Overview

## 1. Project purpose

White Rose School Management System is a web-based school administration application intended to centralise common academic and administrative records. The supplied implementation uses a vanilla HTML/CSS/JavaScript frontend, an Express.js API, and Supabase PostgreSQL for persistent data and authentication.

## 2. Project objectives

- Maintain student and teacher records.
- Organise classes and academic years.
- Record student attendance.
- Manage fee invoices and payments.
- Support examination and examination-result workflows through the application API.
- Provide separate Admin, Teacher and Student experiences with role-aware access.
- Keep data in a relational database with constraints, indexes, database functions, triggers and Row Level Security.

## 3. Technology stack observed in this project

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | HTML, CSS, Vanilla JavaScript | User interface and API interaction |
| Styling direction | Tailwind CSS | Utility-first styling for ongoing UI work; existing stylesheet is retained during the compatibility phase |
| Backend | Node.js, Express.js | HTTP API, controllers and middleware |
| Database | Supabase PostgreSQL | Relational data storage and SQL logic |
| Authentication | Supabase Auth | User identity and authenticated sessions |
| Access control | Express middleware and PostgreSQL RLS | API-level and database-level access restrictions |

## 4. Main application roles

- **Admin:** manages school records and administrative workflows.
- **Teacher:** accesses teacher-facing academic and class workflows, including attendance functions permitted by the API and database policies.
- **Student:** accesses the student-facing area and permitted personal academic/fee information.

The exact permissions are defined by the backend middleware and `database/policies.sql`; the interface alone is not the security boundary.

## 5. Main database entities

The current `database/schema.sql` defines eight core tables:

1. `profiles`
2. `academic_years`
3. `teachers`
4. `classes`
5. `students`
6. `attendance`
7. `fee_invoices`
8. `fee_payments`

The application also contains examination-related API controllers and routes. Do not assume examination tables are part of the supplied core schema unless the deployed database contains their migrations/schema definitions.

## 6. Key workflows represented in the source

- User authentication and role-based portal access.
- Academic year and class organisation.
- Student and teacher record management.
- Attendance entry and retrieval.
- Fee invoice creation/retrieval and payment recording.
- Examination setup, subject configuration and results through dedicated API modules.

## 7. Project boundaries and deployment considerations

This repository is a project implementation/prototype and should be reviewed in the target Supabase environment before operational school-wide use. Production deployment requires verified database migrations, least-privilege credentials, HTTPS, backups, monitoring, privacy review, recovery procedures, and user acceptance testing. Never distribute `.env` or service-role credentials.

## 8. Suggested demonstration sequence

1. Explain the problem and system objectives.
2. Show the relational ER model and primary/foreign keys.
3. Demonstrate an Admin login and record-management workflow.
4. Demonstrate a Teacher workflow such as class/attendance access.
5. Demonstrate the Student portal and its permitted information.
6. Record a fee payment and explain how the database validates the amount and recalculates invoice status.
7. Explain RLS policies and show how access is restricted by role.
