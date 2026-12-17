# Security Audit Website KKF

**Tahap 1 · 17 Desember 2026 · Baseline `31dc193`**

## Ringkasan

Kode saat ini sudah menyimpan kata sandi baru dengan **scrypt dan salt acak** serta menerbitkan **JWT bertanda tangan** yang berlaku satu jam. Uji login berhasil untuk Admin, Super Admin, Sales, dan Aktivasi menggunakan akun simulasi. Enam endpoint yang diuji mengembalikan `401` tanpa sesi. Sales dan Aktivasi mendapat `403` pada daftar pengguna.

Risiko terbesar ada pada **otorisasi objek penawaran dan pengeluaran**, **integritas status persetujuan**, **kredensial bawaan pada impor akun**, dan **izin Data API Supabase yang belum diverifikasi**. Audit npm juga menandai komponen dengan severity Critical pada kedua lockfile. Temuan dependensi menunjukkan versi terdampak menurut registry, sedangkan dampak pada deployment KKF bergantung pada jalur eksekusi dan konfigurasi yang dipakai.

Audit ini mencakup telaah source code dan lockfile, pemeriksaan HTTP baca-saja pada Docker lokal, serta uji integrasi Express pada loopback dengan fixture di memori. Dasar penilaian adalah dampak dan prasyarat risiko pada KKF. Bukti diberi label **runtime lokal**, **fixture**, **statis**, atau **audit dependensi**. Hanya laporan ini yang ditambahkan ke repositori. [OWASP Top 10 2025](https://top10.owasp.org/2025/)

## Temuan dan rekomendasi

### KKF-01 · High · Pembatasan kepemilikan penawaran tidak konsisten

**OWASP A01 · Bukti statis dan kontrol pembanding dari fixture.** Daftar umum dan detail menerapkan pembatasan untuk Sales. Handler daftar berdasarkan status menggunakan query yang memfilter status saja dan menyertakan data pengguna terkait. Aturan akses objek pada daftar umum jadi tidak konsisten dengan aturan query berdasarkan status. Jika Sales hanya boleh melihat penawaran sendiri, data pelanggan, penawaran, dan pengguna terkait berisiko terbaca lintas kepemilikan. Pengujian fixture mengonfirmasi daftar umum hanya mengembalikan milik Sales, serta detail miliknya berfungsi. [Rute penawaran](api/src/routes/penawaranRoutes.js#L23) · [Handler daftar berdasarkan status](api/src/controllers/PenawaranController.js#L1593) · [Query berdasarkan status](api/src/models/PenawaranModel.js#L433)

**Perbaikan.** Gunakan satu pembatas cakupan data untuk seluruh daftar, detail, hasil, dan laporan penawaran. Terapkan batas pemilik atau unit di query dan gunakan proyeksi kolom sesuai kebutuhan setiap role. Tetapkan cakupan baca Aktivasi sesuai proses penyerahan penawaran.

### KKF-02 · High · Pembuatan pengeluaran kurang memeriksa objek induk

**OWASP A01 · Bukti statis.** Jalur pembuatan pengeluaran umum memakai ID penawaran dari body. Penetapan ID pengguna untuk Sales di controller tidak mengubah objek yang dituju karena model memetakan ID penawaran langsung ke penyimpanan. Jalur penambahan berbasis penawaran sudah memeriksa pemilik untuk Sales. Jalur umum memerlukan pemeriksaan yang setara dan dapat berisiko mencatat biaya pada penawaran di luar cakupan pemanggil. Fixture memverifikasi jalur baca pengeluaran untuk penawaran milik sendiri. [Rute pengeluaran](api/src/routes/pengeluaranRoutes.js#L21) · [Controller pembuatan](api/src/controllers/PengeluaranController.js#L55) · [Pemetaan penyimpanan](api/src/models/PengeluaranModel.js#L78) · [Pemeriksaan jalur berbasis penawaran](api/src/controllers/PengeluaranController.js#L177)

**Perbaikan.** Satukan dua jalur pembuatan pada layanan yang memuat penawaran induk, memeriksa izin pemanggil, lalu mencatat biaya. Perlakukan referensi induk yang hilang sebagai kegagalan tertutup. Terapkan prinsip yang sama pada operasi tunggal dan massal.

### KKF-03 · High · Status persetujuan dapat berasal dari operasi penawaran umum

**OWASP A01 dan A08 · Bukti statis.** Rute persetujuan khusus dibatasi untuk Super Admin. Jalur pembuatan dan edit umum memakai aturan role yang lebih luas. Model pembuatan dan edit juga menerima status dari data masukan. Dua jalur penulisan status ini berpotensi merusak integritas persetujuan dan memengaruhi laporan atau proses Aktivasi yang memakai status tersebut. Temuan berasal dari perbandingan rute dan pemetaan field, tanpa percobaan perubahan status. [Rute perubahan penawaran](api/src/routes/penawaranRoutes.js#L29) · [Status saat pembuatan](api/src/models/PenawaranModel.js#L149) · [Status saat edit](api/src/models/PenawaranModel.js#L293)

**Perbaikan.** Tetapkan status awal di server. Definisikan transisi persetujuan, termasuk kapan edit perlu mengembalikan penawaran ke status menunggu, di satu layanan dengan otorisasi per transisi. Gunakan daftar field yang dapat ditulis untuk setiap operasi dan catat persetujuan di audit trail.

### KKF-04 · High · Administrasi akun belum membedakan pengelolaan akun berprivilege

**OWASP A01 · Bukti statis dan fixture.** Admin dan Super Admin sama-sama lolos ke router manajemen akun. Handler pembuatan, edit, dan impor menerima semua role yang dikenal, termasuk Super Admin, tanpa aturan tambahan berdasarkan role pelaku dan akun sasaran. Fixture menunjukkan perbedaan akses rute antara kedua role administratif dan kedua role lainnya. Jika pemberian atau perubahan hak Super Admin seharusnya eksklusif, kebijakan saat ini berisiko memberikan hak yang lebih tinggi dari mandat Admin. [Router manajemen akun](api/src/routes/adminRoutes.js#L6) · [Definisi Admin](api/src/middleware/auth.js#L67) · [Pembuatan](api/src/controllers/AdminController.js#L24) · [Edit role](api/src/controllers/AdminController.js#L138) · [Impor](api/src/controllers/AdminController.js#L305)

**Perbaikan.** Setujui matriks pengelolaan antar-role bersama pemilik proses. Terapkan aturan yang sama untuk buat, edit, impor, penggantian kata sandi, dan hapus. Pisahkan izin pengelolaan akun biasa dari pemberian atau perubahan hak Super Admin.

### KKF-05 · High · Kata sandi bawaan dan kebijakan server yang lemah

**OWASP A07 · Bukti statis dan fixture hash.** Impor pengguna mengisi kata sandi yang hilang dengan nilai tetap. API pembuatan dan impor memeriksa tipe dan keberadaan string, sedangkan batas minimum pada formulir berlaku di browser. Hash melindungi penyimpanan, tetapi kata sandi yang sama atau mudah ditebak tetap meningkatkan risiko pengambilalihan. Fixture mengonfirmasi hash unik untuk input yang sama dan verifikasi benar/salah bekerja. Audit tidak menentukan berapa akun aktif yang memakai nilai bawaan. [Impor pengguna](app/src/pages/admin/DataUser/ImportData.jsx#L398) · [Validasi pembuatan](api/src/controllers/AdminController.js#L30) · [Validasi impor](api/src/controllers/AdminController.js#L331) · [Implementasi scrypt](api/src/utils/password.js#L10)

**Perbaikan.** Hapus default yang sama untuk semua akun. Gunakan aktivasi sekali pakai atau kredensial sementara unik dengan pergantian wajib. Terapkan kebijakan di backend pada semua jalur tulis, dukung passphrase, gunakan daftar blokir kata sandi yang umum atau bocor, dan pertimbangkan MFA bagi akun administratif. Sebagai acuan, NIST menetapkan minimum 15 karakter jika kata sandi menjadi satu-satunya faktor. [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html#passwords) · [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

### KKF-06 · High · Login belum memiliki pembatas percobaan yang terlihat dan respons berbeda

**OWASP A07 · Bukti statis dan uji fungsi biasa.** Router mengarahkan login langsung ke controller. Konfigurasi Express/Nginx yang diperiksa tidak menetapkan pembatas percobaan, dan controller membedakan pesan akun tidak ditemukan dan kata sandi salah. Risiko mencakup identifikasi akun terdaftar, percobaan kredensial berulang, dan konsumsi CPU akibat operasi hash. Pengujian hanya mencakup input kosong dan satu kata sandi salah pada akun fixture, tanpa uji volume. Kontrol tambahan di gateway produksi belum dipastikan. [Rute login](api/src/routes/authRoutes.js#L8) · [Respons login](api/src/controllers/AuthController.js#L17) · [Nginx](app/nginx.conf#L7)

**Perbaikan.** Tambahkan throttling berbasis akun dan IP, backoff yang terukur, pesan gagal yang seragam, serta metrik dan peringatan percobaan gagal. Jalankan pengujian batas dengan trafik simulasi terkendali saat retest. [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#protect-against-automated-attacks)

### KKF-07 · High bersyarat · Batas izin Data API Supabase belum terverifikasi

**OWASP A01 dan A02 · Bukti statis dan pemeriksaan konfigurasi lokal.** Backend memakai client Supabase bersama dengan `SUPABASE_ANON_KEY`. Konfigurasi lokal berisi URL HTTPS dan key berformat JWT legacy dengan role `anon`. Login membaca kolom hash melalui client tersebut, sedangkan middleware Express memvalidasi JWT KKF secara terpisah. Repositori tidak menyertakan definisi RLS atau grant. Jika izin database untuk tabel sensitif terlalu luas, kontrol Express saja tidak membatasi jalur Data API. Kebijakan proyek dan izin efektif per tabel serta per kolom belum diverifikasi. [Konfigurasi database](api/src/config/database.js#L6) · [Pemilihan kolom login](api/src/models/UserModel.js#L42) · [Middleware KKF](api/src/middleware/auth.js#L10)

**Perbaikan.** Periksa grant efektif dan kebijakan RLS dengan akses administratif baca-saja untuk `data_user`, `data_penawaran`, `data_penawaran_layanan`, `data_pengeluaran`, dan tabel hasil. Pisahkan tabel atau kolom credential dari permukaan Data API yang bisa dijangkau klien. Beri backend identitas khusus dengan izin minimum sesuai desain yang disetujui. Audit akses cadangan, retensi, dan log historis sebagai bagian dari verifikasi data. [Supabase Securing Your API](https://supabase.com/docs/guides/api/securing-your-api) · [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

### KKF-08 · High · Dependensi rentan pada runtime, parser file, dan toolchain

**OWASP A03 dan A08 · Bukti audit dependensi dan jalur kode.** `npm audit --json` dijalankan di `api` dan `app` untuk inventaris lengkap termasuk dependensi pengembangan. Angka di bawah adalah entri paket yang dilaporkan, bukan jumlah eksploit yang terbukti di KKF.

| Lockfile | Critical | High | Medium | Low | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| [`api/package-lock.json`](api/package-lock.json) | 1 | 12 | 6 | 3 | 22 |
| [`app/package-lock.json`](app/package-lock.json) | 4 | 29 | 19 | 7 | 59 |

Prioritas backend mencakup Express `4.18.2`, `body-parser` `1.20.1`, dan `proxy-addr` `2.0.7`. Scanner menandai `proxy-addr` Critical, dengan dampak aplikasi bergantung pada konfigurasi kepercayaan proxy. Prioritas frontend mencakup `xlsx` `0.18.5` yang benar-benar dipakai untuk membaca berkas impor, `jspdf` `3.0.1` yang dipakai untuk ekspor, dan React Router `7.6.3`. Vite `5.4.19` berada di tahap pengembangan/build, sedangkan Docker menyajikan bundle melalui Nginx. Komponen Critical lain dalam grafik frontend adalah `form-data` dan `cross-spawn`. Keterjangkauan tiap advisory belum divalidasi dengan input adversarial. [Advisory proxy-addr](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) · [Advisory SheetJS](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6) · [Parser impor akun](app/src/pages/admin/DataUser/ImportData.jsx#L191) · [Ekspor PDF](app/src/pages/sales/Penawaran.jsx#L209)

**Perbaikan.** Prioritaskan pembaruan Express dan dependency transitive yang terpasang di backend, lalu parser spreadsheet/PDF dan React Router. Pilih rilis parser yang dipelihara jika registry tidak menyediakan perbaikan. Tinjau dependensi langsung yang tidak dipakai sebelum menghapusnya. Tambahkan pemeriksaan dependency produksi dan build pada CI, scan image Docker secara terpisah, lalu uji ulang impor, ekspor, routing, dan otorisasi.

### KKF-09 · High jika diakses melalui jaringan · HTTP pada konfigurasi Compose

**OWASP A04 · Bukti runtime lokal dan konfigurasi.** Aplikasi berhasil dilayani melalui HTTP. Compose menerbitkan port frontend tanpa pengikatan khusus ke loopback dan Nginx mendengarkan di port 80. Bila konfigurasi ini dipakai dari jaringan tanpa terminasi TLS, kredensial login, Bearer token, dan data bisnis berisiko terpapar selama transit. Cakupan akses aktual tetap bergantung pada firewall dan reverse proxy. Pengikatan port dan HTTP telah diamati secara lokal, sementara ingress produksi belum diperiksa. [Port Compose](docker-compose.yml#L24) · [Listener Nginx](app/nginx.conf#L7)

**Perbaikan.** Ikat port development ke loopback jika hanya dibutuhkan lokal. Gunakan HTTPS untuk akses jaringan, atur proxy tepercaya dan header yang relevan setelah TLS aktif, serta verifikasi URL Supabase memakai HTTPS pada target deployment. [OWASP REST Security](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html#https)

### KKF-10 · Medium · Logout berbasis browser dan JWT dapat dibaca oleh skrip origin

**OWASP A07 dan A06 · Bukti statis dan fixture.** JWT tersimpan di `sessionStorage`. Uji helper frontend memverifikasi penyimpanan, penghapusan, dan penolakan sesi lokal yang kedaluwarsa. Server memeriksa tanda tangan, waktu kedaluwarsa, dan versi akun `updated_at`. Perubahan versi akun dapat membatalkan token, tetapi alur logout tidak mengakhiri token di server. Jika token sudah tersalin, masa aktifnya bergantung pada waktu kedaluwarsa atau perubahan versi. Skrip yang berhasil berjalan pada origin aplikasi dapat menjangkau token. Tidak ada XSS yang dikonfirmasi dalam audit ini. [Penyimpanan sesi](app/src/utils/auth.js#L19) · [Logout](app/src/components/Sidebar.jsx#L27) · [Validasi sesi server](api/src/middleware/auth.js#L10) · [Konfigurasi JWT](api/src/utils/jwt.js#L9)

**Perbaikan.** Untuk mempertahankan JWT, tentukan kebijakan pencabutan per sesi dan masa hidup token sesuai risiko. Untuk deployment browser same-origin, sesi server dengan cookie `HttpOnly`, `Secure`, dan `SameSite` juga layak jika tim mengutamakan pencabutan langsung, dengan perlindungan CSRF dan penyimpanan sesi yang sesuai. Hash kata sandi serta JWT yang sudah berfungsi tidak perlu diganti untuk memperbaiki RBAC. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP REST Security](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html#jwt)

### KKF-11 · Medium · CORS luas dan header browser belum diperketat

**OWASP A02 · Bukti runtime lokal.** Permintaan health check dengan origin uji mendapat `Access-Control-Allow-Origin: *`, tanpa `Access-Control-Allow-Credentials`. Login HTML tidak menyertakan `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, atau `Referrer-Policy`. Respons juga mengungkap banner server dan API mengirim `X-Powered-By`. CORS wildcard sendiri tidak memberi origin lain akses ke Bearer token. Ketiadaan kebijakan pembingkaian dan CSP mengurangi lapisan perlindungan browser jika muncul celah lain. [CORS Express](api/index.js#L18) · [Konfigurasi Nginx](app/nginx.conf#L7)

**Perbaikan.** Batasi origin development yang diperlukan dan gunakan same-origin di Docker. Terapkan CSP bertahap dengan memperhitungkan gaya inline, font, dan aset. Tambahkan `frame-ancestors`, `nosniff`, serta kebijakan referrer. Periksa `Cache-Control: no-store` untuk data sensitif dan nonaktifkan banner yang tidak diperlukan. Validasi setiap header melalui proxy yang benar-benar digunakan. [OWASP REST Security](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html#security-headers)

### KKF-12 · Medium · Data bisnis dan detail internal tercatat atau dikembalikan terlalu luas

**OWASP A09 dan A10 · Bukti statis.** Backend mencatat profil pemanggil, payload perubahan penawaran, dan detail pengeluaran. Beberapa controller meneruskan `error.message` ke respons. Ini meningkatkan risiko paparan email, detail pelanggan atau tarif, serta pesan internal dari database. Pencatatan peristiwa keamanan yang terstruktur, retensi, akses log, dan peringatan terpusat belum diverifikasi. Audit memakai log fixture dan pemeriksaan kode tanpa menyalin data bisnis atau log pelanggan ke laporan. [Log profil](api/src/models/UserModel.js#L18) · [Log perubahan penawaran](api/src/controllers/PenawaranController.js#L587) · [Log pengeluaran](api/src/controllers/PengeluaranController.js#L113) · [Error layanan](api/src/controllers/LayananController.js#L5)

**Perbaikan.** Gunakan log terstruktur dengan ID korelasi, pelaku, aksi, dan hasil. Redaksi payload, credential, token, hash, dan data pribadi yang tidak diperlukan. Standarkan pesan API sesuai status sambil menyimpan detail diagnostik terbatas di server. Bentuk peringatan untuk login gagal berulang, perubahan role, dan aksi persetujuan. [OWASP Logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

### KKF-13 · Medium · Validasi skema dan integritas operasi finansial perlu diperkuat

**OWASP A06, A08 dan A10 · Bukti statis.** Perhitungan penawaran dapat memakai total yang dikirim frontend. Edit layanan meneruskan body ke model tanpa daftar field yang tampak di jalur tersebut. Perubahan penawaran menulis induk sebelum pemrosesan item terkait dalam operasi terpisah. Importer memeriksa bahwa input berupa array dan berisi data, tanpa batas jumlah baris per modul yang terlihat. Dampaknya mencakup angka di luar aturan bisnis, data parsial saat terjadi kegagalan, dan penggunaan sumber daya yang berlebihan. [Perhitungan hasil](api/src/controllers/PenawaranController.js#L1674) · [Pembaruan berurutan](api/src/controllers/PenawaranController.js#L699) · [Update layanan](api/src/models/LayananModel.js#L92) · [Validasi impor akun](api/src/controllers/AdminController.js#L312)

**Perbaikan.** Validasi skema dan daftar field untuk tiap operasi. Hitung angka otoritatif dari tarif, durasi, dan item yang tervalidasi di server. Batasi ukuran input, jumlah baris impor, panjang teks, dan rentang nominal. Gunakan transaksi atau mekanisme pemulihan yang eksplisit untuk penawaran beserta item terkait, lalu retest jalur kegagalan dengan fixture. [OWASP Mass Assignment](https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html)

## Bukti pengujian dan cakupan

### Integrasi HTTP pada fixture

Express menggunakan rute, controller login, hashing, dan middleware JWT dari baseline. Operasi database digantikan dengan fixture dalam memori. Setiap akun masuk melalui rute login biasa menggunakan kata sandi uji. Tabel berisi status aktual untuk sampel endpoint baca di enam modul.

| Role | Profil | Pengguna | Layanan | Master Aktivasi | Penawaran | Pengeluaran |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tanpa sesi | 401 | 401 | 401 | 401 | 401 | 401 |
| Admin | 200 | 200 | 200 | 200 | 200 | 200 |
| Super Admin | 200 | 200 | 200 | 200 | 200 | 200 |
| Sales | 200 | 403 | 200 | 200 | 200 | 200 |
| Aktivasi | 200 | 403 | 200 | 200 | 200 | 200 |

- Login kosong mendapat `400` dan satu kata sandi salah pada akun simulasi mendapat `401`. Login benar mengembalikan role sesuai akun, masa berlaku token sekitar 3.600 detik, dan `Cache-Control: no-store`.
- Hash untuk dua penyimpanan kata sandi simulasi yang sama berbeda. Verifikasi menerima input yang benar dan menolak input salah. Respons login, profil, dan daftar pengguna pada sampel tidak memuat kolom kata sandi.
- Daftar umum Sales hanya berisi penawaran miliknya. Detail penawaran, detail pengeluaran, dan hasil kalkulasi untuk penawaran miliknya mengembalikan `200`. Hasil ini menunjukkan kontrol pada jalur yang diuji dan tidak memperluas kesimpulan ke jalur penulisan, cakupan antarobjek, atau alur persetujuan.

### Pemeriksaan middleware pada operasi tulis

Rute dan middleware Express asli dijalankan dengan handler akhir pengganti di proses uji. `204` menunjukkan middleware mengizinkan akses ke handler pengganti. Pemeriksaan ini tidak menyebabkan perubahan database dan menilai batas role pada router, sementara otorisasi objek dan validasi bisnis dinilai lewat pemeriksaan kode.

| Operasi | Tanpa sesi | Admin | Super Admin | Sales | Aktivasi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Perubahan status penawaran melalui rute khusus | 401 | 403 | 204 | 403 | 403 |
| Perubahan diskon | 401 | 204 | 204 | 403 | 403 |
| Perubahan tarif akses melalui rute Aktivasi | 401 | 403 | 204 | 403 | 204 |
| Buat akun | 401 | 204 | 204 | 403 | 403 |
| Buat data master Aktivasi | 401 | 403 | 204 | 403 | 204 |
| Buat layanan | 401 | 204 | 204 | 403 | 403 |
| Tambah pengeluaran melalui rute penawaran | 401 | 204 | 204 | 204 | 204 |

### Docker lokal dan frontend

- `/login` dan `/api/health` mengembalikan `200`. Keenam endpoint pada matriks integrasi mengembalikan `401` tanpa sesi pada Docker. Permintaan HTML `/admin/data-user` menerima shell React yang sama dengan `/login`, sesuai fallback SPA. Guard halaman bekerja di React berdasarkan sesi lokal dan role. Bukti penolakan API berasal dari pengujian HTTP, sedangkan evaluasi guard halaman berasal dari source code. [Guard layout](app/src/components/MainLayout.jsx#L7)
- Empat aset JavaScript yang terjangkau dari entrypoint lokal dan 102 file Git pada checkout diperiksa terhadap dua nilai konfigurasi yang relevan. Hasilnya **0 kecocokan persis**. Hanya jumlah kecocokan dicatat. `api/.env` diabaikan Git dan pola `.env*` dikeluarkan dari konteks build Docker. Cakupan pemeriksaan adalah file checkout dan aset yang disajikan saat audit. [Docker ignore](.dockerignore#L1)
- Pemeriksaan HTTP mengonfirmasi CORS dan header yang tercantum di KKF-11. Terminasi TLS eksternal dan konfigurasi jaringan produksi berada di luar bukti ini.

### Batas kesimpulan

- **Login riil dan database.** Keempat role diuji pada fixture. Kepemilikan data nyata, kebijakan RLS/grant Supabase, akses backup, enkripsi penyimpanan, dan jumlah akun yang masih memakai kata sandi lama belum diverifikasi terhadap database aktif. Audit ini tidak mengulang migrasi.
- **Injeksi.** Jalur utama memakai Supabase query builder dan belum ditemukan konstruksi SQL mentah dari input pengguna pada source yang ditelaah. Tidak ada bukti SQL injection atau XSS langsung. Temuan terkait parser spreadsheet dan CSP tetap berlaku terlepas dari hasil tersebut.
- **CSRF.** Jalur API sekarang memakai Bearer token yang dipasang oleh frontend, tanpa autentikasi cookie yang dikirim otomatis browser pada flow yang diperiksa. Tidak ada CSRF klasik yang terkonfirmasi. Jika memilih cookie untuk sesi, verifikasi CSRF kembali.
- **Alur bisnis dan produksi.** Operasi tulis, payload berbahaya, pengujian beban, browser E2E dengan akun riil, server database eksternal, serta pencatatan dan alert di luar repo belum diverifikasi. Paket sistem dalam image Nginx/Node juga belum dipindai dengan scanner image. Temuan statis dan bersyarat memakai label yang sesuai.

## Prioritas dan rencana implementasi Tahap 2

| Prioritas | Cakupan | Urutan perbaikan | Kriteria penerimaan dan retest |
| --- | --- | --- | --- |
| P0 | KKF-01, KKF-02, KKF-03, KKF-04, KKF-07 | Sepakati matriks kepemilikan dan transisi bisnis. Satukan pemeriksaan objek serta izin pengelolaan akun. Verifikasi grant dan RLS Supabase bersama pemilik proyek. | Sales tetap dapat melihat dan memproses penawaran miliknya. Jalur status, biaya, dan perubahan hak mengikuti matriks. Role Aktivasi tetap dapat menjalankan alur RAB yang disetujui. |
| P0 paralel | KKF-05, KKF-06, KKF-08, KKF-09 | Hilangkan kredensial bawaan, tetapkan kebijakan server dan throttling. Perbarui komponen runtime/parser yang diprioritaskan. Terapkan TLS atau batasi akses sesuai lingkungan. | Buat/edit/impor akun tetap berjalan dengan kebijakan baru. Kontrol login berulang teruji pada fixture. Format Excel/PDF, migrasi, dan routing lulus regresi. HTTP eksternal mengikuti kebijakan TLS. |
| P1 | KKF-10 dan KKF-11 | Tambahkan kontrol pencabutan sesi sesuai desain. Batasi CORS dan naikkan header browser bertahap. | Logout, kedaluwarsa, dan perubahan akun menghasilkan perilaku yang disepakati. UI, font, proxy, dan impor/ekspor tetap berfungsi dengan header baru. |
| P1 | KKF-12 dan KKF-13 | Standarkan error/log, tambah validasi skema, dan buat penyimpanan multi-record lebih andal. | Respons error tidak memuat diagnostik internal. Log memadai untuk audit dan redaksi. Perhitungan finansial dan impor lulus uji nilai valid, batas, dan kegagalan parsial. |

## Hasil Tahap 2 untuk temuan High

Remediasi berikut diterapkan setelah persetujuan. Temuan awal dan angka audit Tahap 1 di atas tetap menjadi catatan kondisi baseline.

| Temuan | Status setelah remediasi | Perubahan dan bukti |
| --- | --- | --- |
| KKF-01 | Diterapkan | Query berdasarkan status ikut memfilter pemilik untuk Sales. Tes membandingkan hasil Sales dan Admin pada data fixture. Hak baca Aktivasi yang dipakai alur RAB dipertahankan. |
| KKF-02 | Diterapkan | Pembuatan tunggal, pembuatan massal, edit, dan hapus pengeluaran memeriksa penawaran induk. Jalur massal memakai satu operasi insert. Tes mencakup penawaran milik sendiri, milik akun lain, dan penawaran yang hilang. |
| KKF-03 | Diterapkan | Penawaran baru atau yang diedit umum berstatus `Menunggu` dari server. Super Admin mempertahankan rute perubahan status khusus dan Aktivasi memakai jalur RAB. Tes memeriksa status yang disimpan dan batas role. |
| KKF-04 | Diterapkan | Admin tetap mengelola akun non-Super Admin. Buat, edit, reset melalui edit akun, hapus, dan impor Super Admin hanya dapat dijalankan oleh Super Admin. Tes mencakup pembuatan, edit, hapus, dan impor berdasarkan role. |
| KKF-05 | Diterapkan untuk akun baru dan perubahan kata sandi | Impor tanpa kata sandi sekarang gagal. Server memberlakukan 15 sampai 128 karakter dan menolak sejumlah nilai umum atau bawaan. Kata sandi akun lama tetap dapat dipakai. Audit atau rotasi kata sandi lama memerlukan proses administrator. |
| KKF-06 | Diterapkan untuk deployment satu instance | Login membatasi 40 permintaan per IP dan delapan percobaan gagal per akun dalam 15 menit. Respons gagal seragam dan percobaan berikutnya pada fixture menerima `429`. Nginx mengisi IP pemanggil untuk Express. Deployment multi-instance memerlukan store limit bersama atau kontrol gateway setara. |
| KKF-07 | Perubahan aplikasi dan SQL siap, penerapan Supabase tertunda | Backend mendukung Secret key dan mewajibkannya dalam mode produksi. [Skrip RLS dan grant](api/sql/restrict-data-api.sql) lulus di PostgreSQL 17 dengan tujuh tabel dummy, termasuk pemeriksaan izin kolom dan insert `service_role`. Konfigurasi lokal belum memiliki Secret key sehingga grant/RLS proyek aktif belum diubah. |
| KKF-08 | Diterapkan pada grafik npm | Dependensi runtime, parser, dan build diperbarui. Dependensi langsung yang tidak dipakai dikeluarkan. Audit ulang npm menghasilkan **0 High dan 0 Critical** pada kedua lockfile. Tersisa satu Moderate pada API, serta delapan Moderate dan satu Low pada frontend. Build produksi, impor/ekspor XLSX, dan ekspor PDF dengan tabel lulus. |
| KKF-09 | Diterapkan untuk Docker lokal | Compose menerbitkan frontend pada loopback. Akses jaringan memerlukan reverse proxy HTTPS sesuai [panduan deployment](README.md). Verifikasi TLS pada ingress produksi masih tertunda. |

Lima tes integrasi backend dalam [`api/test/security.test.js`](api/test/security.test.js) lulus menggunakan fixture tanpa credential riil. Pengujian parser memakai dokumen XLSX sintetis dan PDF dengan tabel. Setelah rebuild Docker, frontend dan health check mengembalikan `200`, daftar pengguna tanpa sesi mengembalikan `401`, dan respons login kosong mengembalikan `400` dengan header rate limit. Listener host terverifikasi pada `127.0.0.1:8081`. Bagian ini melacak temuan High saja.
