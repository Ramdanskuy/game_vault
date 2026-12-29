# GameVault

GameVault adalah aplikasi web untuk mencatat koleksi game pribadi. Semua game yang kamu punya, sedang dimainkan, sudah tamat, atau masih diincar tersimpan di satu rak, lengkap dengan rating, jam main, dan catatanmu sendiri.

GameVault bukan toko dan bukan tempat mengunduh atau memainkan game. Fungsinya mirip buku catatan: kamu mencari judul game, menambahkannya ke rak, lalu memperbarui statusnya seiring kamu bermain. Judul, sampul, genre, dan info game diambil dari [RAWG](https://rawg.io), database game daring.

**[Buka GameVault](https://gamevault.ramdan.web.id)** · klik **Coba akun demo** di halaman Masuk untuk melihat-lihat tanpa mendaftar.

![Halaman Rak saya berisi sampul game dengan status dan rating](docs/rak.webp)

## Untuk apa?

- Mengingat game mana yang belum tamat dan sampai mana kamu bermain.
- Menyimpan daftar game yang ingin dimainkan, termasuk yang belum rilis.
- Melihat kebiasaan bermain: berapa game yang tamat, berapa jam, dan genre apa.
- Menunjukkan koleksi ke teman lewat satu tautan.

## Cara pakai

1. **Masuk** dengan akun demo, atau daftar dengan email.
2. **Tambah game.** Cari judulnya, atau pilih dari daftar rating tertinggi, rilis terbaru, dan yang akan rilis.
3. **Pilih status:** Dimainkan, Wishlist, Tamat, atau Berhenti.
4. **Catat perkembangannya:** rating, tanggal mulai dan tamat, jam main, serta catatan pribadi.

## Fitur

**Mengelola rak**

- Tampilan sampul depan atau punggung kotak, seperti rak game sungguhan.
- Pencarian judul, saringan menurut status, genre, platform, koleksi, atau favorit, serta pengurutan menurut judul, rating, atau tahun rilis.
- **Impor dari Steam:** game dan jam main diambil dari profil Steam publik, tanpa kata sandi Steam.
- Koleksi buatan sendiri untuk mengelompokkan game, misalnya "Main bareng".

**Memilih game berikutnya**

- **Pilihkan game** mengambil satu game acak dari wishlist yang sudah rilis.
- **Rekomendasi AI** menyarankan game baru berdasarkan isi rak, lengkap dengan alasannya. Hanya aktif untuk akun pemilik situs.
- **Jadwal rilis** menghitung hari menuju rilis game di wishlist.

**Melihat perkembangan**

- **Statistik** game tamat per bulan, total jam main, genre, dan sebaran rating.
- **Target tahunan** untuk jumlah game yang ingin ditamatkan.
- **Rangkuman tahun** berupa gambar yang bisa disimpan atau dibagikan.

**Akun dan data**

- Rak yang sama di semua perangkat dengan akun online.
- **Rak publik** yang bisa dibuka siapa pun lewat tautan. Catatan pribadi tidak ikut tampil, dan tautannya bisa dimatikan kapan saja.
- Ekspor dan impor koleksi sebagai file JSON.
- Bisa dipasang di HP atau laptop. Rak tetap terbuka tanpa internet, tetapi pencarian game membutuhkannya.
- Mode gelap dan terang.

| Beranda | Statistik |
| :-: | :-: |
| ![Beranda dengan game yang sedang dimainkan](docs/beranda.webp) | ![Statistik game tamat per bulan](docs/statistik.webp) |

Data pada gambar hanya contoh.

## Teknologi

HTML, CSS, dan JavaScript tanpa framework. Awalnya dibuat untuk tugas kuliah Pemrograman Web.

| Bagian | Yang dipakai |
| :-- | :-- |
| Data game | RAWG API, lewat perantara di Vercel Functions |
| Impor game | Steam Web API, juga lewat perantara |
| Rekomendasi | Google Gemini API, juga lewat perantara |
| Penyimpanan di perangkat | LocalStorage |
| Akun online dan sinkronisasi | Firebase Authentication dan Firestore, lewat REST API |
| Mode offline | Service worker |
| Tes | Alat bawaan Node.js dan Playwright, dijalankan GitHub Actions setiap ada push |
| Hosting | Vercel |

## Menjalankan di komputer sendiri

Butuh Python, atau server web lokal lain seperti ekstensi Live Server di VS Code. Halaman tidak bisa dibuka langsung sebagai file karena memakai ES Modules.

```bash
git clone https://github.com/Ramdanskuy/game_vault.git
cd game_vault
cp assets/js/config.example.js assets/js/config.js
python -m http.server 8000
```

Buat kunci gratis di <https://rawg.io/apidocs>, isikan ke `RAWG_API_KEY` di `assets/js/config.js`, lalu buka <http://localhost:8000>. Tanpa kunci, rak tetap bisa dibuka, tetapi pencarian dan info game tidak tampil.

`config.js` tidak ikut Git. Jangan mengunggahnya ke hosting, karena isinya bisa dilihat pengunjung. Di Vercel, kunci RAWG disimpan di server.

### Akun online (opsional)

Tanpa Firebase, akun hanya tersimpan di browser tanpa enkripsi, jadi jangan pakai kata sandi asli. Untuk mengaktifkan akun online dengan paket gratis Firebase:

1. Buat proyek di [Firebase Console](https://console.firebase.google.com).
2. Di **Authentication > Sign-in method**, aktifkan **Email/Password**.
3. Di **Firestore Database**, buat database dalam *production mode*, tempel isi `firestore.rules` di tab **Rules**, lalu klik **Publish**.
4. Di **Project settings**, tambahkan aplikasi web, lalu salin `apiKey` dan `projectId` ke `FIREBASE_API_KEY` dan `FIREBASE_PROJECT_ID` di `config.js`.

Langkah 3 wajib dan perlu diulang setiap kali `firestore.rules` berubah. Kunci Firebase bisa dilihat pengunjung; aturan inilah yang melindungi data pengguna.

### Impor dari Steam (opsional)

Impor Steam hanya jalan di Vercel karena kuncinya harus berada di server.

1. Buat kunci di <https://steamcommunity.com/dev/apikey>.
2. Isikan ke Environment Variable `STEAM_API_KEY` di Vercel, lalu deploy ulang.

Pengguna memilih game yang diimpor, paling banyak 200 sekali jalan, karena tiap game memakai satu permintaan RAWG. Judul Steam dicocokkan dengan judul RAWG; yang tidak ketemu ditampilkan di akhir. Game yang sudah ada di rak hanya diperbarui jam mainnya.

### Rekomendasi AI (opsional)

Tab **Untuk kamu** di halaman Tambah hanya tampil untuk satu akun online. Paket gratis Gemini tidak boleh dibuka untuk umum: [syaratnya](https://aistudio.google.com/docs/terms) melarang aplikasi yang mungkin dipakai anak di bawah 18 tahun dan pemakaian oleh pengunjung dari Eropa.

1. Buat kunci di <https://aistudio.google.com/apikey>.
2. Salin **User UID** akunmu dari Firebase Console, di **Authentication > Users**.
3. Isikan ke Environment Variable `GEMINI_API_KEY` dan `AI_USER_ID` di Vercel, lalu deploy ulang.

Yang dikirim ke Google hanya judul, genre, status, rating, dan jam main. Di paket gratis, Google boleh memakai data itu untuk mengembangkan produknya. AI bisa mengarang atau salah mengeja judul, jadi hanya game yang judul dan tahun rilisnya cocok di RAWG yang ditampilkan.

Server Gemini gratis kadang penuh. Karena itu `api/recommend.js` mencoba beberapa model berurutan, paling lama 45 detik. Alasan tiap model gagal bisa dibaca di **Logs** Vercel.

### Deploy di Vercel

Isi `RAWG_API_KEY` di **Settings > Environment Variables**, lalu deploy. Untuk akun online, tambahkan juga `FIREBASE_API_KEY` dan `FIREBASE_PROJECT_ID`. `vercel-build.sh` membuat `config.js` dari nilai Firebase dan `AI_USER_ID`.

Kunci RAWG tidak ikut dikirim ke browser. Halaman meminta data ke `/api/rawg`, lalu `api/rawg.js` meneruskannya ke RAWG dengan kunci dari server. Hanya jenis permintaan yang dipakai aplikasi yang diterima. Jawabannya disimpan di CDN Vercel selama 6 jam, jadi pencarian yang sama lebih cepat dan menghemat kuota RAWG.

Hosting selain Vercel perlu perantara serupa.

## Mengembangkan

| Lokasi | Isi |
| :-- | :-- |
| `*.html` | Satu file untuk tiap halaman |
| `assets/js/modules/` | Logika tiap halaman |
| `assets/js/components/` | Bagian tampilan yang dipakai ulang, seperti kartu game dan dialog |
| `assets/js/*.js` | Penyimpanan, akun, sinkronisasi, RAWG API, dan hitungan statistik |
| `api/` | Perantara RAWG, Steam, dan Gemini di server Vercel |
| `assets/css/` | Gaya. Warna dan jarak diatur di `variables.css` |
| `sw.js` | Mode offline |
| `firestore.rules` | Aturan akses database |
| `tests/` | Tes logika |
| `tests/ui/` | Tes tampilan di Chrome |

- **Tes logika:** `npm test`, butuh Node.js 22 ke atas. Tidak ada pustaka yang perlu dipasang.
- **Tes tampilan:** jalankan `npm install` sekali, lalu `npm run test:ui`. Butuh Google Chrome. Alur utama dicoba di ukuran laptop dan HP: masuk, tambah, sunting, impor Steam, rekomendasi AI, cadangan, akun online, dan mode offline.
- **Data tes:** RAWG, Steam, Gemini, dan Firebase ditiru, jadi tes tidak butuh kunci, tidak memakai kuota, dan tidak menyentuh database asli.
- **Menambah file HTML, CSS, atau JavaScript:** daftarkan juga di `FILES` pada `sw.js`. Deploy ditolak bila ada yang terlewat.
- **Sinkronisasi:** halaman selalu membaca dan menulis LocalStorage, lalu `sync.js` menyamakannya dengan database. Perubahan saat offline dikirim setelah tersambung lagi. Bila dua perangkat mengubah game yang sama, isiannya digabung.

## Pembuat

[Muhammad Ramdan](https://github.com/Ramdanskuy). Data dan gambar game dari [RAWG](https://rawg.io).
