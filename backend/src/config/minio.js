// Konfigurasi koneksi MinIO Object Storage
// Menggunakan library @minio/minio-js

const Minio = require("minio");

// Buat MinIO client
const minioClient = new Minio.Client({
    endPoint:  process.env.MINIO_ENDPOINT      || "localhost",
    port:      parseInt(process.env.MINIO_PORT) || 9000,
    useSSL:    process.env.MINIO_USE_SSL === "true",
    accessKey: process.env.MINIO_ROOT_USER     || "minioadmin",
    secretKey: process.env.MINIO_ROOT_PASSWORD || "minioadmin"
});

const BUCKET_NAME = process.env.MINIO_BUCKET || "documents";

/**
 * Test koneksi MinIO dan pastikan bucket tersedia
 * @returns {Promise<boolean>}
 */
async function testConnection() {
    try {
        // Cek apakah bucket sudah ada
        const exists = await minioClient.bucketExists(BUCKET_NAME);
        if (!exists) {
            // Buat bucket jika belum ada
            await minioClient.makeBucket(BUCKET_NAME, "us-east-1");
            console.log(`[MINIO] Bucket '${BUCKET_NAME}' berhasil dibuat`);
        }
        console.log(`[MINIO] Koneksi MinIO berhasil. Bucket: '${BUCKET_NAME}'`);
        return true;
    } catch (error) {
        console.error("[MINIO] Gagal terhubung ke MinIO:", error.message);
        return false;
    }
}

module.exports = { minioClient, BUCKET_NAME, testConnection };
