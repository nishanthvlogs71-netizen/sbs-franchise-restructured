# SBS Technologies Franchise Portal – Setup, SMTP, AI & API Guide

## 1. Technology Stack & Ports
- **Frontend**: Next.js 16 (React 19, TypeScript, Tailwind CSS v4) running on `http://localhost:3000`
- **Backend**: PHP 8+ REST API with PDO prepared statements running on `http://localhost:8000` (`php -S localhost:8000 router.php`)
- **Database**: MySQL / MariaDB (`sbs_franchise` on `127.0.0.1:3306`)

---

## 2. Database Setup & Safe Migrations
Run the SQL files in order (all additions are strictly non-destructive):
1. `php-backend/database/schema.sql` (base tables: `admin_users`, `enquiries`, `mail_logs`)
2. `php-backend/database/schema_additions.sql` (Stage 1 & 2 portal, AI, branch, SEO, audit, notifications, email template tables)
3. `php-backend/database/migration_stage1_stage2.sql` (brand assets, partner support tickets, additive columns, permissions, default SBS brands/packages, location baseline profiles, SEO pages)

Example using XAMPP MySQL CLI:
```bash
mysql -u root < php-backend/database/schema.sql
mysql -u root sbs_franchise < php-backend/database/schema_additions.sql
mysql -u root sbs_franchise < php-backend/database/migration_stage1_stage2.sql
```

---

## 3. Environment Configuration
1. **Frontend (`.env.local`)**:
   ```env
   NEXT_PUBLIC_PHP_API_URL=http://localhost:8000
   ```
2. **Backend (`php-backend/.env`)** — copy from `php-backend/.env.example`:
   - Configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`
   - Configure `ADMIN_AUTH_SECRET` (at least 32 random chars), `ADMIN_DEFAULT_EMAIL`, `ADMIN_DEFAULT_PASSWORD` (10+ chars)

---

## 4. Mandatory SMTP Email Configuration
All system notifications (new enquiry, new application, registration, approval, rejection, status updates, document upload, support inquiries, new branch, admin test) always route to:
- **TO**: `sbstechnologies.in@gmail.com`
- **CC**: `nishanthvlogs71@gmail.com`

To enable live SMTP delivery in `php-backend/.env`:
```env
SMTP_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_ENCRYPTION=tls
SMTP_USERNAME=sbstechnologies.in@gmail.com
SMTP_PASSWORD=your-16-char-google-app-password
```
> **Note**: Never use your regular Gmail password; generate a Google App Password with 2-Step Verification enabled. Until real SMTP credentials are configured, the backend refuses to fake delivery, logs `failed` in `mail_logs`, and reports emails as NOT delivered.

You can test SMTP anytime from **Admin Panel -> Email & Support -> Send Test Email**.

---

## 5. AI Integration Configuration
By default, if no API key is configured, all AI features operate in clearly labelled **DEMO MODE** using rule-based calculations grounded in MySQL data.
To enable live AI responses, set in `php-backend/.env` (and switch `ai_provider` to `auto`, `gemini`, or `openai` in Admin Panel -> AI Settings):
```env
AI_PROVIDER=auto
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.0-flash
# or
OPENAI_API_KEY=your-openai-api-key
OPENAI_MODEL=gpt-4o-mini
```

---

## 6. Running Locally (Windows / XAMPP)
Terminal 1 (PHP Backend):
```powershell
cd php-backend
C:\xampp\php\php.exe -S localhost:8000 router.php
```
Terminal 2 (Next.js Frontend):
```powershell
npm run dev
```

---

## 7. PHP REST API Reference (`http://localhost:8000`)

### Health & Diagnostics
- `GET /api/health.php` — Verifies PHP & MySQL connectivity and configured mail routing.

### Authentication & Profiles
- `POST /api/auth-register.php` — Register `franchisor` or `franchisee` (bcrypt hashing, creates profile, issues HS256 JWT + `auth_tokens`, logs audit, sends registration email).
- `POST /api/auth-login.php` — Portal user sign in (verifies `is_active = 1`).
- `POST /api/auth-logout.php` — Revokes active session token in `auth_tokens`.
- `GET | PATCH /api/auth-profile.php` — Fetch or update authenticated user's profile and password.
- `POST /api/admin-login.php` — Admin authentication against `admin_users`.

### Brands, Packages & Assets
- `GET /api/brands.php` — List published brands (`?scope=mine` for Franchisor, `?scope=admin` for Admin, `?category_id=`, `?search=`).
- `POST | PATCH | DELETE /api/brands.php` — Create/edit brands and packages (`action: "brand" | "package"`).
- `POST | DELETE /api/brand-assets.php` — Multipart upload for brand images (`logo`, `cover`, `gallery`) and `brochure`/`document`.

### Enquiries & Applications
- `POST /api/submit-enquiry.php` — Public franchise enquiry form submission + email notification.
- `GET | PATCH | DELETE /api/admin-enquiries.php` — Admin enquiry CRM + resend email.
- `GET /api/admin-export.php` — Admin CSV export of enquiries.
- `GET | POST | PATCH /api/applications.php` — Submit franchise applications, track status history & notes, approve/reject with mandatory rejection reason & email alerts.
- `GET | POST | PATCH /api/documents.php` — List `document_types`, multipart upload (`application_documents`), Admin document verification (`verified` / `rejected`).
- `GET /api/file.php?type=brand|document&id=...` — Authorized secure file streaming (`X-Content-Type-Options: nosniff`).

### Multi-Branch, Notifications & Support
- `GET | POST | PATCH /api/branches.php` — Multi-branch CRUD, assign managers (`action: "assign_manager"`), record monthly revenue/expenses (`action: "log_performance"`), branch analytics.
- `GET | PATCH /api/notifications.php` — Fetch and mark read notifications for Admin or Portal User.
- `GET | POST | PATCH /api/support-inquiries.php` — Partner support inquiries + Admin replies (`partner_support` email).

### Admin Management
- `GET /api/admin-overview.php` — Live MySQL KPIs, revenue aggregations, daily snapshot, and audit logs.
- `GET | POST | PATCH /api/admin-users.php` — User management, activate/deactivate accounts, create users, role-permission matrix.
- `GET | POST | PATCH /api/admin-mail.php` — SMTP diagnostics, live test email, editable 12 `email_templates`, `mail_logs`.

### AI & SEO Modules
- `GET | POST /api/ai-recommend.php` — Budget, category & location franchise recommendations.
- `GET | POST /api/ai-predict.php` — Setup cost, opex, 12-month revenue projection, break-even & ROI estimator (with non-guarantee disclaimer).
- `GET | POST /api/ai-location.php` — Location suitability analysis grounded in `location_profiles` and `branches`.
- `GET | POST | PATCH /api/ai-evaluate.php` — Automated application evaluation against configurable `evaluation_criteria` weights (advisory only).
- `GET | POST /api/ai-assistant.php` — AI Partner Assistant chat persisted in `chatbot_sessions` & `chatbot_messages`.
- `GET | PATCH /api/ai-settings.php` — Admin AI provider toggles and usage logs.
- `GET | POST | PATCH | DELETE /api/seo.php` — SEO page analysis, metadata editor, keywords, issues, and suggestions.
- `GET /api/seo-sitemap.php` — Dynamic XML sitemap generated from `seo_pages`.
