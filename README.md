# GameVault 🎮

GameVault adalah aplikasi web **Personal Game Collection Manager** (Pengelola Koleksi Game Pribadi) lengkap yang dibangun sepenuhnya dari nol. Pengguna dapat mencari informasi game secara *real-time* melalui RAWG API dan mengelolanya di dalam pustaka (*library*) lokal mereka.

Didesain untuk tugas kuliah Pemrograman Web, aplikasi ini memprioritaskan arsitektur yang bersih, kode yang modular dan mudah dibaca, aksesibilitas, responsivitas, serta estetika premium tanpa menggunakan *framework* frontend atau alat kompilasi (*compilation tools*) apa pun.

---

## 🚀 Teknologi yang Digunakan

* **HTML5** (Struktur semantik)
* **CSS3** (Variabel, tata letak responsif, animasi halus)
* **Vanilla JavaScript** (ES6 Modules, komunikasi API asinkron)
* **LocalStorage** (Persistensi data)
* **RAWG API** (Sumber metadata game)

---

## 🌟 Fitur Utama

1. **Autentikasi Sederhana**: Mendaftar dan masuk secara aman. Sesi pengguna disimpan menggunakan `LocalStorage`.
2. **Manajemen Pustaka (CRUD)**:
* **Create**: Cari game apa saja di database RAWG dan tambahkan ke pustaka Anda.
* **Read**: Jelajahi koleksi Anda lengkap dengan gambar sampul, status, dan rating.
* **Update**: Edit cepat status game (Playing, Completed, Wishlist, Dropped), rating, tanda favorit, dan catatan pribadi.
* **Delete**: Hapus game dari pustaka melalui modal konfirmasi yang elegan.


3. **Filter Lanjutan**: Saring koleksi Anda berdasarkan Status, Genre, Platform, atau Favorit.
4. **Pencarian Interaktif**: Cari game baik di dalam koleksi lokal maupun langsung di database eksternal RAWG.
5. **Penggantian Tema**: Mendukung Mode Gelap (bawaan) dan Mode Terang yang estetik dengan preferensi pengguna yang tersimpan.
6. **Notifikasi Toast**: Pop-up konfirmasi interaktif untuk setiap aksi pengguna.
7. **Desain Responsif**: Beradaptasi dengan sempurna di tata letak Desktop, Laptop, Tablet, maupun HP (*Mobile*).

---

## 📂 Struktur Proyek

```
gamevault/
├── index.html            # Dashboard / Beranda
├── login.html            # Halaman Autentikasi Login
├── register.html         # Halaman Registrasi Pengguna
├── library.html          # Pengelola Koleksi Saya (Pustaka)
├── add-game.html         # Halaman Pencarian & Penambahan Game dari RAWG
├── detail.html           # Halaman Metadata Lengkap & Ulasan Pribadi
├── profile.html          # Halaman Info Pengguna & Preferensi Tema
├── README.md             # Dokumentasi sistem
├── assets/
│   ├── css/
│   │   ├── reset.css       # Reset standar browser
│   │   ├── variables.css   # Skema warna, font, dan token spasi
│   │   ├── global.css      # Struktur umum (Header, Sidebar, Badge)
│   │   ├── auth.css        # Gaya khusus untuk Login/Registrasi
│   │   ├── dashboard.css   # Tata letak dashboard dan widget
│   │   ├── library.css     # Daftar grid, bilah filter, dan kartu game
│   │   ├── forms.css       # Input standar, select, dan status error validasi
│   │   └── responsive.css  # Media queries untuk tata letak responsif
│   └── js/
│       ├── app.js          # Bootstrap bersama (Tema, validasi router, drawer)
│       ├── auth.js         # Handler untuk Registrasi, Login, dan Sesi
│       ├── storage.js      # Antarmuka interaksi LocalStorage (mengisi data uji coba)
│       ├── api.js          # Pembungkus (wrapper) query RAWG API
│       ├── theme.js        # Pengatur / pengubah kelas Tema
│       ├── router.js       # Pelindung rute autentikasi (Auth guards)
│       ├── validation.js   # Regex/helper validasi sisi klien
│       ├── modules/        # Handler bisnis khusus halaman
│       │   ├── login.js
│       │   ├── register.js
│       │   ├── dashboard.js
│       │   ├── library.js
│       │   ├── addGame.js
│       │   ├── detail.js
│       │   └── profile.js
│       └── components/     # Widget UI yang dapat digunakan kembali
│           ├── navbar.js
│           ├── sidebar.js
│           ├── modal.js
│           ├── toast.js
│           └── gameCard.js

```

---

## 🛠️ Cara Memulai & Pengaturan

Karena GameVault ditulis menggunakan teknologi standar sisi klien (*client-side*) murni dan **ES6 Modules**, Anda memerlukan server web lokal dasar untuk menjalankannya. Membuka halaman secara langsung melalui skema `file:///` dapat menyebabkan browser memblokir pemuatan modul karena kebijakan CORS.

### Menjalankan dengan Server Lokal:

1. **VS Code (Direkomendasikan)**:
* Buka direktori proyek di VS Code.
* Instal ekstensi **Live Server**.
* Klik tombol **Go Live** di pojok kanan bawah.


2. **Python**:
* Buka terminal Anda di direktori proyek dan jalankan:
```bash
python -m http.server 8000

```


* Buka `http://localhost:8000` di browser Anda.


3. **Node.js (http-server)**:
* Jalankan perintah berikut:
```bash
npx http-server ./

```


* Buka tautan yang tertera di terminal Anda.



---

## 🧪 Kredensial Demo

Aplikasi ini secara otomatis akan mengisi (*seed*) data pengguna tiruan (*dummy*) dan empat game ke dalam `LocalStorage` saat pertama kali dimuat untuk memudahkan pengujian.

* **Email**: `gamer@example.com`
* **Password**: `password123`