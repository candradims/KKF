import express from "express";
import { LayananController } from "../controllers/LayananController.js";
import { authenticate, adminOnly, adminOrSales } from "../middleware/auth.js";

const router = express.Router();
router.use(authenticate);

// Pertahankan URL yang dipakai frontend lama dengan aturan akses yang sama.
router.get("/public", adminOrSales, LayananController.getAllLayanan);
router.post("/public", adminOnly, LayananController.createLayanan);
router.put("/public/:id", adminOnly, LayananController.updateLayanan);
router.delete("/public/:id", adminOnly, LayananController.deleteLayanan);
router.post("/public/import", adminOnly, LayananController.importLayanan);

// Rute yang dapat diakses oleh admin dan sales
router.get("/", adminOrSales, LayananController.getAllLayanan);
router.get("/:id", adminOrSales, LayananController.getLayananById);
router.get(
  "/wilayah/:wilayah",
  adminOrSales,
  LayananController.getLayananByWilayah
);

// Rute yang hanya dapat diakses oleh admin
router.post("/", adminOnly, LayananController.createLayanan);
router.put("/:id", adminOnly, LayananController.updateLayanan);
router.delete("/:id", adminOnly, LayananController.deleteLayanan);
router.post("/import", adminOnly, LayananController.importLayanan);

export default router;
