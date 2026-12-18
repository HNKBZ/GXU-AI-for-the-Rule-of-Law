CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  password_hash VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  disabled TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_admin TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS auth_email_codes (
  email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  request_id BINARY(16) NOT NULL,
  code_mac BINARY(32) NULL,
  sent_ms BIGINT UNSIGNED NOT NULL,
  attempts_left TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (email),
  KEY ix_auth_email_codes_sent (sent_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash BINARY(32) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_ms BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (token_hash),
  KEY ix_auth_sessions_expiry (expires_ms),
  CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS portal_counters (
  name VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  value BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS portal_pledges (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(16) NOT NULL,
  created_ms BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS court_opinions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  case_id VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  side VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  evidence VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  reason VARCHAR(160) NOT NULL DEFAULT '',
  status VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_ms BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_court_case (case_id, status, id),
  KEY idx_court_status (status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 模拟法庭多人房间。结束后 active_code 置空，房间码可以再次使用，记录长期保留
CREATE TABLE IF NOT EXISTS court_rooms (
  id BIGINT UNSIGNED NOT NULL PRIMARY KEY AUTO_INCREMENT,
  code CHAR(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  active_code CHAR(6) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
  case_id VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  host_digest CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  view_json TEXT NOT NULL,
  vote_json VARCHAR(200) NOT NULL,
  result_json TEXT,
  created_ms BIGINT NOT NULL,
  updated_ms BIGINT NOT NULL,
  ended_ms BIGINT,
  KEY ix_room_idle (ended_ms, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 评议员只有编号和令牌摘要，不保存姓名、账号或 IP
CREATE TABLE IF NOT EXISTS court_room_members (
  room_id BIGINT UNSIGNED NOT NULL,
  no INT NOT NULL,
  token_digest CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  joined_ms BIGINT NOT NULL,
  PRIMARY KEY (room_id, no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- kind 为 finding（证据认定）、question（想问的问题）或 verdict（最终投票），改票时覆盖原记录
CREATE TABLE IF NOT EXISTS court_room_ballots (
  room_id BIGINT UNSIGNED NOT NULL,
  no INT NOT NULL,
  kind VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  target VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  choice VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  evidence VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  reason VARCHAR(80) NOT NULL,
  shown TINYINT NOT NULL DEFAULT 0,
  updated_ms BIGINT NOT NULL,
  PRIMARY KEY (room_id, no, kind, target)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_progress (
  user_id BIGINT UNSIGNED NOT NULL,
  actions_json TEXT NOT NULL,
  updated_ms BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_user_progress_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 管理操作以唯一设置行为短事务的互斥点。网络请求始终在事务以外进行。
CREATE TABLE IF NOT EXISTS content_settings (
  id INT NOT NULL PRIMARY KEY,
  config_json TEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  updated_ms BIGINT NOT NULL DEFAULT 0,
  editor VARCHAR(24)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO content_settings (id, config_json) VALUES (1, '{}');

CREATE TABLE IF NOT EXISTS content_jobs (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  module VARCHAR(24) NOT NULL,
  kind VARCHAR(16) NOT NULL,
  run_day CHAR(10) NOT NULL,
  auto_day CHAR(10),
  state VARCHAR(16) NOT NULL,
  created_ms BIGINT NOT NULL,
  started_ms BIGINT,
  finished_ms BIGINT,
  actor VARCHAR(24),
  item_id VARCHAR(48),
  item_version INT,
  error_code VARCHAR(48),
  added INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_auto_day (module, auto_day),
  KEY ix_work (state, created_ms),
  KEY ix_daily (run_day, module),
  KEY ix_job_created (created_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS content_items (
  id VARCHAR(48) NOT NULL PRIMARY KEY,
  module VARCHAR(24) NOT NULL,
  identity_hash CHAR(64) NOT NULL UNIQUE,
  status VARCHAR(16) NOT NULL,
  data_json TEXT NOT NULL,
  published_json TEXT,
  version INT NOT NULL DEFAULT 1,
  ai_generated TINYINT NOT NULL DEFAULT 0,
  job_id VARCHAR(40),
  editor VARCHAR(24),
  reviewer VARCHAR(24),
  review_note VARCHAR(500),
  created_ms BIGINT NOT NULL,
  updated_ms BIGINT NOT NULL,
  reviewed_ms BIGINT,
  published_ms BIGINT,
  KEY ix_public (module, published_ms),
  KEY ix_item_job (job_id),
  KEY ix_review (status, updated_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS news_views (
  news_id VARCHAR(48) NOT NULL PRIMARY KEY,
  views BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS content_usage (
  day_key CHAR(10) NOT NULL PRIMARY KEY,
  assistant_count INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 与通用设置分表，配置接口只返回掩码。密钥按平台隔离。
CREATE TABLE IF NOT EXISTS ai_config (
  id INT NOT NULL PRIMARY KEY,
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(96) NOT NULL,
  encrypted_keys TEXT NOT NULL,
  version INT NOT NULL,
  updated_ms BIGINT NOT NULL,
  editor VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 内置案件只在首次编辑时写入。版本号防止两个管理员互相覆盖。
CREATE TABLE IF NOT EXISTS court_cases (
  id VARCHAR(32) NOT NULL PRIMARY KEY,
  dossier TEXT NOT NULL,
  published INT NOT NULL,
  version INT NOT NULL,
  updated_ms BIGINT NOT NULL,
  editor VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 登录用户的判决练习，重试按用户和练习编号去重，不记录自由发问原文。
CREATE TABLE IF NOT EXISTS court_history (
  user_id VARCHAR(24) NOT NULL,
  attempt_id VARCHAR(40) NOT NULL,
  case_id VARCHAR(32) NOT NULL,
  report TEXT NOT NULL,
  created_ms BIGINT NOT NULL,
  PRIMARY KEY (user_id, attempt_id),
  KEY ix_court_history (user_id, created_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
