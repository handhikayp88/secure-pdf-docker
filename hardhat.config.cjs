require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  // Solidity compiler — sesuai dengan DocumentRegistry.sol (^0.8.19)
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },

  networks: {
    // Ganache (Docker) — target utama deployment
    ganache: {
      url: process.env.GANACHE_URL || "http://127.0.0.1:7545",
      chainId: 1337,
      // Akun deterministik dari mnemonic Ganache
      accounts: {
        mnemonic: "test test test test test test test test test test test junk",
        count: 10
      }
    },

    // Hardhat Network lokal (untuk testing cepat tanpa Docker)
    hardhat: {
      chainId: 31337
    },

    // Port lama (PoC sebelumnya) — dipertahankan sebagai referensi
    localhost_legacy: {
      url: "http://127.0.0.1:9988"
    }
  },

  // Lokasi artifact hasil kompilasi
  paths: {
    sources:   "./contracts",
    tests:     "./test",
    cache:     "./cache",
    artifacts: "./artifacts"
  }
};
