// institutions.controller.js — Controller untuk manajemen instansi/organisasi
const crypto  = require("crypto");
const dbService = require("../services/database.service");

/**
 * POST /api/v1/institutions
 * Daftarkan instansi baru. Jika public_key tidak dikirim, otomatis di-generate.
 */
async function registerInstitution(req, res) {
    try {
        const { name, ethAddress, role = "both", publicKey } = req.body;

        if (!name || !ethAddress) {
            return res.status(400).json({
                success: false,
                error:   "name dan ethAddress wajib diisi",
                timestamp: new Date().toISOString()
            });
        }

        // Validasi format Ethereum address
        if (!/^0x[0-9a-fA-F]{40}$/.test(ethAddress)) {
            return res.status(400).json({
                success: false,
                error:   "Format ethAddress tidak valid (harus 0x + 40 hex chars)",
                timestamp: new Date().toISOString()
            });
        }

        // Cek apakah sudah terdaftar
        const existing = await dbService.getInstitution(ethAddress);
        if (existing) {
            return res.status(409).json({
                success: false,
                error:   `Instansi dengan address ${ethAddress} sudah terdaftar`,
                data:    existing,
                timestamp: new Date().toISOString()
            });
        }

        // Generate RSA key pair jika public_key tidak disediakan
        let finalPublicKey = publicKey;
        let generatedPrivateKey = null;

        if (!finalPublicKey) {
            const { privateKey, publicKey: pubKey } = crypto.generateKeyPairSync("rsa", {
                modulusLength: 2048,
                publicKeyEncoding:  { type: "spki",  format: "pem" },
                privateKeyEncoding: { type: "pkcs8", format: "pem" }
            });
            finalPublicKey = pubKey;
            generatedPrivateKey = privateKey;
            console.log(`[INST] RSA key pair di-generate untuk ${name} (${ethAddress})`);
        }

        // Simpan ke database
        const id = await dbService.saveInstitution({
            name,
            ethAddress,
            publicKey:  finalPublicKey,
            role
        });

        const response = {
            success: true,
            data: {
                id,
                name,
                ethAddress,
                role,
                publicKey: finalPublicKey
            },
            timestamp: new Date().toISOString()
        };

        // Sertakan private key hanya jika baru di-generate (tampilkan sekali saja)
        if (generatedPrivateKey) {
            response.data.privateKey = generatedPrivateKey;
            response.warning = "Simpan privateKey ini! Tidak akan ditampilkan lagi.";
        }

        res.status(201).json(response);

    } catch (error) {
        console.error("[INST] Register error:", error.message);
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/institutions
 * List semua instansi aktif
 */
async function listInstitutions(req, res) {
    try {
        const institutions = await dbService.getAllInstitutions();
        res.json({
            success: true,
            data:    institutions,
            total:   institutions.length,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/institutions/:address
 * Detail instansi berdasarkan Ethereum address
 */
async function getInstitution(req, res) {
    try {
        const { address } = req.params;
        const institution = await dbService.getInstitution(address);

        if (!institution) {
            return res.status(404).json({
                success: false,
                error:   `Instansi dengan address ${address} tidak ditemukan`,
                timestamp: new Date().toISOString()
            });
        }

        // Hapus public_key dari response untuk keamanan (opsional)
        res.json({
            success: true,
            data:    institution,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * PUT /api/v1/institutions/:address
 * Update nama atau role instansi
 */
async function updateInstitution(req, res) {
    try {
        const { address } = req.params;
        const { name, role } = req.body;

        const existing = await dbService.getInstitution(address);
        if (!existing) {
            return res.status(404).json({ success: false, error: "Instansi tidak ditemukan" });
        }

        await dbService.query(
            "UPDATE institutions SET name = COALESCE(?, name), role = COALESCE(?, role) WHERE eth_address = ?",
            [name || null, role || null, address]
        );

        res.json({
            success: true,
            data:    { address, name: name || existing.name, role: role || existing.role },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

module.exports = { registerInstitution, listInstitutions, getInstitution, updateInstitution };
