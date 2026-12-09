# Menjalankan RasaRute dengan data bersama

## Yang disimpan di server

`server.py` menyediakan akun, katalog, pesanan, penugasan kurir, tahap pengantaran, dan titik GPS terakhir. Database SQLite berada di folder `server-data` saat dijalankan di komputer atau di folder yang ditentukan oleh `DATA_DIR` saat di-host.

PWA dan web memakai server yang sama jika dibuka dari URL server HTTPS. APK Android memakai alamat yang sama setelah `online-config.js` Android diatur ke URL itu. Akun pelanggan dan kurir harus dibuat pada server yang sama. Akun dan pesanan lama yang hanya tersimpan di iPhone/Android tidak otomatis dipindahkan.

## Coba di komputer

1. Pastikan Python 3 tersedia.
2. Klik dua kali `Jalankan-Server-Bersama.cmd`.
3. Biarkan jendela server terbuka dan buka `http://127.0.0.1:8000`.
4. Daftar akun pelanggan di satu jendela browser. Daftar akun kurir di jendela privat/browser lain, pilih **Kurir**, lalu masukkan kode lokal `local-kurir-8000`.
5. Dari pelanggan, pilih restoran/menu, masukkan alamat contoh, lalu buat pesanan. Pada akun kurir, buka **Pesanan**, tekan **Ambil pesanan**, lalu lanjutkan tahapnya satu per satu.

Cara ini memakai satu database di komputer tersebut. Agar iPhone dan perangkat yang berada di luar komputer ikut memakai database yang sama, server harus di-host pada alamat publik HTTPS.

## Pasang online

Gunakan host yang dapat menjalankan `Dockerfile`, memberi alamat HTTPS publik, menyetel environment variables, dan memasang penyimpanan permanen. Langkah pokoknya:

1. Unggah project ini ke host sebagai satu service Docker.
2. Pasang penyimpanan permanen pada `/data`, lalu set `DATA_DIR=/data`. Database akan hilang jika service memakai disk sementara dan dibuat ulang.
3. Set `COURIER_SIGNUP_CODE` menjadi kode acak yang hanya diberikan kepada kurir yang kamu percaya. Server menolak pendaftaran kurir tanpa kode ini.
4. Tunggu sampai host memberikan alamat HTTPS, misalnya `https://alamat-server-kamu`. Buka alamat itu di iPhone Safari. Halaman PWA dan `/api` berasal dari service yang sama, sehingga API terdeteksi otomatis.
5. Daftarkan akun pelanggan dan kurir menggunakan alamat email contoh yang berbeda. Saat membuat akun kurir, masukkan `COURIER_SIGNUP_CODE` yang disetel di host.
6. Untuk APK Android, buka `app/src/main/assets/online-config.js` dan ubah baris berikut menjadi alamat HTTPS server tersebut:

   ```js
   window.RASARUTE_API_BASE = 'https://alamat-server-kamu';
   ```

   Lalu bangun ulang APK dengan `Buat-APK.cmd` dan pasang APK baru. PWA iPhone dan APK Android sekarang menggunakan data di server yang sama.

`design/prototype/online-config.js` hanya diperlukan jika prototype browser dijalankan dari host web lain. `Jalankan-Prototipe.cmd` membuka file lokal dan tetap memakai database lokal.

## Alur pesanan

Pelanggan membuat pesanan. Pesanan muncul pada daftar akun kurir yang belum mengambil pesanan. Kurir menekan **Ambil pesanan**; server menugaskan pesanan itu ke satu akun kurir agar kurir lain tidak dapat mengambilnya.

Kurir lalu membuka **Lihat alur** dan menekan tombol tahap berikutnya:

1. **Tandai sedang disiapkan**
2. **Berangkat ke restoran**
3. **Tiba di restoran**
4. **Tandai pesanan sudah diambil**
5. **Mulai antar makanan**
6. **Tiba di lokasi pengantaran**
7. **Selesaikan pengantaran**

Status pelanggan bergerak dari **Pesanan diterima** ke **Sedang disiapkan**, **Kurir menuju restoran**, **Kurir tiba di restoran**, **Pesanan diambil kurir**, **Dalam perjalanan mengantar**, **Kurir tiba di lokasi pengantaran**, lalu **Selesai diantarkan**. Server menolak lompatan tahap dan perubahan oleh kurir yang tidak ditugaskan.

Saat kurir menekan **Kirim posisi GPS**, posisi terbaru disimpan di server. Halaman pengantaran yang sedang terbuka memuat perubahan status/posisi otomatis kira-kira setiap 9 detik; tombol **Perbarui peta** juga memuat ulang data dan rute. GPS tidak dikirim saat aplikasi tertutup dan tidak berjalan di latar belakang.

## Keamanan dan batas

- Pakai HTTPS untuk aplikasi online. Jangan masukkan kata sandi yang dipakai di akun lain.
- Gunakan alamat contoh atau lokasi publik untuk tugas; server menyimpan alamat dan koordinat pesanan.
- Hanya kurir yang memiliki kode undangan server dapat mendaftar. Kurir hanya melihat pesanan yang belum diambil dan pesanan miliknya; pelanggan hanya melihat pesanan miliknya.
- Sesi online berlaku 90 hari sejak aktivitas terakhir. Tombol **Keluar dari akun** mencabut sesi server.
- Server ini memakai SQLite dan dirancang untuk satu service instance dengan disk permanen. Ini cukup untuk tugas/praktik kelas, belum disiapkan untuk trafik besar atau banyak server.
- Server belum di-host dari folder project ini. Sinkronisasi jarak jauh baru aktif setelah langkah hosting di atas selesai dan APK Android dibangun dengan URL yang sama.
