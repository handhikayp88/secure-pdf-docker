// MinIO Service — Upload/Download file terenkripsi ke object storage
// Menggunakan library minio

const { minioClient, BUCKET_NAME } = require("../config/minio");
const { v4: uuidv4 } = require("uuid");
const stream = require("stream");

/**
 * Upload file terenkripsi ke MinIO
 * @param {Buffer} buffer    - Buffer file terenkripsi
 * @param {string} filename  - Nama file asli (sebelum enkripsi)
 * @param {object} metadata  - Metadata tambahan
 * @returns {{ minioPath, fileSize, etag, duration }}
 */
async function uploadFile(buffer, filename, metadata = {}) {
    const start = Date.now();
    console.log(`[MINIO] Upload file: ${filename} (${buffer.length} bytes)...`);

    // Buat path unik dengan timestamp dan UUID
    const timestamp = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const uniqueId  = uuidv4().split("-")[0];
    const minioPath = `${timestamp}/${uniqueId}_${filename}.enc`;

    // Siapkan metadata objek (MaxLength 1024 chars)
    const objectMetadata = {
        "x-amz-meta-original-filename": filename.substring(0, 200),
        "x-amz-meta-doc-hash":          (metadata.docHash || "").substring(0, 100),
        "x-amz-meta-sender":            (metadata.sender || "").substring(0, 50),
        "x-amz-meta-receiver":          (metadata.receiver || "").substring(0, 50),
        "x-amz-meta-encrypted":         "true",
        "x-amz-meta-timestamp":         Date.now().toString(),
        "Content-Type":                 "application/octet-stream"
    };

    // Upload ke MinIO
    const etag = await minioClient.putObject(
        BUCKET_NAME,
        minioPath,
        buffer,
        buffer.length,
        objectMetadata
    );

    const duration = Date.now() - start;
    console.log(`[MINIO] Upload selesai: ${minioPath} | ETag: ${etag} (${duration}ms)`);

    return {
        minioPath,
        fileSize: buffer.length,
        etag:     typeof etag === "object" ? etag.etag : etag,
        duration
    };
}

/**
 * Download file dari MinIO
 * @param {string} minioPath - Path file di MinIO
 * @returns {Buffer} Buffer file
 */
async function downloadFile(minioPath) {
    const start = Date.now();
    console.log(`[MINIO] Download file: ${minioPath}...`);

    const dataStream = await minioClient.getObject(BUCKET_NAME, minioPath);

    return new Promise((resolve, reject) => {
        const chunks = [];
        dataStream.on("data", chunk => chunks.push(chunk));
        dataStream.on("end", () => {
            const buffer = Buffer.concat(chunks);
            const duration = Date.now() - start;
            console.log(`[MINIO] Download selesai: ${buffer.length} bytes (${duration}ms)`);
            resolve(buffer);
        });
        dataStream.on("error", reject);
    });
}

/**
 * Hapus file dari MinIO
 * @param {string} minioPath
 */
async function deleteFile(minioPath) {
    await minioClient.removeObject(BUCKET_NAME, minioPath);
    console.log(`[MINIO] File dihapus: ${minioPath}`);
}

/**
 * Ambil metadata file dari MinIO
 * @param {string} minioPath
 * @returns {object} Stat & metadata
 */
async function getFileMetadata(minioPath) {
    const stat = await minioClient.statObject(BUCKET_NAME, minioPath);
    return {
        size:         stat.size,
        lastModified: stat.lastModified,
        etag:         stat.etag,
        metaData:     stat.metaData
    };
}

/**
 * List file di MinIO dengan prefix tertentu
 * @param {string} prefix
 * @returns {Array} Daftar objek
 */
async function listFiles(prefix = "") {
    return new Promise((resolve, reject) => {
        const objects = [];
        const stream  = minioClient.listObjects(BUCKET_NAME, prefix, true);

        stream.on("data", obj => objects.push(obj));
        stream.on("end",  () => resolve(objects));
        stream.on("error", reject);
    });
}

module.exports = {
    uploadFile,
    downloadFile,
    deleteFile,
    getFileMetadata,
    listFiles
};
