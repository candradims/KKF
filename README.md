## 📥 Clone Repo
Clone repositori ini ke komputer lokal Anda:

```bash
git clone https://github.com/candradims/KKF.git
cd kkf
```

## 🚀 Cara Menjalankan Aplikasi
### 1. Menyiapkan Database

Jika `api/.env` belum ada, salin [template env](api/.env.example) dari folder utama repositori.

```powershell
Copy-Item api/.env.example api/.env
```

Buka `api/.env` dan ganti nilai contoh dengan konfigurasi proyek Supabase KKF.

- `SUPABASE_URL` diisi dengan **Project URL** dari menu **Connect**.
- `SUPABASE_ANON_KEY` diisi dengan key **anon** atau **Publishable key** dari **Settings → API Keys** di proyek yang sama.
- `PORT` diisi `3000` agar sesuai dengan alamat API yang digunakan frontend lokal.

### 2. Menjalankan Backend

```bash
cd api
npm install
npm run dev
```

### 3. Menjalankan Frontend

```bash
cd apps
npm install
npm run dev
```
