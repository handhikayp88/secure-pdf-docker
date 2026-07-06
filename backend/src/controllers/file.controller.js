// File Controller — Menangani upload, download, dan manajemen file
// Mengintegrasikan crypto, blockchain, minio, dan database service

const cryptoService     = require("../services/crypto.service");
const blockchainService = require("../services/blockchain.service");
const minioService      = require("../services/minio.service");
const dbService         = require("../services/database.service");
const keysConfig        = require("../config/keys");
const { getWeb3 }       = require("../config/blockchain");

const INSTANCE = process.env.INSTANCE || "A";

/**
 * POST /api/v1/files/upload
 * Upload, enkripsi, simpan ke MinIO, dan catat di blockchain
 */
async function uploadFile(req, res) {
    const startTime = Date.now();

    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error:   "File tidak ditemukan dalam request",
                timestamp: new Date().toISOString()
            });
        }

        const { recipientAddress, docType = "general", ttl = 86400 } = req.body;
        if (!recipientAddress) {
            return res.status(400).json({
                success: false,
                error:   "recipientAddress diperlukan",
                timestamp: new Date().toISOString()
            });
        }

        const fileBuffer  = req.file.buffer;
        const originalName = req.file.originalname;

        // Load key pair instansi pengirim
        const { privateKey: senderPrivateKey } = keysConfig.loadOrGenerateKeyPair(INSTANCE);

        // Ambil public key penerima — validasi bahwa ini RSA key asli (bukan placeholder)
        let recipientPublicKey;
        const crypto = require("crypto");
        try {
            const recipientInstitution = await dbService.getInstitution(recipientAddress);
            if (recipientInstitution?.public_key) {
                // Validasi: coba parse sebagai RSA key, lempar error jika palsu/tidak valid
                crypto.createPublicKey(recipientInstitution.public_key);
                recipientPublicKey = recipientInstitution.public_key;
                console.log(`[FILE] Menggunakan public key dari DB untuk ${recipientAddress.slice(0,10)}...`);
            }
        } catch (e) {
            console.warn("[FILE] Public key di DB tidak valid, pakai key lokal:", e.message.slice(0, 60));
        }
        // Fallback ke key lokal jika DB kosong atau key tidak valid
        if (!recipientPublicKey) {
            const fallbackInst = INSTANCE === "A" ? "B" : "A";
            try {
                recipientPublicKey = keysConfig.getPublicKey(fallbackInst);
                console.log(`[FILE] Fallback ke public key lokal Instance ${fallbackInst}`);
            } catch {
                // Generate key pair baru jika belum ada
                const { publicKey } = keysConfig.loadOrGenerateKeyPair(fallbackInst);
                recipientPublicKey = publicKey;
            }
        }

        // ================================================================
        // EKSEKUSI PIPELINE KRIPTOGRAFI (Dashboard C akan menampilkan ini)
        // ================================================================
        const mathResult = cryptoService.calculateMathSteps(
            fileBuffer,
            recipientPublicKey,
            senderPrivateKey
        );

        const { summary, steps } = mathResult;

        // Upload file terenkripsi ke MinIO
        const minioResult = await minioService.uploadFile(
            summary.encrypted,
            originalName,
            {
                docHash:  summary.fileHash,
                sender:   recipientAddress,
                receiver: recipientAddress,
                encrypted: "true"
            }
        );

        // Upload metadata ke blockchain
        let blockchainResult = { txHash: null, blockNumber: null, gasUsed: null };
        try {
            const web3 = getWeb3();
            const accounts = await web3.eth.getAccounts();
            const senderAddress = accounts[0]; // Akun pertama Ganache sebagai pengirim

            blockchainResult = await blockchainService.uploadDocument({
                docHash:       "0x" + summary.fileHash,
                minioPath:     minioResult.minioPath,
                authorizedOrgs: [recipientAddress],
                ttlSeconds:    parseInt(ttl),
                docType,
                fileSize:      fileBuffer.length,
                senderAddress
            });
        } catch (blockchainError) {
            console.warn("[FILE] Blockchain tidak tersedia, melanjutkan tanpa blockchain:", blockchainError.message);
        }

        // Simpan ke database
        const docId = await dbService.saveDocument({
            docHash:          summary.fileHash,
            originalFilename: originalName,
            minioPath:        minioResult.minioPath,
            senderAddress:    recipientAddress,
            receiverAddress:  recipientAddress,
            fileSize:         fileBuffer.length,
            encryptedSize:    summary.encrypted.length,
            encryptedKey:     summary.encryptedKeyHex,
            nonce:            summary.nonceHex,
            authTag:          summary.authTagHex,
            signature:        summary.signatureHex,
            docType,
            ttlSeconds:       parseInt(ttl),
            txHash:           blockchainResult.txHash,
            blockNumber:      blockchainResult.blockNumber,
            status:           "uploaded"
        });

        // Simpan log akses
        await dbService.saveAccessLog({
            docHash:         summary.fileHash,
            accessorAddress: recipientAddress,
            action:          "upload",
            txHash:          blockchainResult.txHash,
            blockNumber:     blockchainResult.blockNumber,
            ipAddress:       req.ip
        });

        const duration = Date.now() - startTime;
        console.log(`[API] Upload selesai: ${originalName} | ${duration}ms`);

        res.status(201).json({
            success: true,
            data: {
                docId,
                docHash:     summary.fileHash,
                txHash:      blockchainResult.txHash,
                blockNumber: blockchainResult.blockNumber,
                minioPath:   minioResult.minioPath,
                fileSize:    fileBuffer.length,
                encryptedSize: summary.encrypted.length,
                mathSteps:   steps,
                duration
            },
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error("[FILE] Upload error:", error.message);
        res.status(500).json({
            success:   false,
            error:     error.message,
            timestamp: new Date().toISOString()
        });
    }
}

/**
 * GET /api/v1/files/list
 * List semua dokumen dengan filter dan pagination
 */
async function listFiles(req, res) {
    try {
        const { status, sender, receiver, limit = 10, offset = 0, search } = req.query;

        const [documents, total] = await Promise.all([
            dbService.listDocuments({ status, senderAddress: sender, receiverAddress: receiver, limit, offset, search }),
            dbService.countDocuments({ status, senderAddress: sender, receiverAddress: receiver, search })
        ]);

        res.json({
            success: true,
            data: {
                documents,
                pagination: {
                    total,
                    limit:   parseInt(limit),
                    offset:  parseInt(offset),
                    pages:   Math.ceil(total / limit)
                }
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/files/:docHash
 * Ambil detail dokumen
 */
async function getFile(req, res) {
    try {
        const { docHash } = req.params;
        const document = await dbService.getDocument(docHash);

        if (!document) {
            return res.status(404).json({
                success: false,
                error:   "Dokumen tidak ditemukan",
                timestamp: new Date().toISOString()
            });
        }

        const logs = await dbService.getAccessLogs(docHash);

        res.json({
            success: true,
            data:    { document, accessLogs: logs },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/files/:docHash/download
 * Download dan dekripsi file
 */
async function downloadFile(req, res) {
    try {
        const { docHash } = req.params;
        const document = await dbService.getDocument(docHash);

        if (!document) {
            return res.status(404).json({ success: false, error: "Dokumen tidak ditemukan" });
        }

        // Ambil file terenkripsi dari MinIO
        const encryptedBuffer = await minioService.downloadFile(document.minio_path);

        // Ambil private key penerima untuk dekripsi AES key
        const { privateKey: receiverPrivateKey } = keysConfig.loadOrGenerateKeyPair(INSTANCE);

        // Dekripsi AES key
        const encryptedKeyBuffer = Buffer.from(document.encrypted_key, "hex");
        const { aesKey } = cryptoService.decryptAESKey(encryptedKeyBuffer, receiverPrivateKey);

        // Dekripsi file
        const nonceBuffer   = Buffer.from(document.nonce,    "hex");
        const authTagBuffer = Buffer.from(document.auth_tag, "hex");
        const { decrypted } = cryptoService.decryptFile(encryptedBuffer, aesKey, nonceBuffer, authTagBuffer);

        // Log akses ke database
        await dbService.saveAccessLog({
            docHash,
            accessorAddress: req.query.address || "unknown",
            action:          "download",
            ipAddress:       req.ip
        });

        // Update status
        await dbService.updateDocumentStatus(docHash, "delivered");

        // Kirim file sebagai response
        res.set({
            "Content-Type":        "application/octet-stream",
            "Content-Disposition": `attachment; filename="${document.original_filename}"`,
            "Content-Length":      decrypted.length,
            "X-Doc-Hash":          docHash
        });

        res.send(decrypted);

    } catch (error) {
        console.error("[FILE] Download error:", error.message);
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * POST /api/v1/files/:docHash/grant-access
 */
async function grantAccess(req, res) {
    try {
        const { docHash } = req.params;
        const { institution, duration = 86400, canShare = false } = req.body;
        let { fromAddress } = req.body;

        if (!institution) {
            return res.status(400).json({ success: false, error: "institution (address) wajib diisi" });
        }

        // Fallback: gunakan akun Ganache pertama jika fromAddress tidak dikirim
        if (!fromAddress) {
            try {
                const web3 = getWeb3();
                const accounts = await web3.eth.getAccounts();
                fromAddress = accounts[0];
            } catch { fromAddress = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"; }
        }

        // Coba call blockchain (opsional — tidak crash jika gagal)
        let blockchainResult = { txHash: null, blockNumber: null, gasUsed: null };
        try {
            blockchainResult = await blockchainService.grantAccess({
                docHash, institution,
                duration: parseInt(duration),
                canShare,
                fromAddress
            });
        } catch (bcErr) {
            console.warn("[FILE] Blockchain grant-access gagal (lanjut tanpa blockchain):", bcErr.message);
        }

        await dbService.saveAccessLog({
            docHash,
            accessorAddress: fromAddress,
            action:          "grant_access",
            txHash:          blockchainResult.txHash,
            blockNumber:     blockchainResult.blockNumber,
            metadata:        { institution, duration, canShare }
        });

        res.json({
            success: true,
            data: {
                docHash,
                institution,
                duration,
                canShare,
                fromAddress,
                ...blockchainResult
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * POST /api/v1/files/:docHash/revoke-access
 */
async function revokeAccess(req, res) {
    try {
        const { docHash } = req.params;
        const { institution, fromAddress } = req.body;

        const result = await blockchainService.revokeAccess({ docHash, institution, fromAddress });

        await dbService.saveAccessLog({
            docHash,
            accessorAddress: fromAddress,
            action:          "revoke_access",
            txHash:          result.txHash,
            blockNumber:     result.blockNumber,
            metadata:        { institution }
        });

        res.json({
            success: true,
            data:    result,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

module.exports = {
    uploadFile,
    listFiles,
    getFile,
    downloadFile,
    grantAccess,
    revokeAccess
};
