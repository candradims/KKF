import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pathToFileURL } from "node:url";
import adminRoutes from "./src/routes/adminRoutes.js";
import layananRoutes from "./src/routes/layananRoutes.js";
import penawaranRoutes from "./src/routes/penawaranRoutes.js";
import authRoutes from "./src/routes/authRoutes.js";
import pengeluaranRoutes from "./src/routes/pengeluaranRoutes.js";
import aktivasiRoutes from "./src/routes/AktivasiRoutes.js";

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
if (process.env.TRUST_PROXY_HOPS === "1") app.set("trust proxy", 1);

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Server API KKF sedang berjalan!",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// Basic API routes
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "API dalam kondisi sehat",
    data: { status: "ok" },
  });
});

app.use("/api/admin", adminRoutes);
app.use("/api/layanan", layananRoutes);
app.use("/api/penawaran", penawaranRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/pengeluaran", pengeluaranRoutes);
app.use("/api/master-aktivasi", aktivasiRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Error:", err);
  res.status(500).json({
    success: false,
    message: "Kesalahan server internal",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Rute tidak ditemukan",
    path: req.originalUrl,
  });
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(PORT, () => {
    console.log(`KKF API berjalan di port ${PORT}`);
  });
}

export default app;
