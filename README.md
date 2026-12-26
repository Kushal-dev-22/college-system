# College System

A student-first college portal with a React/Vite client, an Express API, and MySQL persistence.

## Requirements

- Node.js 20 or later and npm
- MySQL 8.0 or later

## Local setup (Windows Command Prompt)

1. Create the database and a least-privileged application user from a MySQL administrator account. Replace the example password before running:

   ```sql
   CREATE DATABASE college_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'college_app'@'localhost' IDENTIFIED BY 'replace-with-a-local-password';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
     ON college_system.* TO 'college_app'@'localhost';
   ```

   The app user only needs privileges on the already-created `college_system` database. It does not need global privileges or permission to create a temporary shadow database.

2. In Command Prompt, from the repository folder:

   ```cmd
   copy server\.env.example server\.env
   notepad server\.env
   ```

   Set `DB_PASSWORD` to the password you chose and replace `JWT_SECRET` with a long random value. Keep `.env` local; it is ignored by Git. `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` defaults to `false`.

   If your **local loopback** MySQL server uses `caching_sha2_password` without TLS and login reports `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`, set `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` in `server\.env`, then restart the API and rerun the migration/seed commands if they were the failing commands. This opt-in is accepted only for `localhost`, `127.0.0.1`/other `127.x.x.x`, or `::1`; public-key retrieval can expose authentication to a man-in-the-middle and must not be enabled for a remote database. For remote connections, configure TLS or pin a trusted MySQL `serverPublicKey` instead.

3. Install packages and create the tables and demo records:

   ```cmd
   npm install
   npm run db:migrate
   npm run db:seed
   ```

4. Start the API and web app:

   ```cmd
   npm run dev
   ```

   Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The API listens on `http://localhost:4000`.

## Demo accounts

| Role | Username | Password |
| --- | --- | --- |
| Management | `admin` | `CollegeDemo!2026` |
| Student | `ava.shah@college.test` | `StudentDemo!2026` |
| Student | `noah.rao@college.test` | `StudentDemo!2026` |

Change demo passwords before using this outside local development. The seed command is safe to rerun and updates the demo accounts and curriculum.
These demo accounts are created by `npm run db:seed`; they will not authenticate until the database has been configured, migrated, and seeded.

## What is included

- Individual student accounts and a shared management sign-in.
- Programs, branches, semester-wise curricula, marks, attendance, results, backlog visibility, and semester progression.
- Management overview, student account creation, marks/attendance entry, backlog retakes, course setup within seeded programs/branches, and placement opportunity creation.
- A small seeded catalog for B.Tech (8 semesters), M.Tech, and BBA. Each seeded semester has four distinct subjects; common courses are reused across branches.

`npm run db:migrate` creates any missing tables and idempotently widens the existing curriculum-offering ID and its enrollment foreign-key column to at least 64 characters. On an already-migrated database it temporarily drops and restores that foreign key while widening both columns; existing rows and values are preserved. It does not delete or reseed data, invoke Prisma Migrate, or create a shadow database. The seed uses upserts and can be rerun after a partial seed failure. Back up production data before any schema change.

If a previous `npm run db:seed` stopped with `ER_DATA_TOO_LONG` on `semester_subjects.id`, update to this code and rerun from the repository folder in the same Command Prompt that has your existing server configuration:

```cmd
npm run db:migrate
npm run db:seed
```

Do not recopy the example environment file over an existing `server\.env`. The migration widens the existing ID columns without deleting rows; the seed then fills or updates the demo curriculum and accounts. A successful seed prints `Demo curriculum, accounts, student records, and placements are ready.`

## Why MySQL and why an ORM?

MySQL is the database: it stores shared accounts and college records. An ORM (Object-Relational Mapper) is an optional application layer that maps SQL tables to code, can generate typed query clients, and may manage schema migrations. Prisma is one such TypeScript ORM; it is not a database and it does not replace React. This starter uses `mysql2` and explicit SQL instead, keeping the MySQL schema visible and avoiding the extra shadow-database permissions Prisma's development migration workflow can require.

Alternatives include:

- **mysql2/direct SQL** (used here): small dependency surface and full SQL control; schema/query changes are explicit.
- **Sequelize**: a mature ORM with models, associations, and migration tooling; more abstraction and configuration.
- **Drizzle**: a lightweight, TypeScript-first SQL toolkit with typed queries and schema definitions.

All three can work with MySQL. Prisma is also a reasonable choice when its generated client and migration workflow are desired and the database permissions are configured accordingly.
