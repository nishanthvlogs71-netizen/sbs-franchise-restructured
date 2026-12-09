# SBS Franchise — Cloud MySQL 8 Database Migration Guide

Vercel cannot reach a MySQL database running only on your local computer (`127.0.0.1:3306`). Follow these steps to migrate your existing `sbs_franchise` database safely to a cloud MySQL 8+ provider without losing any records.

---

## Compatible Cloud MySQL Providers

The backend (`php-backend/lib/Database.php`) and `database/production-schema.sql` support:
- **TiDB Cloud Serverless** (MySQL 8.0 compatible, port `4000`, TLS required)
- **Aiven for MySQL** (MySQL 8.0/8.4, TLS required)
- **Railway MySQL / DigitalOcean Managed MySQL / AWS RDS MySQL 8**
- **PlanetScale** (note: PlanetScale disables foreign key constraints unless configured; standard MySQL 8 / TiDB / Aiven / RDS preserve all FKs)

---

## Step 1 — Back Up & Export Your Local Database

Start XAMPP MySQL locally, then export your existing `sbs_franchise` data:

```powershell
# Export structure + existing data (without CREATE DATABASE / USE statements for easy cloud import)
C:\xampp\mysql\bin\mysqldump.exe -u root --single-transaction --routines=0 --no-create-db sbs_franchise > local-sbs-backup.sql

# Or export DATA ONLY (recommended when using database/production-schema.sql for tables):
C:\xampp\mysql\bin\mysqldump.exe -u root --no-create-info --insert-ignore --skip-triggers sbs_franchise > local-sbs-data-only.sql
```

> **Important:** Keep `local-sbs-backup.sql` in a safe local backup folder outside Git. Never commit database dumps with user data to GitHub.

---

## Step 2 — Provision Cloud MySQL Database

1. Create a MySQL 8+ database named `sbs_franchise` in your cloud provider (e.g., TiDB Cloud Serverless, Aiven, Railway, or RDS).
2. Note the connection parameters from the provider dashboard:
   - `DB_HOST` (e.g., `gateway01.ap-southeast-1.prod.aws.tidbcloud.com`)
   - `DB_PORT` (e.g., `4000` for TiDB Cloud or `3306` for standard MySQL)
   - `DB_NAME` (`sbs_franchise`)
   - `DB_USER`
   - `DB_PASS`
   - `DB_SSL_MODE=required` (or `verify_identity` when using standard CA bundles)

---

## Step 3 — Import the MySQL 8 Production Schema

`database/production-schema.sql` is strictly non-destructive (`CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE`) and does **not** use MariaDB-only `ADD COLUMN IF NOT EXISTS` syntax.

```bash
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED <DB_NAME> < database/production-schema.sql
```

If you are upgrading an **already existing** older database (e.g. Phase 1 `admin_users` / `enquiries` / `mail_logs`), also run the idempotent column checker:

```bash
php php-backend/database/safe-upgrade.php
```

---

## Step 4 — Import Your Existing Local Records (Optional)

If you have existing enquiries, users, applications, or branches from your local XAMPP database:

```bash
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED <DB_NAME> < local-sbs-data-only.sql
```

Using `--insert-ignore` prevents overwriting seed rows or duplicate primary keys.

---

## Step 5 — Verify Schema & Seed Integrity

Run these checks against your cloud database:

```sql
SELECT COUNT(*) AS table_count
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE();
-- Expected: 45

SELECT COUNT(*) AS roles_count FROM roles;           -- Expected: 3
SELECT COUNT(*) AS brands_count FROM franchise_brands; -- Expected: >= 3
SELECT COUNT(*) AS packages_count FROM franchise_packages; -- Expected: >= 7
SELECT COUNT(*) AS templates_count FROM email_templates;   -- Expected: 12
```

---

## Step 6 — Configure Environment Variables

Add the `DB_*` variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_SSL_MODE=required`) to:
- **Vercel Dashboard -> Project -> Settings -> Environment Variables** (for production)
- **`php-backend/.env`** (if testing locally against the cloud DB)

> **Security Note:** Never store real database passwords in Git. `Database.php` logs sanitized connection failure details to `error_log` without ever printing `DB_PASS` or credentials.
