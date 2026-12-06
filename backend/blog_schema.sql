-- Trade Heaven (tradeheaven.net) — Automated B2B SEO Blog Database Schema
-- Import this file into cPanel phpMyAdmin for your Trade Heaven MySQL database.

CREATE TABLE IF NOT EXISTS `blogs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(190) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `meta_description` VARCHAR(220) NOT NULL,
    `target_region` ENUM('USA', 'Canada', 'Europe', 'Global') NOT NULL DEFAULT 'Global',
    `primary_keyword` VARCHAR(160) NOT NULL,
    `content_html` LONGTEXT NOT NULL,
    `faq_json` JSON NOT NULL,
    `schema_json_ld` LONGTEXT NOT NULL,
    `status` ENUM('published', 'draft') NOT NULL DEFAULT 'published',
    `published_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uniq_blog_slug` (`slug`),
    KEY `idx_blog_status_region_published` (`status`, `target_region`, `published_at`),
    KEY `idx_blog_published_at` (`published_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
