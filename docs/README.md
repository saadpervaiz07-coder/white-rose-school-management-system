# White Rose School Management System — Documentation

This folder contains the project overview and database design notes.

- [Project overview](./project-overview.md)
- [Database design](./database-design.md)

## Repository structure

```text
backend/       Express application, controllers, middleware, routes and services
 database/     PostgreSQL schema, seed data, functions, triggers and RLS policies
frontend/      Static HTML entry point, JavaScript application and styles
assets/        Shared school logo assets
 docs/         Project and database documentation
```

## Local development

1. Install Node.js (LTS).
2. Copy `.env.example` to `.env` and enter the Supabase URL and the appropriate server-side key values locally. Never commit or share `.env`.
3. Install dependencies with `npm install`.
4. Start the API with `npm run dev`.
5. In a second terminal, serve the frontend from the repository root with `py -m http.server 5500` and open `http://localhost:5500/frontend/`.
6. Check the API health endpoint at `http://localhost:5000/api/health`.

## Tailwind CSS status

Tailwind is being introduced as the utility-class styling standard for ongoing frontend work. The current application uses a substantial existing stylesheet and dynamically rendered HTML. The compatibility setup keeps existing CSS and JavaScript intact while Tailwind utility classes are adopted incrementally. For a production release, compile Tailwind locally with a pinned CLI/build configuration and remove the browser Play CDN; the Play CDN is intended for development/prototyping, not production deployment.

## Security and submission checklist

- Do not include `.env`, Supabase service-role keys, access tokens or real credentials in a submission/archive.
- Keep `.env.example` placeholders only.
- Do not distribute `node_modules`; recreate it using `npm install` from `package-lock.json`.
- Review seed data and remove personal/student information before sharing.
- Confirm RLS policies are deployed and tested in Supabase with separate Admin, Teacher and Student accounts.
- Back up the database before applying SQL changes.
