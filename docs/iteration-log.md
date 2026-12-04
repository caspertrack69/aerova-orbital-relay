# Log iterasi — AEROVA: Orbital Relay

> Bagian awal dokumen mencatat versi 1.0.0. Entri refactor 1.1.0 di bagian akhir menjelaskan perubahan setelah UI disetujui. Path source lama pada entri awal merupakan catatan historis.

Tanggal: **4 Desember 2026**. Log ini mencatat kejadian aktual yang dilaporkan atau diperiksa pada sesi implementasi. Urutan adalah urutan pekerjaan, bukan timestamp yang dikarang. Ringkasan arahan bukan kutipan verbatim kecuali dinyatakan demikian.

**Pembagian peran:** pengguna memberi tujuan portofolio dan referensi visual; agent menerjemahkannya menjadi source, melakukan pemeriksaan internal, dan memperbaiki kegagalan. Tes otomatis serta evaluasi agent tidak disebut sebagai playtest atau keputusan review manusia.

## 0. Mengikuti arah visual pengguna

**Arahan pengguna:** game 3D statis untuk peluang kerja, lalu referensi wahana/Bumi, roket/Bulan, dan launchpad. Arahan visual ini menggantikan canyon tiga lajur pada PRD awal.

**Keputusan agent:** gunakan identitas AEROVA: Orbital Relay, perjalanan peluncuran–orbit–Bulan, serta HUD periferal fuel/RCS. Durasi 75 detik, scoring, batas satu HTML, serta visual/audio berbasis kode dipertahankan.

**Bukti:** `reference-analysis.md`, `design-system.json`, `src/simulation.js`, `src/shell.html`.

**Status:** implementasi beralih ke konsep orbital. Tidak ada klaim replika pixel-perfect atau penggunaan aset gambar referensi.

## 1. Membuktikan course dapat diselesaikan

**Masalah yang diperiksa:** course tetap perlu mempunyai jalur yang dapat dikendalikan menuju seluruh signal tanpa collision. Perhitungan skor, damage, dan terminal tick harus tetap konsisten.

**Instruksi internal agent:** gunakan simulasi murni dan pilot deterministik yang mengirim input arah biasa; jangan memindahkan posisi atau mengubah skor secara langsung untuk memaksa hasil.

**Perubahan:** course berisi 20 signal; debris ditempatkan relatif terhadap course. Ditambahkan tes perilaku untuk pickup sekali, swept collision, masa kebal, depletion, batas fase, terminal tick, dan snapshot. Pilot memprediksi sedikit drift saat arah dilepas.

**Bukti:** `tests/simulation.test.mjs`, terutama tes `the actual course has a no-damage, all-20-signal route with ordinary controls`.

**Hasil tercatat:** agent implementasi melaporkan **21 tes Node lulus**. Pilot menyelesaikan 75 detik dengan **20 signal, 0 hit, 3 shield, dan 2.500 poin** pada timestep **30, 60, dan 120 Hz**.

**Batas bukti:** angka Hz adalah timestep simulasi, bukan FPS render. Pilot otomatis tidak mengukur reaction time manusia, keterbacaan objek, kesenangan bermain, atau kualitas audio.

## 2. Memperbaiki penyisipan bundle HTML

**Masalah teramati:** build awal gagal ketika bundle disisipkan dengan string replacement. Rangkaian `$&` di dalam bundle dapat ditafsirkan oleh `String.replace` sebagai token penggantian dan merusak hasil inline.

**Instruksi internal agent:** ubah penyisipan placeholder agar menerima isi bundle sebagai data literal.

**Perubahan:** `tools/build.mjs` menggunakan function replacer untuk CSS, script, dan license placeholders. String penutup script/style juga ditangani sebelum ditanam ke HTML.

**Bukti:** pemanggilan `.replace('{{SCRIPT}}', () => script)` dan replacer sejenis pada `tools/build.mjs`; pemeriksaan unresolved placeholder pada build dan `tools/check-artifact.mjs`.

**Keputusan:** pertahankan function replacer. Tidak menyatakan keberhasilan browser hanya dari keberhasilan penggabungan berkas.

## 3. Menyatukan kontrak nilai dan unit HUD

**Masalah teramati:** formatter JavaScript dan shell sempat sama-sama menyediakan unit. Hal ini berpotensi menampilkan persen ganda, suffix detik setelah waktu `mm:ss`, dan label telemetri yang tidak sesuai nilai.

**Instruksi internal agent:** tentukan pihak yang menyediakan nilai dan pihak yang menyediakan unit, lalu cocokkan ID/hook UI.

**Perubahan:**

- Fuel, RCS, dan thrust dikirim sebagai angka; shell menyediakan `%`.
- Shield dikirim sebagai angka; shell menyediakan `/ 3`.
- `time-value` menerima `mm:ss`; suffix `s` dihapus.
- Velocity memakai label `KM/H`; altitude `KM`; progres memakai `ROUTE` dan `%`.
- Indikator volume memakai ID `volume-value`, sesuai hook JavaScript.

**Bukti:** `updateHUD()` pada `src/main.js` serta elemen terkait di `src/shell.html`.

**Keputusan:** kontrak source telah disamakan. Pemeriksaan visual akhir tetap dilakukan pada build sesudah perbaikan; log ini tidak mengarang screenshot sebelum/sesudah.

## 4. Membetulkan argumen port server preview

**Masalah teramati:** port yang diminta proses preview tidak sesuai dengan argumen yang dipakai server lokal.

**Instruksi internal agent:** baca argumen CLI `--port`/`--host` secara eksplisit dan pertahankan default yang jelas.

**Perubahan:** `tools/dev-server.mjs` mengambil `--port`, kemudian `PORT`, lalu default 5173. `--host` didukung; default bind `0.0.0.0`.

**Bukti:** parser `cliArg()` dan pemanggilan `.listen(port, host, ...)` pada server.

**Keputusan:** dokumentasikan `npm run dev -- --port 8080`. Perbaikan server adalah dukungan verifikasi lokal; tidak mengubah kontrak HTML mandiri.

## 5. Menangani WebGL yang tidak tersedia pada preview cloud

**Masalah teramati:** Chrome pada preview cloud tidak dapat membuat context WebGL. Build awal mencapai state unsupported sehingga scene dan gameplay belum dapat dinilai di lingkungan itu.

**Instruksi internal agent:** pertahankan renderer Three.js untuk browser dengan WebGL 2; tambahkan jalur Canvas dengan proyeksi ruang 3D yang memakai simulasi dan kontrol yang sama.

**Perubahan:** `src/software-scene.js` diimplementasikan sebagai renderer Canvas dengan proyeksi perspektif dan pengurutan kedalaman. `main.js` memilih renderer kompatibilitas ketika WebGL tidak tersedia. Simulasi, course, skor, dan kontrol tetap memakai kode yang sama.

**Bukti:** source `src/software-scene.js` dan pemilihan renderer di `src/main.js`; observasi agent browser; laporan `AEROVA flight report` serta diagnostik `AEROVA.status()`/`AEROVA.performance()`.

**Hasil browser teramati:**

- Menu menampilkan wahana dan Bumi. Peluncuran menampilkan launchpad dan booster; orbit Bumi serta results di Bulan berhasil dirender.
- Satu run selama **75 detik waktu aktif** selesai dengan **4/20 cincin**, **bonus 500**, dan **skor akhir 900**.
- Timer pause tetap **01:13** selama settings dibuka dan mute, reduced motion, serta Low quality dicoba. Resume menampilkan countdown satu detik.
- Menahan arah kanan menggerakkan wahana; thrust mengurangi fuel. Replay mereset skor ke 0, shield ke 3, serta fuel/RCS ke 100.
- Quit mengembalikan menu; best score **900** tersimpan.
- AudioContext berstatus **`running`**. Suara belum ditinjau melalui perangkat audio fisik.

**Diagnostik satu run:** Chrome cloud, renderer Canvas, viewport **1363 × 936**, DPR **1**, preset **Balanced**. Aplikasi mencatat **4.473 sampel interval frame**, median **16,7 ms**, dan p95 **16,7 ms**. Nilai tersebut berasal dari diagnostik loop `requestAnimationFrame` aplikasi, bukan benchmark GPU, FPS universal, atau bukti performa WebGL.

**Status:** jalur fallback telah menjalankan satu misi lengkap dan alur interaksi di atas. Pengujian responsive masih berlangsung; file lokal/offline dan jalur WebGL belum dinyatakan lulus. Run ini dilakukan oleh agent melalui browser, bukan playtest manusia. Tidak ada klaim kesetaraan visual kedua renderer.

## Cara melanjutkan log

Tambahkan hanya observasi nyata dengan urutan **masalah → arahan/hipotesis → perubahan → bukti → hasil dan batasnya**. Bedakan capture dari pengukuran performa, tes otomatis dari playtest manusia, serta kemampuan source dari hasil yang sudah dilihat atau didengar. Jangan mengisi target jumlah iterasi dengan kejadian rekaan.

## 6. Memperbaiki ukuran kanvas dan keterbacaan mobile

**Masalah teramati:** pada viewport landscape 526 × 296, CSS box kanvas sudah 526 × 296 tetapi backing buffer masih 526 × 640, sehingga planet tampak terdistorsi. Teks menu portrait juga bersaing dengan bagian terang Bumi.

**Perubahan:** tambahkan `ResizeObserver` pada kanvas untuk mengikuti dimensi layout akhir, serta gradient gelap di belakang teks menu/results.

**Bukti setelah perbaikan:** inspeksi browser menunjukkan box dan buffer 526 × 296. Pada 1366 × 768, viewport, scroll size, CSS canvas dan buffer semuanya sama. Screenshot 360 × 640 dan 844 × 390 diperiksa ulang; menu dan tombol utama tetap berada di layar. Settings 360 × 640 dapat dibaca dan dioperasikan.

**Batas:** ini pemeriksaan viewport iframe, bukan sertifikasi mobile fisik atau multitouch.

## 7. Menutup state feedback dan restart

**Masalah:** class event-label dan selector CSS tidak cocok, sehingga label tidak hilang. Review audio menemukan immediate replay dapat mempertahankan akor finish sebelumnya. Tombol P juga belum mengembalikan pause dialog ke permainan.

**Perubahan:** samakan `.is-visible` / `data-kind`, reset bus audio sebelum countdown, dan tangani P pada pause dialog.

**Bukti:** di browser, teks signal yang sudah kedaluwarsa memiliki opacity 0; P menampilkan pause lalu countdown resume. Seluruh 21 tes simulasi dan artifact check tetap lulus. Reset akor ditinjau melalui lifecycle source; kualitas suara masih belum didengar secara fisik.

## 8. Batas verifikasi offline

**Percobaan:** membuka salinan HTML mandiri melalui file URL pada browser cloud.

**Hasil:** kebijakan protokol hanya mengizinkan HTTP/HTTPS sehingga navigasi ditolak sebelum file dapat diuji. Tidak ada bypass yang dicoba. Pemeriksaan artefak dan DOM menunjukkan tanpa resource script/style/media eksternal, tetapi hal ini tidak disebut sebagai uji offline nyata. QA tetap partial dan keterbatasan dicatat di README serta qa-report.json.

## Refactor 1.1.0 — kualitas source setelah persetujuan UI

**Arahan pengguna:** UI sudah sesuai; ZIP perlu memiliki kode yang mengikuti praktik pengembangan yang lebih baik.

**Temuan:** entry aplikasi mencampur state, DOM, input, storage, scheduling, dan audio. Lifecycle belum menjadi kontrak yang dapat diuji secara terisolasi. Build belum memiliki lint/format gate, parser HTML menemukan duplikasi atribut SVG, dan input waktu tidak valid dapat merusak simulasi.

**Perubahan:** menangkap baseline sebelum mengedit; memisahkan domain, session, composition root, view, input, persistence, audio, serta renderer; menambahkan kepemilikan resource dan rollback startup; menjaga CSS serta shell melalui fixture; menambah tes kegagalan dan async race yang konkret. Build dan packager memeriksa hasil akhir serta mempertahankan distribusi satu HTML.

**Bukti:** fixture `simulation-v1.json`, `audio-v1.json`, `ui-v1.json`, tes dalam `tests/`, audit pada `docs/code-quality-audit.md`, dan status aktual `qa-report.json`. Perbandingan numeric renderer dilakukan pada delapan state representatif per renderer; hal ini tidak dianggap sebagai render test GPU.

**Keputusan:** mempertahankan game/UI, tidak menambah mekanik atau mengubah course. Refactor memperbaiki pemisahan tanggung jawab, lifecycle, input aksesibel, dan kualitas release. Batas browser/GPU/perangkat fisik tetap dilaporkan secara eksplisit.
