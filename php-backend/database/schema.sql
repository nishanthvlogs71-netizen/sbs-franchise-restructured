-- SBS Technologies Franchise Network - Minimal Legacy Base Schema (3 core tables)
-- NOTE: For the full 45-table portal, AI, SEO, branch & RBAC database schema,
-- import `../../database/production-schema.sql` instead.
-- Compatible with MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.4+

CREATE DATABASE IF NOT EXISTS `sbs_franchise`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `sbs_franchise`;

CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin', 'manager') NOT NULL DEFAULT 'super_admin',
  `last_login_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_admin_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `enquiries` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `reference_code` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `city_state` VARCHAR(160) NOT NULL,
  `profile` VARCHAR(120) NOT NULL,
  `plan` VARCHAR(120) NOT NULL,
  `message` TEXT NULL,
  `status` ENUM('new', 'contacted', 'qualified', 'converted', 'archived') NOT NULL DEFAULT 'new',
  `admin_notes` TEXT NULL,
  `mail_status` ENUM('pending', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  `mail_error` VARCHAR(500) NULL DEFAULT NULL,
  `ip_address` VARCHAR(64) NULL DEFAULT NULL,
  `user_agent` VARCHAR(300) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_reference_code` (`reference_code`),
  KEY `idx_status` (`status`),
  KEY `idx_plan` (`plan`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mail_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `enquiry_id` INT UNSIGNED NULL DEFAULT NULL,
  `to_email` VARCHAR(180) NOT NULL,
  `cc_email` VARCHAR(180) NULL DEFAULT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `status` ENUM('sent', 'failed') NOT NULL,
  `transport` VARCHAR(32) NOT NULL DEFAULT 'smtp',
  `error_message` TEXT NULL,
  `sent_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_enquiry_id` (`enquiry_id`),
  CONSTRAINT `fk_mail_logs_enquiry`
    FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
