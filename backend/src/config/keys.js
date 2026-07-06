// Manajemen RSA Key Pairs untuk instansi pengirim dan penerima
// Key pair di-generate sekali dan disimpan di folder /keys

const crypto = require("crypto");
const fs     = require("fs");
const path   = require("path");

const KEYS_DIR = path.join(__dirname, "..", "..", "keys");

/**
 * Pastikan folder keys tersedia
 */
function ensureKeysDir() {
    if (!fs.existsSync(KEYS_DIR)) {
        fs.mkdirSync(KEYS_DIR, { recursive: true });
        console.log(`[KEYS] Folder keys dibuat: ${KEYS_DIR}`);
    }
}

/**
 * Generate RSA-2048 key pair dan simpan ke disk
 * @param {string} instanceName - Nama instansi (misal: "A", "B")
 * @returns {{ publicKey: string, privateKey: string }}
 */
function generateAndSaveKeyPair(instanceName) {
    ensureKeysDir();

    const privateKeyPath = path.join(KEYS_DIR, `instance-${instanceName}-private.pem`);
    const publicKeyPath  = path.join(KEYS_DIR, `instance-${instanceName}-public.pem`);

    // Generate key pair baru
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
        modulusLength: 2048,
        publicKeyEncoding:  { type: "spki",  format: "pem" },
        privateKeyEncoding: { type: "pkcs8", format: "pem" }
    });

    // Simpan ke file
    fs.writeFileSync(privateKeyPath, privateKey, { mode: 0o600 });
    fs.writeFileSync(publicKeyPath,  publicKey,  { mode: 0o644 });

    console.log(`[KEYS] Key pair Instance ${instanceName} berhasil di-generate`);
    return { publicKey, privateKey };
}

/**
 * Load key pair dari disk, generate jika belum ada
 * @param {string} instanceName
 * @returns {{ publicKey: string, privateKey: string }}
 */
function loadOrGenerateKeyPair(instanceName) {
    ensureKeysDir();

    const privateKeyPath = path.join(KEYS_DIR, `instance-${instanceName}-private.pem`);
    const publicKeyPath  = path.join(KEYS_DIR, `instance-${instanceName}-public.pem`);

    // Jika sudah ada, load dari file
    if (fs.existsSync(privateKeyPath) && fs.existsSync(publicKeyPath)) {
        const privateKey = fs.readFileSync(privateKeyPath, "utf8");
        const publicKey  = fs.readFileSync(publicKeyPath,  "utf8");
        console.log(`[KEYS] Key pair Instance ${instanceName} dimuat dari disk`);
        return { publicKey, privateKey };
    }

    // Jika belum ada, generate baru
    return generateAndSaveKeyPair(instanceName);
}

/**
 * Ambil public key instansi dari file
 * @param {string} instanceName
 * @returns {string} PEM public key
 */
function getPublicKey(instanceName) {
    const publicKeyPath = path.join(KEYS_DIR, `instance-${instanceName}-public.pem`);
    if (!fs.existsSync(publicKeyPath)) {
        throw new Error(`Public key untuk Instance ${instanceName} tidak ditemukan. Jalankan generate-keys.js`);
    }
    return fs.readFileSync(publicKeyPath, "utf8");
}

/**
 * Ambil private key instansi dari file
 * @param {string} instanceName
 * @returns {string} PEM private key
 */
function getPrivateKey(instanceName) {
    const privateKeyPath = path.join(KEYS_DIR, `instance-${instanceName}-private.pem`);
    if (!fs.existsSync(privateKeyPath)) {
        throw new Error(`Private key untuk Instance ${instanceName} tidak ditemukan.`);
    }
    return fs.readFileSync(privateKeyPath, "utf8");
}

module.exports = {
    generateAndSaveKeyPair,
    loadOrGenerateKeyPair,
    getPublicKey,
    getPrivateKey,
    KEYS_DIR
};
