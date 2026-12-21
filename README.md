# College System

A responsive, single-campus college management system built as a TypeScript modular monolith: React + Vite web app, NestJS REST API, and MySQL 8 through Prisma.

## What is included

- Role-aware workspace for administrators, faculty, finance staff, and students.
- Student and faculty records, admission applications, programs/courses/semesters/subjects, enrollment, and subject registration.
- Attendance, timetable, finance ledger, exam assessments and marks, configurable result calculation, approval/publication workflow, and audit history.
- Placement opportunities and student applications, alumni profiles, notifications, dashboards, and downloadable CSV reports.
- Seeded demo accounts and representative data for local evaluation.

Initial release is single-college/single-campus. Native apps, multi-college tenancy, payment gateway, LMS/library/hostel/transport, and parent portal are not included.

## Requirements

- Node.js 20 or newer and npm 10 or newer.
- MySQL 8.0 or newer.

## Local setup

1. Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example` to `apps/web/.env`. Set a private MySQL database URL and a long random `JWT_SECRET` in the API environment.
2. Create the database named in `DATABASE_URL` (the default is `college_system`).
3. Install dependencies and create the Prisma client:

   ```sh
   npm install
   npm run db:generate
   ```

4. Apply the schema and add demo data:

   ```sh
   npm run db:migrate -- --name init
   npm run db:seed
   ```

5. Start the API and web app:

   ```sh
   npm run dev
   ```

   Open `http://localhost:5173`. The API listens on `http://localhost:3000/api`.

### Demo accounts

All demo accounts use the password `CollegeDemo!2025` (change it for any non-local use).

| Role | Email |
|---|---|
| Administrator | `admin@college.local` |
| Faculty | `faculty@college.local` |
| Finance | `finance@college.local` |
| Student | `student@college.local` |

Never deploy seeded credentials or the example environment values to a shared or production environment.

## Architecture

- `apps/web`: React, TypeScript, Vite, React Router, and Recharts.
- `apps/api`: NestJS REST modules, JWT authentication, role guards, DTO validation, and Prisma.
- `apps/api/prisma/schema.prisma`: MySQL schema, including the academic and result lifecycle entities.
- `apps/api/prisma/seed.ts`: idempotent demo data setup.

Result weights and pass thresholds are stored with each assessment policy; the demo configures internal 20% and external 80% weights as sample data. Its pass threshold and grade bands are illustrative demo policy only. Administrators can replace the policy in the academic workspace before using this for institutional decisions. The application reads thresholds, grade bands and rounding from the database, not fixed code constants. Results move through draft, approved, and published states. Approval/publication and record changes are audit logged.

## API overview

- `POST /api/auth/login` issues a JWT.
- `GET /api/dashboard/summary` returns dashboard indicators.
- `/api/students`, `/api/admissions`, `/api/faculty`, `/api/attendance`, `/api/assessments`, `/api/results`, `/api/placements`, `/api/finance`, `/api/timetable`, `/api/alumni`, `/api/notifications`, and `/api/reports` provide authenticated operational endpoints.
- `GET /api/health` is a public health check.

All API routes except login and health require a bearer token. Role guards restrict administrative, finance, faculty, and student operations. Validation errors are returned as standard NestJS HTTP responses.

## Checks

```sh
npm run typecheck
npm test
npm run build
```

Set `DATABASE_URL` before running API integration checks or applying migrations. A running MySQL 8 instance is required for database operations.