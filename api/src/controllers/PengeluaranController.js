import { PengeluaranModel } from "../models/PengeluaranModel.js";
import { PenawaranModel } from "../models/PenawaranModel.js";

async function checkPengeluaranAccess(req, res, idPenawaran) {
  if (!/^[1-9][0-9]*$/.test(String(idPenawaran))) {
    res.status(400).json({ success: false, message: "ID penawaran tidak valid" });
    return false;
  }

  const penawaran = await PenawaranModel.getPenawaranById(idPenawaran);
  if (!penawaran) {
    res.status(404).json({ success: false, message: "Penawaran tidak ditemukan" });
    return false;
  }
  if (req.user.role_user === "sales" && String(penawaran.id_user) !== String(req.user.id_user)) {
    res.status(403).json({ success: false, message: "Akses ke penawaran ditolak" });
    return false;
  }
  return true;
}

export class PengeluaranController {
  // Ambil semua pengeluaran
  static async getAllPengeluaran(req, res) {
    try {
      const { id_user: userId, role_user: userRole } = req.user;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "User ID tidak ditemukan dalam header",
        });
      }

      let pengeluaran;

      // Admin dan superAdmin bisa melihat semua data
      if (userRole === "admin" || userRole === "superAdmin") {
        pengeluaran = await PengeluaranModel.getAllPengeluaran();
      } else {
        // Sales hanya bisa melihat data mereka sendiri
        pengeluaran = await PengeluaranModel.getPengeluaranByUserId(userId);
      }

      // Format total ke Rupiah untuk response
      const formattedPengeluaran = pengeluaran.map((item) => ({
        ...item,
        totalFormatted: PengeluaranModel.formatRupiah(item.total),
      }));

      console.log(
        "Retrieved pengeluaran:",
        formattedPengeluaran.length,
        "items"
      );

      res.status(200).json({
        success: true,
        message: "Data pengeluaran berhasil diambil",
        data: formattedPengeluaran,
      });
    } catch (error) {
      console.error("Error in getAllPengeluaran:", error);
      res.status(500).json({
        success: false,
        message: "Gagal mengambil data pengeluaran",
        error: error.message,
      });
    }
  }

  // Buat pengeluaran baru
  static async createPengeluaran(req, res) {
    try {
      const body = req.body ?? {};
      const idPenawaran = req.params.idPenawaran ?? body.id_penawaran;
      const pengeluaran = { ...body, id_penawaran: idPenawaran };

      // Validasi field yang wajib diisi untuk pengeluaran
      const requiredFields = ["id_penawaran", "item", "jumlah"];
      const missingFields = requiredFields.filter((field) => !pengeluaran[field]);

      // Also check if hasrat/harga_satuan is provided
      if (!pengeluaran.hasrat && !pengeluaran.harga_satuan) {
        missingFields.push("hasrat/harga_satuan");
      }

      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Field berikut wajib diisi: ${missingFields.join(", ")}`,
        });
      }

      if (!(await checkPengeluaranAccess(req, res, idPenawaran))) return;
      const newPengeluaran = await PengeluaranModel.createPengeluaran(pengeluaran);

      // Format response dengan total dalam Rupiah
      const responseData = {
        ...newPengeluaran,
        totalFormatted: PengeluaranModel.formatRupiah(
          newPengeluaran.total_harga
        ),
      };

      res.status(201).json({
        success: true,
        message: "Pengeluaran berhasil dibuat",
        data: responseData,
      });
    } catch (error) {
      console.error("Error in createPengeluaran:", error);
      res.status(500).json({
        success: false,
        message: "Gagal membuat data pengeluaran",
        error: error.message,
      });
    }
  }
  // Ambil pengeluaran berdasarkan ID penawaran
  static async getPengeluaranByPenawaranId(req, res) {
    try {
      const { idPenawaran } = req.params;

      console.log("📋 getPengeluaranByPenawaranId called with:", {
        idPenawaran,
        user: req.user,
      });

      // Cek apakah penawaran ada dan user memiliki izin
      const existingPenawaran = await PenawaranModel.getPenawaranById(
        idPenawaran
      );

      console.log("📋 Found penawaran:", existingPenawaran);

      if (!existingPenawaran) {
        console.log("❌ Penawaran not found for ID:", idPenawaran);
        return res.status(404).json({
          success: false,
          message: "Penawaran tidak ditemukan",
        });
      }

      // Sales hanya bisa mengakses penawaran mereka sendiri
      if (
        req.user.role_user === "sales" &&
        existingPenawaran.id_user !== req.user.id_user
      ) {
        console.log("❌ Access denied for sales user:", {
          userRole: req.user.role_user,
          userId: req.user.id_user,
          penawaranUserId: existingPenawaran.id_user,
        });
        return res.status(403).json({
          success: false,
          message:
            "Akses ditolak. Anda hanya dapat mengakses penawaran milik Anda sendiri.",
        });
      }

      console.log("✅ Access granted, fetching pengeluaran data...");
      const pengeluaran = await PengeluaranModel.getPengeluaranByPenawaranId(
        idPenawaran
      );

      console.log("📋 Retrieved pengeluaran data:", pengeluaran);

      res.status(200).json({
        success: true,
        message: "Data pengeluaran berhasil diambil",
        data: pengeluaran,
      });
    } catch (error) {
      console.error("❌ Error in getPengeluaranByPenawaranId:", error);
      res.status(500).json({
        success: false,
        message: "Gagal mengambil data pengeluaran",
        error: error.message,
      });
    }
  }

  // Tambahkan beberapa pengeluaran ke penawaran
  static async addMultiplePengeluaranToPenawaran(req, res) {
    try {
      const { idPenawaran } = req.params;
      const { pengeluaranList } = req.body;

      if (!Array.isArray(pengeluaranList) || pengeluaranList.length === 0) {
        return res.status(400).json({
          success: false,
          message: "pengeluaranList harus berupa array yang tidak kosong",
        });
      }

      if (!(await checkPengeluaranAccess(req, res, idPenawaran))) return;

      // Validasi field yang wajib diisi untuk setiap pengeluaran
      for (const pengeluaran of pengeluaranList) {
        if (
          !pengeluaran.item ||
          !pengeluaran.harga_satuan ||
          !pengeluaran.jumlah
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Setiap pengeluaran harus memiliki item, harga satuan, dan jumlah",
          });
        }
      }

      // Tambahkan id_penawaran ke setiap pengeluaran
      const pengeluaranWithPenawaranId = pengeluaranList.map((pengeluaran) => ({
        ...pengeluaran,
        id_penawaran: idPenawaran,
      }));

      const newPengeluaran = await PengeluaranModel.createMultiplePengeluaran(
        pengeluaranWithPenawaranId
      );

      res.status(201).json({
        success: true,
        message: "Beberapa pengeluaran berhasil ditambahkan ke penawaran",
        data: newPengeluaran,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Gagal menambahkan beberapa pengeluaran ke penawaran",
        error: error.message,
      });
    }
  }

  static async getTotalPengeluaran(req, res) {
    try {
      const { idPenawaran } = req.params;

      // Cek apakah penawaran ada dan user memiliki izin
      const existingPenawaran = await PenawaranModel.getPenawaranById(
        idPenawaran
      );
      if (!existingPenawaran) {
        return res.status(404).json({
          success: false,
          message: "Penawaran tidak ditemukan",
        });
      }

      // Sales hanya bisa mengakses penawaran mereka sendiri
      if (
        req.user.role_user === "sales" &&
        existingPenawaran.id_user !== req.user.id_user
      ) {
        return res.status(403).json({
          success: false,
          message:
            "Akses ditolak. Anda hanya dapat mengakses penawaran milik Anda sendiri.",
        });
      }

      const total = await PengeluaranModel.getTotalPengeluaranByPenawaranId(
        idPenawaran
      );

      res.status(200).json({
        success: true,
        message: "Total pengeluaran berhasil dihitung",
        data: { total_pengeluaran: total },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Gagal menghitung total pengeluaran",
        error: error.message,
      });
    }
  }

  // Update pengeluaran
  static async updatePengeluaran(req, res) {
    try {
      const { id } = req.params;
      const { id_user: userId } = req.user;

      console.log("Updating pengeluaran:", id, "Data:", req.body);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "User ID tidak ditemukan dalam header",
        });
      }

      // Cek apakah pengeluaran ada
      const existingPengeluaran = await PengeluaranModel.getPengeluaranById(id);
      if (!existingPengeluaran) {
        return res.status(404).json({
          success: false,
          message: "Pengeluaran tidak ditemukan",
        });
      }

      if (!(await checkPengeluaranAccess(req, res, existingPengeluaran.id_penawaran))) return;

      // Validasi field yang wajib diisi
      const requiredFields = ["item", "hasrat", "jumlah"];
      const missingFields = requiredFields.filter((field) => !req.body[field]);

      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Field berikut wajib diisi: ${missingFields.join(", ")}`,
        });
      }

      const updatedPengeluaran = await PengeluaranModel.updatePengeluaran(
        id,
        req.body
      );

      // Format response dengan total dalam Rupiah
      const responseData = {
        ...updatedPengeluaran,
        totalFormatted: PengeluaranModel.formatRupiah(
          updatedPengeluaran.total_harga
        ),
      };

      res.status(200).json({
        success: true,
        message: "Pengeluaran berhasil diperbarui",
        data: responseData,
      });
    } catch (error) {
      console.error("Error in updatePengeluaran:", error);
      res.status(500).json({
        success: false,
        message: "Gagal memperbarui data pengeluaran",
        error: error.message,
      });
    }
  }

  // Delete pengeluaran
  static async deletePengeluaran(req, res) {
    try {
      const { id } = req.params;
      const { id_user: userId } = req.user;

      console.log("Deleting pengeluaran:", id);

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "User ID tidak ditemukan dalam header",
        });
      }

      // Cek apakah pengeluaran ada
      const existingPengeluaran = await PengeluaranModel.getPengeluaranById(id);
      if (!existingPengeluaran) {
        return res.status(404).json({
          success: false,
          message: "Pengeluaran tidak ditemukan",
        });
      }

      if (!(await checkPengeluaranAccess(req, res, existingPengeluaran.id_penawaran))) return;

      await PengeluaranModel.deletePengeluaran(id);

      res.status(200).json({
        success: true,
        message: "Pengeluaran berhasil dihapus",
        data: existingPengeluaran,
      });
    } catch (error) {
      console.error("Error in deletePengeluaran:", error);
      res.status(500).json({
        success: false,
        message: "Gagal menghapus data pengeluaran",
        error: error.message,
      });
    }
  }
}
