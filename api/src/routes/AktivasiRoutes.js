import express from "express";
import { AktivasiController } from "../controllers/AktivasiController.js";
import {
  authenticate,
  aktivasiOnly,
} from "../middleware/auth.js";

const router = express.Router();
router.use(authenticate);

router.get("/", AktivasiController.getAllAktivasi);
router.get("/:id", AktivasiController.getAktivasiById);
// Debug (dev only)
router.get("/debug/raw", aktivasiOnly, AktivasiController.getRawAktivasi);

router.use(aktivasiOnly);
router.post("/", AktivasiController.createAktivasi);
router.put("/:id", AktivasiController.updateAktivasi);
router.delete("/:id", AktivasiController.deleteAktivasi);
router.post("/import", AktivasiController.importAktivasi);

export default router;
