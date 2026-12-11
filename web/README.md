# Social Marketers Network Application

The application lives in web/.

## Stack

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS
- Payload CMS 3 with PostgreSQL production and disposable SQLite E2E
- Custom staff app at /staff and member product at /app
- Cloudflare R2 media, unlisted YouTube LMS video
- Paystack payments, Resend email, Mailchimp newsletter, Ahrefs analytics
- Provider-independent AI with Groq and mock adapters

## Local development

From web/:

1. Copy .env.example to .env.local and supply safe development values.
2. Run npm install.
3. Run npm run dev.

Key local routes:

| Route | Purpose |
|---|---|
| / | Public website |
| /signup and /login | Member authentication |
| /app | Member product |
| /staff/login and /staff | Staff authentication and product |
| /admin | Redirect to /staff unless emergency legacy mode is enabled |

Marketing content can fall back to safe defaults when CMS records are empty. Missing external credentials disable or degrade only their integration.

## Authentication

Payload users are staff; Payload members are community members. Staff and member cookies are isolated. Collection and route authorization is server-enforced.

## Database

Production requires PostgreSQL. Normal startup never pushes schema.

- npm run db:migrate applies committed forward migrations.
- npm run db:migrate:create -- concise_name creates a reviewed migration.
- npm run db:check lists/validates schema state.
- npm run db:ensure-sqlite prepares disposable local/CI SQLite.

Existing production predates the baseline. Never replay the baseline over existing tables.

The tables and columns for the retired mentors, jobs board, Career Coach, public profile and Classroom features are still in the database but no longer in the Payload config. Until they are dropped on purpose, a generated migration will also try to drop them, so take those drops out before committing one. Do not use `PAYLOAD_DB_PUSH=true` against a shared database for the same reason. A member who still has a row in one of those tables cannot be deleted until the tables are dropped.

Current migrations are listed in `src/migrations/index.ts`. Apply new ones with `npm run db:migrate` after deploy. `20260825_locked_documents_missing_rels` adds lock-table columns for collections created after the baseline.

## Quality

Run:

1. npm run generate:types
2. npm run typecheck
3. npm run lint
4. npm run test:unit
5. npm run build
6. npm run test:e2e

As of 2026-07-21, typecheck and unit tests pass, while lint has five errors in newer staff components; build/E2E need a fresh run afterward.

## Deployment

Vercel must use web as the Root Directory and the default Next.js output. Configure the production environment, apply reviewed migrations, and complete the production checklist.

## Product domains

- Public CMS: Site Settings, Media, posts, resources, courses, events, and stories
- Members: My programs, lessons, profiles, private portfolios, certificates, events, and tickets
- Learning: enrollments, learning items, LMS courses/modules/lessons, progress, analytics, and completion
- Staff: Today, learning, people, certificates, events, content, website, users, audit, and AI activity
- Payments: Paystack checkout/verification/webhook, payment records, registration/enrollment fulfillment
- AI: Tutor and Content Studio behind independent flags

## Page editor

A block-based page editor (pages, header, footer, drafts, live preview) runs outside production only. See `docs/page-editor.md`. `npm run import:pages` (dev/local databases only, `ALLOW_DEMO_SEED=1`) imports the home and about copy and the header and footer into the CMS; outside production a published CMS page is served, production always renders the code pages.

## External integrations

Paystack, Resend, R2, Mailchimp, Ahrefs, WhatsApp, and Groq require their documented environment values and separate staging/production smoke. Normal deterministic CI does not contact those services.

## Local demo seed and e2e credentials

`npm run seed:demo` creates fictional demo data on a **local or disposable** database only. It refuses to run unless `ALLOW_DEMO_SEED=1`, and always refuses when `NODE_ENV` or `VERCEL_ENV` is `production` or the `DATABASE_URL` host matches `PROD_DB_HOSTS` (comma-separated hostnames/Neon endpoint ids; set it wherever you hold production connection strings). `seed:courses` uses the same guard.

Account emails come from env (`DEMO_SEED_STAFF_EMAIL`/`E2E_STAFF_EMAIL`, `DEMO_SEED_MEMBER_EMAIL`/`E2E_MEMBER_EMAIL`); passwords come from `DEMO_SEED_*_PASSWORD`/`E2E_*_PASSWORD`/`DEMO_SEED_PASSWORD`, or are generated and printed once. See `.env.example`.

Playwright login specs and `npm run verify:staff` read `E2E_STAFF_EMAIL`, `E2E_STAFF_PASSWORD`, `E2E_MEMBER_EMAIL`, `E2E_MEMBER_PASSWORD`; login specs skip when unset. `npm run test:e2e` generates disposable credentials for its local SQLite DB. Previously committed demo passwords were leaked: never reuse them anywhere.
