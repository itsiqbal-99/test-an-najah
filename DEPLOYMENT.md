# An-Najah Batam — deployment

Halaman utama yang diedit tetap `an-najah-4.html`. Versi HTML lama, `editor/`, dan `cinematic-logo/` dipertahankan untuk penggunaan lokal, tidak ikut dalam paket publik.

## Edit dan build ulang

1. Jalankan `node editor/server.mjs` dari folder proyek, buka `http://127.0.0.1:4174/`.
2. Edit dan simpan halaman seperti sebelumnya. Untuk foto baru, kompres ke WebP sebelum upload (sisi terpanjang sekitar 1920 px; kualitas 80–85). Editor belum mengompresi unggahan otomatis.
3. Jalankan `node build-site.mjs` dari folder proyek. Folder `dist/` dibuat ulang; hanya aset yang dirujuk halaman utama, CSS dan JS yang disalin, beserta lisensi dan file konfigurasi hosting.
4. Unggah isi `dist/` ke Cloudflare Pages. Untuk Direct Upload, gunakan paket ZIP production atau folder dist. Untuk Git integration, gunakan repo source, build command `node build-site.mjs`, output directory `dist`, framework preset None.
5. Tambahkan custom domain `annajahbatam.id` di Cloudflare Pages setelah domain terdaftar dan DNS aktif. Jangan unggah editor, tests, atau cinematic-logo ke public hosting.

Build memakai Node.js saja, tanpa npm install atau framework. Domain canonical, sitemap, Open Graph URL, dan Twitter image memakai `origin` di `build-site.mjs`; URL domain di JSON-LD juga disesuaikan saat build. Jika domain berubah, ubah `origin` di sana.

Favicon PNG dan ICO dibuat dari logo resmi di `assets/logo-annajah.webp` dan ikut disalin saat build. Gambar preview sosial awal adalah `assets/hero-social-v2.jpg`; apabila hero diganti lewat editor, editor akan menyesuaikan `og:image` dan build menyamakan `twitter:image`. Sebaiknya gunakan JPEG untuk preview sosial yang paling kompatibel. Cache aset satu hari; setelah mengganti aset dengan nama sama, lakukan purge cache jika perlu.

## Catatan

- Animasi splash tetap dipertahankan (jeda minimum 2,7 detik + fade 0,74 detik); ini sengaja menahan tampilan awal dan dapat mempengaruhi LCP. Jika mengutamakan skor performa, pertimbangkan mempersingkat atau menampilkan splash hanya pada kunjungan pertama.
- CSS dan JavaScript tetap readable; tidak ada penghapusan kode atau minifikasi agresif. Gunakan kompresi transport Cloudflare.
- Empat tes bawaan sudah gagal pada ZIP asli; hasil setelah optimasi tetap 26/30. Pengujian browser lokal tidak dapat dilakukan karena kebijakan lingkungan browser. Uji desktop/mobile, video, embed pihak ketiga, dan Lighthouse setelah deployment.
- Simpan ZIP original sebagai cadangan foto resolusi asli. File gambar yang dipublikasikan harus memiliki izin publikasi yang sesuai.
