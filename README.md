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
- Untuk pengembangan lokal dengan konfigurasi Supabase lama, `SUPABASE_ANON_KEY` dapat diisi dengan key **anon** atau **Publishable key** dari **Settings → API Keys**.
- Untuk deployment dengan akses jaringan, gunakan **Secret key** Supabase (`sb_secret_...`) melalui `SUPABASE_SECRET_KEY` di backend. Atur `KKF_REQUIRE_SUPABASE_SECRET=true` saat menjalankan Compose.
- `JWT_SECRET` diisi dengan kunci acak khusus backend. Buat nilainya dengan `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` dan simpan di `api/.env`.
- Docker Compose menetapkan `PORT` internal backend ke `3000`.

### 2. Menjalankan dengan Docker Compose

Dengan Docker Desktop atau Docker Engine dan plugin Compose aktif, jalankan perintah berikut dari folder utama repositori.

```bash
docker compose up --build -d
```

Buka `http://localhost:8081` untuk menggunakan aplikasi dan `http://localhost:8081/api/health` untuk memeriksa status API. Atur variabel `KKF_HTTP_PORT` sebelum menjalankan Compose jika perlu memakai port host lain.

Nginx menyajikan frontend dan meneruskan permintaan `/api/` ke container Express. Backend memakai proyek Supabase yang dikonfigurasi di `api/.env`.

Masuk kembali setelah memperbarui aplikasi. JWT berlaku selama satu jam. Jika lupa kata sandi, hubungi administrator KKF untuk memverifikasi akun dan memperbarui kata sandi melalui halaman Data User.

Compose menerbitkan port web pada `127.0.0.1`. Untuk akses jaringan, arahkan reverse proxy HTTPS ke port lokal tersebut. Pembatas login berjalan dalam memori per instance backend. Deployment multi-instance memerlukan penyimpanan limit bersama atau kontrol setara pada gateway.

Akun baru dan penggantian kata sandi memerlukan 15 sampai 128 karakter. Isi kata sandi unik pada setiap baris impor. Hanya Super Admin yang bisa membuat, mengubah, atau menghapus akun Super Admin melalui halaman Data User.

### Migrasi Kata Sandi Lama

Jalankan versi backend yang mendukung hash sebelum memigrasikan akun di Supabase. Perintah pertama memeriksa jumlah akun dan perintah kedua mengganti kata sandi plaintext dengan hash. Pengguna tetap masuk dengan kata sandi yang sama.

```bash
docker compose exec -T api npm run passwords:migrate
docker compose exec -T api npm run passwords:migrate -- --apply
```

Jalankan pemeriksaan lagi setelah migrasi untuk memastikan jumlah kata sandi plaintext sudah nol.
