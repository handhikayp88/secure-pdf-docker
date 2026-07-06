// institutions.routes.js — CRUD untuk data instansi/organisasi

const express     = require("express");
const router      = express.Router();
const instCtrl    = require("../controllers/institutions.controller");

// POST   /api/v1/institutions           — Daftarkan instansi baru
router.post("/",            instCtrl.registerInstitution);

// GET    /api/v1/institutions           — List semua instansi aktif
router.get("/",             instCtrl.listInstitutions);

// GET    /api/v1/institutions/:address  — Detail instansi berdasarkan address
router.get("/:address",     instCtrl.getInstitution);

// PUT    /api/v1/institutions/:address  — Update data instansi
router.put("/:address",     instCtrl.updateInstitution);

module.exports = router;
