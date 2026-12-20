# SBS Technologies Franchise – PHP + MySQL Backend

This folder contains the PHP 8+ & MySQL backend for the SBS Franchise Partner Network enquiry submission, email delivery, and Admin Panel API.

## Mail Delivery Routing
Every franchise enquiry automatically triggers an email notification configured for:
- **TO**: `sbstechnologies.in@gmail.com`
- **CC**: `nishanthvlogs71@gmail.com`
- **Reply-To**: Applicant's submitted email

## Setup Instructions

1. **Create the MySQL Database & Tables**
   Create the `sbs_franchise` database and import the authoritative 45-table schema `../database/production-schema.sql` into phpMyAdmin or MySQL CLI (see also `../docs/DATABASE_MIGRATION_GUIDE.md`; `database/schema.sql` contains only the minimal 3-table legacy starter):
   ```bash
   mysql -u root -p sbs_franchise < ../database/production-schema.sql
   ```

2. **Configure Environment**
   Copy `.env.example` to `.env` inside `php-backend/`:
   ```bash
   cp .env.example .env
   ```
   Update:
   - `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`
   - `SMTP_ENABLED=true`, `SMTP_USERNAME`, and `SMTP_PASSWORD` (use a Google App Password for Gmail)
   - `ADMIN_AUTH_SECRET` (random, 32+ characters), `ADMIN_DEFAULT_EMAIL`, and `ADMIN_DEFAULT_PASSWORD` (10+ characters, not the example value)
   - `APP_ENV=development` on your own computer

3. **Connect the Next.js Frontend**
   In the Next.js root (`sbs-franchise/.env.local`), set:
   ```env
   NEXT_PUBLIC_PHP_API_URL=http://localhost:8000
   ```
   *(In production on shared/cPanel PHP hosting, set it to `https://yourdomain.com/php-backend` or `/php-backend`.)*

4. **Run Locally with PHP Built-in Server**
   ```bash
   cd php-backend
   php -S localhost:8000 router.php
   ```

5. **Admin Panel Access**
   Visit `/admin` on the Next.js website and sign in using the `ADMIN_DEFAULT_EMAIL` and `ADMIN_DEFAULT_PASSWORD` configured in `php-backend/.env` (auto-bootstrapped into `admin_users` on first login).
