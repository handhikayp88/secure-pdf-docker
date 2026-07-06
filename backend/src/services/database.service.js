// Database Service — CRUD operations untuk MySQL
// Menggunakan connection pool dari config/database.js

const { pool } = require("../config/database");

/**
 * Eksekusi query SQL dengan parameter binding (mencegah SQL injection)
 * @param {string} sql    - Query SQL
 * @param {Array}  params - Parameter binding
 * @returns {Array} Hasil query
 */
async function query(sql, params = []) {
    try {
        const [rows] = await pool.execute(sql, params);
        return rows;
    } catch (error) {
        console.error(`[DATABASE] Query error: ${error.message}`);
        console.error(`[DATABASE] SQL: ${sql}`);
        throw error;
    }
}

// ============================================================
// DOCUMENTS CRUD
// ============================================================

/**
 * Simpan metadata dokumen ke database
 * @param {object} data - Data dokumen
 * @returns {number} ID dokumen yang baru dibuat
 */
async function saveDocument(data) {
    const sql = `
        INSERT INTO documents 
        (doc_hash, original_filename, minio_path, sender_address, receiver_address,
         file_size, encrypted_size, encrypted_key, nonce, auth_tag, signature,
         doc_type, ttl_seconds, tx_hash, block_number, status, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const expiresAt = data.ttlSeconds
        ? new Date(Date.now() + data.ttlSeconds * 1000)
        : null;

    const params = [
        data.docHash,
        data.originalFilename,
        data.minioPath,
        data.senderAddress,
        data.receiverAddress,
        data.fileSize        || 0,
        data.encryptedSize   || 0,
        data.encryptedKey,
        data.nonce,
        data.authTag,
        data.signature,
        data.docType         || "general",
        data.ttlSeconds      || 86400,
        data.txHash          || null,
        data.blockNumber     || null,
        data.status          || "uploaded",
        expiresAt
    ];

    const result = await query(sql, params);
    console.log(`[DATABASE] Dokumen disimpan: ID=${result.insertId}, Hash=${data.docHash}`);
    return result.insertId;
}

/**
 * Ambil dokumen berdasarkan hash
 */
async function getDocument(docHash) {
    const rows = await query(
        "SELECT * FROM documents WHERE doc_hash = ? LIMIT 1",
        [docHash]
    );
    return rows[0] || null;
}

/**
 * List dokumen dengan filter
 * @param {object} filter - { status, senderAddress, receiverAddress, limit, offset }
 */
async function listDocuments({ status, senderAddress, receiverAddress, limit = 10, offset = 0, search } = {}) {
    let sql    = "SELECT * FROM documents WHERE 1=1";
    const params = [];

    if (status) {
        sql += " AND status = ?";
        params.push(status);
    }
    if (senderAddress) {
        sql += " AND sender_address = ?";
        params.push(senderAddress);
    }
    if (receiverAddress) {
        sql += " AND receiver_address = ?";
        params.push(receiverAddress);
    }
    if (search) {
        sql += " AND (original_filename LIKE ? OR doc_hash LIKE ?)";
        params.push(`%${search}%`, `%${search}%`);
    }

    sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    params.push(parseInt(limit), parseInt(offset));

    return query(sql, params);
}

/**
 * Hitung total dokumen (untuk pagination)
 */
async function countDocuments({ status, senderAddress, receiverAddress, search } = {}) {
    let sql    = "SELECT COUNT(*) as total FROM documents WHERE 1=1";
    const params = [];

    if (status)          { sql += " AND status = ?";              params.push(status); }
    if (senderAddress)   { sql += " AND sender_address = ?";     params.push(senderAddress); }
    if (receiverAddress) { sql += " AND receiver_address = ?";   params.push(receiverAddress); }
    if (search)          {
        sql += " AND (original_filename LIKE ? OR doc_hash LIKE ?)";
        params.push(`%${search}%`, `%${search}%`);
    }

    const rows = await query(sql, params);
    return rows[0].total;
}

/**
 * Update status dokumen
 */
async function updateDocumentStatus(docHash, status) {
    await query(
        "UPDATE documents SET status = ?, updated_at = NOW() WHERE doc_hash = ?",
        [status, docHash]
    );
}

/**
 * Update tx_hash dan block_number setelah konfirmasi blockchain
 */
async function updateDocumentTx(docHash, txHash, blockNumber) {
    await query(
        "UPDATE documents SET tx_hash = ?, block_number = ?, updated_at = NOW() WHERE doc_hash = ?",
        [txHash, blockNumber, docHash]
    );
}

// ============================================================
// ACCESS LOGS CRUD
// ============================================================

/**
 * Simpan log akses ke database
 */
async function saveAccessLog(data) {
    // Ambil doc_id dari doc_hash
    const doc = await getDocument(data.docHash);
    if (!doc) {
        console.warn(`[DATABASE] Dokumen tidak ditemukan untuk log: ${data.docHash}`);
        return null;
    }

    const sql = `
        INSERT INTO access_logs 
        (doc_id, doc_hash, accessor_address, action, tx_hash, block_number, ip_address, user_agent, metadata)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
        doc.id,
        data.docHash,
        data.accessorAddress,
        data.action,
        data.txHash      || null,
        data.blockNumber || null,
        data.ipAddress   || null,
        data.userAgent   || null,
        data.metadata ? JSON.stringify(data.metadata) : null
    ];

    const result = await query(sql, params);
    return result.insertId;
}

/**
 * Ambil access logs berdasarkan doc_hash
 */
async function getAccessLogs(docHash) {
    return query(
        "SELECT * FROM access_logs WHERE doc_hash = ? ORDER BY created_at DESC",
        [docHash]
    );
}

// ============================================================
// INSTITUTIONS
// ============================================================

/**
 * Ambil data instansi berdasarkan Ethereum address
 */
async function getInstitution(ethAddress) {
    const rows = await query(
        "SELECT * FROM institutions WHERE eth_address = ? AND is_active = 1 LIMIT 1",
        [ethAddress]
    );
    return rows[0] || null;
}

/**
 * Ambil semua instansi aktif
 */
async function getAllInstitutions() {
    return query("SELECT id, name, eth_address, role FROM institutions WHERE is_active = 1");
}

/**
 * Simpan instansi baru ke database
 */
async function saveInstitution({ name, ethAddress, publicKey, role = "both" }) {
    const sql = `
        INSERT INTO institutions (name, eth_address, public_key, role, is_active)
        VALUES (?, ?, ?, ?, 1)
    `;
    const result = await query(sql, [name, ethAddress, publicKey, role]);
    console.log(`[DATABASE] Instansi disimpan: ${name} (${ethAddress})`);
    return result.insertId;
}

/**
 * Simpan crypto step log untuk Dashboard C
 */
async function saveCryptoStepLog(data) {
    const sql = `
        INSERT INTO crypto_steps_log 
        (doc_hash, operation, step_name, step_order, input_hex, output_hex, algorithm, duration_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
        data.docHash    || null,
        data.operation,
        data.stepName,
        data.stepOrder  || 0,
        data.inputHex   || null,
        data.outputHex  || null,
        data.algorithm  || null,
        data.durationMs || null
    ];
    const result = await query(sql, params);
    return result.insertId;
}

module.exports = {
    query,
    saveDocument,
    getDocument,
    listDocuments,
    countDocuments,
    updateDocumentStatus,
    updateDocumentTx,
    saveAccessLog,
    getAccessLogs,
    getInstitution,
    getAllInstitutions,
    saveInstitution,
    saveCryptoStepLog
};
