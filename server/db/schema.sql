-- NESTORA baseline schema. Idempotent: safe to run repeatedly.
-- Engine: InnoDB, charset utf8mb4. Works on MySQL 8.x (and MariaDB 10.5+).

CREATE TABLE IF NOT EXISTS schema_migrations (
  name        VARCHAR(190) NOT NULL PRIMARY KEY,
  applied_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Authorization is a role column: 'user' (default) or 'admin'.
-- token_version lets us invalidate every issued session on password change/reset.
CREATE TABLE IF NOT EXISTS users (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email          VARCHAR(255)    NOT NULL,
  password_hash  VARCHAR(255)    NOT NULL,
  full_name      VARCHAR(120)    NOT NULL,
  phone          VARCHAR(32)     NULL,
  role           ENUM('user','admin') NOT NULL DEFAULT 'user',
  is_active      TINYINT(1)      NOT NULL DEFAULT 1,
  token_version  INT UNSIGNED    NOT NULL DEFAULT 0,
  created_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS properties (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug          VARCHAR(190)    NOT NULL,
  name          VARCHAR(160)    NOT NULL,
  city          VARCHAR(100)    NOT NULL,
  locality      VARCHAR(120)    NULL,
  country       VARCHAR(100)    NULL,
  type          ENUM('apartment','villa','penthouse','townhouse','other') NOT NULL DEFAULT 'apartment',
  price         DECIMAL(14,2)   NOT NULL,
  currency      CHAR(3)         NOT NULL DEFAULT 'USD',
  bedrooms      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  bathrooms     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  area_sqft     INT UNSIGNED    NOT NULL DEFAULT 0,
  summary       VARCHAR(300)    NULL,
  description   TEXT            NULL,
  highlights    TEXT            NULL COMMENT 'JSON array of strings',
  video_url     VARCHAR(600)    NULL,
  status        ENUM('draft','published') NOT NULL DEFAULT 'draft',
  featured      TINYINT(1)      NOT NULL DEFAULT 0,
  is_demo       TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '1 = sample data, never a verified listing',
  published_at  TIMESTAMP       NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_properties_slug (slug),
  KEY idx_properties_status_featured (status, featured),
  KEY idx_properties_city (city),
  KEY idx_properties_type (type),
  KEY idx_properties_price (price),
  KEY idx_properties_published (published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS property_images (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  property_id  BIGINT UNSIGNED NOT NULL,
  url          VARCHAR(700)    NOT NULL,
  source       ENUM('upload','url') NOT NULL DEFAULT 'url',
  alt          VARCHAR(255)    NULL,
  sort_order   INT             NOT NULL DEFAULT 0,
  is_cover     TINYINT(1)      NOT NULL DEFAULT 0,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_images_property (property_id, sort_order),
  CONSTRAINT fk_images_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS property_amenities (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  property_id  BIGINT UNSIGNED NOT NULL,
  label        VARCHAR(100)    NOT NULL,
  UNIQUE KEY uq_amenity (property_id, label),
  CONSTRAINT fk_amenities_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saved_properties (
  user_id      BIGINT UNSIGNED NOT NULL,
  property_id  BIGINT UNSIGNED NOT NULL,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, property_id),
  KEY idx_saved_property (property_id),
  CONSTRAINT fk_saved_user     FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  CONSTRAINT fk_saved_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- property_id is nullable: general contact-page enquiries have no property.
-- property_name is a snapshot so the record stays meaningful if a listing is deleted.
CREATE TABLE IF NOT EXISTS enquiries (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  property_id      BIGINT UNSIGNED NULL,
  property_name    VARCHAR(160)    NULL,
  user_id          BIGINT UNSIGNED NULL,
  full_name        VARCHAR(120)    NOT NULL,
  email            VARCHAR(255)    NOT NULL,
  phone            VARCHAR(32)     NOT NULL,
  contact_method   ENUM('email','phone','whatsapp') NOT NULL DEFAULT 'email',
  message          TEXT            NOT NULL,
  status           ENUM('new','contacted','in_progress','closed') NOT NULL DEFAULT 'new',
  dedupe_hash      CHAR(64)        NOT NULL,
  created_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_enq_status_created (status, created_at),
  KEY idx_enq_property (property_id),
  KEY idx_enq_user (user_id),
  KEY idx_enq_dedupe (dedupe_hash, created_at),
  KEY idx_enq_email (email),
  CONSTRAINT fk_enq_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE SET NULL,
  CONSTRAINT fk_enq_user     FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enquiry_status_history (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enquiry_id   BIGINT UNSIGNED NOT NULL,
  from_status  VARCHAR(20)     NULL,
  to_status    VARCHAR(20)     NOT NULL,
  note         VARCHAR(1000)   NULL,
  changed_by   BIGINT UNSIGNED NULL,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_hist_enquiry (enquiry_id, created_at),
  CONSTRAINT fk_hist_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries(id) ON DELETE CASCADE,
  CONSTRAINT fk_hist_user    FOREIGN KEY (changed_by) REFERENCES users(id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Only a SHA-256 hash of the reset token is stored; the raw token exists only in the emailed link.
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  token_hash  CHAR(64)        NOT NULL,
  expires_at  DATETIME        NOT NULL,
  used_at     DATETIME        NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reset_token (token_hash),
  KEY idx_reset_user (user_id),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS articles (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug          VARCHAR(190)    NOT NULL,
  title         VARCHAR(200)    NOT NULL,
  category      ENUM('architecture','interiors','luxury-living','neighbourhoods','buying-guide','investment') NOT NULL,
  excerpt       VARCHAR(400)    NULL,
  body          MEDIUMTEXT      NOT NULL COMMENT 'Plain text; blank line = new paragraph; "## " prefix = subheading',
  cover_url     VARCHAR(700)    NULL,
  status        ENUM('draft','published') NOT NULL DEFAULT 'draft',
  published_at  TIMESTAMP       NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_articles_slug (slug),
  KEY idx_articles_status_pub (status, published_at),
  KEY idx_articles_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
