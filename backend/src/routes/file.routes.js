// Routes untuk file management — /api/v1/files

const express  = require("express");
const multer   = require("multer");
const router   = express.Router();
const fileCtrl = require("../controllers/file.controller");

// Konfigurasi multer — simpan di memory (tidak ke disk)
const upload = multer({
    storage: multer.memoryStorage(),
    limits:  { fileSize: 100 * 1024 * 1024 }, // Max 100 MB
    fileFilter: (req, file, cb) => {
        // Semua tipe file diizinkan
        cb(null, true);
    }
});

// POST   /api/v1/files/upload        — Upload & enkripsi file
router.post("/upload", upload.single("file"), fileCtrl.uploadFile);

// GET    /api/v1/files/list          — List dokumen dengan filter
router.get("/list", fileCtrl.listFiles);

// GET    /api/v1/files/:docHash      — Detail dokumen
router.get("/:docHash", fileCtrl.getFile);

// GET    /api/v1/files/:docHash/download  — Download & dekripsi file
router.get("/:docHash/download", fileCtrl.downloadFile);

// POST   /api/v1/files/:docHash/grant-access  — Grant akses ke instansi
router.post("/:docHash/grant-access", fileCtrl.grantAccess);

// POST   /api/v1/files/:docHash/revoke-access — Revoke akses dari instansi
router.post("/:docHash/revoke-access", fileCtrl.revokeAccess);

module.exports = router;
