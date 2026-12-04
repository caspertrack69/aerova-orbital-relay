# Catatan implementasi awal — AEROVA: Orbital Relay 1.0.0

> Dokumen ini merekam implementasi dan pengujian **versi 1.0.0 sebelum refactor**. Nama modul dan angka build di bawah bersifat historis. Arsitektur 1.1.0 ada pada [architecture.md](architecture.md), perubahan source pada [code-quality-audit.md](code-quality-audit.md), dan hasil build terbaru pada [qa-report.json](../qa-report.json).

Tanggal catatan: **4 Desember 2026**. Catatan ini menjelaskan source yang diperiksa dan keputusan implementasi, bukan laporan kelulusan seluruh QA.

## 1. Acuan dan urutan keputusan

PRD awal berjudul **AEROVA: Signal Run** merencanakan hovercraft tiga lajur dalam canyon. Arahan visual berikutnya dari pengguna memberi referensi wahana dengan Bumi, roket dengan Bulan, dan peluncuran dari launchpad. Implementasi mengikuti arahan terbaru menjadi **AEROVA: Orbital Relay**.

Tidak ada ekstraksi model, tekstur planet, logo, atau suara dari gambar referensi. [Reference analysis](../reference-analysis.md) mencatat elemen komposisi yang menginspirasi adaptasi; [design system](../design-system.json) membedakan keputusan yang diinferensikan dari bukti visual. Mobile, menu, results, settings, serta case study merupakan desain proyek ini.

## 2. Pemetaan terhadap PRD awal

| Keputusan awal                                       | Status                        | Implementasi dan alasan                                                                                                 |
| ---------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Karya portofolio game yang playable                  | Dipertahankan                 | Menu langsung menuju permainan; About tidak menghalangi Play                                                            |
| Satu HTML, tanpa backend atau runtime asset download | Dipertahankan                 | CSS, bundle, SVG, serta notice ditanam saat build                                                                       |
| Durasi 75 detik aktif                                | Dipertahankan                 | Countdown dan pause terpisah dari simulation clock                                                                      |
| Tiga shield, cincin 100 poin, finish bonus 500       | Dipertahankan                 | 20 cincin; maksimum 2.500 poin; bonus hanya sekali                                                                      |
| Course tetap dan best score terpisah per versi       | Dipertahankan                 | `orbital-relay-v1`; positions dan encounter deterministik                                                               |
| Collision kontinu, masa kebal, snapshot terminal     | Dipertahankan                 | Swept collision debris, satu detik invulnerability, hasil immutable                                                     |
| Audio dibuat melalui kode                            | Dipertahankan                 | Oscillator, noise buffer, filter, envelope, dan engine loop                                                             |
| Keyboard/touch, pause, settings, reduced motion      | Dipertahankan                 | DOM semantik dan dialog native di atas canvas                                                                           |
| Hovercraft canyon tiga lajur                         | Diubah oleh referensi terbaru | Wahana orbital; launchpad, Bumi, dan Bulan menjadi visual utama                                                         |
| Satu press memindahkan satu lane                     | Diubah                        | Input arah kontinu pada bidang x/y, dengan acceleration/damping dan batas posisi                                        |
| Tidak ada thrust/fuel                                | Diubah untuk adaptasi orbital | Thrust memakai fuel; steering memakai RCS; cincin mengisi keduanya                                                      |
| Semua waktu merupakan fase menghindar                | Diubah                        | Delapan detik awal adalah automatic launch; kontrol aktif sesudahnya                                                    |
| WebGL-only dengan layar unsupported                  | Diperluas                     | WebGL 2 tetap renderer utama; Canvas projected 3D menjadi fallback yang telah menjalankan misi lengkap di preview cloud |
| Rubrik internal ≥85/100                              | Belum dinilai                 | Tidak ada skor review manusia atau angka kualitas yang dibuat untuk mengisi target                                      |

PRD lama tidak boleh digunakan untuk menganggap mekanik tiga lajur masih berlaku. Aturan implementasi aktual dibaca dari `src/simulation.js` dan kontrak input di `src/main.js`.

## 3. Aturan aktual yang perlu dijaga

- Phase logis: `launch` sebelum 8 detik, `orbit` mulai 8 detik, `lunar` mulai 43 detik. Misi selesai pada 75 detik. Transisi visual boleh halus melintasi batas logis.
- Course memiliki 20 cincin, dimulai setelah peluncuran; cincin terakhir pada detik 72. Debris tidak mengganggu automatic launch atau penutup setelah detik 72.
- Gerak maju dan waktu encounter tetap. Thrust meningkatkan kecepatan kontrol x/y dan efek mesin; tidak mengubah jadwal course.
- Fuel awal/maksimum 100: pemakaian dasar 0,48 per detik; ketika thrust 3,1 per detik. Damage mengurangi 5 fuel. Cincin memulihkan 3 fuel.
- RCS awal/maksimum 100: steering mengurangi 0,85 per detik; tanpa steering pulih 0,7 per detik. Cincin memulihkan 5 RCS. RCS nol membuat kontrol 65% dari respons dasar.
- Collision debris diproses sebelum pickup. Shield atau fuel habis menghasilkan fail sebelum pickup/bonus pada tick yang sama. Tes terminal memakai fixture khusus; course final tidak menambahkan hazard mendadak pada finish.
- Cincin hanya dihitung sekali. Melewatkan cincin berarti tidak mendapatkan skor/refill, tanpa penalti shield.
- Angka velocity/altitude pada HUD adalah **telemetri arcade presentasional**, bukan hasil integrasi orbit atau simulasi fisika dunia nyata. `ROUTE` menunjukkan progres misi dalam persen.

## 4. Arsitektur dan packaging

`simulation.js` tidak bergantung pada browser. `main.js` mengatur input, state, audio, renderer, UI, storage, dan satu loop frame. Pemisahan ini membuat aturan dapat diuji tanpa menyamakan hasil tes Node dengan perilaku browser.

`scene.js` menggunakan Three.js untuk geometri wahana, planet, launchpad, pencahayaan, dan efek. Texture yang diperlukan dibentuk oleh kode, termasuk canvas prosedural; tidak menggunakan gambar referensi. `software-scene.js` menyediakan renderer kompatibilitas dengan proyeksi perspektif dan pengurutan kedalaman melalui Canvas. Keduanya menerima state simulasi yang sama. `audio.js` menyediakan synthesis serta pengelolaan lifecycle suara.

Build menjalankan generator token, Tailwind CLI, lalu esbuild dalam format IIFE. Heroicons resmi dipilih dari dependency lokal dan disisipkan sebagai SVG. Semua hasil dimasukkan ke `src/shell.html`, kemudian ditulis identik ke `index.html` dan `dist/index.html`. Insert bundle memakai function replacer agar rangkaian seperti `$&` tidak ditafsirkan sebagai instruksi penggantian string.

`assets/css/app.css` dan `components.html` adalah berkas pendamping pengembangan. Keduanya tidak diminta oleh HTML game pada runtime. `.nojekyll` adalah metadata deployment.

## 5. Lifecycle dan batas lingkungan

Audio diaktifkan melalui gesture pengguna. UI tetap dapat digunakan ketika audio tidak tersedia. Storage dibaca melalui wrapper yang menangani exception dan nilai tidak sah. Best score dibatasi sesuai skor maksimum course.

Blur/hidden mem-pause run, membersihkan input, dan menghentikan audio gameplay. Run tidak dilanjutkan otomatis setelah tab kembali. Repeated restart menggunakan instance aplikasi yang sama dan membuat state run baru.

Chrome pada preview cloud tidak menyediakan context WebGL. Aplikasi kemudian memilih `software-scene.js`, dan jalur Canvas berhasil menampilkan menu dengan wahana/Bumi, launchpad dengan booster, orbit, serta results pada pendekatan Bulan. Satu run browser selesai dalam 75 detik aktif dengan 4 cincin, bonus 500, dan skor 900. Jalur WebGL belum dapat diverifikasi dalam lingkungan tersebut.

Pause teramati menahan timer pada 01:13 selama settings dibuka dan mute, reduced motion, serta Low quality diubah. Resume memberi countdown satu detik. Input kanan menggerakkan wahana dan thrust memakai fuel. Replay mengembalikan skor 0, tiga shield, dan kedua resource ke 100. Quit kembali ke menu; best score 900 tersimpan.

## 6. Bukti yang tersedia dan yang belum tersedia

| Area                               | Bukti/status saat catatan ini ditulis                                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Simulasi                           | 21 tes Node dilaporkan lulus oleh agent implementasi; sumber tes ada di `tests/simulation.test.mjs`                          |
| Fairness dasar course              | Pilot kontrol biasa mencapai 20 cincin dan nol hit pada timestep 30/60/120 Hz                                                |
| Integritas sumber UI               | Required ID diperiksa; unit HUD diperbaiki agar tidak terduplikasi                                                           |
| Build                              | Kegagalan placeholder string telah diperbaiki pada alat build                                                                |
| WebGL cloud                        | Context tidak tersedia; renderer utama belum diuji berhasil pada lingkungan ini                                              |
| Fallback renderer                  | Canvas projected 3D menampilkan seluruh fase; satu run aktif 75 detik selesai dengan skor 900                                |
| Kontrol dan lifecycle browser      | Pause 01:13, settings, mute, reduced motion, Low quality, resume, arah kanan, thrust, replay, Quit, dan best score diperiksa |
| Diagnostik interval frame          | 4.473 sampel; median 16,7 ms, p95 16,7 ms; Chrome cloud, Canvas, 1363 × 936, DPR 1, Balanced                                 |
| Responsive                         | QA sedang berlangsung; tidak ada klaim seluruh viewport lulus                                                                |
| Pembukaan file lokal dan offline   | Belum diuji                                                                                                                  |
| Audio                              | AudioContext `running`; kualitas suara pada speaker/headphone belum ditinjau                                                 |
| Playtest manusia dan GPU benchmark | Belum dilakukan; diagnostik loop aplikasi bukan pengganti keduanya                                                           |

Hasil pilot otomatis menunjukkan adanya jalur yang dapat dilalui oleh kontrol game. Run browser merupakan interaksi nyata oleh agent, bukan playtest manusia. Kedua bukti ini belum membuktikan seluruh jalur pilihan pemain sama mudahnya atau bahwa hazard selalu terbaca pada setiap ukuran layar. Angka interval frame adalah diagnostik aplikasi pada konfigurasi di atas; jangan mengubahnya menjadi klaim FPS universal.

## 7. Lisensi dan penyerahan

Game utama diserahkan sebagai satu HTML. Source, manifests, katalog, tests, dan dokumentasi dapat disertakan untuk portofolio/repository. Proyek memakai `LICENSE` MIT; notices dependency ada di `licenses/` dan HTML. Review lisensi proyek sebelum publikasi bila pemilik ingin model distribusi berbeda. Tidak ada publikasi atau pengiriman lamaran yang dianggap selesai hanya karena workflow tersedia.

## 8. Penutupan QA

Build akhir berukuran 758.015 byte. Seluruh 21 tes simulasi dan artifact check kembali lulus setelah perbaikan UI/lifecycle. Pemeriksaan orientasi menemukan backing buffer kanvas sempat memakai tinggi lama; `ResizeObserver` sekarang menyelaraskan ukuran setelah layout selesai. Pesan event memakai `.is-visible` dan `data-kind` yang cocok dengan CSS; opacity sesudah expiry dikonfirmasi 0 di browser. `P` dikonfirmasi dapat pause dan resume. Restart membersihkan one-shot audio sebelum countdown baru.

`qa-report.json` menjadi sumber status final. Uji `file://` tidak dijalankan karena protokol ditolak kebijakan browser cloud; tidak dicoba melalui jalur pengganti. QA tetap partial. Jalur HTTP/Canvas playable telah diperiksa, sementara WebGL, perangkat fisik, audio terdengar, dan jaringan benar-benar offline tetap tercatat sebagai batas bukti.
