# Arsitektur AEROVA Orbital Relay

## Tujuan dan batas perubahan

Struktur ini memisahkan aturan permainan, alur aplikasi, dan layanan browser agar perubahan dapat ditinjau serta diuji secara terarah. Kontrak permainan tetap memakai lintasan `orbital-relay-v1`: durasi 75 detik, fase peluncuran sampai detik 8, pendekatan lunar mulai detik 43, 20 sinyal, dan skor maksimum 2.500. Nilainya berasal dari [konfigurasi domain](../src/game/config.js), sehingga HUD, audio, renderer, dan penyimpanan menggunakan acuan yang sama.

Tampilan yang telah disetujui tetap berada di `src/shell.html` dan stylesheet. Geometri, tekstur, serta suara dibuat melalui kode. Fixture regresi merekam perilaku simulasi dan jadwal sintesis sebelum refactor; perubahan keseimbangan permainan harus diperlakukan sebagai perubahan tersendiri.

## Peta tanggung jawab

| Lokasi                  | Tanggung jawab dan kepemilikan                                            |
| ----------------------- | ------------------------------------------------------------------------- |
| `src/main.js`           | Bootstrap: memasang aplikasi dan menampilkan kegagalan inisialisasi.      |
| `src/app/`              | Menghubungkan adapter, mengatur mode aplikasi, dan menjadwalkan simulasi. |
| `src/game/`             | Memiliki state misi, lintasan, gerak, tabrakan, sumber daya, dan skor.    |
| `src/core/`             | Rantai frame, pembersihan langganan/timer, serta diagnostik terbatas.     |
| `src/input/`, `src/ui/` | Menerjemahkan interaksi browser dan menampilkan proyeksi state.           |
| `src/rendering/`        | Memiliki canvas, resource grafis, kamera, dan efek visual.                |
| `src/audio/`            | Memiliki AudioContext, graph mesin, dan suara sesaat.                     |
| `src/persistence/`      | Memvalidasi preferensi dan menyimpan skor terbaik.                        |
| `tools/`, `tests/`      | Menghasilkan artefak, memeriksa kontrak, dan menjalankan regresi.         |

Domain tidak mengimpor DOM, renderer, audio, atau penyimpanan. Adapter boleh membaca konfigurasi domain. Arah dependensi ini menjaga perubahan presentasi agar tidak memindahkan otoritas skor ke UI.

## Bootstrap dan composition root

[GameApplication](../src/app/game-application.js) merupakan _composition root_: satu tempat yang membuat session, view, input, audio, renderer, preferensi, dan loop. `src/main.js` hanya memanggil `mountApplication(document)`; detail koordinasi tetap berada di aplikasi.

`mountApplication` menyimpan instance per dokumen melalui `WeakMap`, sehingga pemasangan berulang memakai instance aktif yang sama. Constructor menerima factory adapter; pengujian dapat memasang view, renderer, input, dan audio palsu tanpa menjalankan GPU atau mengganti global browser.

Aplikasi mengubah event domain menjadi feedback visual, suara, pembaruan HUD, dan hasil. Renderer tidak mengubah mode permainan. `DisposableScope` mendaftarkan listener, timer, serta disposer milik aplikasi. Pembersihan berjalan terbalik, tetap mencoba resource berikutnya ketika satu disposer gagal, dan aman dipanggil ulang.

Saat tab tersembunyi, aplikasi melepas input aktif, menjeda permainan/audio, dan menghentikan RAF. Kembali ke tab mengaktifkan loop presentasi; permainan dilanjutkan melalui tindakan pemain. Navigasi dengan back-forward cache memakai jalur jeda, sedangkan pelepasan halaman biasa menjalankan `dispose()`.

## Waktu aplikasi dan simulasi

[FrameLoop](../src/core/frame-loop.js) memiliki satu rantai `requestAnimationFrame`. Scheduler diinjeksikan; nomor generasi menolak callback lama setelah stop atau restart. Kelas ini mengukur interval frame, sedangkan [GameSession](../src/app/game-session.js) memiliki transisi `menu`, `countdown`, `playing`, `paused`, `results`, serta kondisi kegagalan.

Session mengumpulkan waktu dan memanggil simulasi dengan langkah tetap 1/60 detik, maksimal enam langkah per frame. Interval dibatasi 0,1 detik; sela lebih dari 0,6 detik saat misi aktif menghasilkan jeda. Sisa antrean dibuang setelah batas langkah tercapai. Kebijakan ini membatasi pekerjaan susulan ketika frame terlambat; waktu simulasi dapat tertinggal dari waktu nyata pada perangkat lambat.

`visualTime` terpisah dari waktu misi. Countdown dan mode aplikasi juga berada di session. Domain hanya menerima state misi, interval, dan input. Transisi yang tidak sah ditolak, dan hasil akhir diambil sebagai snapshot yang dibekukan.

## Domain dan kontrak data

API domain tersedia melalui [game/index.js](../src/game/index.js): `CONFIG`, `createRun`, `advance`, `snapshot`, `phaseAt`, dan `makeCourse`. Setiap `createRun()` menghasilkan entitas milik misi tersebut. `advance()` memutasi state itu, sehingga renderer dan UI harus memperlakukannya sebagai data baca.

Urutan penyelesaian mencakup gerak/sumber daya, tabrakan debris, kegagalan fatal, pengambilan sinyal, lalu penyelesaian misi. Urutan ini menentukan hasil ketika beberapa kejadian berdekatan. Buffer `run.events` digunakan ulang; session segera menyalin event sebelum langkah berikutnya. Interval tidak valid ditolak sebelum mencemari state.

[types.js](../src/game/types.js) mendokumentasikan `FlightInput`, `RunState`, `FlightEvent`, dan `RunResult` melalui JSDoc. Renderer mempunyai kontrak `RenderFrame` dan `GameRenderer` tersendiri. JSDoc membantu editor dan pembaca; proyek ini belum menjalankan pemeriksaan tipe statis menyeluruh.

## Input, view, dan preferensi

`InputState` melacak tombol keyboard dan pointer secara terpisah: melepas satu sumber tidak membatalkan sumber lain yang masih menahan aksi sama. `FlightInput` mengelola event browser, pointer capture, pelepasan fokus, dan perintah aplikasi. Listener dibersihkan melalui scope.

`GameView` menyimpan referensi elemen, memperbarui teks serta atribut aksesibilitas, dan mengelola dialog/feedback. Fungsi di `view-models.js` menghitung label HUD dan hasil tanpa DOM. Kecepatan serta ketinggian yang tampil merupakan telemetri arcade, bukan perhitungan mekanika orbit.

`Preferences` menormalisasi volume, boolean, dan pilihan kualitas. Skor diterima hanya sebagai bilangan bulat aman dalam batas konfigurasi; kuncinya terkait versi lintasan. `SafeStorage` menangani JSON rusak dan akses `localStorage` yang diblokir. Jika penyimpanan tidak tersedia, cache memori mempertahankan preferensi selama sesi dan label skor menggunakan status sesi. Ini tidak menjamin penyimpanan setelah halaman ditutup.

## Renderer dan kepemilikan resource

[createRenderer](../src/rendering/create-renderer.js) memilih WebGL 2 atau backend Canvas. Pemeriksaan kemampuan memakai canvas sementara. Jika constructor WebGL gagal setelah mengikat context, fallback meminta `GameView.replaceCanvas()` membuat elemen baru: context 2D tidak dipasang pada canvas yang sudah terikat WebGL.

Kedua backend memenuhi port `update`, `setQuality`, `resize`, `burst`, `getStats`, dan `dispose`. Factory geometri, planet, spacecraft, serta launchpad terpisah dari loop renderer. Resource tracker mencegah pelepasan ganda untuk resource bersama; kegagalan inisialisasi juga membersihkan alokasi parsial. Listener context dan resource grafis dilepas saat disposal.

Kehilangan context selama permainan mengarahkan aplikasi ke kondisi pemulihan. Fallback inisialisasi tidak berarti backend dapat ditukar tanpa batas saat misi berjalan. Backend Canvas menyediakan jalur kompatibilitas; kualitas gambar dan kinerja kedua backend dapat berbeda.

## Audio opsional dan asinkron

`AudioEngine` menerima factory AudioContext. Context dibuat melalui `unlock()` dari interaksi pengguna dan dipakai ulang; pemanggilan bersamaan berbagi proses resume yang sama. Aplikasi memakai nomor generasi untuk mengabaikan penyelesaian unlock yang datang setelah quit, restart, atau disposal.

Graph mesin berlangsung terus, sementara `VoicePool` membatasi suara sesaat menjadi delapan dan melepaskan yang tertua saat penuh. `update()` mengubah parameter graph yang ada tanpa membuat AudioNode per frame. `resetForRun()` membersihkan suara tertunda dan urutan nada pickup. Scope audio membersihkan alokasi parsial; kegagalan pembuatan context atau cue menghasilkan kondisi senyap tanpa menghentikan gameplay.

## Source, build, dan bukti verifikasi

Edit modul dalam `src/`, shell, dan sumber token. `tools/build.mjs` mengompilasi Tailwind, membundel JavaScript beserta Three.js melalui esbuild, menyisipkan ikon SVG serta pemberitahuan lisensi, lalu menghasilkan `index.html` dan `dist/index.html` identik. HTML keluaran memuat CSS dan JavaScript inline; pemasangan dependensi diperlukan untuk membangun ulang, bukan untuk menjalankan artefak hasil build.

`npm run verify` menjalankan lint, pemeriksaan format, tes Node, build, dan pemeriksaan artefak. `npm run package` menambahkan pengemasan berdasarkan daftar file yang diizinkan serta pembacaan ulang ZIP untuk memeriksa CRC dan kesamaan isinya.

Tes mencakup transkrip simulasi, transisi session, lifecycle adapter, penyimpanan, kontrak UI, fallback renderer, dan penjadwalan audio. Fake graph membuktikan pengelolaan serta jadwal suara, bukan kualitas suara yang terdengar. Pemeriksaan HTML mendeteksi resource eksternal yang direferensikan markup/CSS dan build menolak import eksternal; hasil tersebut tetap perlu dilengkapi pengujian browser, jaringan, GPU, perangkat input, serta pendengaran nyata. Diagnostik interval frame membantu pengamatan pada lingkungan uji, bukan jaminan performa universal.
