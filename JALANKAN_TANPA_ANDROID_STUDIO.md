# Menjalankan RasaRute tanpa Android Studio

## Buka prototipe sekarang

Klik dua kali `Jalankan-Prototipe.cmd`. Ini membuka prototipe interaktif di browser. Prototipe membantu melihat alur dan tampilan, tetapi bukan APK Android dan tidak menyimpan pesanan ke SQLite aplikasi.

## Siapkan aplikasi Android native

Untuk membangun dari source hasil clone GitHub, pasang JDK 17 dan Android SDK Platform 35 melalui Android Studio terlebih dahulu. Folder alat JDK yang dipakai pada komputer asal sengaja dikecualikan dari GitHub karena ukurannya besar.

Pada komputer asal, JDK Temurin 17 dan Android Command-line Tools tersimpan di:

- `tools/jdk-17/` di folder proyek.
- `C:\ARDIYANTI\android-sdk\cmdline-tools\latest/`.
- Gradle Wrapper 8.9 sudah diunduh dan berhasil dijalankan dengan JDK 17; cache ada di `C:\ARDIYANTI\.gradle-cache/`.

Klik dua kali `Siapkan-SDK.cmd`. Script menampilkan lisensi Android satu per satu; baca dan setujui sendiri hanya jika Anda setuju. Setelah lisensi disetujui, script memasang Android SDK Platform 35, Build Tools, Platform Tools, Android Emulator, dan image emulator Android 35. Internet diperlukan. Lisensi tidak disetujui otomatis.

## Jalankan pada ponsel

1. Aktifkan **Opsi pengembang** dan **USB debugging** di ponsel, lalu hubungkan dengan kabel USB.
2. Klik dua kali `Jalankan-di-HP.cmd` dan setujui pesan USB debugging di layar ponsel.
3. Script membangun APK dengan Gradle Wrapper, memasangnya melalui ADB, lalu membuka aplikasi.

Di Indonesia, untuk APK tugas yang belum terdaftar, pemasangan melalui ADB tetap didukung. Gunakan script USB ini jika pemasangan dengan mengetuk file APK menampilkan perlindungan sideload tambahan ([panduan verifikasi Android](https://developer.android.com/developer-verification/guides?hl=id)).

Jika hanya ingin membuat APK, klik `Buat-APK.cmd`. Hasilnya ada di `app/build/outputs/apk/debug/app-debug.apk`.

## Jalankan pada emulator

Setelah `Siapkan-SDK.cmd` selesai, klik `Jalankan-Emulator.cmd`. Script memeriksa akselerasi, membangun APK, membuat perangkat virtual bila belum ada, menunggu emulator siap, memasang aplikasi, lalu membukanya. Folder data emulator berada di `C:\ARDIYANTI\.android\avd/`. Pemeriksaan pada komputer ini melaporkan akselerasi belum tersedia. Aktifkan virtualisasi CPU di BIOS/UEFI dan fitur Windows Hypervisor Platform, lalu restart Windows sebelum mencoba lagi. Cara yang bisa digunakan sekarang adalah `Jalankan-di-HP.cmd` pada ponsel yang terhubung lewat USB.

Script Windows pada folder ini memakai susunan alat lokal komputer asal. Sesudah clone di komputer lain, gunakan Android Studio atau sesuaikan `JAVA_HOME` dan `ANDROID_HOME` di script sebelum menjalankannya. Gradle Wrapper mengunduh Gradle serta dependensi AndroidX pada build pertama. Peta dan layanan rute juga memerlukan internet.
