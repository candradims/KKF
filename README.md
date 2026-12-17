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
- `PORT` diisi `3000` agar sesuai dengan alamat API yang digunakan frontend lokal. Docker Compose menetapkan port internal API ke `3000`.

### 2. Menjalankan dengan Docker Compose

Dengan Docker Desktop atau Docker Engine dan plugin Compose aktif, jalankan perintah berikut dari folder utama repositori.

```bash
docker compose up --build -d
```

Buka `http://localhost:8081` untuk menggunakan aplikasi dan `http://localhost:8081/api/health` untuk memeriksa status API. Atur variabel `KKF_HTTP_PORT` sebelum menjalankan Compose jika perlu memakai port host lain.

Nginx menyajikan frontend dan meneruskan permintaan `/api/` ke container Express. Backend memakai proyek Supabase yang dikonfigurasi di `api/.env`.

```bash
docker compose logs -f
docker compose down
```

### 3. Menjalankan Backend Secara Lokal

```bash
cd api
npm install
npm run dev
```

### 4. Menjalankan Frontend Secara Lokal

```bash
cd app
npm install
npm run dev
```
