# SBS Franchise — Production Testing Checklist

Run these checks immediately after deploying to a Vercel Preview URL and again on `https://sbs-franchise.vercel.app`.

---

## 1. Infrastructure & Health Checks
- [ ] `GET https://sbs-franchise.vercel.app/` returns `HTTP 200` (Next.js homepage renders cleanly).
- [ ] `GET https://sbs-franchise.vercel.app/api/health` returns `HTTP 200` with `{"ok":true,"database":"connected",...}`.
- [ ] `GET https://sbs-franchise.vercel.app/api/test-db` returns `HTTP 404` when `APP_ENV=production`.
- [ ] `GET https://sbs-franchise.vercel.app/php-backend/.env` returns `HTTP 404` (never exposes secrets).

## 2. CORS & Preflight Checks
- [ ] `OPTIONS /api/auth-login` with `Origin: https://sbs-franchise.vercel.app` returns `HTTP 204` with `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods`, and `Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With`.

## 3. Authentication & Authorization Tests
- [ ] **Admin Login (`/admin`)**: `POST /api/admin-login` with valid `ADMIN_DEFAULT_EMAIL` / password returns `HTTP 200` and JWT token; invalid password returns `HTTP 401`.
- [ ] **Unauthenticated Admin Guard**: `GET /api/admin-overview`, `GET /api/admin-enquiries`, `GET /api/admin-users`, `GET /api/admin-mail`, `GET /api/admin-export` without `Authorization: Bearer ...` all return `HTTP 401`.
- [ ] **Portal User Registration (`/auth`)**: `POST /api/auth-register` creates a `franchisee` or `franchisor` account (`HTTP 201`), hashes password with bcrypt, and returns JWT.
- [ ] **Portal User Login (`/auth`)**: `POST /api/auth-login` returns `HTTP 200` with JWT (and NOT `403 x-vercel-mitigated: deny`).
- [ ] **Role Enforcement**: Portal user token calling `GET /api/admin-overview` returns `HTTP 401`.
- [ ] **Rate Limiting**: >15 rapid failed login attempts return `HTTP 429` with `Retry-After`.

## 4. Core Business Flows
- [ ] **Public Enquiry (`/#apply`)**: `POST /api/submit-enquiry` returns `HTTP 201` with `referenceCode` (`SBS-...`) and `mailDelivered: true` (once Gmail App Password is configured).
- [ ] **Admin Enquiries CRM (`/admin`)**: Search, filter, status update (`PATCH /api/admin-enquiries`), manual email resend, and CSV export (`GET /api/admin-export`) all succeed.
- [ ] **Franchise Catalog (`/opportunities`)**: `GET /api/brands` lists published SBS brands and 7 packages.
- [ ] **Applications & Documents (`/franchisee`)**: Submit application (`POST /api/applications`), verify status tracking, and test document upload (`POST /api/documents`).
- [ ] **AI Tools (`/ai-tools` & Assistant Widget)**: Recommendations, Predictor, Location Intelligence, and Partner Assistant respond with `HTTP 200`.

## 5. Email Delivery Verification
- [ ] **Admin Panel -> Email & Support -> Send Test Email** succeeds (`HTTP 200`) and delivers to `sbstechnologies.in@gmail.com` with CC `nishanthvlogs71@gmail.com`.
- [ ] Verify `mail_logs` records `status = 'sent'` and `transport = 'smtp'`.
