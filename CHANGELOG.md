# Changelog

## 1.1.0 — 2026-12-04

Refactor kualitas source dan release tooling, mengikuti permintaan pemilik untuk mempertahankan UI yang sudah disetujui.

### Struktur

- Memisahkan bootstrap, controller aplikasi, state machine sesi, domain gameplay, DOM view, input, renderer, audio, storage, dan lifecycle utilities.
- Menguraikan renderer ke geometri wahana/launchpad, planet, shader, proyeksi, dan resource management; mempertahankan transformasi dan parameter visual baseline.
- Membagi stylesheet ke lima bagian dalam urutan cascade semula. Token dan struktur UI dipertahankan.
- Menyediakan adapter eksplisit untuk pengujian controller dan rendering, kontrak JSDoc, serta konfigurasi gameplay terpusat.

### Perbaikan

- Menolak delta waktu tidak valid sebelum merusak state simulasi.
- Menjamin satu RAF chain, cleanup idempotent, penghentian scheduling saat halaman tersembunyi, serta rollback startup yang gagal.
- Menangani audio resume yang terlambat, unlock bersamaan, partial allocation failure, batas voice, dan reset suara setiap run.
- Menjaga sumber keyboard/pointer tetap independen; melindungi shortcut Ctrl/Meta/Alt dan mendukung hold Space/Enter pada tombol arah/thrust.
- Memvalidasi settings/best score dan mempertahankan fallback sesi saat storage ditolak.
- Menghindari duplikasi atribut ARIA pada SVG saat build; menambahkan semantik progressbar pada meter tanpa mengubah tampilan.
- Membuat preview server membatasi path pada project root, dengan pemeriksaan realpath/symlink dan metode HTTP yang didukung.

### Quality dan delivery

- Menambahkan ESLint, Prettier, fixture regresi gameplay/audio/UI, serta tes lifecycle, controller, storage, input, rendering, dan tooling.
- Membuat build bebas timestamp/machine path, memvalidasi HTML dengan parser, dan membuat ZIP deterministik yang diperiksa kembali.
- Menambahkan quality workflow pull request dan gate verifikasi pada workflow Pages.
- Memperbarui README, panduan kontribusi, arsitektur, dan audit kualitas kode.

### Batas yang tetap berlaku

Jalur browser Canvas/HTTP diperiksa sesuai laporan QA rilis. Validasi GPU WebGL, kualitas audio yang didengar, perangkat sentuh fisik, cross-browser, dan eksekusi offline penuh tidak digantikan oleh unit tests. Lihat `qa-report.json` untuk bukti dan status aktual.

## 1.0.0 — 2026-12-04

Versi awal Orbital Relay: misi 75 detik, 20 cincin, tiga shield, thrust/fuel/RCS, WebGL dengan fallback Canvas, audio prosedural, UI responsif, dan distribusi satu HTML. Log iterasi awal tersedia di `docs/iteration-log.md`.
