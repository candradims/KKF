import express from "express";
import { PenawaranController } from "../controllers/PenawaranController.js";
import {
  authenticate,
  adminOnly,
  aktivasiOnly,
  adminOrSales,
  penawaranEditors,
  superAdminOnly,
} from "../middleware/auth.js";

const router = express.Router();

// Semua rute memerlukan autentikasi
router.use(authenticate);

// Rute yang dapat diakses oleh admin dan sales
router.get("/", adminOrSales, PenawaranController.getAllPenawaran);
router.get(
  "/dashboard/stats",
  adminOnly,
  PenawaranController.getDashboardStats
);
router.get("/:id", adminOrSales, PenawaranController.getPenawaranById);
router.get(
  "/status/:status",
  adminOrSales,
  PenawaranController.getPenawaranByStatus
);

// Rute untuk membuat penawaran — dapat diakses oleh sales (membuat untuk diri sendiri) dan admin (membuat untuk siapa saja)
router.post("/", penawaranEditors, PenawaranController.createPenawaran);
router.put("/:id", penawaranEditors, PenawaranController.updatePenawaran);
router.delete("/:id", penawaranEditors, PenawaranController.deletePenawaran);
router.get("/:id/hasil", adminOrSales, PenawaranController.getHasilPenawaran);
router.post(
  "/:id/calculate",
  penawaranEditors,
  PenawaranController.calculateResult
);

// Rute yang hanya dapat diakses oleh admin
// Hanya SuperAdmin sekarang yang dapat mengubah status penawaran
router.put("/:id/status", superAdminOnly, PenawaranController.updateStatus);
router.put("/:id/discount", adminOnly, PenawaranController.updateDiscount);

// Rute untuk aktivasi - update tarif_akses (Total RAB)
router.put(
  "/layanan/:id_penawaran_layanan/tarif-akses",
  aktivasiOnly,
  PenawaranController.updateTarifAksesByAktivasi
);

export default router;
