// ============================================================
// Blockchain Service — Interaksi dengan Smart Contract
// DocumentRegistry di Ganache (localhost:7545)
// Mendukung event listening via WebSocket untuk Dashboard B
// ============================================================

const { getWeb3, getContract } = require("../config/blockchain");

/**
 * Upload metadata dokumen ke smart contract
 * @param {object} params
 * @returns {{ txHash, gasUsed, blockNumber, timestamp }}
 */
async function uploadDocument({
    docHash,
    minioPath,
    authorizedOrgs = [],
    ttlSeconds,
    docType,
    fileSize,
    senderAddress
}) {
    const web3     = getWeb3();
    const contract = getContract();

    if (!contract) throw new Error("Kontrak belum diinisialisasi. Deploy terlebih dahulu.");

    console.log(`[BLOCKCHAIN] Step 6: Upload metadata ke smart contract...`);
    console.log(`[BLOCKCHAIN] Doc Hash: ${docHash}`);

    // Convert doc hash string ke bytes32
    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    // Estimasi gas
    const gasEstimate = await contract.methods
        .uploadDocument(docHashBytes32, minioPath, authorizedOrgs, ttlSeconds, docType, fileSize)
        .estimateGas({ from: senderAddress });

    console.log(`[BLOCKCHAIN] Gas estimate: ${gasEstimate}`);

    // Kirim transaksi
    const tx = await contract.methods
        .uploadDocument(docHashBytes32, minioPath, authorizedOrgs, ttlSeconds, docType, fileSize)
        .send({
            from: senderAddress,
            gas:  Math.floor(Number(gasEstimate) * 1.2) // 20% buffer
        });

    console.log(`[BLOCKCHAIN] TX Hash: ${tx.transactionHash}`);
    console.log(`[BLOCKCHAIN] Block: ${tx.blockNumber} | Gas Used: ${tx.gasUsed}`);

    return {
        txHash:      tx.transactionHash,
        blockNumber: tx.blockNumber,
        gasUsed:     tx.gasUsed.toString(),
        timestamp:   Math.floor(Date.now() / 1000)
    };
}

/**
 * Grant akses ke instansi lain
 */
async function grantAccess({ docHash, institution, duration, canShare, fromAddress }) {
    const web3     = getWeb3();
    const contract = getContract();

    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    const gasEstimate = await contract.methods
        .grantAccess(docHashBytes32, institution, duration, canShare)
        .estimateGas({ from: fromAddress });

    const tx = await contract.methods
        .grantAccess(docHashBytes32, institution, duration, canShare)
        .send({ from: fromAddress, gas: Math.floor(Number(gasEstimate) * 1.2) });

    return {
        txHash:      tx.transactionHash,
        blockNumber: tx.blockNumber,
        gasUsed:     tx.gasUsed.toString()
    };
}

/**
 * Revoke akses dari instansi
 */
async function revokeAccess({ docHash, institution, fromAddress }) {
    const web3     = getWeb3();
    const contract = getContract();

    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    const gasEstimate = await contract.methods
        .revokeAccess(docHashBytes32, institution)
        .estimateGas({ from: fromAddress });

    const tx = await contract.methods
        .revokeAccess(docHashBytes32, institution)
        .send({ from: fromAddress, gas: Math.floor(Number(gasEstimate) * 1.2) });

    return {
        txHash:      tx.transactionHash,
        blockNumber: tx.blockNumber,
        gasUsed:     tx.gasUsed.toString()
    };
}

/**
 * Verifikasi akses (eth_call, tidak butuh gas)
 */
async function verifyAccess({ docHash, callerAddress }) {
    const web3     = getWeb3();
    const contract = getContract();

    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    const result = await contract.methods
        .verifyAccess(docHashBytes32)
        .call({ from: callerAddress });

    return {
        hasAccess: result.hasAccess,
        reason:    result.reason,
        expiresAt: result.expiresAt
    };
}

/**
 * Log akses dokumen ke blockchain
 */
async function logAccess({ docHash, action, fromAddress }) {
    const web3     = getWeb3();
    const contract = getContract();

    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    const gasEstimate = await contract.methods
        .logAccess(docHashBytes32, action)
        .estimateGas({ from: fromAddress });

    const tx = await contract.methods
        .logAccess(docHashBytes32, action)
        .send({ from: fromAddress, gas: Math.floor(Number(gasEstimate) * 1.2) });

    return {
        txHash:      tx.transactionHash,
        blockNumber: tx.blockNumber,
        gasUsed:     tx.gasUsed.toString()
    };
}

/**
 * Ambil detail dokumen dari kontrak
 */
async function getDocument({ docHash }) {
    const web3     = getWeb3();
    const contract = getContract();

    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    const doc = await contract.methods.getDocument(docHashBytes32).call();
    return doc;
}

/**
 * Ambil audit log dari kontrak
 */
async function getAccessLogs({ docHash }) {
    const web3     = getWeb3();
    const contract = getContract();

    const docHashBytes32 = web3.utils.isHexStrict(docHash)
        ? docHash.padEnd(66, "0")
        : web3.utils.keccak256(docHash);

    const logs = await contract.methods.getAccessLogs(docHashBytes32).call();
    return logs;
}

/**
 * Ambil statistik dari kontrak
 */
async function getStatistics() {
    const contract = getContract();
    if (!contract) return { totalDocs: 0, activeDocs: 0, totalTx: 0 };

    const stats = await contract.methods.getStatistics().call();
    return {
        totalDocs:  Number(stats.totalDocs),
        activeDocs: Number(stats.activeDocs),
        totalTx:    Number(stats.totalTx)
    };
}

/**
 * Ambil detail transaksi dari blockchain
 */
async function getTransactionReceipt(txHash) {
    const web3 = getWeb3();
    const receipt = await web3.eth.getTransactionReceipt(txHash);
    const tx      = await web3.eth.getTransaction(txHash);
    const block   = await web3.eth.getBlock(receipt.blockNumber);

    return {
        txHash:    receipt.transactionHash,
        blockNumber: Number(receipt.blockNumber),
        gasUsed:   receipt.gasUsed.toString(),
        status:    receipt.status,
        from:      receipt.from,
        to:        receipt.to,
        gasPrice:  tx.gasPrice.toString(),
        timestamp: Number(block.timestamp),
        logs:      receipt.logs
    };
}

/**
 * Subscribe ke semua events kontrak untuk WebSocket Dashboard B
 * @param {function} onEvent - Callback saat ada event baru
 * @returns {object} subscription
 */
async function listenToEvents(onEvent) {
    const contract = getContract();
    if (!contract) {
        console.warn("[BLOCKCHAIN] Kontrak belum tersedia, event listener tidak diaktifkan.");
        return null;
    }

    console.log("[BLOCKCHAIN] Mengaktifkan event listener untuk smart contract...");

    // Listen semua events
    const eventNames = ["DocumentUploaded", "AccessGranted", "AccessRevoked", "DocumentAccessed"];

    eventNames.forEach(eventName => {
        contract.events[eventName]({ fromBlock: "latest" })
            .on("data", (event) => {
                console.log(`[BLOCKCHAIN] Event: ${eventName} | Block: ${event.blockNumber}`);
                onEvent({
                    type:        eventName,
                    blockNumber: Number(event.blockNumber),
                    txHash:      event.transactionHash,
                    returnValues: event.returnValues,
                    timestamp:   Math.floor(Date.now() / 1000)
                });
            })
            .on("error", (error) => {
                console.error(`[BLOCKCHAIN] Error event ${eventName}:`, error.message);
            });
    });

    console.log("[BLOCKCHAIN] Event listener aktif untuk:", eventNames.join(", "));
}

/**
 * Ambil semua events historis dari blockchain
 */
async function getAllEvents() {
    const contract = getContract();
    if (!contract) return [];

    try {
        const eventNames = ["DocumentUploaded", "AccessGranted", "AccessRevoked", "DocumentAccessed"];
        const allEvents  = [];

        for (const eventName of eventNames) {
            const events = await contract.getPastEvents(eventName, { fromBlock: 0, toBlock: "latest" });
            events.forEach(e => {
                allEvents.push({
                    type:        eventName,
                    blockNumber: Number(e.blockNumber),
                    txHash:      e.transactionHash,
                    returnValues: e.returnValues,
                    timestamp:   null // akan diambil saat dibutuhkan
                });
            });
        }

        // Sort berdasarkan block number (terbaru dulu)
        allEvents.sort((a, b) => b.blockNumber - a.blockNumber);
        return allEvents;
    } catch (error) {
        console.error("[BLOCKCHAIN] Gagal ambil events:", error.message);
        return [];
    }
}

module.exports = {
    uploadDocument,
    grantAccess,
    revokeAccess,
    verifyAccess,
    logAccess,
    getDocument,
    getAccessLogs,
    getStatistics,
    getTransactionReceipt,
    listenToEvents,
    getAllEvents
};
