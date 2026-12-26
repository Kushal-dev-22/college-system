# College System

A student-first college portal for academic progress and campus opportunities. Students can review semester subjects, attendance, results, and backlogs; management can maintain student records, curricula, and placements.

> **Project status:** MVP / local development. Seeded accounts and example configuration are for demonstration only and are not production credentials or a production security setup.

## Features

### Student portal

- View current and previous semester subjects, attendance, marks, grades, and results.
- Track overall current-semester attendance and outstanding backlogs.
- Browse internship and graduate-role opportunities.

### Management portal

- Review student progress, semester outcomes, and backlog records.
- Create student accounts and update marks and attendance.
- Promote students after every subject in the current semester has finalized marks; failed subjects remain visible as backlogs.
- Explore the seeded academic catalog and add subjects to a branch and semester.
- Publish placement opportunities for students.

Results use **20 internal marks + 80 external marks**. A combined score of **40/100 or higher** passes a subject; failed subjects remain available for later retakes.

## Stack and data model

- **Frontend:** React, TypeScript, and Vite
- **API:** NestJS (Node.js and TypeScript)
- **Database access:** MySQL through `mysql2` and explicit SQL
- **Authentication:** bcrypt password hashes and signed JWT sessions

The NestJS API is organized into authentication, student, management, and database modules. It uses MySQL tables for users, programs, branches, semesters, subjects, curriculum offerings, student enrollments, and placements through `mysql2` and explicit SQL. The seeded catalog includes B.Tech (eight semesters), M.Tech, and BBA. See [`server/db/schema.sql`](server/db/schema.sql), [`server/src`](server/src), and [`client/src`](client/src).

## Run locally on Windows

**Requirements:** Node.js 20+ with npm, and a running MySQL 8+ server. From Command Prompt, open the repository folder.

1. Create a database and a scoped application user from a MySQL administrator prompt. Change the example password:

   ```sql
   CREATE DATABASE college_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'college_app'@'localhost' IDENTIFIED BY 'replace-with-a-local-password';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
     ON college_system.* TO 'college_app'@'localhost';
   ```

   The application user needs privileges only on this database. Create the database separately as an administrator; the app does not need global or `CREATE DATABASE` privileges.

2. In Command Prompt, create the local environment file and edit it:

   ```cmd
   copy server\.env.example server\.env
   notepad server\.env
   ```

   Set `DB_PASSWORD` to the password you chose. Replace `JWT_SECRET` with a private random value of at least 32 characters. Keep `server\.env` local; Git ignores it.

   `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` defaults to `false`. If a **loopback-only local** MySQL server uses `caching_sha2_password` without TLS and reports `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`, set it to `true` in `server\.env`. The app rejects this option for non-loopback hosts. Public-key retrieval can expose authentication to a man-in-the-middle; for a remote database, use TLS or a trusted, pinned server public key instead.

3. Install dependencies, create/update the schema, and load demo records:

   ```cmd
   npm install
   npm run db:migrate
   npm run db:seed
   ```

   Migration creates missing tables and widens the curriculum-offering ID columns when needed. On an existing database, it temporarily drops and restores the related foreign key while widening both columns; existing values are preserved. It does not delete or reseed rows. Back up important data before schema changes. The seed uses upserts and can be rerun after a partial run.

4. Start the API and frontend:

   ```cmd
   npm run dev
   ```

   - Web app: [`http://localhost:5173`](http://localhost:5173)
   - API: `http://localhost:4000`
   - Health check: [`http://localhost:4000/api/health`](http://localhost:4000/api/health)

   If migration or seed fails with `ER_DATA_TOO_LONG` on `semester_subjects.id`, update the code and rerun `npm run db:migrate`, then `npm run db:seed`. Do not copy the example environment file over an existing `server\.env`.

## Demo sign-in

Run `npm run db:seed` first; these accounts do not exist until seeded.

| Role | Username | Password |
| --- | --- | --- |
| Management | `admin` | `CollegeDemo!2026` |
| Student | `ava.shah@college.test` | `StudentDemo!2026` |
| Student | `noah.rao@college.test` | `StudentDemo!2026` |

These are publicly documented demo credentials. Change them before any shared or non-local use; do not use the seeded password setup as production authentication.

## Checks

```cmd
npm test
npm run build
```

`npm test` compiles the NestJS API and runs the server unit tests. `npm run build` compiles the API and type-checks/builds the frontend.

## Configuration and security

- Never commit `.env` files, database passwords, or signing secrets. Use [`server/.env.example`](server/.env.example) as a template.
- The JWT secret must be private and at least 32 characters. The API validates its presence before startup.
- Public-key retrieval is disabled by default and permitted only for loopback MySQL hosts when explicitly enabled.
- The demo passwords and local-development configuration are not production-ready. Review authentication, deployment, backups, TLS, and credential management before exposing this application to a network.
