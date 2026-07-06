// Konfigurasi koneksi MySQL dengan connection pooling
// Menggunakan mysql2 dengan promise support

const mysql = require("mysql2/promise");

// Buat connection pool (max 10 koneksi)
const pool = mysql.createPool({
    host:            process.env.MYSQL_HOST     || "localhost",
    port:            parseInt(process.env.MYSQL_PORT) || 3306,
    database:        process.env.MYSQL_DATABASE || "secure_exchange",
    user:            process.env.MYSQL_USER     || "admin",
    password:        process.env.MYSQL_PASSWORD || "admin123",
    waitForConnections: true,
    connectionLimit:    10,
    queueLimit:         0,
    charset:            "utf8mb4",
    timezone:           "Z"
});

/**
 * Test koneksi ke database
 * @returns {Promise<boolean>}
 */
async function testConnection() {
    try {
        const conn = await pool.getConnection();
        await conn.ping();
        conn.release();
        console.log(`[DATABASE] Koneksi MySQL berhasil: ${process.env.MYSQL_DATABASE}@${process.env.MYSQL_HOST}`);
        return true;
    } catch (error) {
        console.error("[DATABASE] Gagal terhubung ke MySQL:", error.message);
        return false;
    }
}

module.exports = { pool, testConnection };
