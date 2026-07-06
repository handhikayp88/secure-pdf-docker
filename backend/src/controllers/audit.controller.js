// Audit Controller — Endpoint untuk audit trail blockchain dan statistik

const blockchainService = require("../services/blockchain.service");
const dbService         = require("../services/database.service");
const cryptoService     = require("../services/crypto.service");

/**
 * GET /api/v1/audit/events
 * Ambil semua events historis dari blockchain
 */
async function getAllEvents(req, res) {
    try {
        const events = await blockchainService.getAllEvents();
        res.json({
            success: true,
            data:    events,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/audit/events/:docHash
 * Ambil events untuk dokumen tertentu
 */
async function getEventsByDoc(req, res) {
    try {
        const { docHash } = req.params;

        const [blockchainLogs, dbLogs] = await Promise.all([
            blockchainService.getAccessLogs({ docHash }).catch(() => []),
            dbService.getAccessLogs(docHash)
        ]);

        res.json({
            success: true,
            data: {
                blockchainLogs,
                databaseLogs: dbLogs
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/audit/transactions/:txHash
 * Ambil detail transaksi blockchain
 */
async function getTransaction(req, res) {
    try {
        const { txHash } = req.params;
        const receipt = await blockchainService.getTransactionReceipt(txHash);
        res.json({
            success: true,
            data:    receipt,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * GET /api/v1/audit/statistics
 * Statistik keseluruhan sistem
 */
async function getStatistics(req, res) {
    try {
        const [blockchainStats, dbDocCount] = await Promise.all([
            blockchainService.getStatistics().catch(() => ({ totalDocs: 0, activeDocs: 0, totalTx: 0 })),
            dbService.countDocuments()
        ]);

        res.json({
            success: true,
            data: {
                blockchain: blockchainStats,
                database:   { totalDocuments: dbDocCount },
                timestamp:  new Date().toISOString()
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

/**
 * POST /api/v1/math/calculate
 * Hitung langkah kriptografi step-by-step untuk Dashboard C
 */
async function calculateMathSteps(req, res) {
    try {
        const { operation = "encrypt" } = req.body;

        if (!req.file && !req.body.sampleSize) {
            return res.status(400).json({
                success: false,
                error:   "File atau sampleSize diperlukan",
                timestamp: new Date().toISOString()
            });
        }

        // Gunakan file dari upload atau generate sample data
        const fileBuffer = req.file
            ? req.file.buffer
            : Buffer.from("A".repeat(parseInt(req.body.sampleSize) || 1024));

        // Load key pairs untuk demo
        const { privateKey: senderPrivateKey } = require("../config/keys").loadOrGenerateKeyPair("A");
        const recipientPublicKey = require("../config/keys").getPublicKey("B");

        const result = cryptoService.calculateMathSteps(fileBuffer, recipientPublicKey, senderPrivateKey);

        res.json({
            success: true,
            data:    {
                steps:         result.steps,
                totalDuration: result.totalDuration,
                operation
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message, timestamp: new Date().toISOString() });
    }
}

module.exports = {
    getAllEvents,
    getEventsByDoc,
    getTransaction,
    getStatistics,
    calculateMathSteps
};
