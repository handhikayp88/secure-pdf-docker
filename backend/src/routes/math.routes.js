// Routes untuk kalkulasi crypto math — /api/v1/math

const express   = require("express");
const multer    = require("multer");
const router    = express.Router();
const auditCtrl = require("../controllers/audit.controller");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// POST   /api/v1/math/calculate — Hitung langkah kriptografi untuk Dashboard C
router.post("/calculate", upload.single("file"), auditCtrl.calculateMathSteps);

module.exports = router;
