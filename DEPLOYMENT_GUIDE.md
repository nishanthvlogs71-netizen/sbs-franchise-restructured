# SBS Franchise — Vercel Production Deployment Guide

## Architecture Overview

Because Vercel does not execute arbitrary `.php` files natively as traditional Apache/mod_php pages, this repository uses Vercel's **officially supported Multi-Service + Container Runtime** (`vercel.json`):

1. **`web` service (`root: "."`, `framework: "nextjs"`)** — Builds and serves the Next.js 16 frontend (`/` and all App Router pages).
2. **`php_api` service (`root: "php-backend"`, `runtime: "container"`)** — Builds `php-backend/Dockerfile` using **FrankenPHP 1 + PHP 8.3 Alpine** with `pdo_mysql`, `mbstring`, and `opcache` enabled, serving `php-backend/public/index.php` -> `php-backend/router.php`.
3. **Top-level Rewrites (`vercel.json`)**:
   - `/api/(.*)` -> `php_api`
   - `/php-backend/api/(.*)` -> `php_api` (backward compatibility)
   - `/(.*)` -> `web`

All frontend API calls in `src/lib/phpApi.ts` default to same-origin extensionless `/api/<endpoint>` routes (e.g., `/api/auth-login`, `/api/admin-login`, `/api/submit-enquiry`), avoiding `.php` extensions in browser URLs while keeping local `router.php` compatibility.

> **Important Limitation on File Uploads (`php-backend/uploads`):**  
> Vercel Container Runtime has a read-only container filesystem except `/tmp` (ephemeral, up to 500 MB, cleared when a container instance scales down). Uploaded application documents and brand assets write to `UPLOAD_DIR=/tmp/sbs-uploads` on Vercel. For permanent multi-instance file storage in production, integrate Vercel Blob or Amazon S3.

---

## Step 1 — Migrate Database to Cloud MySQL 8

Follow [DATABASE_MIGRATION_GUIDE.md](./DATABASE_MIGRATION_GUIDE.md) first so your cloud MySQL (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`) is ready and populated with `database/production-schema.sql`.

---

## Step 2 — Configure Vercel Environment Variables

In **Vercel Dashboard -> Your Project (`sbs-franchise`) -> Settings -> Environment Variables**, add the variables listed in `.env.production.example`:

### Required Variables
- `APP_ENV` = `production`
- `APP_BASE_URL` = `https://sbs-franchise.vercel.app`
- `ALLOWED_ORIGINS` = `https://sbs-franchise.vercel.app,https://sbstechnologies.in,https://www.sbstechnologies.in`
- `CORS_ALLOW_VERCEL_PREVIEWS` = `true`
- `DB_HOST` = *(your cloud MySQL host)*
- `DB_PORT` = *(e.g. `4000` for TiDB Cloud or `3306`)*
- `DB_NAME` = `sbs_franchise`
- `DB_USER` = *(your cloud MySQL username)*
- `DB_PASS` = *(your cloud MySQL password)*
- `DB_SSL_MODE` = `required`
- `ADMIN_AUTH_SECRET` = *(generate locally: `php -r "echo bin2hex(random_bytes(32));"`)*
- `ADMIN_DEFAULT_NAME` = `SBS Admin`
- `ADMIN_DEFAULT_EMAIL` = `admin@sbstechnologies.in`
- `ADMIN_DEFAULT_PASSWORD` = *(strong 10+ char password)*
- `UPLOAD_DIR` = `/tmp/sbs-uploads`

### Mandatory Mail & SMTP Variables
- `MAIL_TO` = `sbstechnologies.in@gmail.com`
- `MAIL_CC` = `nishanthvlogs71@gmail.com`
- `MAIL_FROM_EMAIL` = `sbstechnologies.in@gmail.com`
- `MAIL_FROM_NAME` = `SBS Technologies Franchise Portal`
- `SMTP_ENABLED` = `true`
- `SMTP_HOST` = `smtp.gmail.com`
- `SMTP_PORT` = `587`
- `SMTP_ENCRYPTION` = `tls`
- `SMTP_USERNAME` = `sbstechnologies.in@gmail.com`
- `SMTP_PASSWORD` = *(16-character Google App Password)*

### Important Frontend Variable Check
- **Do NOT set `NEXT_PUBLIC_PHP_API_URL`** (or leave it empty) in Vercel Environment Variables when using `vercel.json` Services. That ensures the browser sends requests to same-origin `/api/*` on `https://sbs-franchise.vercel.app`, routed directly to `php_api`.
- Verify **Vercel Project Settings -> General -> Root Directory** is empty / `.` (project root).

---

## Step 3 — Deploy to Vercel

Option A (Git Push):
1. Review `git status` and ensure no `.env`, `php-backend/.env`, `tsconfig.zip`, or `local-sbs-backup.sql` is staged.
2. Push to your connected Git branch (`main`) and Vercel will build both `web` and `php_api` services.

Option B (Vercel CLI):
```bash
npx vercel@latest link
npx vercel@latest deploy          # Preview deployment first
npx vercel@latest deploy --prod   # Production deployment after verifying preview
```

---

## Step 4 — Vercel Firewall / 403 Troubleshooting (`x-vercel-mitigated: deny`)

If any legitimate request still returns `HTTP 403` with `x-vercel-mitigated: deny`:
1. Confirm the frontend is calling `/api/auth-login` and `/api/admin-login` (NOT `/php-backend/api/*.php`).
2. Open **Vercel Dashboard -> Project -> Firewall / Observability**, filter by the `x-vercel-id` response header, and inspect which rule/System Mitigation triggered.
3. Do **not** disable platform Firewall protections globally or add `0.0.0.0/0` IP bypasses. If a false positive occurs under System Mitigations, open a Vercel Support ticket with the `x-vercel-id`, timestamp, and request path.
