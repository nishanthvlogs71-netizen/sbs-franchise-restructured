-- =====================================================================
-- SBS Technologies Franchise Portal - Stage 1 & Stage 2 Safe Migration
-- Strictly non-destructive:
--   * Only CREATE TABLE IF NOT EXISTS, ALTER TABLE ... ADD COLUMN IF NOT EXISTS,
--     and INSERT IGNORE.
--   * Never DROPs, TRUNCATEs, or DELETEs existing tables or records.
-- =====================================================================

SET NAMES utf8mb4;

-- 1. Brand images and brochure/document assets
CREATE TABLE IF NOT EXISTS franchise_brand_assets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  brand_id BIGINT UNSIGNED NOT NULL,
  asset_type ENUM('logo','cover','gallery','brochure','document') NOT NULL DEFAULT 'gallery',
  original_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  alt_text VARCHAR(255) NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fba_brand (brand_id, asset_type),
  CONSTRAINT fk_fba_brand FOREIGN KEY (brand_id) REFERENCES franchise_brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Partner contact & support tickets
CREATE TABLE IF NOT EXISTS partner_support_tickets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(30) NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General Support',
  subject VARCHAR(190) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
  admin_reply TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pst_user (user_id),
  KEY idx_pst_status (status),
  CONSTRAINT fk_pst_user FOREIGN KEY (user_id) REFERENCES portal_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Safe additive columns on existing tables (MariaDB 10.4+)
ALTER TABLE franchise_brands
  ADD COLUMN IF NOT EXISTS investment_summary VARCHAR(255) NULL AFTER max_investment,
  ADD COLUMN IF NOT EXISTS royalty_percent DECIMAL(5,2) NULL AFTER investment_summary,
  ADD COLUMN IF NOT EXISTS support_summary TEXT NULL AFTER royalty_percent,
  ADD COLUMN IF NOT EXISTS headquarters_city VARCHAR(100) NULL AFTER support_summary;

ALTER TABLE franchise_applications
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT NULL AFTER status,
  ADD COLUMN IF NOT EXISTS admin_notes TEXT NULL AFTER rejection_reason,
  ADD COLUMN IF NOT EXISTS evaluation_score DECIMAL(5,2) NULL AFTER admin_notes;

ALTER TABLE mail_logs
  ADD COLUMN IF NOT EXISTS event_key VARCHAR(60) NULL AFTER enquiry_id,
  ADD COLUMN IF NOT EXISTS entity_type VARCHAR(40) NULL AFTER event_key,
  ADD COLUMN IF NOT EXISTS entity_id BIGINT UNSIGNED NULL AFTER entity_type,
  ADD COLUMN IF NOT EXISTS dedup_key VARCHAR(120) NULL AFTER entity_id;

-- 4. Seed permissions & role_permissions (non-destructive)
INSERT IGNORE INTO permissions (name, description) VALUES
  ('brand.create', 'Create new franchise brands'),
  ('brand.edit', 'Edit own franchise brands and packages'),
  ('package.manage', 'Manage franchise investment packages'),
  ('application.submit', 'Submit franchise applications'),
  ('application.view_own', 'View own franchise applications'),
  ('application.review', 'Review brand franchise applications'),
  ('document.upload', 'Upload application supporting documents'),
  ('document.verify', 'Verify or reject application documents'),
  ('branch.create', 'Create franchise branches'),
  ('branch.manage', 'Manage branch details and assign managers'),
  ('branch.performance', 'Record and view branch performance metrics'),
  ('ai.use', 'Use AI recommendations, ROI, location & assistant tools'),
  ('support.create', 'Submit partner support inquiries');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'franchisor' AND p.name IN (
  'brand.create','brand.edit','package.manage','application.review','branch.create','branch.manage','branch.performance','ai.use','support.create'
);

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'franchisee' AND p.name IN (
  'application.submit','application.view_own','document.upload','branch.performance','ai.use','support.create'
);

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.name = 'branch_manager' AND p.name IN (
  'branch.manage','branch.performance','support.create'
);

-- 5. Ensure SBS Technologies category exists & seed official SBS Franchise Brands & Packages
INSERT IGNORE INTO franchise_categories (name, slug) VALUES
  ('Software & AI Solutions', 'software-ai-solutions'),
  ('IT Training Academy', 'it-training-academy'),
  ('SBS Chess Academy', 'sbs-chess-academy'),
  ('SBS POS & Business Applications', 'sbs-pos-business-applications'),
  ('Other', 'other');

INSERT IGNORE INTO franchise_brands (
  franchisor_id, category_id, name, slug, tagline, description,
  min_investment, max_investment, investment_summary, royalty_percent, support_summary,
  headquarters_city, space_required_sqft, is_published
)
SELECT
  NULL,
  (SELECT id FROM franchise_categories WHERE slug = 'software-ai-solutions' LIMIT 1),
  'SBS Technologies – Software, ERP & AI Solutions',
  'sbs-technologies-software-ai',
  'Experience What''s Next.',
  'Flagship SBS Technologies franchise opportunity delivering ERP, CRM, HRMS, POS, AI Agents, web & mobile apps, cloud services, and digital transformation solutions across India.',
  100000.00, 2000000.00,
  '5 partnership tiers from ₹1,00,000 (Associate) to ₹20,00,000 (Master Franchise)',
  10.00,
  'Full technical onboarding, product demos, sales playbooks, marketing creatives, and implementation assistance.',
  'Erode, Tamil Nadu',
  300,
  1;

INSERT IGNORE INTO franchise_brands (
  franchisor_id, category_id, name, slug, tagline, description,
  min_investment, max_investment, investment_summary, royalty_percent, support_summary,
  headquarters_city, space_required_sqft, is_published
)
SELECT
  NULL,
  (SELECT id FROM franchise_categories WHERE slug = 'it-training-academy' LIMIT 1),
  'SBS IT Training & Placement Academy',
  'sbs-it-training-academy',
  'Skill India with Real-World Tech',
  'Authorized SBS technology training center offering full-stack development, AI automation, ERP/CRM functional training, and corporate internship programs.',
  250000.00, 800000.00,
  '₹2.5L – ₹8L depending on lab capacity and city tier',
  12.00,
  'LMS portal access, curriculum syllabus, trainer certification, placement assistance, and promotional campaigns.',
  'Erode, Tamil Nadu',
  800,
  1;

INSERT IGNORE INTO franchise_brands (
  franchisor_id, category_id, name, slug, tagline, description,
  min_investment, max_investment, investment_summary, royalty_percent, support_summary,
  headquarters_city, space_required_sqft, is_published
)
SELECT
  NULL,
  (SELECT id FROM franchise_categories WHERE slug = 'sbs-pos-business-applications' LIMIT 1),
  'SBS POS & Retail Automation Hub',
  'sbs-pos-retail-automation',
  'Smart Billing & Commerce for Every Store',
  'Dedicated regional distribution and implementation franchise for SBS POS, GST billing, inventory, and SBS Market e-commerce solutions for retail and hospitality businesses.',
  150000.00, 600000.00,
  '₹1.5L – ₹6L including demo hardware kit & territory launch',
  8.00,
  'Demo POS kits, installation training, AMC support desk, and local merchant lead generation.',
  'Erode, Tamil Nadu',
  250,
  1;

-- Seed the 5 official SBS investment packages for the flagship brand
INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'ASSOCIATE PARTNER', 100000.00, 100000.00,
  'Entry-level franchise opportunity; Software sales opportunities; Partner onboarding; Basic marketing support; Technical assistance', 1
FROM franchise_brands WHERE slug = 'sbs-technologies-software-ai';

INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'SILVER PARTNER', 300000.00, 300000.00,
  'Expanded business opportunities; Software product portfolio access; Sales and marketing resources; Technical and implementation support; Business development guidance', 1
FROM franchise_brands WHERE slug = 'sbs-technologies-software-ai';

INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'GOLD PARTNER', 500000.00, 500000.00,
  'Advanced franchise partnership; Expanded product and service portfolio; Dedicated onboarding support; Marketing and lead-generation resources; Training and implementation assistance', 1
FROM franchise_brands WHERE slug = 'sbs-technologies-software-ai';

INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'PLATINUM PARTNER', 1000000.00, 1000000.00,
  'Premium franchise partnership; Advanced business development support; Expanded operational support; Marketing and branding resources; Priority technical assistance', 1
FROM franchise_brands WHERE slug = 'sbs-technologies-software-ai';

INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'MASTER FRANCHISE', 2000000.00, 2000000.00,
  'Regional franchise development opportunity; Territory-based business expansion, subject to agreement; Partner recruitment and network development; Advanced business support; Strategic growth opportunities', 1
FROM franchise_brands WHERE slug = 'sbs-technologies-software-ai';

INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'ACADEMY STANDARD', 350000.00, 150000.00,
  'SBS LMS access; Curriculum & courseware; Trainer onboarding; Student certification portal', 1
FROM franchise_brands WHERE slug = 'sbs-it-training-academy';

INSERT IGNORE INTO franchise_packages (brand_id, name, investment_amount, franchise_fee, inclusions, is_active)
SELECT id, 'RETAIL HUB STARTER', 200000.00, 100000.00,
  'SBS POS demo kit; GST billing deployment toolkit; Local merchant marketing pack; Technical AMC escalation', 1
FROM franchise_brands WHERE slug = 'sbs-pos-retail-automation';

-- 6. Seed reference location profiles (explicitly marked demo baseline indicators)
INSERT IGNORE INTO location_profiles (city, state, area, population, competition_level, footfall_score, data_source, is_demo) VALUES
  ('Erode', 'Tamil Nadu', 'Municipal Colony / Perundurai Road', 521776, 'low', 78.50, 'DEMO BASELINE (Census 2011 city population + internal tier estimate)', 1),
  ('Coimbatore', 'Tamil Nadu', 'RS Puram / Peelamedu', 1601438, 'medium', 86.00, 'DEMO BASELINE (Census 2011 urban agg. + internal tier estimate)', 1),
  ('Chennai', 'Tamil Nadu', 'T. Nagar / OMR IT Corridor', 7088000, 'high', 92.00, 'DEMO BASELINE (Census 2011 metro + internal tier estimate)', 1),
  ('Madurai', 'Tamil Nadu', 'Anna Nagar / KK Nagar', 1470755, 'low', 76.00, 'DEMO BASELINE (Census 2011 urban agg. + internal tier estimate)', 1),
  ('Bengaluru', 'Karnataka', 'HSR Layout / Koramangala', 8443675, 'high', 91.50, 'DEMO BASELINE (Census 2011 metro + internal tier estimate)', 1),
  ('Hyderabad', 'Telangana', 'Madhapur / Jubilee Hills', 6809970, 'high', 89.00, 'DEMO BASELINE (Census 2011 metro + internal tier estimate)', 1),
  ('Kochi', 'Kerala', 'Kakkanad / MG Road', 2119724, 'medium', 82.00, 'DEMO BASELINE (Census 2011 urban agg. + internal tier estimate)', 1),
  ('Pune', 'Maharashtra', 'Hinjewadi / Baner', 5057709, 'medium', 87.50, 'DEMO BASELINE (Census 2011 urban agg. + internal tier estimate)', 1);

-- 7. Seed core SEO pages
INSERT IGNORE INTO seo_pages (page_path, meta_title, meta_description, canonical_url, og_title, og_description, robots, in_sitemap, seo_score) VALUES
  ('/', 'SBS Technologies – Franchise Partner Network | IT, Software & AI Franchise India', 'Become an SBS Technologies Franchise Partner in India. Start your software, ERP, CRM, HRMS, POS, AI automation & IT training business starting from ₹1,00,000.', 'https://sbstechnologies.in/', 'SBS Technologies – Franchise Partner Network', 'Start your own software, IT services and AI solutions business with SBS Technologies.', 'index,follow', 1, 88.00),
  ('/opportunities', 'Franchise Opportunities & Investment Plans | SBS Technologies', 'Explore verified SBS franchise brands, investment tiers, inclusions, and technology business opportunities across India.', 'https://sbstechnologies.in/opportunities', 'SBS Franchise Opportunities', 'Browse SBS software, AI, POS, and IT training franchise packages.', 'index,follow', 1, 84.00),
  ('/ai-tools', 'AI Franchise Advisor, ROI Calculator & Location Intelligence | SBS Technologies', 'Evaluate franchise budget fit, projected setup costs, break-even timelines, and territory suitability with SBS AI Franchise Tools.', 'https://sbstechnologies.in/ai-tools', 'SBS AI Franchise Intelligence', 'Data-assisted franchise recommendations, investment projections, and partner assistant.', 'index,follow', 1, 80.00),
  ('/auth', 'Partner Portal Sign In & Registration | SBS Technologies', 'Register or sign in as a Franchisor or Franchisee on the SBS Technologies Franchise Partner Portal.', 'https://sbstechnologies.in/auth', 'SBS Partner Portal Authentication', 'Sign in to manage franchise applications, brands, documents, and branches.', 'index,follow', 1, 78.00);
