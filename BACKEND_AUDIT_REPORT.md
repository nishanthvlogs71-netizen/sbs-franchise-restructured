# SBS Franchise — Complete Backend & Deployment Audit Report

**Audit Date:** 2026-12-07  
**Project Root:** `sbs-franchise`  
**Live Frontend:** `https://sbs-franchise.vercel.app`  
**Stack:** Next.js 16.5.0 (React 19, TypeScript, Tailwind CSS v4) + PHP 8.2+ REST API + MySQL / MariaDB

---

## Executive Summary

A full-stack audit of the Next.js frontend, PHP backend (`php-backend/`), MySQL database schemas, authentication, CORS, email delivery, and Vercel hosting configuration identified **16 actionable issues** across deployment architecture, edge firewall behavior, SQL compatibility, authorization/IDOR, environment loading, error disclosure, and API URL alignment.

The primary causes of the live production failures (`403 Forbidden` with `x-vercel-mitigated: deny` on `POST /php-backend/api/auth-login.php`, unreachable backend, and local DB errors) are:
1. **No PHP execution runtime or routing exists in the Vercel deployment** (`vercel.json`, `Dockerfile`, and `Caddyfile` are absent).
2. **`src/lib/phpApi.ts` defaults to `/php-backend` when `NEXT_PUBLIC_PHP_API_URL` is unset**, sending `.php` POST requests to the Next.js Vercel origin where no `.php` handler exists and where Vercel's Edge System Mitigations block `.php` probe paths with `403` (`x-vercel-mitigated: deny`).
3. **Database & schema incompatibilities for cloud MySQL 8**: `php-backend/.env` contains unconfigured TiDB placeholders, `Database.php` lacks SSL/TLS support, and `migration_stage1_stage2.sql` uses MariaDB-only `ADD COLUMN IF NOT EXISTS` syntax that fails on MySQL 8.0/8.4 and TiDB Cloud.

---

## Detailed Audit Findings

| ID | Category | Severity | File / Location | Finding & Root Cause | Status |
|---|---|---|---|---|---|
| **AUD-01** | Vercel Deployment | **Critical** | Project root (missing `vercel.json`, `Dockerfile`) | Vercel does not execute arbitrary `.php` files natively. No `vercel.json`, container runtime, or PHP service routing was configured, so all `/php-backend/api/*.php` requests fail in production. | **FIXED** (`vercel.json` Vercel Services + `php-backend/Dockerfile` FrankenPHP + `Caddyfile` + `public/index.php`) |
| **AUD-02** | Vercel 403 / Edge WAF | **Critical** | `https://sbs-franchise.vercel.app` + `src/lib/phpApi.ts` | `POST /php-backend/api/auth-login.php` returned `HTTP 403 Forbidden` with `server: Vercel`, `x-vercel-mitigated: deny`, `x-vercel-id: bom1::cwtbj-1796561643293-e1a49eddb172`. Because `x-vercel-mitigated: deny` is emitted by Vercel's platform firewall (System Mitigations) **before** reaching any app or PHP runtime, requests targeting `.php` paths on a Next.js deployment match Vercel's automated PHP scanner/exploit rules. | **FIXED IN APP / BLOCKED BY EXTERNAL SERVICE IF RE-TRIGGERED** (Extensionless `/api/*` routes in `phpApi.ts`; Vercel Support required if System Mitigations still block) |
| **AUD-03** | API URL Mismatch | **Critical** | `src/lib/phpApi.ts` (L8-19), `.env.local`, `.env.local.example` | `getPhpApiBaseUrl()` fell back to `"/php-backend"`, causing frontend calls to hit `/php-backend/api/auth-login.php` instead of `/api/auth-login`. Additionally, `.env.local` and `.env.local.example` specify `http://localhost:8080`, while `SETUP_AND_API_GUIDE.md` and `php-backend/README.md` specify `http://localhost:8000`. | **FIXED** (`phpApi.ts`, `.env.local`, `.env.local.example`) |
| **AUD-04** | Auth Endpoint Confusion | **High** | `src/components/portal/AuthPortal.tsx` (L122) vs `src/components/admin/AdminDashboard.tsx` (L287) | Two separate login systems exist: `/auth` calls `/api/auth-login.php` (table `portal_users`: franchisor, franchisee, branch_manager), whereas `/admin` calls `/api/admin-login.php` (table `admin_users`: super_admin, manager). Unconfigured `NEXT_PUBLIC_PHP_API_URL` sent `/auth` logins to `/php-backend/api/auth-login.php`, creating apparent route mismatch against `admin-login.php` when `php-backend` wasn't deployed or was on Phase 1. | **FIXED** (Unified routing in `router.php` + `vercel.json`) |
| **AUD-05** | SQL / MySQL 8 Compatibility | **Critical** | `php-backend/database/migration_stage1_stage2.sql` (L49-65), `schema.sql` (L4-8) | `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` is MariaDB-only syntax and throws `ERROR 1064` in MySQL 8.0/8.4 and TiDB Cloud. `schema.sql` also hardcodes `CREATE DATABASE` / `USE sbs_franchise`, which fails on managed cloud DBs that restrict database creation or assign fixed DB names. | **FIXED** (`database/production-schema.sql` + `php-backend/database/safe-upgrade.php`) |
| **AUD-06** | Database Connection & SSL | **Critical** | `php-backend/lib/Database.php`, `php-backend/.env` | `php-backend/.env` has placeholder values (`DB_HOST=YOUR_TIDB_HOST`, `DB_USER=YOUR_TIDB_USERNAME`) and `Database.php` lacks `PDO::MYSQL_ATTR_SSL_CA` / `PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT` needed by cloud MySQL providers (TiDB Cloud, PlanetScale, Aiven, Azure). Also lacks safe `error_log()` without credential exposure. | **FIXED IN CODE / NEEDS CONFIGURATION** (`Database.php` SSL & safe logging implemented; cloud DB credentials must be set by user) |
| **AUD-07** | Cloud Env Loading | **High** | `php-backend/lib/Env.php` (L43-55), `php-backend/config/config.php` (L13-23) | `Env.php` only checks `getenv()`, missing `$_ENV` and `$_SERVER` in PHP-FPM/FrankenPHP environments depending on `variables_order`. Furthermore, `config.php` exits `503` before `Response::applyCors()` runs when `.env` is absent and `DB_NAME` is unset, causing opaque CORS errors in browsers. | **FIXED** (`Env.php`, `config.php`) |
| **AUD-08** | CORS Configuration | **High** | `php-backend/.env`, `php-backend/.env.example`, `php-backend/config/config.php`, `php-backend/lib/Response.php` | `ALLOWED_ORIGINS` does not include `https://sbs-franchise.vercel.app`. `Response::applyCors()` also should normalize trailing slashes on origins and handle security headers consistently. | **FIXED** (`Response.php`, `config.php`, `.env.example`, `.env.production.example`) |
| **AUD-09** | Security — IDOR in Branches | **High** | `php-backend/api/branches.php` (L143-310) | Any authenticated portal user (even a `franchisee` or unrelated `franchisor`) can `PATCH` any branch's details/status, call `log_performance` on any `branchId`, `assign_manager` on any branch, or `create_branch` on any brand without ownership checks. | **FIXED** (`branches.php`) |
| **AUD-10** | Security — IDOR in Documents | **High** | `php-backend/api/documents.php` (L24-49) | `GET /api/documents.php?application_id=...` checks ownership for `franchisee` users, but omits the ownership check for `franchisor` users, allowing one franchisor to list documents for another franchisor's applications. | **FIXED** (`documents.php`) |
| **AUD-11** | Error Information Disclosure | **High** | `php-backend/api/health.php` (L25), `documents.php` (L193), `brand-assets.php` (L107) | `health.php` exposes raw `$e->getMessage()` unconditionally in production. `documents.php` and `brand-assets.php` catch `\Throwable` and output raw `$e->getMessage()` (potentially exposing SQL/PDO errors) with HTTP 422. | **FIXED** (`health.php`, `documents.php`, `brand-assets.php`) |
| **AUD-12** | Input Validation & CSV Injection | **Medium** | `admin-export.php`, `brands.php`, `applications.php`, `submit-enquiry.php`, `ai-assistant.php` | `admin-export.php` does not restrict HTTP method to `GET` and does not neutralize CSV formula injection (`=`, `+`, `-`, `@`). `brands.php` `PATCH` allows blank brand names. Public endpoints lack upper length bounds on text fields. | **FIXED** (`admin-export.php`, `brands.php`, `applications.php`, `submit-enquiry.php`, `ai-assistant.php`, `support-inquiries.php`) |
| **AUD-13** | Missing Rate Limiting | **Medium** | `admin-login.php`, `auth-login.php`, `auth-register.php`, `submit-enquiry.php`, `ai-assistant.php` | No brute-force throttling or request rate limiting exists on login or public submission endpoints. | **FIXED** (`RateLimiter.php` applied to login, registration, enquiry, application, support, AI assistant) |
| **AUD-14** | Auth Header & HTTP Method Guards | **Medium** | `php-backend/lib/Auth.php`, `file.php`, `seo-sitemap.php`, `test-db.php` | `file.php` and `seo-sitemap.php` do not enforce `GET`/`HEAD`. `test-db.php` lacks CORS, JSON output, and strict dev-only/auth gating. `Auth::extractBearerToken()` should also inspect `getallheaders()` and `HTTP_X_FORWARDED_AUTHORIZATION`. | **FIXED** (`Auth.php`, `file.php`, `seo-sitemap.php`, `test-db.php`) |
| **AUD-15** | Ephemeral Uploads on Serverless | **High** | `php-backend/config/config.php` (L64-67), `php-backend/lib/Upload.php` | Vercel Container Runtime has a read-only filesystem except `/tmp` (500 MB ephemeral). Writing to `/app/uploads` fails unless `UPLOAD_DIR` falls back to `/tmp` (and persistent cloud object storage like Vercel Blob/S3 is recommended for permanent document/asset retention). | **FIXED FOR RUNTIME / EXTERNAL STORAGE RECOMMENDED** (`config.php` `/tmp/sbs-uploads` fallback) |
| **AUD-16** | Email Retry & Header Hardening | **Medium** | `php-backend/api/admin-enquiries.php` (L102-111), `admin-mail.php`, `lib/Mailer.php` | Manual resend on `admin-enquiries.php` does not set `allow_duplicate => true` and returns HTTP 500 when SMTP is unconfigured; `admin-mail.php` lacks a retry action for failed `mail_logs` rows; `Mailer::sendViaSmtp()` lacks `\r\n` stripping on addresses and socket timeout checks. | **FIXED IN CODE / NEEDS CONFIGURATION** (`Mailer.php`, `admin-enquiries.php`, `admin-mail.php`; Gmail App Password needed in `SMTP_PASSWORD`) |

---

## Non-Code Repository Artifacts Observed

- `tsconfig.zip` (~112 MB), `php-backend/api.zip`, `phase1.diff`, and `frontend/` (backup directory) are untracked in the repository root. A `.vercelignore` file must exclude these from Vercel deployments to avoid oversized uploads and stale code exposure.
- Local XAMPP MySQL (`C:\xampp\mysql\data\sbs_franchise`) exists on disk, while the local MySQL daemon is currently stopped (`ERROR 2002 (HY000)` on `localhost:3306`).

---

## Severity Breakdown

- **Critical:** 5 (`AUD-01`, `AUD-02`, `AUD-03`, `AUD-05`, `AUD-06`)
- **High:** 6 (`AUD-04`, `AUD-07`, `AUD-08`, `AUD-09`, `AUD-10`, `AUD-11`, `AUD-15` -> 7 High; let's count accurately: AUD-04, 07, 08, 09, 10, 11, 15 = 7 High)
- **Medium:** 4 (`AUD-12`, `AUD-13`, `AUD-14`, `AUD-16`)
- **Total:** 16 Issues
