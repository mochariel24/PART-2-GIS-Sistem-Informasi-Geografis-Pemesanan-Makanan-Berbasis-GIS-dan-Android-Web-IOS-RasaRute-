# GIS Ardiyanti — RasaRute

Aplikasi pemesanan makanan berbasis GIS untuk wilayah Bandung Utara. Project dibuat mengikuti spesifikasi pada `Tugas GIS berbasis Android (1).docx`; tersedia untuk Android, web, dan iPhone melalui Safari.

## Membuka project

1. Install Android Studio versi terbaru yang mendukung Android Gradle Plugin 8.7 dan JDK 17. Di Android Studio buka **File > Settings > Build, Execution, Deployment > Build Tools > Gradle**, lalu pilih Gradle JDK 17. Unduh JDK 17 dari pengaturan Android Studio bila belum tersedia.
2. Install **Android SDK Platform 35** dan Android SDK Build Tools dari **Tools > SDK Manager**.
3. Buka folder `GIS ARDIYANTI - Pemesanan Makanan Berbasis GIS dan Android` melalui Android Studio.
4. Tunggu Gradle Sync. Gradle Wrapper mengunduh Gradle 8.9 saat pertama dipakai, sehingga perlu internet.
5. Pilih emulator Android atau hubungkan ponsel dengan USB debugging aktif.
6. Tekan **Run**. Beri izin lokasi ketika aplikasi meminta GPS.

Project menggunakan Kotlin, minSdk 26, SQLite lokal sebagai penyimpanan bawaan Android, Android WebView Asset Loader, Leaflet, dan tile OpenStreetMap. Jika `online-config.js` diatur ke URL server bersama, aplikasi mengirim akun/pesanan ke server itu. Peta dan rute jalan membutuhkan internet.

APK debug versi 1.4 pernah dibangun untuk uji lokal. APK, arsip PWA, serta folder hasil rilis adalah artefak build dan sengaja tidak diunggah ke GitHub. Bangun APK dari Android Studio atau `Buat-APK.cmd`; untuk membuat paket PWA, gunakan isi `ios-pwa/`. Untuk memakai data bersama, set URL HTTPS server pada `app/src/main/assets/online-config.js` lalu bangun APK ulang.

Untuk membangun ulang, pilih **Build > Build APK(s)** atau jalankan `Buat-APK.cmd`.

## Menjalankan tanpa Android Studio

- Untuk membuka pratinjau UI di browser, klik dua kali `Jalankan-Prototipe.cmd`.
- Di komputer asal, JDK 17 dan Android Command-line Tools tersedia sebagai alat lokal. Folder alat tersebut tidak masuk GitHub. Pada hasil clone, pasang JDK 17 dan Android SDK Platform 35 melalui Android Studio sebelum memakai script Windows; Gradle Wrapper mengunduh Gradle 8.9 saat pertama dijalankan.
- Setelah SDK siap, klik `Buat-APK.cmd` untuk membangun APK lewat Gradle Wrapper, atau `Jalankan-di-HP.cmd` untuk memasang dan membuka APK di ponsel melalui USB debugging.
- `Jalankan-Emulator.cmd` membangun APK, membuat dan memulai emulator Android 35, lalu memasang serta membuka aplikasinya. Virtualisasi CPU perlu aktif.

Detail dan batas setiap cara ada pada [JALANKAN_TANPA_ANDROID_STUDIO.md](JALANKAN_TANPA_ANDROID_STUDIO.md).

## Menjalankan di iPhone

Versi Safari/PWA ada di `ios-pwa/`. Untuk data yang sama pada iPhone, web, dan Android, jalankan/host `server.py` dengan disk permanen dan pakai satu URL HTTPS bersama. Langkah lengkap ada di [SERVER_BERSAMA.md](SERVER_BERSAMA.md). PWA mendeteksi API jika dibuka dari server itu; APK Android perlu URL yang sama di `app/src/main/assets/online-config.js` sebelum dibangun ulang. Tanpa server bersama, aplikasi tetap memakai penyimpanan lokal pada perangkat.

## Akun dan alur

Buat akun lewat tab **Daftar akun** sebagai Pelanggan atau Kurir. Pelanggan memilih restoran/menu dan membuat pesanan. Kurir mengambil pesanan, lalu menekan tahap berikutnya: **Sedang disiapkan**, **Kurir menuju restoran**, **Kurir tiba di restoran**, **Pesanan diambil kurir**, **Dalam perjalanan mengantar**, **Kurir tiba di lokasi pengantaran**, dan **Selesai diantarkan**. Posisi GPS dibagikan saat kurir menekan **Kirim posisi GPS**.

## Struktur

- `app/src/main/java/.../MainActivity.kt` — izin lokasi, WebView, SQLite, bridge UI.
- `app/src/main/assets/` — UI mobile dan logika katalog/pesanan/peta.
- `server.py`, `Dockerfile` — API dan server PWA untuk data online bersama.
- [SERVER_BERSAMA.md](SERVER_BERSAMA.md) — cara menjalankan, meng-host, dan memakai alur kurir.
- `docs/` — audit tugas, analisis, flowchart, ERD, pengujian, laporan, dan storyboard video.
- `design/` — panduan frame UI dan prototype browser untuk referensi Figma.
- `docs/references/` — gambar referensi yang tertanam pada dokumen tugas.

## Catatan implementasi

Haversine menghitung jarak garis lurus untuk rekomendasi. OSRM utama dan cadangan mengembalikan rute jalan jika terjangkau. Jika jaringan rute tidak tersedia, peta tetap menunjukkan titik asal dan tujuan serta memberi pemberitahuan.

Rincian kesesuaian dan bagian yang masih perlu dilengkapi terdapat pada [Audit Ketentuan](docs/AUDIT_KETENTUAN.md). Jawaban pertanyaan evaluasi ada pada [JAWABAN_EVALUASI.md](docs/JAWABAN_EVALUASI.md).

Prototype browser dapat dibuka melalui [design/prototype/index.html](design/prototype/index.html). Foto katalog ada di `app/src/main/assets/images/food/`; sumbernya tercatat pada [REFERENSI_FOTO.md](docs/REFERENSI_FOTO.md). Berkas Figma belum dibuat; [FIGMA_SPEC.md](design/FIGMA_SPEC.md) memuat ukuran frame dan aturan visual.
