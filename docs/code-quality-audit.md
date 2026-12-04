# Audit kualitas kode — 1.1.0

Tanggal: **4 Desember 2026**, Asia/Bangkok. Tujuan rilis ini adalah memperbaiki maintainability dan reliability source sambil mempertahankan UI serta course yang sudah disetujui. Catatan ini menjelaskan perubahan yang benar-benar ada dalam source, bukan penilaian bersertifikat atau klaim bahwa semua risiko sudah hilang.

## Temuan awal dan tindakan

| Temuan versi awal                                                               | Perubahan source                                                                             | Alasan dan bukti yang dapat direview                                                                                                         |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `main.js` memiliki state, DOM, input, audio, storage, dan scheduling sekaligus  | Bootstrap kecil; controller `GameApplication`; `GameSession`; adapter view/input/preferences | Pengujian state dan controller dapat berjalan tanpa DOM atau renderer nyata; lihat `tests/session.test.mjs` dan `tests/application.test.mjs` |
| Aturan dan angka gameplay tersebar bersama implementasi                         | Modul domain terpisah; `CONFIG` dan data course menjadi sumber aturan                        | Fixture sebelum refactor membandingkan course, state, event, dan hasil terminal; `tests/simulation-regression.test.mjs`                      |
| Nilai delta tidak valid bisa memasukkan `NaN` ke state                          | Boundary simulasi menolak waktu nonfinite/nonangka                                           | Kasus regresi pada input waktu; simulasi tidak berubah oleh input yang ditolak                                                               |
| Cleanup listener, RAF, observer, dan partial startup belum menjadi satu kontrak | Disposable scope, frame loop dengan generation guard, rollback startup                       | Tes callback RAF lama, double start/dispose, disposer melempar, hidden tab, dan remount setelah gagal                                        |
| Async audio dan alokasi node dapat tertinggal ketika run/pemilik berubah        | Shared unlock promise, guard identitas context/run, scope node, voice pool maksimum delapan  | Tes concurrent unlock, partial failure, dispose saat resume pending, restart, serta cue lama setelah quit                                    |
| Input tombol UI hanya mengandalkan pointer; shortcut browser bisa ikut diproses | Aktivasi hold Space/Enter, ownership per sumber input, modifier guard                        | Tes input simultan, release/blur/cancel, serta Ctrl/Meta/Alt; Shift tetap menjadi thrust                                                     |
| Storage bergantung pada akses browser yang dapat gagal                          | Validasi record, nilai terbatas, cache sesi setelah kegagalan baca/tulis                     | Tes storage ditolak, JSON rusak, tipe salah, course key, dan best score                                                                      |
| Konstruksi scene dan disposal bercampur                                         | Factory geometri/planet terpisah; tracker resource dan renderer factory                      | Tes renderer contract, fresh-canvas fallback, context loss, dan cleanup idempotent                                                           |
| Build memasukkan atribut `aria-hidden` tambahan pada SVG yang sudah memilikinya | Mempertahankan atribut SVG resmi dan menambah metadata tanpa duplikasi                       | Parser HTML final menolak parse error; bentuk/path ikon tidak diganti                                                                        |
| Build/packaging belum memiliki quality gate menyeluruh                          | ESLint, Prettier, parsed artifact check, deterministic ZIP, CI                               | `npm run verify` dan `npm run package`; tes tooling memeriksa escaping, path, server, dan isi archive                                        |

Pemisahan dilakukan berdasarkan tanggung jawab dan resource yang dimiliki. Tidak ada framework baru, service container, backend, atau protokol event global yang diperlukan untuk refactor ini.

## Cara menjaga UI yang sudah disetujui

Salinan baseline diambil sebelum refactor. `tests/fixtures/ui-v1.json` menyimpan fingerprint untuk tiga kontrak:

1. Struktur shell HTML: elemen, atribut, urutan, dan isi teks, dengan indentasi yang dinormalisasi.
2. Deklarasi UI CSS dalam urutan cascade aslinya, setelah normalisasi format.
3. Nilai design system, dibandingkan secara semantik.

Stylesheet lama dibagi tepat pada batas bagian, lalu diimpor dalam urutan semula: foundation, menu, flight, overlays, responsive. Formatter diperintahkan menjaga whitespace HTML secara ketat dan tidak memformat placeholder embedded script/style. Source fixture tidak diperbarui untuk membenarkan perubahan tampilan.

Perubahan aksesibilitas yang disengaja berada di boundary view/build: meter memiliki semantik progressbar, tombol arah/thrust mendukung aktivasi keyboard, dan duplikasi atribut SVG dihapus. Tidak ada perubahan layout, warna, typography, copy, ikon, atau komposisi game yang direncanakan pada rilis ini.

Kontrak source bukan pixel comparison GPU. Inspeksi visual browser tetap diperlukan; hasil browser rilis ada pada `qa-report.json`.

## Cara menjaga gameplay dan suara

Fixture simulasi ditangkap dari implementasi awal, sebelum source diganti. Tiga transcript membandingkan course dan checkpoint lengkap: penyelesaian idle, steering sampai shield habis, dan thrust terus-menerus sampai fuel habis. Tes awal tetap memeriksa collision, refill, finish bonus, hasil immutable, dan pilot kontrol biasa pada timestep 30/60/120 Hz.

Course, durasi 75 detik, 20 cincin, skor maksimum 2.500, resource, serta fase launch/orbit/lunar dipertahankan. Satu detail timing lama dipertahankan: frame yang mengakhiri countdown juga dapat menjalankan langkah simulasi pertamanya. Ini dibatasi fixed timestep dan tercakup pada pengujian sesi; countdown bukan bagian dari durasi misi yang ditampilkan.

Fixture audio merekam sebelas jadwal cue serta sampel noise dari engine awal. Tes membandingkan frekuensi, envelope, filter, bus, dan waktu start/stop melalui graph terisolasi. Bukti ini menjaga parameter synthesis, tetapi tidak berarti suara telah didengar atau dinilai pada speaker/headphone.

Transformasi dan perintah rendering baseline juga dibandingkan pada delapan state representatif untuk masing-masing jalur Canvas dan WebGL melalui harness terisolasi saat refactor. Parameter kamera, geometri, material, posisi planet, dan urutan/perintah gambar yang dibandingkan tetap sama. Perbandingan tersebut merupakan bukti numerik, bukan validasi visual GPU. Tes renderer dalam repository berfokus pada kontrak dan kepemilikan resource yang harus tetap berlaku.

## Lifecycle yang dapat ditelusuri

`GameApplication` adalah pemilik adapter. Listener, timer, dan observer didaftarkan pada scope yang dibersihkan dalam urutan terbalik. Frame loop membatalkan callback aktif serta menolak callback dari generation lama. Hidden page menghentikan RAF dan mem-pause sesi; kembalinya halaman tidak mempercepat waktu misi yang terlewat.

Quit, restart, pause, finish, dan dispose membatalkan hak async unlock lama untuk memainkan cue. Renderer menyimpan resource yang harus dibuang; fallback memakai canvas baru ketika context sebelumnya sudah mengikat tipe lain. Startup yang gagal melepas owner yang sudah berhasil dibuat dan menghapus mount sehingga retry tidak terhalang instance setengah aktif.

Aturan tersebut dijaga oleh tes perilaku, termasuk kegagalan yang disengaja. Tidak diperlukan perubahan UI untuk mengamati dan memperbaiki ownership resource.

## Release dan batas bukti

Hasil verifikasi aktual, jumlah tes, hash HTML, serta pemeriksaan browser disimpan pada [qa-report.json](../qa-report.json). Build menghasilkan `index.html` dan `dist/index.html` identik. Artefak HTML diparse untuk memeriksa ID, atribut, placeholder, inline script/style, notice, dan ketiadaan referensi aset eksternal pada markup/CSS. Pemeriksaan packaging tidak menggantikan browser yang benar-benar dijalankan tanpa jaringan.

Packager memakai daftar source yang diizinkan, urutan file stabil, timestamp tetap, dan checksum CRC. Setiap file archive dibaca kembali dan dibandingkan byte-nya dengan source sebelum ZIP diserahkan. Lockfile dan dependency development disertakan sebagai metadata pemasangan; `node_modules` tidak dimasukkan.

Status QA tetap mengakui batas lingkungan: WebGL/GPU, audio yang terdengar, multitouch fisik, cross-browser, dan offline penuh belum semuanya diperiksa. Konfigurasi workflow GitHub yang disertakan juga belum sama dengan bukti bahwa deployment remote telah berjalan.

## Titik masuk untuk reviewer

Mulai dari `src/main.js`, lalu `src/app/game-application.js` untuk melihat komposisi. Baca `src/app/game-session.js` untuk state/time, `src/game/index.js` untuk API domain, dan `src/game/types.js` untuk kontrak. Pilih adapter lain sesuai area review. Dokumentasi hubungan modul ada pada [architecture.md](architecture.md), sementara [CONTRIBUTING.md](../CONTRIBUTING.md) menjelaskan workflow perubahan berikutnya.
