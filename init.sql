-- ============================================================
-- Secure Data Exchange System — Database Schema MySQL
-- Database: secure_exchange
-- ============================================================

-- Gunakan database yang sudah dibuat
USE secure_exchange;

-- ============================================================
-- TABEL: institutions
-- Menyimpan data instansi/organisasi yang terdaftar di sistem
-- ============================================================
CREATE TABLE IF NOT EXISTS institutions (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(255) NOT NULL COMMENT 'Nama instansi',
    eth_address  VARCHAR(42)  NOT NULL UNIQUE COMMENT 'Ethereum address instansi',
    public_key   TEXT         NOT NULL COMMENT 'RSA public key (PEM format)',
    role         ENUM('sender', 'receiver', 'both') NOT NULL DEFAULT 'both',
    is_active    TINYINT(1) NOT NULL DEFAULT 1,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_eth_address (eth_address)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Data instansi/organisasi peserta sistem pertukaran';

-- ============================================================
-- TABEL: documents
-- Menyimpan metadata dokumen yang dipertukarkan
-- ============================================================
CREATE TABLE IF NOT EXISTS documents (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    doc_hash          VARCHAR(66)  NOT NULL UNIQUE COMMENT 'SHA-256 hash dokumen asli (0x prefix)',
    original_filename VARCHAR(255) NOT NULL COMMENT 'Nama file asli sebelum enkripsi',
    minio_path        VARCHAR(500) NOT NULL COMMENT 'Path file di MinIO storage',
    sender_address    VARCHAR(42)  NOT NULL COMMENT 'Ethereum address pengirim',
    receiver_address  VARCHAR(42)  NOT NULL COMMENT 'Ethereum address penerima',
    file_size         BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ukuran file asli (bytes)',
    encrypted_size    BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ukuran file terenkripsi (bytes)',
    encrypted_key     TEXT         NOT NULL COMMENT 'AES key yang sudah di-enkripsi dengan RSA public key penerima',
    nonce             VARCHAR(64)  NOT NULL COMMENT 'AES-GCM nonce (hex)',
    auth_tag          VARCHAR(64)  NOT NULL COMMENT 'AES-GCM authentication tag (hex)',
    signature         TEXT         NOT NULL COMMENT 'Digital signature pengirim (RSA-SHA256)',
    doc_type          VARCHAR(100) NOT NULL DEFAULT 'general' COMMENT 'Tipe dokumen',
    ttl_seconds       INT UNSIGNED NOT NULL DEFAULT 86400 COMMENT 'TTL akses dalam detik',
    tx_hash           VARCHAR(66)  COMMENT 'Transaction hash di blockchain',
    block_number      BIGINT UNSIGNED COMMENT 'Block number di blockchain',
    status            ENUM('pending', 'uploaded', 'delivered', 'expired', 'revoked') 
                      NOT NULL DEFAULT 'pending',
    expires_at        DATETIME COMMENT 'Waktu kedaluwarsa dokumen',
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_doc_hash (doc_hash),
    INDEX idx_sender (sender_address),
    INDEX idx_receiver (receiver_address),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Metadata dokumen yang dipertukarkan antar instansi';

-- ============================================================
-- TABEL: access_logs
-- Mencatat setiap aktivitas akses terhadap dokumen
-- ============================================================
CREATE TABLE IF NOT EXISTS access_logs (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    doc_id          INT UNSIGNED NOT NULL COMMENT 'Referensi ke tabel documents',
    doc_hash        VARCHAR(66)  NOT NULL COMMENT 'Hash dokumen (redundan untuk query cepat)',
    accessor_address VARCHAR(42) NOT NULL COMMENT 'Ethereum address yang melakukan akses',
    action          ENUM('upload', 'download', 'grant_access', 'revoke_access', 
                         'verify', 'view', 'delete') NOT NULL,
    tx_hash         VARCHAR(66)  COMMENT 'Transaction hash di blockchain (jika ada)',
    block_number    BIGINT UNSIGNED COMMENT 'Block number (jika ada)',
    ip_address      VARCHAR(45)  COMMENT 'IP address client',
    user_agent      VARCHAR(500) COMMENT 'User agent browser/client',
    metadata        JSON COMMENT 'Data tambahan dalam format JSON',
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_doc_id (doc_id),
    INDEX idx_doc_hash (doc_hash),
    INDEX idx_accessor (accessor_address),
    INDEX idx_action (action),
    INDEX idx_created_at (created_at),
    FOREIGN KEY (doc_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Log aktivitas akses terhadap dokumen';

-- ============================================================
-- TABEL: crypto_steps_log
-- Menyimpan log langkah kriptografi untuk Dashboard C
-- ============================================================
CREATE TABLE IF NOT EXISTS crypto_steps_log (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    doc_hash    VARCHAR(66)  COMMENT 'Referensi ke dokumen (opsional)',
    operation   ENUM('encrypt', 'decrypt', 'sign', 'verify', 'hash') NOT NULL,
    step_name   VARCHAR(100) NOT NULL COMMENT 'Nama step (mis: AES Key Generation)',
    step_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,
    input_hex   TEXT COMMENT 'Input dalam format hex',
    output_hex  TEXT COMMENT 'Output dalam format hex',
    algorithm   VARCHAR(100) COMMENT 'Nama algoritma yang digunakan',
    duration_ms INT UNSIGNED COMMENT 'Durasi eksekusi dalam milidetik',
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_doc_hash (doc_hash),
    INDEX idx_operation (operation),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Log langkah-langkah kriptografi untuk visualisasi Dashboard C';

-- ============================================================
-- DATA AWAL: Seed data instansi contoh
-- Address ini adalah akun deterministik dari Ganache mnemonic:
-- "test test test test test test test test test test test junk"
-- ============================================================
INSERT IGNORE INTO institutions (name, eth_address, public_key, role) VALUES
(
    'Instansi A (Pengirim)',
    '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
    '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0Z3VS5JJcds3xHn/ygWe\nN/placeholder/key/for/institution/A==\n-----END PUBLIC KEY-----',
    'sender'
),
(
    'Instansi B (Penerima)',
    '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1placeholder/key/for/B\n-----END PUBLIC KEY-----',
    'receiver'
);
