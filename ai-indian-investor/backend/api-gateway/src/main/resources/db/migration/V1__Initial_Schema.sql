-- V1__Initial_Schema.sql
-- AI Indian Investor - Complete Database Schema

SET time_zone = '+05:30';

-- ==========================================
-- USERS & AUTH
-- ==========================================
CREATE TABLE IF NOT EXISTS users (
    id          CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    email       VARCHAR(255) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    full_name   VARCHAR(255) NOT NULL,
    phone_number VARCHAR(20),
    plan        ENUM('FREE','PRO','ELITE') NOT NULL DEFAULT 'FREE',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    watchlist   TEXT COMMENT 'Comma-separated NSE symbols',
    alert_prefs JSON COMMENT 'User alert preference config',
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- PORTFOLIOS
-- ==========================================
CREATE TABLE IF NOT EXISTS portfolios (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    user_id         CHAR(36) NOT NULL,
    name            VARCHAR(255) NOT NULL,
    total_invested  DECIMAL(15,2) DEFAULT 0,
    current_value   DECIMAL(15,2) DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_portfolios_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS portfolio_holdings (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    portfolio_id    CHAR(36) NOT NULL,
    symbol          VARCHAR(20) NOT NULL,
    company_name    VARCHAR(255),
    quantity        INT NOT NULL DEFAULT 1,
    avg_buy_price   DECIMAL(12,2) NOT NULL,
    current_price   DECIMAL(12,2),
    buy_date        DATE,
    instrument_type ENUM('EQUITY','MUTUAL_FUND','ETF','FUTURES','OPTIONS') NOT NULL DEFAULT 'EQUITY',
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (portfolio_id) REFERENCES portfolios(id) ON DELETE CASCADE,
    INDEX idx_holdings_symbol (symbol),
    INDEX idx_holdings_portfolio (portfolio_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- OPPORTUNITY RADAR
-- ==========================================
CREATE TABLE IF NOT EXISTS filing_events (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    symbol          VARCHAR(20) NOT NULL,
    company_name    VARCHAR(255),
    filing_type     ENUM('QUARTERLY_RESULT','ANNUAL_REPORT','BOARD_MEETING',
                         'BULK_DEAL','BLOCK_DEAL','INSIDER_TRADE',
                         'REGULATORY','CONCALL','DIVIDEND','BONUS','RIGHTS') NOT NULL,
    filing_date     DATETIME NOT NULL,
    title           VARCHAR(500),
    summary         TEXT,
    ai_signal       ENUM('STRONG_BUY','BUY','NEUTRAL','SELL','STRONG_SELL') DEFAULT 'NEUTRAL',
    ai_rationale    TEXT,
    signal_score    DECIMAL(5,2) COMMENT '-100 to +100',
    source_url      VARCHAR(1000),
    raw_data        JSON,
    processed       BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_filing_symbol (symbol),
    INDEX idx_filing_date (filing_date),
    INDEX idx_filing_type (filing_type),
    INDEX idx_filing_processed (processed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS alerts (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    user_id         CHAR(36),
    symbol          VARCHAR(20) NOT NULL,
    alert_type      ENUM('FILING','CHART_PATTERN','PRICE_TARGET',
                         'VOLUME_SPIKE','INSIDER_TRADE','MUTUAL_FUND') NOT NULL,
    title           VARCHAR(500) NOT NULL,
    body            TEXT NOT NULL,
    severity        ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    is_read         BOOLEAN DEFAULT FALSE,
    metadata        JSON,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_alerts_user (user_id),
    INDEX idx_alerts_symbol (symbol),
    INDEX idx_alerts_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- CHART INTELLIGENCE
-- ==========================================
CREATE TABLE IF NOT EXISTS chart_patterns (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    symbol          VARCHAR(20) NOT NULL,
    pattern_type    ENUM('HEAD_AND_SHOULDERS','INV_HEAD_SHOULDERS',
                         'DOUBLE_TOP','DOUBLE_BOTTOM',
                         'ASCENDING_TRIANGLE','DESCENDING_TRIANGLE','SYMMETRICAL_TRIANGLE',
                         'BULL_FLAG','BEAR_FLAG','PENNANT',
                         'CUP_AND_HANDLE','WEDGE','CHANNEL',
                         'BREAKOUT','BREAKDOWN','SUPPORT','RESISTANCE',
                         'GOLDEN_CROSS','DEATH_CROSS',
                         'RSI_DIVERGENCE','MACD_CROSSOVER') NOT NULL,
    timeframe       ENUM('1D','1W','1M','3M','6M','1Y') NOT NULL,
    detected_at     DATETIME NOT NULL,
    pattern_start   DATETIME,
    pattern_end     DATETIME,
    confidence_pct  DECIMAL(5,2) COMMENT 'AI confidence 0-100',
    success_rate    DECIMAL(5,2) COMMENT 'Historical success rate for this pattern on this stock',
    price_at_detect DECIMAL(12,2),
    target_price    DECIMAL(12,2),
    stop_loss       DECIMAL(12,2),
    explanation     TEXT COMMENT 'Plain-English AI explanation',
    chart_data      JSON COMMENT 'Key price levels, pivot points',
    backtested      BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cp_symbol (symbol),
    INDEX idx_cp_detected (detected_at),
    INDEX idx_cp_pattern (pattern_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- MARKET CHATGPT
-- ==========================================
CREATE TABLE IF NOT EXISTS chat_sessions (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    user_id         CHAR(36) NOT NULL,
    title           VARCHAR(500),
    context_type    ENUM('GENERAL','PORTFOLIO','STOCK','SECTOR','IPO') DEFAULT 'GENERAL',
    context_data    JSON COMMENT 'Stock symbol, portfolio id, sector etc.',
    is_active       BOOLEAN DEFAULT TRUE,
    message_count   INT DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_chat_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chat_messages (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    session_id      CHAR(36) NOT NULL,
    role            ENUM('USER','ASSISTANT','SYSTEM') NOT NULL,
    content         LONGTEXT NOT NULL,
    sources         JSON COMMENT 'Cited data sources',
    tokens_used     INT,
    response_ms     INT COMMENT 'AI response latency',
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
    INDEX idx_msg_session (session_id),
    INDEX idx_msg_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- VIDEO ENGINE
-- ==========================================
CREATE TABLE IF NOT EXISTS video_jobs (
    id              CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    video_type      ENUM('MARKET_WRAP','SECTOR_ROTATION','FII_DII_FLOW',
                         'IPO_TRACKER','RACE_CHART','PORTFOLIO_REVIEW') NOT NULL,
    status          ENUM('QUEUED','PROCESSING','COMPLETED','FAILED') NOT NULL DEFAULT 'QUEUED',
    title           VARCHAR(500),
    script          LONGTEXT COMMENT 'AI-generated video script',
    data_snapshot   JSON COMMENT 'Market data used for this video',
    output_url      VARCHAR(1000),
    duration_seconds INT,
    error_message   TEXT,
    triggered_by    ENUM('SCHEDULE','USER','EVENT') DEFAULT 'SCHEDULE',
    user_id         CHAR(36),
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_video_status (status),
    INDEX idx_video_type (video_type),
    INDEX idx_video_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================
-- MARKET DATA CACHE (historical EOD)
-- ==========================================
CREATE TABLE IF NOT EXISTS stock_eod_data (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    symbol      VARCHAR(20) NOT NULL,
    trade_date  DATE NOT NULL,
    open_price  DECIMAL(12,2),
    high_price  DECIMAL(12,2),
    low_price   DECIMAL(12,2),
    close_price DECIMAL(12,2),
    volume      BIGINT,
    delivery_pct DECIMAL(5,2),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_symbol_date (symbol, trade_date),
    INDEX idx_eod_symbol (symbol),
    INDEX idx_eod_date (trade_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Default admin user (password: Admin@123)
INSERT INTO users (id, email, password, full_name, plan)
VALUES (UUID(), 'admin@aiinvestor.in',
        '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.',
        'Admin', 'ELITE')
ON DUPLICATE KEY UPDATE email = email;
