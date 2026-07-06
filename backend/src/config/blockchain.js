// Konfigurasi koneksi Web3 ke Ganache dan load ABI smart contract
// Menginisialisasi instance kontrak DocumentRegistry

const { Web3 } = require("web3");
const fs   = require("fs");
const path = require("path");

let web3Instance = null;
let contractInstance = null;
let contractABI = null;

/**
 * Inisialisasi koneksi ke Ganache dan load kontrak
 * @returns {Promise<{web3, contract}>}
 */
async function initBlockchain() {
    try {
        // Buat koneksi Web3 ke Ganache
        const ganacheUrl = process.env.GANACHE_URL || "http://localhost:7545";
        web3Instance = new Web3(ganacheUrl);

        // Test koneksi
        const isConnected = await web3Instance.eth.net.isListening();
        if (!isConnected) throw new Error("Tidak bisa terhubung ke Ganache");

        const networkId = await web3Instance.eth.net.getId();
        const blockNumber = await web3Instance.eth.getBlockNumber();
        console.log(`[BLOCKCHAIN] Terhubung ke Ganache | Network ID: ${networkId} | Block: ${blockNumber}`);

        // Load ABI dari file hasil compile Hardhat
        const abiPath = path.join(__dirname, "DocumentRegistry.abi.json");
        if (!fs.existsSync(abiPath)) {
            console.warn("[BLOCKCHAIN] ABI tidak ditemukan. Jalankan deploy.js terlebih dahulu.");
            return { web3: web3Instance, contract: null };
        }

        const abiData = JSON.parse(fs.readFileSync(abiPath, "utf8"));
        contractABI = abiData.abi;

        // Load contract address
        const contractAddress = process.env.CONTRACT_ADDRESS;
        if (!contractAddress) {
            console.warn("[BLOCKCHAIN] CONTRACT_ADDRESS belum diset di .env. Jalankan deploy.js.");
            return { web3: web3Instance, contract: null };
        }

        // Buat instance kontrak
        contractInstance = new web3Instance.eth.Contract(contractABI, contractAddress);
        console.log(`[BLOCKCHAIN] Kontrak DocumentRegistry loaded: ${contractAddress}`);

        return { web3: web3Instance, contract: contractInstance };

    } catch (error) {
        console.error("[BLOCKCHAIN] Gagal inisialisasi blockchain:", error.message);
        throw error;
    }
}

/**
 * Ambil instance Web3 yang sudah diinisialisasi
 */
function getWeb3() {
    if (!web3Instance) throw new Error("Web3 belum diinisialisasi. Panggil initBlockchain() dulu.");
    return web3Instance;
}

/**
 * Ambil instance kontrak yang sudah diinisialisasi
 */
function getContract() {
    if (!contractInstance) throw new Error("Kontrak belum diinisialisasi.");
    return contractInstance;
}

module.exports = { initBlockchain, getWeb3, getContract };
