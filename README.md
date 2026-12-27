# GameVault 🎮

GameVault adalah aplikasi web **Personal Game Collection Manager** (Pengelola Koleksi Game Pribadi) lengkap yang dibangun sepenuhnya dari nol. Pengguna dapat mencari informasi game secara *real-time* melalui RAWG API dan mengelolanya di dalam pustaka (*library*) lokal mereka.

Didesain untuk tugas kuliah Pemrograman Web, aplikasi ini memprioritaskan arsitektur yang bersih, kode yang modular dan mudah dibaca, aksesibilitas, responsivitas, serta estetika premium tanpa menggunakan *framework* frontend atau alat kompilasi (*compilation tools*) apa pun.

---

## 🚀 Teknologi yang Digunakan

* **HTML5** (Struktur semantik)
* **CSS3** (Variabel, tata letak responsif, animasi halus)
* **Vanilla JavaScript** (ES6 Modules, komunikasi API asinkron)
* **LocalStorage** (Persistensi data di perangkat)
* **Firebase** Authentication dan Firestore lewat REST API (Akun online dan sinkronisasi, opsional)
* **RAWG API** (Sumber metadata game)

---

## 🌟 Fitur Utama

1. **Akun Online**: Mendaftar, masuk, serta mengganti kata sandi atau email lewat tautan yang dikirim ke email. Rak, profil, dan target disamakan otomatis di semua perangkat yang memakai akun yang sama. Akun beserta seluruh datanya bisa dihapus dari halaman Profil. Tanpa pengaturan Firebase, akun hanya disimpan di `LocalStorage` browser tanpa enkripsi, jadi jangan pakai kata sandi asli.
2. **Manajemen Pustaka (CRUD)**:
* **Create**: Cari game apa saja di database RAWG, atau pilih dari daftar rating tertinggi, rilis terbaru, dan yang akan rilis, lalu tambahkan ke pustaka Anda.
* **Read**: Jelajahi koleksi Anda lengkap dengan gambar sampul, status, dan rating.
* **Update**: Ubah status game (Dimainkan, Wishlist, Tamat, Berhenti), rating, tanda favorit, dan catatan pribadi.
* **Delete**: Hapus game dari pustaka melalui dialog konfirmasi.


3. **Tampilan Rak**: Lihat koleksi sebagai sampul depan atau punggung kotak, lalu saring berdasarkan Status, Genre, Platform, Koleksi, atau Favorit dan urutkan sesuai kebutuhan.
4. **Pencarian Interaktif**: Cari game baik di dalam koleksi lokal maupun langsung di database eksternal RAWG.
5. **Penggantian Tema**: Mendukung Mode Gelap (bawaan) dan Mode Terang yang estetik dengan preferensi pengguna yang tersimpan.
6. **Notifikasi Toast**: Pop-up konfirmasi interaktif untuk setiap aksi pengguna.
7. **Catatan Main**: Simpan tanggal mulai, tanggal tamat, dan jam main tiap game. Tanggal terisi otomatis saat status diganti dan bisa dikoreksi.
8. **Pilihkan Game**: Ambil satu game acak dari Wishlist yang sudah rilis, bisa disaring per genre, lalu langsung mulai main.
9. **Statistik**: Lihat game tamat per bulan, total jam main, genre yang dimainkan, dan sebaran rating.
10. **Target Tahunan**: Pasang jumlah game yang ingin ditamatkan tahun ini atau tahun depan. Progresnya di Beranda terisi dari tanggal tamat tiap game.
11. **Rangkuman Tahun**: Buat gambar berisi game yang tamat dalam satu tahun, total jam main, genre terbanyak, dan nilai tertinggi dari halaman Statistik, lalu simpan atau bagikan.
12. **Cadangan Koleksi**: Ekspor rak dan target tahunan ke file JSON dan impor lagi di browser atau perangkat lain lewat halaman Profil. Game yang sudah ada tidak ditimpa, dan data akun tidak ikut disimpan.
13. **Bisa Dipasang (PWA)**: Pasang GameVault di HP atau laptop dari halaman Profil. Rak, detail, dan statistik tetap terbuka tanpa internet; pencarian game tetap membutuhkannya.
14. **Rak Publik**: Bagikan rak lewat tautan yang bisa dibuka tanpa akun. Yang tampil hanya nama, foto, serta judul, sampul, status, dan rating game. Tautannya bisa dimatikan kapan saja dari halaman Profil.
15. **Jadwal Rilis**: Beranda menampilkan game Wishlist yang akan rilis dengan hitungan hari, dan menandai yang baru rilis. Tanggalnya diperiksa ulang ke RAWG sekali sehari.
16. **Koleksi Buatan Sendiri**: Kelompokkan game dengan nama bebas, misalnya "Main bareng", lalu saring rak dengan koleksi itu. Namanya bisa diganti atau dihapus dari halaman Rak, dan tidak ikut tampil di rak publik.
17. **Desain Responsif**: Beradaptasi dengan sempurna di tata letak Desktop, Laptop, Tablet, maupun HP (*Mobile*).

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
├── stats.html            # Statistik koleksi
├── shared.html           # Rak publik yang dibuka lewat tautan
├── profile.html          # Halaman Info Pengguna & Preferensi Tema
├── manifest.json         # Nama, ikon, dan warna aplikasi saat dipasang
├── sw.js                 # Service worker untuk mode offline
├── package.json          # Perintah tes; tidak ada pustaka yang dipasang
├── tests/                # Tes otomatis
├── firestore.rules       # Aturan akses database: data pribadi hanya untuk pemiliknya, rak publik bisa dibaca siapa pun
├── README.md             # Dokumentasi sistem
├── assets/
│   ├── css/
│   │   ├── variables.css   # Warna (gelap/terang), font, dan token spasi
│   │   ├── reset.css       # Reset standar browser
│   │   ├── global.css      # Navigasi, tombol, dialog, toast, dan tata letak umum
│   │   ├── shelf.css       # Rak, sampul game, dan punggung kotak
│   │   ├── forms.css       # Input, pilihan status, rating, dan status error
│   │   ├── auth.css        # Halaman Masuk dan Daftar
│   │   ├── dashboard.css   # Beranda
│   │   ├── library.css     # Rak saya dan Tambah game
│   │   ├── detail.css      # Detail game
│   │   ├── shared.css      # Rak publik
│   │   ├── stats.css       # Statistik
│   │   └── profile.css     # Profil dan pengaturan
│   ├── images/
│   └── js/
│       ├── theme-boot.js   # Memasang tema sebelum halaman tampil
│       ├── app.js          # Bootstrap bersama (tema, cek sesi, navigasi)
│       ├── auth.js         # Akun lokal, akun demo, dan sesi
│       ├── account.js      # Akun online dan sinkronisasi otomatis
│       ├── cloud.js        # Permintaan ke Firebase
│       ├── sync.js         # Penggabungan rak lokal dengan database
│       ├── storage.js      # Akses LocalStorage dan data demo
│       ├── playlog.js      # Tanggal mulai, tanggal tamat, dan jam main
│       ├── stats.js        # Hitungan statistik
│       ├── goal.js         # Target game tamat per tahun
│       ├── backup.js       # Ekspor dan impor koleksi (JSON)
│       ├── pwa.js          # Pemasangan aplikasi dan salinan sampul
│       ├── api.js          # Permintaan ke RAWG API (dengan cache per sesi)
│       ├── config.example.js # Contoh pengaturan kunci RAWG dan Firebase
│       ├── tags.js         # Koleksi buatan pengguna
│       ├── theme.js        # Pengubah tema
│       ├── releases.js     # Jadwal rilis wishlist dan daftar game yang akan rilis
│       ├── router.js       # Pelindung halaman yang butuh login
│       ├── validation.js   # Validasi formulir
│       ├── share.js        # Isi rak publik dan pemeriksaannya
│       ├── status.js       # Daftar status game, label, dan ikonnya
│       ├── icons.js        # Ikon SVG
│       ├── ui.js           # Fungsi bantu tampilan
│       ├── modules/        # Logika tiap halaman
│       │   ├── authPage.js # Bagian bersama Masuk dan Daftar
│       │   ├── login.js
│       │   ├── register.js
│       │   ├── dashboard.js
│       │   ├── library.js
│       │   ├── addGame.js
│       │   ├── detail.js
│       │   ├── stats.js
│       │   ├── shared.js
│       │   └── profile.js
│       └── components/     # Komponen yang dipakai ulang
│           ├── navbar.js
│           ├── modal.js
│           ├── toast.js
│           ├── gameCard.js
│           ├── gameForm.js
│           ├── gameActions.js
│           ├── gamePicker.js
│           ├── goalCard.js
│           ├── yearRecap.js
│           └── coverPreview.js

```

---

## 🛠️ Cara Memulai & Pengaturan

Karena GameVault ditulis menggunakan teknologi standar sisi klien (*client-side*) murni dan **ES6 Modules**, Anda memerlukan server web lokal dasar untuk menjalankannya. Membuka halaman secara langsung melalui skema `file:///` dapat menyebabkan browser memblokir pemuatan modul karena kebijakan CORS.

### Mengisi Kunci RAWG API:

1. Buat kunci gratis di <https://rawg.io/apidocs>.
2. Salin `assets/js/config.example.js` menjadi `assets/js/config.js`.
3. Isi `RAWG_API_KEY` dengan kunci Anda.

`config.js` tidak ikut Git. Tanpa kunci, koleksi yang tersimpan tetap bisa dibuka, tetapi pencarian dan info game dari RAWG tidak tampil. Bila aplikasi di-*hosting*, kunci tetap bisa dilihat pengunjung lewat browser.

**Di Vercel**: tambahkan Environment Variable `RAWG_API_KEY` di *Settings > Environment Variables*, lalu deploy ulang. `vercel-build.sh` akan membuat `config.js` dari nilai itu.

### Mengaktifkan Akun Online (opsional):

Akun online memakai Firebase paket gratis (Spark), tanpa kartu pembayaran.

1. Buat proyek di <https://console.firebase.google.com>.
2. Buka **Authentication > Sign-in method**, lalu aktifkan **Email/Password**.
3. Buka **Firestore Database**, buat database dalam *production mode*, lalu tempel isi `firestore.rules` di tab **Rules** dan klik **Publish**.
4. Buka **Project settings**, tambahkan aplikasi web, lalu salin `apiKey` dan `projectId` ke `FIREBASE_API_KEY` dan `FIREBASE_PROJECT_ID` di `config.js`. Di Vercel, isi dua Environment Variable dengan nama yang sama.

Kunci Firebase memang bisa dilihat pengunjung; yang melindungi data adalah `firestore.rules`, jadi langkah 3 wajib, dan diulang setiap kali `firestore.rules` berubah.

**Cara kerjanya**: halaman tetap membaca dan menulis `LocalStorage`, lalu `sync.js` menyamakannya dengan database. Perubahan saat offline dikirim setelah tersambung lagi. Bila dua perangkat mengubah game yang sama, isiannya digabung. Setelah akun dihapus, di database hanya tersisa penanda kosong, supaya perangkat lain ikut keluar dan tidak mengunggah raknya lagi.

**Rak publik** disimpan terpisah di `shelves/{kode acak}` dan ditulis bersamaan dengan rak pribadi, jadi isinya selalu sama. Data itu dihapus saat rak publik dimatikan atau akunnya dihapus.

### Mode Offline:

Salinan file aplikasi disimpan saat halaman pertama kali dibuka. Selama ada internet, file selalu diambil dari server, jadi perubahan kode langsung terlihat. Setiap file HTML, CSS, atau JavaScript baru perlu ditambahkan ke daftar `FILES` di `sw.js`; deploy di Vercel akan ditolak bila ada yang terlewat. Mode offline hanya jalan di HTTPS atau `localhost`.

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

## ✅ Tes Otomatis

Hitungan statistik, target, cadangan, akun, sinkronisasi, dan daftar file offline dites dengan alat bawaan Node.js (versi 22 ke atas), tanpa memasang pustaka apa pun:

```bash
npm test
```

Sinkronisasi dites memakai tiruan Firebase di `tests/firebase.js`, jadi tidak menyentuh database asli.

GitHub Actions menjalankan tes yang sama dan mencoba build Vercel setiap ada push. Tampilan halaman belum ikut dites otomatis.

---

## 🧪 Kredensial Demo

Aplikasi ini secara otomatis akan mengisi (*seed*) data pengguna tiruan (*dummy*) dan empat game ke dalam `LocalStorage` saat pertama kali dimuat untuk memudahkan pengujian.

Klik **Coba akun demo** di halaman Masuk, atau masuk manual dengan:

* **Email**: `gamer@example.com`
* **Password**: `password123`