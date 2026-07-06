// app.js — Konfigurasi Express + WebSocket Server
// Menyatukan semua route, middleware, dan WebSocket untuk real-time events

require("dotenv").config();

const express = require("express");
const cors    = require("cors");
const helmet  = require("helmet");
const morgan  = require("morgan");
const http    = require("http");
const WebSocket = require("ws");

const fileRoutes  = require("./routes/file.routes");
const auditRoutes = require("./routes/audit.routes");
const mathRoutes  = require("./routes/math.routes");
const errorMiddleware  = require("./middleware/error.middleware");
const loggerMiddleware = require("./middleware/logger.middleware");

const { initBlockchain }  = require("./config/blockchain");
const { testConnection: testDB }    = require("./config/database");
const { testConnection: testMinio } = require("./config/minio");
const keysConfig     = require("./config/keys");
const blockchainService = require("./services/blockchain.service");

const app    = express();
const server = http.createServer(app);

// ============================================================
// WebSocket Server — untuk Dashboard B & C real-time
// ============================================================
const wss = new WebSocket.Server({ server, path: "/ws" });
const wsClients = new Set();

wss.on("connection", (ws, req) => {
    wsClients.add(ws);
    console.log(`[WS] Client terhubung. Total: ${wsClients.size}`);

    // Kirim pesan selamat datang
    ws.send(JSON.stringify({
        type:    "connection_status",
        status:  "connected",
        message: "WebSocket terhubung ke Secure Exchange Backend",
        timestamp: new Date().toISOString()
    }));

    // Heartbeat setiap 30 detik
    const heartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "heartbeat", timestamp: new Date().toISOString() }));
        }
    }, 30000);

    ws.on("close", () => {
        wsClients.delete(ws);
        clearInterval(heartbeat);
        console.log(`[WS] Client disconnect. Total: ${wsClients.size}`);
    });

    ws.on("error", (error) => {
        console.error("[WS] Error:", error.message);
        wsClients.delete(ws);
        clearInterval(heartbeat);
    });
});

/**
 * Broadcast pesan ke semua WebSocket client
 */
function broadcastToClients(message) {
    const data = JSON.stringify(message);
    wsClients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(data);
        }
    });
}

// Export broadcast untuk digunakan di service lain
app.locals.broadcast = broadcastToClients;

// ============================================================
// MIDDLEWARE GLOBAL
// ============================================================

// Security headers
app.use(helmet());

// CORS — izinkan 3 dashboard frontend
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:8080,http://localhost:8081,http://localhost:8082").split(",");
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error(`CORS: Origin ${origin} tidak diizinkan`));
        }
    },
    credentials: true
}));

// Body parser
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Request logger custom
app.use(loggerMiddleware);

// Morgan HTTP logger
app.use(morgan("dev"));

// ============================================================
// ROUTES
// ============================================================

// Health check
app.get("/health", (req, res) => {
    res.json({
        status:    "healthy",
        instance:  process.env.INSTANCE || "A",
        port:      process.env.PORT || 3000,
        uptime:    process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// API Routes
app.use("/api/v1/files",  fileRoutes);
app.use("/api/v1/audit",  auditRoutes);
app.use("/api/v1/math",   mathRoutes);

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        success:   false,
        error:     `Endpoint tidak ditemukan: ${req.method} ${req.path}`,
        timestamp: new Date().toISOString()
    });
});

// Global error handler (harus di akhir)
app.use(errorMiddleware);

// ============================================================
// INISIALISASI SERVICES
// ============================================================
async function initializeServices() {
    const INSTANCE = process.env.INSTANCE || "A";
    console.log(`\n[INIT] Inisialisasi Secure Exchange Backend (Instance ${INSTANCE})...`);

    // Inisialisasi RSA keys
    keysConfig.loadOrGenerateKeyPair(INSTANCE);
    // Pastikan ada key pair untuk instance lainnya juga (untuk demo)
    try { keysConfig.loadOrGenerateKeyPair(INSTANCE === "A" ? "B" : "A"); } catch (e) {}

    // Test koneksi database
    await testDB();

    // Test koneksi MinIO
    await testMinio();

    // Inisialisasi Blockchain
    try {
        await initBlockchain();

        // Aktifkan event listener blockchain → broadcast ke WebSocket
        await blockchainService.listenToEvents((event) => {
            console.log(`[BLOCKCHAIN] Event baru: ${event.type} | Block: ${event.blockNumber}`);
            broadcastToClients({
                type:    "new_event",
                payload: event,
                timestamp: new Date().toISOString()
            });
        });
    } catch (error) {
        console.warn("[INIT] Blockchain tidak tersedia. Sistem berjalan tanpa blockchain.");
    }

    console.log("[INIT] Semua service berhasil diinisialisasi!\n");
}

module.exports = { app, server, initializeServices, broadcastToClients };
