# RasaRute untuk iPhone

RasaRute bisa dibuka dari Safari dan ditambahkan ke Layar Utama sebagai PWA. Untuk memakai akun, pesanan, status kurir, dan posisi GPS yang sama dengan web/Android, PWA harus dilayani dari server bersama dengan URL HTTPS. Ini bukan file IPA/App Store.

## Jalankan dengan data bersama

Ikuti [panduan server bersama](../SERVER_BERSAMA.md). Jika server sudah aktif:

1. Buka alamat HTTPS server di **Safari** pada iPhone.
2. Tekan **Bagikan → Tambahkan ke Layar Utama**. Aktifkan **Buka sebagai Aplikasi Web** jika muncul, lalu tekan **Tambah**.
3. Buka ikon RasaRute dan buat akun Pelanggan. Gunakan alamat contoh/lokasi publik untuk tugas.
4. Daftarkan akun Kurir di perangkat atau profil browser lain memakai kode undangan yang disetel pemilik server.

PWA mengenali API di alamat yang sama. Semua perangkat perlu menggunakan alamat server yang sama. Setelah mengunggah versi baru, buka alamat server sekali di Safari dengan internet, lalu tutup dan buka lagi ikon RasaRute.

Jika hanya mengunggah ZIP statis ke hosting file, aplikasi tetap bisa dibuka, tetapi data akan tersimpan lokal pada perangkat itu dan tidak tersinkron antarperangkat. Untuk sinkronisasi, host `server.py` beserta PWA menggunakan `Dockerfile` dan disk permanen.

## Alur pesanan dan kurir

1. Pelanggan memilih restoran dan menu, mengisi alamat tujuan, lalu membuat pesanan.
2. Kurir membuka **Pesanan**, menekan **Ambil pesanan**, lalu **Lihat alur**.
3. Kurir memperbarui tahap satu per satu: **Sedang disiapkan → Berangkat ke restoran → Tiba di restoran → Tandai pesanan sudah diambil → Mulai antar makanan → Tiba di lokasi pengantaran → Selesaikan pengantaran**.
4. Setelah bergerak, kurir dapat menekan **Kirim posisi GPS**. Pelanggan membuka pesanan; status online diperbarui otomatis kira-kira setiap 9 detik saat halaman Pesanan terbuka. **Perbarui peta** meminta rute terbaru.

Posisi hanya dibagikan saat kurir menekan tombol. Aplikasi tidak merekam GPS saat ditutup atau di latar belakang. Rute jalan memerlukan koneksi internet dan layanan OSRM.

## Navigasi dan akun

- Menu bawah: **Beranda**, **Restoran**, **Peta**, **Keranjang**, dan **Pesanan**. Keranjang disembunyikan untuk akun Kurir.
- Ketuk ikon akun di kanan atas untuk membuka **Keluar dari akun**. Keluar mencabut sesi online dan tidak menghapus pesanan.
- Rating restoran tampil sebagai label kecil agar tidak menutupi nama atau tombol rute.

## Pratinjau di komputer

`Jalankan-PWA-Lokal.cmd` membuka pratinjau lokal di `http://localhost:8765`. Pratinjau ini memakai data lokal. Untuk melihat data bersama, jalankan server online sesuai panduan utama.

## Catatan

- Gunakan kata sandi khusus untuk tugas dan jangan gunakan kata sandi akun lain.
- Server menyimpan akun, alamat pesanan, dan koordinat tujuan/GPS agar perangkat lain dapat melihat alur pengantaran. Hindari memasukkan alamat rumah yang sebenarnya.
- Untuk aplikasi iOS native atau App Store, project perlu dibungkus dan ditandatangani di Mac dengan Xcode.
