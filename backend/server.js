// server.js — Entry point backend
// Menjalankan 1 atau 2 instance backend (port 3000 & 3001)

require("dotenv").config();

const { server, initializeServices } = require("./src/app");

const PORT     = process.env.PORT     || 3000;
const INSTANCE = process.env.INSTANCE || "A";

async function startServer() {
    try {
        // Inisialisasi semua services (DB, MinIO, Blockchain)
        await initializeServices();

        // Start HTTP server
        server.listen(PORT, () => {
            console.log("=".repeat(60));
            console.log(`  SECURE EXCHANGE BACKEND — Instance ${INSTANCE}`);
            console.log("=".repeat(60));
            console.log(`  HTTP API : http://localhost:${PORT}/api/v1`);
            console.log(`  WebSocket: ws://localhost:${PORT}/ws`);
            console.log(`  Health   : http://localhost:${PORT}/health`);
            console.log("=".repeat(60));
            console.log(`  Tekan Ctrl+C untuk menghentikan server\n`);
        });

    } catch (error) {
        console.error("[SERVER] Gagal start server:", error.message);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on("SIGINT",  () => { console.log("\n[SERVER] Shutting down..."); process.exit(0); });
process.on("SIGTERM", () => { console.log("\n[SERVER] Shutting down..."); process.exit(0); });

startServer();
