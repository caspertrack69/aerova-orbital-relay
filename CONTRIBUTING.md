# Contributing

## Workflow

Gunakan rentang Node pada `package.json`, jalankan `npm ci`, lalu `npm run verify` sebelum mengirim perubahan. Untuk preview: `npm run dev`; setelah source berubah, jalankan `npm run build` dan refresh browser.

Perubahan game masuk melalui source ES modules, template HTML, serta CSS. Output generated tetap ikut dalam release agar pengguna dapat langsung memainkan HTML, tetapi harus dibangun ulang dari source.

## Batas tanggung jawab

- `src/game/` tidak mengakses DOM, storage, audio, renderer, timer, atau browser globals. Pertahankan aturan deterministik dan definisikan parameter gameplay pada konfigurasi atau data course.
- `src/app/game-session.js` memiliki transisi dan clock simulasi. `game-application.js` menghubungkan adapter dan mengelola lifecycle browser; jangan menaruh rumus gameplay atau pembuatan mesh di sini.
- `src/ui/` memiliki DOM dan formatting presentasi. Jangan mengubah state simulasi dari renderer atau view.
- Setiap listener, timer, RAF, GPU resource, AudioNode, dan observer memiliki pemilik serta jalur cleanup. `dispose()` harus aman dipanggil berulang kali; kegagalan satu disposer tidak boleh menahan cleanup lainnya.
- Gunakan kontrak parameter JSDoc pada boundary yang tidak jelas. Gunakan nama yang menyatakan peran, konstanta untuk aturan bersama, serta early return untuk state yang tidak berlaku. Hindari wrapper dan komentar yang sekadar mengulang nama fungsi.
- Untuk async work, periksa apakah pemilik/run masih aktif sebelum menerapkan hasil. Jangan mempertahankan cue audio milik run lama setelah quit atau restart.

## UI dan aturan yang sudah disetujui

Rilis 1.1.0 mempertahankan shell, token, urutan deklarasi CSS, course, skor, dan synthesis cue versi awal. Refactor source tidak menjadi alasan mengubah layout, copy, atau pacing.

`tests/fixtures/ui-v1.json` menyimpan fingerprint semantik baseline. `simulation-v1.json` dan `audio-v1.json` mencatat perilaku sebelum refactor. Jangan memperbarui fixture hanya agar tes lolos. Perubahan baseline memerlukan perubahan produk yang disengaja, penjelasan di changelog, serta pemeriksaan visual/perilaku yang relevan.

Jika course atau aturan skor berubah, perbarui `courseVersion` agar best score lintas course tidak tercampur. Uji finish bonus, hasil terminal, collision, dan resource setelah perubahan aturan.

## Verifikasi yang sesuai perubahan

```bash
npm run lint
npm run format:check
npm test
npm run build
npm run check
```

`npm run verify` menggabungkan seluruh perintah tersebut. Tes baru harus menangkap perilaku atau risiko nyata: bukan hanya memeriksa bahwa fungsi memanggil implementasinya sendiri. Adapter injeksi dipakai untuk menguji lifecycle tanpa memerlukan GPU, DOM palsu, atau browser globals yang diubah secara global.

Perubahan interaksi tetap perlu diperiksa pada browser nyata. Uji menu, satu flight, pause/resume, settings, restart, dan ukuran layar yang terdampak. Untuk perubahan WebGL/audio/touch, catat perangkat serta jalur yang benar-benar diuji. Mocks tidak membuktikan kualitas render GPU, suara terdengar, atau input sentuh fisik.

## Release

Perbarui `CHANGELOG.md` dan bukti aktual pada `qa-report.json`, lalu jalankan `npm run package`. Packager memakai daftar source yang diizinkan, timestamp tetap, verifikasi CRC, dan pembandingan isi hasil ekstraksi. Jangan sertakan `node_modules`, environment files, riwayat git, atau capture internal.

GitHub Actions menjalankan quality gate sebelum deployment. Dokumentasikan batas QA yang tersisa dengan tepat; jangan mengganti status menjadi lulus untuk pengujian yang belum dijalankan.
