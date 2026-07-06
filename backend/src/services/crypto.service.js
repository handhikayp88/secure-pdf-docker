// ============================================================
// Crypto Service — Layanan Kriptografi Hybrid
// AES-256-GCM (enkripsi file) + RSA-2048-OAEP (key exchange)
// + RSA-SHA256 (digital signature)
// 
// Setiap fungsi mengembalikan objek dengan:
//   input, output, rawHex, duration (ms)
// untuk keperluan visualisasi di Dashboard C
// ============================================================

const crypto = require("crypto");

/**
 * Hitung SHA-256 hash dari buffer file
 * @param {Buffer} buffer
 * @returns {{ hash: string, rawHex: string, duration: number }}
 */
function hashFile(buffer) {
    const start = Date.now();

    console.log("[CRYPTO] Step 1: Menghitung SHA-256 hash dari file...");

    const hash = crypto.createHash("sha256").update(buffer).digest("hex");
    const duration = Date.now() - start;

    console.log(`[CRYPTO] Hash SHA-256: ${hash.substring(0, 16)}... (${duration}ms)`);

    return {
        algorithm: "SHA-256",
        input:     `Buffer(${buffer.length} bytes)`,
        output:    hash,
        rawHex:    hash,
        duration
    };
}

/**
 * Generate random AES-256 key (32 bytes)
 * @returns {{ key: Buffer, rawHex: string, duration: number }}
 */
function generateAESKey() {
    const start = Date.now();
    console.log("[CRYPTO] Step 2: Generate AES-256 key (CSPRNG)...");

    const key = crypto.randomBytes(32);
    const rawHex = key.toString("hex");
    const duration = Date.now() - start;

    console.log(`[CRYPTO] AES Key: ${rawHex.substring(0, 16)}... (${duration}ms)`);

    return {
        algorithm: "CSPRNG (crypto.randomBytes)",
        input:     "32 bytes random",
        output:    rawHex,
        rawHex,
        key,
        duration
    };
}

/**
 * Enkripsi file dengan AES-256-GCM
 * @param {Buffer} buffer - File yang akan dienkripsi
 * @param {Buffer} aesKey - AES key 32 bytes
 * @returns {{ encrypted: Buffer, nonce: Buffer, authTag: Buffer, rawHex: string, duration: number }}
 */
function encryptFile(buffer, aesKey) {
    const start = Date.now();
    console.log(`[CRYPTO] Step 3: Enkripsi AES-256-GCM (${buffer.length} bytes)...`);

    // Generate random nonce 12 bytes (96 bits) — standar GCM
    const nonce = crypto.randomBytes(12);

    // Buat cipher AES-256-GCM
    const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, nonce);

    // Enkripsi data
    const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
    const authTag   = cipher.getAuthTag(); // 16 bytes GCM authentication tag
    const duration  = Date.now() - start;

    // Preview 50 bytes pertama untuk Dashboard C
    const previewHex = encrypted.slice(0, 50).toString("hex");

    console.log(`[CRYPTO] Enkripsi selesai: ${encrypted.length} bytes | Nonce: ${nonce.toString("hex")} | Tag: ${authTag.toString("hex")} (${duration}ms)`);

    return {
        algorithm:  "AES-256-GCM",
        input:      `Buffer(${buffer.length} bytes)`,
        output:     `Buffer(${encrypted.length} bytes)`,
        rawHex:     previewHex + "... [TRUNCATED]",
        encrypted,
        nonce,
        authTag,
        nonceHex:   nonce.toString("hex"),
        authTagHex: authTag.toString("hex"),
        duration
    };
}

/**
 * Dekripsi file dengan AES-256-GCM
 * @param {Buffer} encrypted - File terenkripsi
 * @param {Buffer} aesKey    - AES key
 * @param {Buffer} nonce     - Nonce yang digunakan saat enkripsi
 * @param {Buffer} authTag   - Authentication tag
 * @returns {{ decrypted: Buffer, rawHex: string, duration: number }}
 */
function decryptFile(encrypted, aesKey, nonce, authTag) {
    const start = Date.now();
    console.log("[CRYPTO] Dekripsi AES-256-GCM...");

    const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, nonce);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const duration  = Date.now() - start;

    console.log(`[CRYPTO] Dekripsi selesai: ${decrypted.length} bytes (${duration}ms)`);

    return {
        algorithm: "AES-256-GCM",
        input:     `Buffer(${encrypted.length} bytes)`,
        output:    `Buffer(${decrypted.length} bytes)`,
        rawHex:    decrypted.slice(0, 50).toString("hex") + "... [TRUNCATED]",
        decrypted,
        duration
    };
}

/**
 * Enkripsi AES key dengan RSA-OAEP (public key penerima)
 * @param {Buffer} aesKey         - AES key 32 bytes
 * @param {string} recipientPublicKey - PEM public key penerima
 * @returns {{ encryptedKey: Buffer, rawHex: string, duration: number }}
 */
function encryptAESKey(aesKey, recipientPublicKey) {
    const start = Date.now();
    console.log("[CRYPTO] Step 4: Enkripsi AES key dengan RSA-2048-OAEP...");

    const encryptedKey = crypto.publicEncrypt(
        {
            key:     recipientPublicKey,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: "sha256"
        },
        aesKey
    );

    const rawHex   = encryptedKey.toString("hex");
    const duration = Date.now() - start;

    console.log(`[CRYPTO] AES key terenkripsi: ${encryptedKey.length} bytes (${duration}ms)`);

    return {
        algorithm:    "RSA-2048-OAEP-SHA256",
        input:        `AES Key (${aesKey.length} bytes)`,
        output:       `Encrypted Key (${encryptedKey.length} bytes)`,
        rawHex:       rawHex.substring(0, 100) + "... [TRUNCATED]",
        encryptedKey,
        duration
    };
}

/**
 * Dekripsi AES key dengan RSA-OAEP (private key penerima)
 * @param {Buffer} encryptedKey - AES key yang sudah dienkripsi
 * @param {string} privateKey   - PEM private key penerima
 * @returns {{ aesKey: Buffer, duration: number }}
 */
function decryptAESKey(encryptedKey, privateKey) {
    const start = Date.now();
    console.log("[CRYPTO] Dekripsi AES key dengan RSA private key...");

    const aesKey = crypto.privateDecrypt(
        {
            key:      privateKey,
            padding:  crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: "sha256"
        },
        encryptedKey
    );

    const duration = Date.now() - start;
    console.log(`[CRYPTO] AES key berhasil di-dekripsi: ${aesKey.length} bytes (${duration}ms)`);

    return { aesKey, duration };
}

/**
 * Buat digital signature dari data menggunakan RSA-SHA256
 * @param {string|Buffer} data - Data yang akan ditandatangani (biasanya doc hash)
 * @param {string} privateKey  - PEM private key pengirim
 * @returns {{ signature: Buffer, rawHex: string, duration: number }}
 */
function signData(data, privateKey) {
    const start = Date.now();
    console.log("[CRYPTO] Step 5: Membuat digital signature RSA-SHA256...");

    const sign = crypto.createSign("RSA-SHA256");
    sign.update(data);
    sign.end();

    const signature = sign.sign(privateKey);
    const rawHex    = signature.toString("hex");
    const duration  = Date.now() - start;

    console.log(`[CRYPTO] Signature: ${rawHex.substring(0, 32)}... | ${signature.length} bytes (${duration}ms)`);

    return {
        algorithm: "RSA-SHA256",
        input:     typeof data === "string" ? data.substring(0, 64) : `Buffer(${data.length} bytes)`,
        output:    `Signature (${signature.length} bytes)`,
        rawHex:    rawHex.substring(0, 128) + "... [TRUNCATED]",
        signature,
        duration
    };
}

/**
 * Verifikasi digital signature
 * @param {string|Buffer} data - Data asli
 * @param {Buffer} signature   - Signature untuk diverifikasi
 * @param {string} publicKey   - PEM public key pengirim
 * @returns {{ isValid: boolean, duration: number }}
 */
function verifySignature(data, signature, publicKey) {
    const start = Date.now();
    console.log("[CRYPTO] Verifikasi digital signature RSA-SHA256...");

    try {
        const verify = crypto.createVerify("RSA-SHA256");
        verify.update(data);
        verify.end();

        const isValid = verify.verify(publicKey, signature);
        const duration = Date.now() - start;

        console.log(`[CRYPTO] Verifikasi: ${isValid ? "VALID ✓" : "INVALID ✗"} (${duration}ms)`);
        return { isValid, duration };
    } catch (error) {
        console.error("[CRYPTO] Verifikasi gagal:", error.message);
        return { isValid: false, duration: Date.now() - start };
    }
}

/**
 * Hitung semua step kriptografi sekaligus untuk visualisasi Dashboard C
 * @param {Buffer} fileBuffer       - Buffer file asli
 * @param {string} recipientPublicKey - PEM public key penerima
 * @param {string} senderPrivateKey   - PEM private key pengirim
 * @returns {{ steps: Array, totalDuration: number }}
 */
function calculateMathSteps(fileBuffer, recipientPublicKey, senderPrivateKey) {
    const startTotal = Date.now();
    const steps = [];

    console.log("\n[CRYPTO] ===== MEMULAI KALKULASI LANGKAH KRIPTOGRAFI =====");

    // Step 1: File Hashing
    const step1 = hashFile(fileBuffer);
    steps.push({
        stepNumber: 1,
        name:       "File Hashing (SHA-256)",
        algorithm:  step1.algorithm,
        input:      step1.input,
        output:     step1.output,
        rawHex:     step1.rawHex,
        duration:   step1.duration,
        description: "Menghitung fingerprint unik file menggunakan SHA-256. Output: 32 bytes (256 bits) hash."
    });

    // Step 2: AES Key Generation
    const step2 = generateAESKey();
    steps.push({
        stepNumber:  2,
        name:        "AES Key Generation (CSPRNG)",
        algorithm:   step2.algorithm,
        input:       step2.input,
        output:      `${step2.rawHex.length / 2} bytes AES key`,
        rawHex:      step2.rawHex,
        duration:    step2.duration,
        description: "Generate kunci simetrik AES-256 menggunakan Cryptographically Secure Pseudo-Random Number Generator."
    });

    // Step 3: File Encryption
    const step3 = encryptFile(fileBuffer, step2.key);
    steps.push({
        stepNumber:  3,
        name:        "File Encryption (AES-256-GCM)",
        algorithm:   step3.algorithm,
        input:       step3.input,
        output:      `${step3.encrypted.length} bytes encrypted + ${step3.authTag.length} bytes auth tag`,
        rawHex:      step3.rawHex,
        nonce:       step3.nonceHex,
        authTag:     step3.authTagHex,
        duration:    step3.duration,
        description: "Enkripsi file menggunakan AES-256-GCM (Authenticated Encryption). Menghasilkan ciphertext + nonce 12 bytes + auth tag 16 bytes."
    });

    // Step 4: RSA Key Encryption
    const step4 = encryptAESKey(step2.key, recipientPublicKey);
    steps.push({
        stepNumber:  4,
        name:        "AES Key Encryption (RSA-2048-OAEP)",
        algorithm:   step4.algorithm,
        input:       step4.input,
        output:      step4.output,
        rawHex:      step4.rawHex,
        duration:    step4.duration,
        description: "Enkripsi AES key dengan public key RSA penerima menggunakan OAEP padding. Hanya penerima yang bisa mendekripsi."
    });

    // Step 5: Digital Signature
    const step5 = signData(step1.rawHex, senderPrivateKey);
    steps.push({
        stepNumber:  5,
        name:        "Digital Signature (RSA-SHA256)",
        algorithm:   step5.algorithm,
        input:       `Doc Hash: ${step1.rawHex.substring(0, 32)}...`,
        output:      step5.output,
        rawHex:      step5.rawHex,
        duration:    step5.duration,
        description: "Membuat tanda tangan digital dari hash dokumen menggunakan private key pengirim. Membuktikan keaslian dan non-repudiation."
    });

    const totalDuration = Date.now() - startTotal;
    console.log(`[CRYPTO] ===== KALKULASI SELESAI: ${totalDuration}ms =====\n`);

    return {
        steps,
        totalDuration,
        summary: {
            fileHash:       step1.rawHex,
            encryptedSize:  step3.encrypted.length,
            nonceHex:       step3.nonceHex,
            authTagHex:     step3.authTagHex,
            encryptedKeyHex: step4.encryptedKey.toString("hex"),
            signatureHex:   step5.signature.toString("hex"),
            aesKey:         step2.key,
            encrypted:      step3.encrypted,
            nonce:          step3.nonce,
            authTag:        step3.authTag,
            encryptedKey:   step4.encryptedKey,
            signature:      step5.signature
        }
    };
}

module.exports = {
    hashFile,
    generateAESKey,
    encryptFile,
    decryptFile,
    encryptAESKey,
    decryptAESKey,
    signData,
    verifySignature,
    calculateMathSteps
};
