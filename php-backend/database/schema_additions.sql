-- =====================================================================
-- SBS Technologies AI Franchise Portal - SCHEMA ADDITIONS
-- Safe to run on an existing database, and safe to run more than once:
--   * only CREATE TABLE IF NOT EXISTS / INSERT IGNORE (no DROP, DELETE, TRUNCATE, ALTER)
--   * existing tables admin_users, enquiries, mail_logs are NOT touched
-- Paste this block BELOW the CREATE TABLE statements of those 3 tables
-- in database/schema.sql (or run it as is on your existing database).
-- Requires MySQL 8.0.16+ (CHECK constraints) or MariaDB 10.4+.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- 1. USERS, ROLES, PERMISSIONS (franchisor / franchisee / branch manager)
--    Admins stay in your existing admin_users table.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(40) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id TINYINT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS portal_users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id TINYINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  email_verified_at DATETIME NULL,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_portal_users_email (email),
  KEY idx_portal_users_role (role_id),
  KEY idx_portal_users_active (is_active),
  CONSTRAINT fk_pu_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  purpose ENUM('session','password_reset','email_verify') NOT NULL DEFAULT 'session',
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_token_hash (token_hash),
  KEY idx_auth_user (user_id),
  KEY idx_auth_expires (expires_at),
  CONSTRAINT fk_at_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS franchisor_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  company_name VARCHAR(160) NOT NULL,
  website VARCHAR(255) NULL,
  address VARCHAR(255) NULL,
  city VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_franchisor_user (user_id),
  CONSTRAINT fk_fp_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS franchisee_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  city VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  occupation VARCHAR(120) NULL,
  investment_capacity_min DECIMAL(14,2) NULL,
  investment_capacity_max DECIMAL(14,2) NULL,
  preferred_category_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_franchisee_user (user_id),
  KEY idx_franchisee_city (city),
  CONSTRAINT chk_fe_capacity CHECK (investment_capacity_max IS NULL OR investment_capacity_min IS NULL OR investment_capacity_max >= investment_capacity_min),
  CONSTRAINT fk_fe_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. FRANCHISE BRANDS AND PACKAGES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS franchise_categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_fcat_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS franchise_brands (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  franchisor_id BIGINT UNSIGNED NULL,
  category_id INT UNSIGNED NULL,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(190) NOT NULL,
  tagline VARCHAR(255) NULL,
  description TEXT NULL,
  min_investment DECIMAL(14,2) NULL,
  max_investment DECIMAL(14,2) NULL,
  space_required_sqft INT UNSIGNED NULL,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_brand_slug (slug),
  KEY idx_brand_franchisor (franchisor_id),
  KEY idx_brand_category (category_id),
  KEY idx_brand_published (is_published),
  CONSTRAINT chk_brand_invest CHECK (max_investment IS NULL OR min_investment IS NULL OR max_investment >= min_investment),
  CONSTRAINT fk_brand_franchisor FOREIGN KEY (franchisor_id) REFERENCES franchisor_profiles(id) ON DELETE SET NULL,
  CONSTRAINT fk_brand_category FOREIGN KEY (category_id) REFERENCES franchise_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS franchise_packages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  brand_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  investment_amount DECIMAL(14,2) NULL,
  franchise_fee DECIMAL(14,2) NULL,
  inclusions TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_package_brand_name (brand_id, name),
  CONSTRAINT fk_pkg_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. FRANCHISE APPLICATIONS + STATUS TRACKING
--    enquiry_id / admin ids are plain indexed columns (no FK) because
--    their types depend on your existing tables - see optional FK notes.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS franchise_applications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference_code VARCHAR(30) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  brand_id BIGINT UNSIGNED NULL,
  package_id BIGINT UNSIGNED NULL,
  enquiry_id BIGINT UNSIGNED NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NULL,
  franchise_type VARCHAR(80) NULL,
  budget_range VARCHAR(40) NULL,
  proposed_location VARCHAR(255) NULL,
  message TEXT NULL,
  status ENUM('submitted','under_review','documents_requested','approved','rejected','withdrawn') NOT NULL DEFAULT 'submitted',
  assigned_admin_id BIGINT UNSIGNED NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_app_reference (reference_code),
  KEY idx_app_status (status),
  KEY idx_app_user (user_id),
  KEY idx_app_brand (brand_id),
  KEY idx_app_package (package_id),
  KEY idx_app_enquiry (enquiry_id),
  KEY idx_app_email (email),
  KEY idx_app_city (city),
  KEY idx_app_submitted (submitted_at),
  CONSTRAINT fk_app_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL,
  CONSTRAINT fk_app_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE SET NULL,
  CONSTRAINT fk_app_package FOREIGN KEY (package_id) REFERENCES franchise_packages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  old_status VARCHAR(30) NULL,
  new_status VARCHAR(30) NOT NULL,
  changed_by_admin_id BIGINT UNSIGNED NULL,
  changed_by_user_id BIGINT UNSIGNED NULL,
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ash_app (application_id, created_at),
  CONSTRAINT fk_ash_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_ash_user FOREIGN KEY (changed_by_user_id) REFERENCES portal_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  admin_id BIGINT UNSIGNED NULL,
  note TEXT NOT NULL,
  is_internal TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_an_app (application_id),
  CONSTRAINT fk_an_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. DOCUMENT UPLOADS AND VERIFICATION
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS document_types (
  id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  label VARCHAR(100) NOT NULL,
  is_required TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_doctype_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  document_type_id SMALLINT UNSIGNED NULL,
  uploaded_by_user_id BIGINT UNSIGNED NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  checksum_sha256 CHAR(64) NULL,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  verified_by_admin_id BIGINT UNSIGNED NULL,
  verified_at DATETIME NULL,
  rejection_reason VARCHAR(500) NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_doc_app (application_id),
  KEY idx_doc_status (verification_status),
  KEY idx_doc_type (document_type_id),
  CONSTRAINT chk_doc_size CHECK (size_bytes > 0),
  CONSTRAINT fk_doc_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_doc_type FOREIGN KEY (document_type_id) REFERENCES document_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_doc_user FOREIGN KEY (uploaded_by_user_id) REFERENCES portal_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5-9. AI MODULES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_settings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(80) NOT NULL,
  setting_value TEXT NULL,
  description VARCHAR(255) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ai_setting_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  module ENUM('recommendation','prediction','location','evaluation','chatbot','seo') NOT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('success','failed') NOT NULL DEFAULT 'success',
  error_message VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ai_usage_module (module, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Recommendations
CREATE TABLE IF NOT EXISTS ai_recommendation_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  budget_min DECIMAL(14,2) NULL,
  budget_max DECIMAL(14,2) NULL,
  city VARCHAR(100) NULL,
  interests VARCHAR(255) NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_rr_user (user_id),
  CONSTRAINT fk_rr_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_franchise_recommendations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  run_id BIGINT UNSIGNED NOT NULL,
  brand_id BIGINT UNSIGNED NOT NULL,
  match_score DECIMAL(5,2) NOT NULL,
  reasoning TEXT NULL,
  rank_position TINYINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rec_run_brand (run_id, brand_id),
  KEY idx_rec_brand (brand_id),
  CONSTRAINT chk_rec_score CHECK (match_score BETWEEN 0 AND 100),
  CONSTRAINT fk_rec_run FOREIGN KEY (run_id) REFERENCES ai_recommendation_runs(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Investment and revenue predictions
CREATE TABLE IF NOT EXISTS investment_estimates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NULL,
  brand_id BIGINT UNSIGNED NULL,
  package_id BIGINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NULL,
  city VARCHAR(100) NULL,
  setup_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
  franchise_fee DECIMAL(14,2) NOT NULL DEFAULT 0,
  working_capital DECIMAL(14,2) NOT NULL DEFAULT 0,
  total_investment DECIMAL(14,2) NOT NULL,
  assumptions TEXT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ie_app (application_id),
  KEY idx_ie_brand (brand_id),
  KEY idx_ie_user (user_id),
  CONSTRAINT chk_ie_total CHECK (total_investment >= 0),
  CONSTRAINT fk_ie_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_ie_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE SET NULL,
  CONSTRAINT fk_ie_package FOREIGN KEY (package_id) REFERENCES franchise_packages(id) ON DELETE SET NULL,
  CONSTRAINT fk_ie_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS revenue_predictions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  estimate_id BIGINT UNSIGNED NOT NULL,
  month_number SMALLINT UNSIGNED NOT NULL,
  predicted_revenue DECIMAL(14,2) NOT NULL,
  predicted_expenses DECIMAL(14,2) NULL,
  predicted_profit DECIMAL(14,2) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rp_estimate_month (estimate_id, month_number),
  CONSTRAINT chk_rp_month CHECK (month_number >= 1),
  CONSTRAINT fk_rp_estimate FOREIGN KEY (estimate_id) REFERENCES investment_estimates(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Location intelligence
CREATE TABLE IF NOT EXISTS location_profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  area VARCHAR(120) NOT NULL DEFAULT '',
  population INT UNSIGNED NULL,
  competition_level ENUM('low','medium','high') NULL,
  footfall_score DECIMAL(5,2) NULL,
  data_source VARCHAR(255) NULL,
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_loc_city_area (city, state, area),
  CONSTRAINT chk_loc_footfall CHECK (footfall_score IS NULL OR footfall_score BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS location_recommendations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NULL,
  brand_id BIGINT UNSIGNED NULL,
  location_profile_id BIGINT UNSIGNED NULL,
  location_label VARCHAR(160) NOT NULL,
  suitability_score DECIMAL(5,2) NOT NULL,
  reasoning TEXT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_lr_app (application_id),
  KEY idx_lr_brand (brand_id),
  KEY idx_lr_profile (location_profile_id),
  CONSTRAINT chk_lr_score CHECK (suitability_score BETWEEN 0 AND 100),
  CONSTRAINT fk_lr_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_lr_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE SET NULL,
  CONSTRAINT fk_lr_profile FOREIGN KEY (location_profile_id) REFERENCES location_profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Automated application evaluation
CREATE TABLE IF NOT EXISTS evaluation_criteria (
  id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  label VARCHAR(100) NOT NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_eval_code (code),
  CONSTRAINT chk_eval_weight CHECK (weight BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_evaluations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  overall_score DECIMAL(5,2) NOT NULL,
  recommendation ENUM('approve','review','reject') NOT NULL,
  summary TEXT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ev_app (application_id, created_at),
  CONSTRAINT chk_ev_score CHECK (overall_score BETWEEN 0 AND 100),
  CONSTRAINT fk_ev_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_evaluation_scores (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  evaluation_id BIGINT UNSIGNED NOT NULL,
  criterion_id SMALLINT UNSIGNED NOT NULL,
  score DECIMAL(5,2) NOT NULL,
  comment VARCHAR(500) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_evs_eval_crit (evaluation_id, criterion_id),
  CONSTRAINT chk_evs_score CHECK (score BETWEEN 0 AND 100),
  CONSTRAINT fk_evs_eval FOREIGN KEY (evaluation_id) REFERENCES application_evaluations(id) ON DELETE CASCADE,
  CONSTRAINT fk_evs_crit FOREIGN KEY (criterion_id) REFERENCES evaluation_criteria(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. AI Partner Assistant (chatbot)
CREATE TABLE IF NOT EXISTS chatbot_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_key CHAR(32) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_message_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_chat_session_key (session_key),
  KEY idx_chat_user (user_id),
  CONSTRAINT fk_cs_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chatbot_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id BIGINT UNSIGNED NOT NULL,
  sender ENUM('user','assistant') NOT NULL,
  message TEXT NOT NULL,
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_cm_session (session_id, created_at),
  CONSTRAINT fk_cm_session FOREIGN KEY (session_id) REFERENCES chatbot_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 10. MULTI-BRANCH MANAGEMENT
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  brand_id BIGINT UNSIGNED NOT NULL,
  franchisee_id BIGINT UNSIGNED NULL,
  application_id BIGINT UNSIGNED NULL,
  name VARCHAR(160) NOT NULL,
  code VARCHAR(30) NULL,
  address VARCHAR(255) NULL,
  city VARCHAR(100) NULL,
  state VARCHAR(100) NULL,
  status ENUM('planned','active','inactive','closed') NOT NULL DEFAULT 'planned',
  opened_on DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_branch_code (code),
  KEY idx_branch_brand (brand_id),
  KEY idx_branch_franchisee (franchisee_id),
  KEY idx_branch_status (status),
  KEY idx_branch_city (city),
  CONSTRAINT fk_branch_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE RESTRICT,
  CONSTRAINT fk_branch_franchisee FOREIGN KEY (franchisee_id) REFERENCES franchisee_profiles(id) ON DELETE SET NULL,
  CONSTRAINT fk_branch_app FOREIGN KEY (application_id) REFERENCES franchise_applications(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_managers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  unassigned_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bm_branch_user (branch_id, user_id),
  KEY idx_bm_user (user_id),
  CONSTRAINT fk_bm_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
  CONSTRAINT fk_bm_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branch_performance (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id BIGINT UNSIGNED NOT NULL,
  period_month DATE NOT NULL COMMENT 'first day of the month',
  revenue DECIMAL(14,2) NOT NULL DEFAULT 0,
  expenses DECIMAL(14,2) NOT NULL DEFAULT 0,
  customers_count INT UNSIGNED NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bp_branch_month (branch_id, period_month),
  KEY idx_bp_month (period_month),
  CONSTRAINT fk_bp_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 11. ADMIN DASHBOARD, ANALYTICS, NOTIFICATIONS, AUDIT
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS analytics_daily_snapshots (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  snapshot_date DATE NOT NULL,
  total_users INT UNSIGNED NOT NULL DEFAULT 0,
  total_franchisors INT UNSIGNED NOT NULL DEFAULT 0,
  total_franchisees INT UNSIGNED NOT NULL DEFAULT 0,
  total_brands INT UNSIGNED NOT NULL DEFAULT 0,
  total_applications INT UNSIGNED NOT NULL DEFAULT 0,
  pending_applications INT UNSIGNED NOT NULL DEFAULT 0,
  approved_applications INT UNSIGNED NOT NULL DEFAULT 0,
  rejected_applications INT UNSIGNED NOT NULL DEFAULT 0,
  total_branches INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_snapshot_date (snapshot_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  for_admin TINYINT(1) NOT NULL DEFAULT 0,
  type VARCHAR(60) NOT NULL,
  title VARCHAR(190) NOT NULL,
  body TEXT NULL,
  link VARCHAR(255) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user (user_id, is_read),
  KEY idx_notif_admin (for_admin, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_type ENUM('admin','user','system') NOT NULL DEFAULT 'system',
  actor_id BIGINT UNSIGNED NULL,
  action VARCHAR(120) NOT NULL,
  entity VARCHAR(60) NULL,
  entity_id BIGINT UNSIGNED NULL,
  details TEXT NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_actor (actor_type, actor_id),
  KEY idx_audit_entity (entity, entity_id),
  KEY idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 12. AI SEO OPTIMIZATION
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seo_pages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  page_path VARCHAR(190) NOT NULL,
  meta_title VARCHAR(120) NULL,
  meta_description VARCHAR(320) NULL,
  canonical_url VARCHAR(255) NULL,
  og_title VARCHAR(120) NULL,
  og_description VARCHAR(320) NULL,
  og_image VARCHAR(255) NULL,
  robots VARCHAR(40) NOT NULL DEFAULT 'index,follow',
  schema_json TEXT NULL,
  in_sitemap TINYINT(1) NOT NULL DEFAULT 1,
  seo_score DECIMAL(5,2) NULL,
  last_analyzed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_seo_page_path (page_path),
  CONSTRAINT chk_seo_score CHECK (seo_score IS NULL OR seo_score BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seo_keywords (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  page_id BIGINT UNSIGNED NULL,
  keyword VARCHAR(160) NOT NULL,
  category_id INT UNSIGNED NULL,
  source ENUM('manual','ai','demo') NOT NULL DEFAULT 'manual',
  priority ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_seo_kw_page (page_id, keyword),
  KEY idx_seo_kw_category (category_id),
  CONSTRAINT fk_kw_page FOREIGN KEY (page_id) REFERENCES seo_pages(id) ON DELETE CASCADE,
  CONSTRAINT fk_kw_category FOREIGN KEY (category_id) REFERENCES franchise_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seo_analyses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  page_id BIGINT UNSIGNED NOT NULL,
  score DECIMAL(5,2) NOT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  summary TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sa_page (page_id, created_at),
  CONSTRAINT chk_sa_score CHECK (score BETWEEN 0 AND 100),
  CONSTRAINT fk_sa_page FOREIGN KEY (page_id) REFERENCES seo_pages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seo_issues (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  page_id BIGINT UNSIGNED NOT NULL,
  analysis_id BIGINT UNSIGNED NULL,
  issue_type VARCHAR(60) NOT NULL,
  severity ENUM('info','warning','critical') NOT NULL DEFAULT 'warning',
  description VARCHAR(500) NOT NULL,
  suggestion VARCHAR(500) NULL,
  status ENUM('open','fixed','ignored') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_si_page (page_id),
  KEY idx_si_status (status, severity),
  CONSTRAINT fk_si_page FOREIGN KEY (page_id) REFERENCES seo_pages(id) ON DELETE CASCADE,
  CONSTRAINT fk_si_analysis FOREIGN KEY (analysis_id) REFERENCES seo_analyses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS seo_suggestions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  page_id BIGINT UNSIGNED NOT NULL,
  field_name ENUM('meta_title','meta_description','h1','image_alt','slug','keywords') NOT NULL,
  current_value TEXT NULL,
  suggested_value TEXT NOT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'demo',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  status ENUM('pending','applied','dismissed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ss_page (page_id, status),
  CONSTRAINT fk_ss_page FOREIGN KEY (page_id) REFERENCES seo_pages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 13. EMAIL: mail_logs is your EXISTING table and stays as is.
--     Only editable templates are added here.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_templates (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_key VARCHAR(60) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body_html MEDIUMTEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_email_event (event_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- SEED DATA (INSERT IGNORE: never overwrites rows that already exist)
-- =====================================================================
INSERT IGNORE INTO roles (name, description) VALUES
  ('franchisor','Brand owner who lists franchises'),
  ('franchisee','Partner applying for or running a franchise'),
  ('branch_manager','Manages a single branch');

INSERT IGNORE INTO franchise_categories (name, slug) VALUES
  ('IT Training Academy','it-training-academy'),
  ('SBS Chess Academy','sbs-chess-academy'),
  ('SBS POS & Business Applications','sbs-pos-business-applications'),
  ('Other','other');

INSERT IGNORE INTO document_types (code, label, is_required) VALUES
  ('id_proof','Identity proof',1),
  ('address_proof','Address proof',1),
  ('pan','PAN card',0),
  ('premises_proof','Premises ownership / rental proof',0),
  ('other','Other supporting document',0);

INSERT IGNORE INTO evaluation_criteria (code, label, weight) VALUES
  ('budget_fit','Budget fit',30),
  ('location','Location suitability',25),
  ('documents','Document completeness',25),
  ('experience','Relevant experience',20);

INSERT IGNORE INTO ai_settings (setting_key, setting_value, description) VALUES
  ('ai_provider','demo','demo = clearly labelled sample logic; set to a real provider once its API key is in .env'),
  ('recommendations_enabled','1','Enable AI franchise recommendations'),
  ('chatbot_enabled','1','Enable AI Partner Assistant'),
  ('seo_ai_enabled','1','Enable AI SEO suggestions');

-- Subjects only; body_html stays empty and is_active=0 so PHP uses its built-in layout until you edit them
INSERT IGNORE INTO email_templates (event_key, subject) VALUES
  ('new_application','New franchise application received'),
  ('new_enquiry','New franchise enquiry received'),
  ('new_user','New user registered'),
  ('new_franchisor','New franchisor registered'),
  ('new_franchisee','New franchisee registered'),
  ('application_approved','Franchise application approved'),
  ('application_rejected','Franchise application update'),
  ('application_status','Franchise application status updated'),
  ('document_submitted','New document submitted'),
  ('partner_support','Partner support request'),
  ('new_branch','New branch created'),
  ('admin_alert','Important admin notification');
