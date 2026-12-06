-- Trade Heaven (tradeheaven.net) — B2B Trade Lead Portal MySQL Schema
-- Ready for cPanel phpMyAdmin / MySQL 8.0+ (InnoDB, utf8mb4)

CREATE TABLE IF NOT EXISTS `open_orders` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `source_hash` CHAR(64) NOT NULL,
  `source_channel` VARCHAR(120) NOT NULL DEFAULT '',
  `message_url` VARCHAR(512) NOT NULL DEFAULT '',
  `product_name` VARCHAR(255) NOT NULL,
  `trade_type` ENUM('BUY', 'RFQ', 'TENDER') NOT NULL DEFAULT 'BUY',
  `buyer_company` VARCHAR(255) DEFAULT NULL,
  `buyer_contact` VARCHAR(255) DEFAULT NULL,
  `quantity_mt` DECIMAL(14,2) DEFAULT NULL,
  `quantity_display` VARCHAR(120) DEFAULT NULL,
  `target_price` VARCHAR(120) DEFAULT NULL,
  `incoterms` VARCHAR(32) DEFAULT NULL,
  `destination_port` VARCHAR(180) DEFAULT NULL,
  `payment_terms` VARCHAR(180) DEFAULT NULL,
  `is_corporate_email` TINYINT(1) NOT NULL DEFAULT 0,
  `lead_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `summary` TEXT DEFAULT NULL,
  `raw_message` MEDIUMTEXT DEFAULT NULL,
  `red_flags` JSON DEFAULT NULL,
  `status` ENUM('pending_review', 'live', 'rejected') NOT NULL DEFAULT 'pending_review',
  `posted_at` DATETIME DEFAULT NULL,
  `published_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_open_orders_source_hash` (`source_hash`),
  KEY `idx_open_orders_status_created` (`status`, `created_at`),
  KEY `idx_open_orders_incoterms` (`incoterms`),
  KEY `idx_open_orders_quantity_mt` (`quantity_mt`),
  KEY `idx_open_orders_lead_score` (`lead_score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `supplier_quotes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT UNSIGNED NOT NULL,
  `supplier_name` VARCHAR(160) NOT NULL,
  `company_name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `whatsapp_phone` VARCHAR(80) NOT NULL,
  `offered_price_mt` VARCHAR(120) NOT NULL,
  `remarks` TEXT DEFAULT NULL,
  `ip_address` VARCHAR(64) DEFAULT NULL,
  `status` ENUM('new', 'reviewed', 'shortlisted', 'archived') NOT NULL DEFAULT 'new',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_supplier_quotes_order_id` (`order_id`),
  KEY `idx_supplier_quotes_created` (`created_at`),
  CONSTRAINT `fk_supplier_quotes_order`
    FOREIGN KEY (`order_id`) REFERENCES `open_orders` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
