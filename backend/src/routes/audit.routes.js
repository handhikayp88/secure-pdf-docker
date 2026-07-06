// Routes untuk audit trail dan math calculation

const express   = require("express");
const multer    = require("multer");
const router    = express.Router();
const auditCtrl = require("../controllers/audit.controller");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// GET    /api/v1/audit/events           — Semua events historis blockchain
router.get("/events", auditCtrl.getAllEvents);

// GET    /api/v1/audit/events/:docHash  — Events untuk dokumen tertentu
router.get("/events/:docHash", auditCtrl.getEventsByDoc);

// GET    /api/v1/audit/transactions/:txHash — Detail transaksi
router.get("/transactions/:txHash", auditCtrl.getTransaction);

// GET    /api/v1/audit/statistics       — Statistik sistem
router.get("/statistics", auditCtrl.getStatistics);

module.exports = router;
