# Product Requirements Document — AEROVA: Signal Run

## 1. Kontrol dokumen dan keputusan utama

| Bidang                       | Spesifikasi                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| Versi                        | 1.0                                                                                                     |
| Tanggal                      | 4 Desember 2026                                                                                         |
| Status                       | Spesifikasi untuk implementasi; game belum dibangun atau diuji dalam penyusunan dokumen ini             |
| Mode                         | Reference-first, berdasarkan kebutuhan pengguna dan deskripsi lowongan                                  |
| Jenis produk                 | Satu game arcade 3D untuk portofolio individual                                                         |
| Nama kerja                   | **AEROVA: Signal Run**; identitas kreatif usulan, bukan pernyataan ketersediaan merek                   |
| Identitas kreator            | **seorangrohman**; jangan mengarang nama lengkap, email, klien, atau riwayat pekerjaan                  |
| Bahasa dokumen               | Bahasa Indonesia                                                                                        |
| Bahasa antarmuka             | Bahasa Inggris untuk kemudahan peninjauan peluang internasional                                         |
| Stack                        | HTML5, Tailwind CSS yang dikompilasi, JavaScript, Three.js yang dibundel, Web Audio API                 |
| Runtime                      | Browser dengan WebGL 2; seluruh permainan berjalan di sisi pengguna                                     |
| Artefak game yang diserahkan | Tepat satu `index.html`, berisi CSS, JavaScript, engine, shader, definisi geometri, dan audio           |
| Artefak pada tahap sekarang  | Dokumen `prd.md` ini                                                                                    |
| Batas bukti                  | Tidak ada source game atau GDD resmi perusahaan yang diberikan; seluruh rancangan game merupakan usulan |

**Interpretasi kebutuhan:** “statis” berarti dapat dijalankan sebagai berkas HTML atau melalui static hosting tanpa backend. Game tetap interaktif. Yang dibuat adalah game yang dapat dimainkan sebagai karya utama portofolio, dengan panel case study di dalamnya.

HTML menyediakan struktur, Tailwind mengatur antarmuka, JavaScript menangani permainan, Three.js merender dunia 3D, dan Web Audio menghasilkan suara. Arsitektur Laravel, database, login, serta dashboard administrasi tidak berlaku untuk proyek ini.

Dokumen ini juga menjadi GDD ringkas untuk proyek portofolio mandiri. Bila kemudian ada GDD dari pemberi kerja, gunakan batas mekanik dan deliverable dalam GDD tersebut untuk tugas yang bersangkutan. Jangan menganggap konsep portofolio ini sebagai penugasan resmi atau pekerjaan yang sudah digunakan untuk melatih model AI.

## 2. Ringkasan produk

**AEROVA: Signal Run** adalah game hovercraft tiga lajur dengan satu sesi selama **75 detik waktu permainan aktif**. Pemain mengendalikan kendaraan kurir futuristis yang bergerak otomatis di atas jalur melintasi canyon. Pemain berpindah ke kiri atau kanan untuk menghindari penghalang dan mengumpulkan cincin sinyal. Bertahan sampai gerbang akhir menghasilkan bonus penyelesaian.

Lingkungan menggunakan sandstone hangat, struktur ivory, bayangan navy, cincin cyan, dan penghalang coral. Kendaraan, jalur, canyon, material, partikel, ikon, serta suara dibentuk melalui kode. Dunia harus memiliki perspektif, kedalaman, volume, dan occlusion yang nyata.

Lingkup sengaja terdiri atas satu kendaraan, satu lingkungan, satu lintasan, dan satu mekanik input. Nilai portofolio datang dari keputusan art direction, kelancaran kontrol, keterbacaan, respons aksi, audio prosedural, UI, serta proses mengarahkan dan memperbaiki hasil AI coding agent.

### 2.1 Hubungan dengan kebutuhan peluang

| Kebutuhan dalam lowongan       | Bukti yang harus terlihat pada karya                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Art Direction                  | Palet konsisten, siluet kendaraan khas, komposisi canyon, material dan pencahayaan yang terarah                          |
| Animation & Feedback           | Perpindahan lajur, banking kendaraan, pickup, damage, countdown, dan hasil akhir memiliki respons yang berbeda dan jelas |
| Audio berbasis kode            | SFX disintesis melalui oscillator, noise, filter, dan envelope, tanpa berkas audio                                       |
| UI                             | Menu, HUD, pause, settings, results, serta instruksi yang ringkas dan dapat digunakan                                    |
| AI Coding Agents               | Catatan iterasi nyata: masalah, prompt, perubahan, perbandingan, dan keputusan                                           |
| Frontend Development           | Layout responsif, input keyboard/touch, state management, pemulihan kegagalan, dan build mandiri                         |
| 3D Design                      | Mesh prosedural, kamera perspektif, depth, pencahayaan, dan gerakan dalam ruang 3D                                       |
| Satu HTML tanpa aset eksternal | Artefak final berjalan sendiri setelah disalin ke direktori kosong dan jaringan dimatikan                                |

## 3. Tujuan dan ukuran keberhasilan

Semua angka berikut adalah **target desain internal**, bukan hasil pengujian dan bukan rubrik resmi pemberi kerja.

| ID     | Tujuan atau ukuran                      | Target                                                                                  | Cara mengukur                                                                                |
| ------ | --------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| G-001  | Menunjukkan kemampuan polish game       | Empat area utama—visual, motion, audio, UI—berfungsi dan saling mendukung               | Review langsung satu sesi lengkap                                                            |
| G-002  | Memperlihatkan kemampuan mengarahkan AI | Minimal tiga iterasi perbaikan yang benar-benar dilakukan                               | Catatan sebelum/sesudah dengan prompt dan alasan                                             |
| G-003  | Menjaga scope agar dapat diselesaikan   | Satu lintasan, satu kendaraan, satu mekanik kontrol                                     | Audit fitur terhadap bagian 4                                                                |
| SM-001 | Cepat dipahami                          | Target tester baru dapat menjelaskan tujuan dan kontrol dalam 10 detik                  | Observasi singkat pada orang yang belum melihat PRD; tandai belum teruji bila tidak tersedia |
| SM-002 | Cepat mulai                             | Satu tombol `Play` dari menu memulai countdown                                          | Uji menu tanpa kewajiban membaca case study                                                  |
| SM-003 | Sesi terukur                            | 75 detik aktif; countdown, pause, dan tab tersembunyi tidak dihitung                    | Uji simulation clock                                                                         |
| SM-004 | Kemandirian file                        | Satu HTML; tidak ada subresource aplikasi dari jaringan                                 | Audit build dan uji offline pada salinan baru                                                |
| SM-005 | Ukuran artefak                          | Target ≤3 MiB; batas proyek ≤5 MiB sebelum kompresi transport                           | Ukuran byte `index.html`; batas ini dipilih untuk proyek, bukan dinyatakan oleh lowongan     |
| SM-006 | Respons input                           | Respons visual pertama ditargetkan ≤50 ms desktop dan ≤100 ms mobile pada perangkat uji | Event timestamp ke frame yang menampilkan respons                                            |
| SM-007 | Performa                                | Desktop mendekati 60 fps; mobile mendekati atau di atas 30 fps pada perangkat referensi | Median dan p95 frame time sesuai NFR-001                                                     |
| SM-008 | Keandalan                               | Tidak ada error fatal, loop ganda, atau state rusak pada alur utama                     | Play, pause, resume, finish/fail, dan lima restart                                           |
| SM-009 | Mutu internal                           | Nilai ≥85/100, tiap aspek minimal 3/5, dan seluruh hard gate lulus                      | Rubrik pada bagian 21                                                                        |

## 4. Scope

### 4.1 Wajib untuk versi portofolio

- Dunia 3D nyata dengan satu kendaraan hovercraft dan satu lingkungan canyon.
- Satu lintasan tetap, tiga lajur, gerak maju otomatis, input kiri/kanan.
- Sesi 75 detik, tiga shield, collectible, skor, kondisi selesai dan gagal.
- Menu, petunjuk kontrol, countdown, HUD, pause, settings, results, case study, dan pesan kegagalan.
- Keyboard dan tombol touch; portrait dan landscape dapat dimainkan.
- SFX prosedural untuk aksi penting; mute dan master volume.
- Reduced motion, fokus keyboard, bentuk objek yang berbeda, dan keterbacaan UI.
- Best score lokal dengan fallback memori jika penyimpanan tidak tersedia.
- Dua pengaturan kualitas render, `Balanced` dan `Low`.
- Satu HTML mandiri yang sudah diuji sebagai artefak akhir.
- Catatan proses AI yang benar dan ringkasan kontribusi kreator.

### 4.2 Tambahan setelah semua kebutuhan wajib stabil

- Lapisan musik ambient prosedural sederhana, dengan volume terpisah.
- Penyempurnaan dekorasi canyon atau transisi kamera yang tetap memenuhi anggaran performa.

Tambahan ini tidak boleh mengubah mekanik, menunda hasil utama, atau membuat artefak bergantung pada jaringan.

### 4.3 Di luar scope

Multiplayer, akun, backend, database, API, leaderboard global, pembayaran, iklan, analytics, open world, level editor, campaign, quest, narasi panjang, kendaraan alternatif, upgrade, inventory, combat, jump, boost, drifting, physics engine penuh, PWA, dan instalasi aplikasi.

Tidak ada generator gambar, audio eksternal, stock asset, model 3D unduhan, video latar, atau aset referensi yang dimasukkan ke game. Mengubah berkas eksternal menjadi Base64 tidak memenuhi keputusan proyek bahwa aset visual dan suara harus berasal dari kode.

## 5. Referensi, asumsi, dan batas pengetahuan

### 5.1 Inventaris bukti

| ID       | Sumber                                                                       | Klasifikasi                  | Implikasi                                                                                                       |
| -------- | ---------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| REF-001  | Deskripsi lowongan yang ditempel pengguna                                    | Observed                     | Empat fokus kualitas, kolaborasi AI, satu HTML, seluruh aset dibuat melalui kode                                |
| REF-002  | Permintaan pengguna: portofolio game 3D statis dengan HTML dan Tailwind CSS  | Observed                     | Proyek frontend statis dan artefak PRD                                                                          |
| REF-003  | Dokumentasi resmi Tailwind, Three.js, dan Web APIs pada bagian 24            | Verified technical reference | Dasar keputusan build, render, audio, lifecycle, dan storage                                                    |
| ASM-001  | Satu playable game menjadi karya utama portofolio                            | Assumed                      | Tidak membuat situs profil dengan banyak halaman                                                                |
| ASM-002  | Konsep AEROVA, durasi, palet, dan aturan permainan                           | Assumed                      | GDD proyek ini; angka awal dapat dituning melalui bukti                                                         |
| ASM-003  | Bahasa UI Inggris dan kredit seorangrohman                                   | Assumed                      | Cocok untuk reviewer internasional dan identitas portofolio pengguna                                            |
| ASM-004  | Library open source boleh dibundel ke HTML                                   | Assumed                      | Three.js digunakan sebagai kode engine, bukan sumber aset eksternal                                             |
| OPEN-001 | Aturan pemberi kerja tentang library dan ukuran berkas di luar teks lowongan | Open                         | Default proyek tetap inline library dan batas 5 MiB; sesuaikan jika instruksi assessment berikutnya lebih ketat |

Tidak ada klaim tentang keberhasilan lamaran, pengalaman profesional game, performa perangkat, atau hasil playtest yang ditarik dari dokumen ini.

### 5.2 Keputusan yang tidak perlu menghalangi implementasi

Gunakan nama kerja, palet, durasi, dan stack di dokumen ini sebagai default. Tidak perlu menunggu kuesioner tambahan untuk memulai. Jika identitas atau visual diubah kemudian, pertahankan aturan gameplay dan format deliverable kecuali pengguna meminta perubahan scope.

## 6. Desain permainan

### 6.1 Fantasi dan loop utama

Pemain adalah pilot kurir sinyal. Kendaraan melaju di causeway yang menghubungkan struktur komunikasi di atas canyon. Instruksi pemain cukup: **“Collect signals. Dodge barriers. Reach the gate.”**

Loop: membaca jalur di depan → berpindah satu lajur → mengumpulkan cincin atau menghindari penghalang → menerima feedback → mencapai akhir atau kehilangan shield → melihat hasil → mencoba lagi.

Tidak perlu cerita pembuka, dialog, atau cutscene wajib. Adegan menu menampilkan kendaraan dan dunia yang sama dengan gameplay.

### 6.2 Parameter awal

| Parameter                  | Nilai atau aturan                                                                |
| -------------------------- | -------------------------------------------------------------------------------- |
| Waktu aktif                | 75 detik                                                                         |
| Countdown awal             | 3 detik, di luar waktu aktif                                                     |
| Countdown resume           | 1 detik, simulasi tetap berhenti                                                 |
| Lajur                      | Kiri, tengah, kanan; koordinat awal x = −2,5; 0; +2,5 unit                       |
| Posisi awal                | Lajur tengah                                                                     |
| Perpindahan satu lajur     | 180 ms; kurva gerak halus tanpa overshoot hitbox                                 |
| Antrean input              | Maksimal satu perintah berikutnya; input baru menggantikan perintah antrean lama |
| Shield awal/maksimum       | 3; tidak ada pemulihan atau pickup shield                                        |
| Kerusakan                  | 1 shield untuk satu collision sah                                                |
| Kebal setelah damage       | 1.000 ms waktu simulasi                                                          |
| Nilai cincin sinyal        | 100 poin                                                                         |
| Bonus selesai              | 500 poin, tepat satu kali                                                        |
| Penalti skor karena damage | Tidak ada; dampaknya kehilangan shield                                           |
| Multiplier atau combo      | Tidak ada                                                                        |
| Gerak maju                 | Otomatis; kecepatan meningkat halus dari 16 ke 24 unit/detik selama sesi         |
| Lintasan                   | Satu susunan encounter tetap untuk semua percobaan pada versi course yang sama   |
| Variasi acak               | Hanya dekorasi/partikel; tidak mengubah rintangan atau skor                      |

Kecepatan awal yang disarankan: `v(t) = 16 + 8t/75`, untuk `0 ≤ t ≤ 75`. Jarak progres terkait adalah `d(t) = 16t + 4t²/75`. Ini memberi referensi yang konsisten untuk menempatkan encounter berdasarkan waktu kedatangan. Nilai dapat dituning sebelum pembekuan course, tetapi persamaan waktu, posisi, dan collision harus tetap konsisten.

### 6.3 Ritme sesi

| Waktu aktif  | Tujuan                    | Isi dan batas                                                                                               |
| ------------ | ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 0–5 detik    | Memahami kontrol          | Tidak ada penghalang; cincin awal berada di tengah; hint kontrol menghilang setelah aksi atau 5 detik       |
| >5–25 detik  | Membangun ritme           | Mayoritas baris menutup satu lajur; jarak waktu antarbaris penghalang minimal 1,6 detik                     |
| >25–50 detik | Menambah tuntutan membaca | Kombinasi satu dan dua lajur terhalang; jarak antarbaris minimal 1,25 detik                                 |
| >50–72 detik | Puncak sesi               | Pergantian pola lebih rapat; jarak antarbaris minimal 1,05 detik; tetap memenuhi validator jalur aman       |
| >72–75 detik | Penutup                   | Tidak ada penghalang yang memasuki volume collision; gerbang akhir terlihat; cincin penutup tetap boleh ada |

Transisi fase mengubah kepadatan encounter dan penekanan visual/audio secara halus. Tidak menambah jenis kontrol, biome baru, atau musuh baru.

### 6.4 Aturan domain

| ID     | Aturan                                                                                                        | Penegakan dan akibat                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| BR-001 | Hanya waktu simulasi aktif yang menambah durasi sesi                                                          | Pause, countdown, results, dan tab tersembunyi tidak menambah `elapsed`                                                    |
| BR-002 | Satu tekanan menggeser satu lajur                                                                             | Abaikan keyboard repeat; clamp di lajur tepi; gerak kontinu selama 180 ms                                                  |
| BR-003 | Input berlawanan yang masuk pada simulation tick sama membatalkan perintah baru dan mengosongkan antrean lama | Perpindahan yang sudah berjalan tetap diselesaikan; tidak dibalik atau dihentikan mendadak                                 |
| BR-004 | Skor dasar adalah 100 × jumlah cincin yang dikoleksi                                                          | Satu ID collectible hanya dapat dihitung sekali                                                                            |
| BR-005 | Penyelesaian memberi bonus 500 sekali                                                                         | Skor akhir = 100 × collectedSignals + (completed ? 500 : 0)                                                                |
| BR-006 | Collision sah mengurangi shield satu dan mengaktifkan kebal 1 detik                                           | Objek yang sama tidak dapat memberi damage ulang; collision saat kebal tidak menambah damage                               |
| BR-007 | Shield nol langsung menghasilkan kegagalan                                                                    | Tidak menunggu akhir lintasan; tidak memberikan bonus selesai                                                              |
| BR-008 | Urutan tick terminal: collision → periksa shield → pickup → finish                                            | Jika shield nol pada tick yang sama dengan finish, hasil gagal; pickup pada tick itu tidak menambah skor setelah kegagalan |
| BR-009 | Semua penghalang harus terbaca ≥2,5 detik sebelum kontak                                                      | Validasi pada kecepatan tertinggi dan portrait tersempit; spawn/fog tidak boleh meniadakan jendela baca                    |
| BR-010 | Setiap baris menyisakan jalur aman yang dapat dicapai                                                         | Tidak cukup hanya menyisakan satu lajur kosong; lintasan antarbaris juga harus valid                                       |
| BR-011 | Input gameplay hanya aktif pada `PLAYING`                                                                     | Menu, modal, countdown, pause, results, dan recovery tidak mengubah lajur                                                  |
| BR-012 | Best score dipisahkan berdasarkan versi course                                                                | Perubahan course/scoring tidak membandingkan skor yang tidak setara                                                        |
| BR-013 | Results merupakan snapshot final                                                                              | Event, animasi, dan audio yang tertunda tidak boleh mengubah skor atau outcome                                             |

Contoh perhitungan: mengambil 14 cincin lalu finish menghasilkan `14 × 100 + 500 = 1.900`. Mengambil 14 cincin lalu gagal menghasilkan `1.400`. Bertahan sampai akhir tetap dianggap selesai walau pemain tidak mengambil cincin.

### 6.5 Penyusunan lintasan dan fairness

Gunakan array encounter yang disusun dan divalidasi, bukan penghalang acak tanpa batasan. Setiap baris memiliki ID, waktu kontak, daftar lajur penghalang, dan opsional satu lajur cincin. Letakkan cincin pada lajur yang tidak terhalang di baris tersebut.

Untuk setiap lajur aman yang dapat dicapai secara sah pada akhir baris sebelumnya, harus tersedia setidaknya satu lajur aman berikutnya yang dapat dicapai dengan waktu perpindahan memadai. Validator tidak cukup membuktikan satu jalur ideal saja. Anggaran awal: **waktu perpindahan + 350 ms reaksi + 200 ms margin**. Perpindahan melintasi dua lajur membutuhkan sekurangnya 360 ms gerak. Perhitungan juga memperhitungkan waktu masuk/keluar volume rintangan, bukan hanya pusat baris.

Tambahkan pemeriksaan lintasan kendaraan dengan collider sebenarnya untuk memastikan perpindahan tidak memotong rintangan aktif. Aturan jarak minimum pada tabel ritme adalah batas bawah; perlebar bila validator atau playtest menemukan transisi tidak adil.

Validasi rute menuju dan meninggalkan setiap cincin terhadap penghalang sebelum/sesudahnya. Sediakan minimal satu rute tanpa damage yang dapat mengumpulkan seluruh cincin dalam satu run. Ini adalah syarat rancangan course, bukan kewajiban pemain: mengabaikan cincin untuk bertahan tetap sah. Gunakan rute tersebut sebagai fixture verifikasi tanpa menambah mode autoplay pada game yang diserahkan.

Kesulitan berasal dari ritme dan pembacaan pola. Jangan memakai objek mendadak, collider lebih besar daripada bentuk yang terlihat, kamera yang menyembunyikan rintangan, atau jalur yang mustahil.

### 6.6 Collision dan simulasi

- Collider kendaraan mengikuti posisi x kontinu hasil animasi, tidak langsung berpindah ke pusat lajur tujuan.
- Gunakan collider sederhana yang sedikit berada di dalam mesh visual. Validasi toleransi melalui overlay debug pengembangan.
- Periksa lintasan gerak di antara posisi sebelumnya dan sekarang untuk mencegah tunneling saat frame melambat.
- Gunakan satu simulation clock dan fixed timestep, misalnya 1/60 detik, dengan rendering terpisah.
- Batasi catch-up; celah frame besar lebih dari 250 ms ketika aktif memicu pause yang aman, bukan teleport atau burst collision.
- Jangan memakai timer berbasis wall-clock terpisah untuk spawn, shield, dan finish.
- Tandai ID objek telah diproses sebelum memicu perubahan skor, audio, atau partikel.
- Animasi damage tidak mengunci kontrol. Tidak ada knockback yang mendorong pemain ke lajur berbahaya.
- Visual invulnerability menggunakan shield outline stabil dan perubahan material; hindari kedipan cepat.

## 7. Pengguna dan alur penggunaan

Tidak ada role berbasis akun. Pemain dan reviewer mengakses artefak yang sama tanpa login.

| Aktor                     | Tujuan                                   | Akses                                                          |
| ------------------------- | ---------------------------------------- | -------------------------------------------------------------- |
| Pemain/reviewer           | Langsung mencoba kualitas game           | Play, controls, pause, settings, results, retry                |
| Reviewer proses           | Menilai keputusan dan cara kerja kreator | Case study, ringkasan iterasi, kredit teknologi                |
| Kreator saat pengembangan | Mengarahkan agent dan melakukan evaluasi | Source, parameter, alat debug lokal; bukan panel admin di game |

### UJ-001 — Pertama kali bermain

1. Buka `index.html`; sistem memeriksa dukungan render dan menyiapkan scene.
2. Menu menampilkan kendaraan, nama game, satu kalimat tujuan, kontrol, dan `Play`.
3. Klik `Play`; coba aktifkan audio sesuai setting melalui gesture tersebut.
4. Countdown tiga detik, lalu pemain mengendalikan kendaraan.
5. Lima detik awal memberi ruang belajar sebelum rintangan muncul.
6. Setelah finish atau gagal, results menampilkan nilai dan tombol `Play again`.

### UJ-002 — Gagal dan mencoba ulang

1. Shield terakhir hilang; snapshot hasil diambil satu kali.
2. Respons gagal berlangsung singkat dan diikuti results.
3. `Play again` membersihkan state run sebelumnya dan memulai countdown baru.
4. Course tetap sama; settings dan best score tetap tersedia.

### UJ-003 — Berpindah tab atau menerima interupsi

1. Ketika tab tersembunyi atau window kehilangan fokus, game mem-pause.
2. Posisi, waktu, skor, shield, dan encounter berhenti; input dilepas dan suara gameplay berhenti.
3. Kembali ke tab menampilkan `Paused`.
4. Pemain memilih `Resume`; satu detik persiapan sebelum simulasi berlanjut.

### UJ-004 — Bermain di ponsel

1. Layout menyesuaikan viewport dan safe area.
2. Tombol kiri/kanan tetap terlihat; tiga lajur tetap dapat dibaca.
3. Rotasi layar menyesuaikan renderer tanpa menghapus run.
4. Jika gesture audio atau storage gagal, game tetap berjalan dengan fallback yang sesuai.

### UJ-005 — Menilai karya tanpa bermain

1. Pilih `About this project` dari menu atau results.
2. Baca kontribusi kreator, keputusan visual/motion/audio/UI, dan ringkasan iterasi nyata.
3. Tutup panel dan mulai bermain tanpa meninggalkan HTML.

## 8. Functional requirements

Seluruh requirement berstatus **Proposed**. `Must` adalah kebutuhan rilis portofolio; `Should` hanya dikerjakan setelah seluruh `Must` lulus.

| ID     | Kebutuhan                                                                                           | Prioritas | Penerimaan             |
| ------ | --------------------------------------------------------------------------------------------------- | --------- | ---------------------- |
| FR-001 | Menu menyediakan Play, tujuan singkat, controls, settings, dan case study                           | Must      | AC-001                 |
| FR-002 | Scene menggunakan mesh volumetrik, kamera perspektif, depth, dan occlusion nyata                    | Must      | AC-002                 |
| FR-003 | Kendaraan berpindah satu lajur melalui keyboard atau touch dengan antrean terbatas                  | Must      | AC-003                 |
| FR-004 | Course tetap memenuhi ritme, jendela baca, dan jalur aman                                           | Must      | AC-004                 |
| FR-005 | Cincin memiliki ID dan hanya dapat menambah skor sekali                                             | Must      | AC-005                 |
| FR-006 | Collision, shield, invulnerability, dan kegagalan mengikuti BR-006–BR-008                           | Must      | AC-006                 |
| FR-007 | Durasi, skor, finish bonus, dan final snapshot dihitung konsisten                                   | Must      | AC-007                 |
| FR-008 | HUD menampilkan skor, tiga shield, progres, pause, dan mute secara terbaca                          | Must      | AC-008                 |
| FR-009 | Input, pickup, damage, finish, dan failure memiliki motion/feedback yang berbeda                    | Must      | AC-009                 |
| FR-010 | SFX aksi utama dihasilkan sepenuhnya melalui kode Web Audio                                         | Must      | AC-010                 |
| FR-011 | Mute/volume, aktivasi audio, dan kegagalan audio ditangani tanpa memblokir permainan                | Must      | AC-011                 |
| FR-012 | Pause manual, tab hidden, blur, serta resume membekukan dan melanjutkan state dengan benar          | Must      | AC-012                 |
| FR-013 | Retry dan kembali ke menu tidak menggandakan loop, event listener, resource, atau suara             | Must      | AC-013                 |
| FR-014 | UI dan kontrol dapat digunakan di desktop, portrait, dan landscape mobile                           | Must      | AC-014                 |
| FR-015 | Menu aksesibel dengan keyboard, fokus jelas, reduced motion, serta pembeda selain warna             | Must      | AC-015                 |
| FR-016 | Settings dan best score disimpan lokal bila tersedia, dengan fallback aman                          | Must      | AC-016                 |
| FR-017 | Pemain dapat memilih Balanced/Low tanpa mengubah aturan atau skor                                   | Must      | AC-017                 |
| FR-018 | Case study dalam file yang sama menjelaskan kontribusi dan keputusan yang benar                     | Must      | AC-018                 |
| FR-019 | WebGL tidak tersedia atau context hilang menghasilkan UI recovery yang jelas                        | Must      | AC-019                 |
| FR-020 | Build akhir tepat satu HTML dan dapat memainkan satu sesi lengkap secara offline                    | Must      | AC-020                 |
| FR-021 | Seluruh aset visual/audio merupakan hasil kode; tidak ada external asset tersembunyi                | Must      | AC-021                 |
| FR-022 | Build mencatat versi dependency, mempertahankan notice, dan tidak memerlukan runtime package server | Must      | AC-022                 |
| FR-023 | Minimal tiga iterasi nyata terdokumentasi dan terhubung ke perbaikan teramati                       | Must      | AC-023                 |
| FR-024 | Results menampilkan outcome, skor, rincian collectible/bonus, best score, dan replay                | Must      | AC-024                 |
| FR-025 | Ambient musik prosedural sederhana memiliki volume terpisah dan patuh pause/mute                    | Should    | AC-025 bila diaktifkan |

## 9. State machine dan lifecycle

### 9.1 State utama

| State         | Perilaku                                                                         |
| ------------- | -------------------------------------------------------------------------------- |
| `BOOT`        | Memeriksa kemampuan, menyiapkan scene dan UI; audio belum berbunyi               |
| `MENU`        | Scene idle dan menu utama; tidak ada simulasi run                                |
| `COUNTDOWN`   | Mode `start` selama 3 detik atau `resume` selama 1 detik; waktu run berhenti     |
| `PLAYING`     | Input, timer, collision, audio gameplay, dan skor aktif                          |
| `PAUSED`      | Seluruh state gameplay beku; hanya UI pause/settings yang aktif                  |
| `RESULTS`     | Snapshot menang/gagal; animasi presentasi boleh berjalan tanpa mengubah gameplay |
| `UNSUPPORTED` | DOM menjelaskan WebGL 2 tidak tersedia dan tetap menyediakan informasi proyek    |
| `RECOVERY`    | Renderer terganggu; input dan audio dihentikan; tampilkan pilihan mulai ulang    |

Controls, Settings, dan About adalah panel DOM. Ketika dibuka dari pause, game tetap `PAUSED`. Menutup panel tidak otomatis menjalankan game.

### 9.2 Transisi

| Dari                  | Pemicu                                | Ke                | Efek                                                                 |
| --------------------- | ------------------------------------- | ----------------- | -------------------------------------------------------------------- |
| BOOT                  | Inisialisasi berhasil                 | MENU              | Sembunyikan loading sebenarnya                                       |
| BOOT                  | WebGL 2 tidak tersedia                | UNSUPPORTED       | Tampilkan alasan dan informasi proyek                                |
| MENU                  | Play                                  | COUNTDOWN/start   | Reset run; coba aktivasi audio sesuai setting                        |
| COUNTDOWN             | Selesai                               | PLAYING           | Lepaskan input lama sebelum kontrol aktif                            |
| PLAYING               | Pause, blur, hidden, atau stall besar | PAUSED            | Bekukan run; kosongkan antrean input; matikan suara gameplay         |
| COUNTDOWN             | Blur atau hidden                      | PAUSED            | Ingat bahwa countdown belum selesai                                  |
| PAUSED                | Resume dari run aktif                 | COUNTDOWN/resume  | Persiapan 1 detik lalu lanjut dari posisi yang sama                  |
| PAUSED                | Resume dari countdown awal            | COUNTDOWN/start   | Ulang countdown 3 detik; elapsed run tetap nol                       |
| PAUSED                | Resume dari countdown resume          | COUNTDOWN/resume  | Ulang persiapan 1 detik tanpa memajukan run                          |
| PAUSED                | Restart                               | COUNTDOWN/start   | Reset run, simpan settings                                           |
| PAUSED                | Quit to menu                          | MENU              | Buang state run yang belum selesai                                   |
| PLAYING               | Shield nol                            | RESULTS/failed    | Bekukan hasil; tidak ada finish bonus                                |
| PLAYING               | elapsed mencapai 75 dan shield >0     | RESULTS/completed | Tambahkan finish bonus sekali                                        |
| RESULTS               | Play again                            | COUNTDOWN/start   | Bersihkan entity/audio sementara dan buat run baru                   |
| RESULTS               | Main menu                             | MENU              | Kembali ke idle scene                                                |
| State dengan renderer | Context hilang                        | RECOVERY          | Hentikan run dan suara; hasil parsial tidak dianggap finish          |
| RECOVERY              | Restart run, renderer berhasil pulih  | COUNTDOWN/start   | Mulai run baru; tidak menjanjikan pemulihan posisi lama              |
| RECOVERY              | Pemulihan gagal                       | RECOVERY          | Tampilkan pesan singkat dan pilihan mencoba ulang atau membaca About |

```mermaid
stateDiagram-v2
    direction TB
    [*] --> BOOT
    BOOT --> MENU: Ready
    BOOT --> UNSUPPORTED: WebGL unavailable
    MENU --> COUNTDOWN: Play
    COUNTDOWN --> PLAYING: Countdown complete
    COUNTDOWN --> PAUSED: Hidden or blur
    PLAYING --> PAUSED: Pause or interruption
    PAUSED --> COUNTDOWN: Resume or restart
    PAUSED --> MENU: Quit
    PLAYING --> RESULTS: Finish or fail
    RESULTS --> COUNTDOWN: Play again
    RESULTS --> MENU: Main menu
    PLAYING --> RECOVERY: Context lost
    RECOVERY --> COUNTDOWN: Restart after recovery
```

Diagram menunjukkan jalur utama; tabel transisi menjadi acuan untuk context loss pada state lain dan tipe countdown.

## 10. Art direction dan desain 3D

### 10.1 Identitas visual

Tema: **kurir futuristis di canyon yang hangat dan terang**. Bentuk utama sederhana, bersih, dan memiliki detail yang disengaja. Detail mencakup panel kendaraan, sirip, cockpit, lampu mesin, garis pemandu, lapisan batu, dan struktur komunikasi.

| Token        | Warna awal | Penggunaan                                  |
| ------------ | ---------- | ------------------------------------------- |
| `ink`        | `#142332`  | Teks gelap, cockpit, elemen kontras         |
| `ivory`      | `#F3ECDD`  | Body kendaraan, struktur, panel UI terang   |
| `sand`       | `#D5AB7E`  | Batu canyon dasar                           |
| `terracotta` | `#B96D4D`  | Variasi dinding dan bidang lingkungan       |
| `signal`     | `#47DED1`  | Cincin collectible, indikator sinyal, mesin |
| `hazard`     | `#F16C55`  | Penghalang dan feedback damage              |
| `sky`        | `#AECBD0`  | Langit dan atmospheric depth                |
| `shadow`     | `#34485D`  | Bayangan dan pemisahan bidang               |

Warna merupakan starting tokens, bukan bukti rasio kontras. Teks normal ditargetkan minimal 4,5:1 dan teks besar 3:1 terhadap latarnya; ukur pasangan warna final. Cyan terang digunakan sebagai aksen dengan teks gelap atau label pendamping yang kontras.

### 10.2 Objek dan lingkungan

| Elemen              | Pendekatan melalui kode                                              | Syarat keterbacaan                                            |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| Hovercraft          | Gabungan primitive dan custom buffer geometry sederhana              | Siluet jelas dari belakang; cockpit dan dua pendorong terbaca |
| Jalur               | Segmen berulang, separator, rail rendah, marking prosedural          | Ketiga lajur terlihat; tepi tidak menyerupai collectible      |
| Penghalang          | Bentuk solid tegak dengan stripe/panel                               | Coral dan siluet tertutup; tidak memakai bentuk cincin        |
| Signal              | Cincin berongga dengan inti/arc sederhana                            | Terlihat jelas di atas jalur; berbeda bentuk dari hazard      |
| Canyon              | Cluster mesh batu berlapis dengan variasi skala/rotasi deterministik | Detail padat di tepi, area aksi tetap bersih                  |
| Struktur komunikasi | Pylon, arch, dan gate dari geometri                                  | Menambah kedalaman tanpa menghalangi pandangan                |
| Partikel            | Pool primitive/billboard prosedural                                  | Singkat, terbatas, tidak menutupi penghalang berikutnya       |
| Bayangan            | Pencahayaan murah dan contact shadow prosedural bila perlu           | Kendaraan terasa memiliki jarak dari jalur                    |

Flat shading atau material matte sederhana diperbolehkan. Hindari kebutuhan photorealism, tekstur PBR, model kompleks, dan shader yang sulit dipertahankan. Jangan meninggalkan scene sebagai kumpulan kubus debug tanpa identitas.

### 10.3 Kamera dan komposisi

- Kamera mengikuti dari belakang dan sedikit tinggi; arah utama mengikuti jalur.
- Kendaraan berada sekitar sepertiga bawah area gameplay sehingga jalur depan mendapat ruang.
- Menu boleh memberi pergerakan kamera lembut mengitari kendaraan; transisi menuju posisi bermain selesai sebelum kontrol aktif.
- Camera sway saat berpindah lajur sangat kecil; garis horizon tetap stabil.
- Portrait menyesuaikan FOV/posisi agar tiga lajur dan ≥2,5 detik jalur depan tetap terbaca.
- Fog membantu kedalaman tanpa menyembunyikan hazard yang sudah masuk jendela baca.
- UI tidak menutupi area encounter berikutnya. Tidak ada banner branding besar pada gameplay.

## 11. Motion dan feedback

Nilai durasi adalah parameter awal. Tuning dilakukan berdasarkan capture dan playtest, dengan aturan waktu/collision tetap konsisten.

| Peristiwa          | Respons visual/motion                                           | Durasi awal                          | Reduced motion                       |
| ------------------ | --------------------------------------------------------------- | ------------------------------------ | ------------------------------------ |
| Hover idle         | Bob vertikal halus, mesin berpendar                             | Siklus 2–3 detik                     | Bob diperkecil atau dihentikan       |
| Perpindahan lajur  | Posisi halus, roll maksimum sekitar 8°, kembali stabil          | Gerak 180 ms, settle ≤220 ms         | Roll maksimum 2°, tanpa sway kamera  |
| Pickup             | Cincin mengecil/lenyap, 6–12 partikel, score pop ringan         | 150–300 ms                           | Partikel 2–4; score tanpa overshoot  |
| Damage             | Shield pecah lokal, ship tint, HUD berkurang                    | Burst ≤250 ms                        | Tanpa shake; tint lokal tetap ada    |
| Camera kick        | Pergeseran sangat kecil; jangan menghilangkan keterbacaan jalur | ≤120 ms                              | Dinonaktifkan                        |
| Invulnerability    | Outline shield stabil dan transparansi ringan                   | 1.000 ms                             | Tetap stabil, tanpa flicker          |
| Pause              | Dunia berhenti; panel muncul dengan fade singkat                | 120–180 ms                           | Fade sederhana                       |
| Finish             | Gate merespons; kendaraan maju dalam animasi presentasi         | ≤700 ms sebelum results siap dipakai | Gerak kamera dekoratif dinonaktifkan |
| Failure            | Gerak presentasi melambat; hasil muncul jelas                   | ≤600 ms                              | Fade singkat                         |
| Hover/focus tombol | Warna, border, dan pergeseran kecil yang konsisten              | 100–160 ms                           | Tanpa scaling dekoratif              |

Tidak ada full-screen flash intens, glitch berulang, atau shake konstan. Setiap efek mempunyai fungsi: menunjukkan aksi diterima, hadiah diperoleh, kerusakan terjadi, atau run selesai. Efek tidak boleh menunda input atau mengubah aturan gameplay.

## 12. Audio prosedural

### 12.1 Pendekatan

Gunakan Web Audio API secara langsung: oscillator untuk nada, noise buffer yang dibuat algoritmis untuk tekstur suara, filter untuk karakter, dan gain envelope untuk onset/decay yang bersih. Tidak memakai MP3, WAV, sample unduhan, atau layanan generasi audio.

AudioContext dibuat atau dilanjutkan setelah gesture pengguna, misalnya `Play` atau `Unmute`. MDN mendokumentasikan interaksi pengguna sebagai dasar aktivasi audio serta kebutuhan kontrol audio [SRC-005]. Tidak boleh ada suara otomatis saat file baru dibuka.

### 12.2 Peta suara

| Aksi            | Karakter suara                                    | Prioritas |
| --------------- | ------------------------------------------------- | --------- |
| Menu confirm    | Click tonal lembut                                | Must      |
| Countdown       | Tiga pulse, pulse terakhir lebih tegas            | Must      |
| Move lane       | Whoosh pendek dari noise terfilter                | Must      |
| Engine          | Hum halus yang mengikuti intensitas gerak         | Must      |
| Pickup          | Dua nada singkat yang harmonis                    | Must      |
| Damage          | Noise pendek dan nada rendah                      | Must      |
| Shield terakhir | Satu cue singkat setelah damage                   | Must      |
| Finish          | Akor penyelesaian pendek                          | Must      |
| Failure         | Nada turun singkat                                | Must      |
| Ambient         | Pola synth minimal yang tidak mengambil perhatian | Should    |

### 12.3 Kontrol dan manajemen audio

- Master volume awal 35%, kecuali ada preferensi tersimpan; menu menunjukkan keadaan `Sound on` atau `Muted` sebelum Play.
- Mute tersedia di menu, HUD, dan settings. Tombol `M` menjadi shortcut saat tidak mengedit kontrol form.
- Mute menghentikan keluaran audio tanpa menghapus volume pilihan pengguna.
- Pause/hidden menghentikan suara gameplay, membatalkan cue tertunda, dan tidak menumpuk event untuk diputar saat resume.
- Ramp gain singkat saat menyalakan/mematikan suara untuk menghindari klik; batasi voice sementara, usulan maksimum delapan secara bersamaan.
- Hentikan dan lepaskan node sementara setelah selesai; satu engine loop saja untuk satu aplikasi.
- Bila aktivasi gagal, game tetap playable, state tombol akurat, dan pengguna dapat mencoba `Enable sound` melalui gesture baru.
- Semua peristiwa penting juga mempunyai feedback visual; sound-off bukan mode yang kehilangan informasi penting.
- Musik optional mendapat kontrol terpisah; hilangkan fitur tersebut bila mengganggu kualitas SFX atau performa.

## 13. UI, informasi, dan aksesibilitas

### 13.1 Peta layar dalam satu HTML

Tidak ada routing server atau navigasi halaman untuk fitur inti.

| ID     | Layar/panel          | Konten dan aksi                                                                                        |
| ------ | -------------------- | ------------------------------------------------------------------------------------------------------ |
| UI-001 | Boot                 | Nama game dan status persiapan yang benar; tidak membuat progress persen palsu                         |
| UI-002 | Main menu            | AEROVA: Signal Run; tujuan satu kalimat; Play; How to play; Settings; About this project; kredit kecil |
| UI-003 | How to play          | Diagram tombol dari HTML/SVG, kiri/kanan, collectible, barrier, tiga shield                            |
| UI-004 | Countdown            | Angka besar 3–2–1 atau resume 1; hint kontrol seperlunya                                               |
| UI-005 | HUD                  | Score, shield, progress ke finish, pause, mute; tombol touch bila relevan                              |
| UI-006 | Pause                | Resume; Restart; Settings; Quit to menu                                                                |
| UI-007 | Settings             | Sound, master volume, Reduced motion, Quality; tanpa menu fitur kosong                                 |
| UI-008 | Results              | Run complete/Signal lost; score; signals; finish bonus; personal best; Play again; Main menu; About    |
| UI-009 | About this project   | Ringkasan konsep, kontribusi, empat keputusan desain, proses AI, tech credits                          |
| UI-010 | Unsupported/Recovery | Penjelasan singkat; Retry/Restart run jika relevan; About tetap dapat dibaca                           |

### 13.2 Hierarki dan gaya UI

- Gunakan system font yang tersedia, misalnya `ui-sans-serif`, `system-ui`, dan `sans-serif`; tidak memuat web font.
- UI adalah lapisan HUD permainan: ringkas, dekat tepi, tipografi tegas, spasi konsisten.
- Menu tidak menyerupai dashboard SaaS atau landing page panjang. Scene tetap menjadi pusat perhatian.
- Tombol primer tunggal pada setiap state: Play, Resume, atau Play again.
- HUD desktop: skor di kiri atas, progress di tengah atas, shield/pause/mute di kanan atas. Ubah susunan menjadi dua baris pada layar sempit jika dibutuhkan.
- Branding `seorangrohman` kecil pada menu/results/about, tanpa mengganggu HUD aktif.
- Angka skor tidak mengubah lebar layout secara mencolok; gunakan tabular numerals bila tersedia.
- Results menunjukkan perhitungan yang dapat dipahami: nilai collectible dan bonus selesai dipisah.

### 13.3 Responsif dan input

| Kondisi              | Perilaku wajib                                                                       |
| -------------------- | ------------------------------------------------------------------------------------ |
| Desktop              | Panah kiri/kanan atau A/D; Escape/P untuk pause; M untuk mute                        |
| Keyboard pada menu   | Tab/Shift+Tab, Enter/Space, Escape untuk menutup dialog sesuai konteks               |
| Mobile portrait      | Tombol kiri/kanan permanen di bawah; tidak perlu swipe atau rotasi layar untuk mulai |
| Mobile landscape     | HUD lebih rapat; tinggi panel terbatas dengan scroll internal bila diperlukan        |
| Touch/coarse pointer | Target tombol minimal 48 × 48 CSS px; rekomendasi 64 × 64 untuk arah                 |
| Safe area            | Hormati inset atas/bawah dan hindari kontrol di bawah gesture bar                    |
| Resize/rotate        | Perbarui ukuran renderer dan kamera; pertahankan state run                           |
| Pointercancel/blur   | Bersihkan state input dan antrean; tidak ada gerak tersangkut                        |

Gunakan pointer events agar mouse/touch tidak menghasilkan aktivasi ganda. `touch-action` dibatasi pada area kontrol/game yang membutuhkan, bukan seluruh modal yang perlu discroll. Jangan mencegah shortcut browser di luar konteks input game. Escape pada dialog menutup dialog terlebih dahulu.

### 13.4 Aksesibilitas

- Menu dan panel menggunakan elemen HTML semantik dengan label yang jelas.
- Fokus masuk ke panel aktif dan kembali ke pemicunya saat ditutup; kontrol tersembunyi tidak ikut urutan tab.
- Reduced motion mengambil default dari preferensi sistem dan dapat diubah melalui settings.
- Penghalang solid bergaris dan signal berongga dibedakan melalui bentuk serta warna.
- Screen reader mendapat ringkasan tujuan, state pause, dan results; jangan membacakan skor setiap frame.
- Jangan menyatakan seluruh gameplay dapat dimainkan nonvisual hanya karena menu memiliki label ARIA. Scope aksesibilitas nonvisual pada versi ini mencakup navigasi/menu/informasi, sementara gameplay tetap memerlukan persepsi visual dan timing.
- Uji zoom UI 200% pada desktop untuk menu, settings, dan results; panel boleh scroll tanpa memotong tombol penting.

## 14. Arsitektur teknis dan packaging

### 14.1 Stack usulan

| Lapisan     | Keputusan                                                                  | Alasan                                                                     |
| ----------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Dokumen     | HTML5 semantik                                                             | Mudah dijalankan dan menjaga menu di luar canvas                           |
| UI CSS      | Tailwind CSS, dipin versinya saat implementasi                             | Utility untuk layout dan state; CSS akhir ditanam ke HTML                  |
| Gameplay    | JavaScript modular saat pengembangan                                       | State, input, simulasi, dan presentasi dapat dipisahkan                    |
| Rendering   | Three.js WebGLRenderer, dipin versinya                                     | Mendukung mesh, kamera, material, dan scene tanpa membangun engine sendiri |
| Audio       | Web Audio API native                                                       | Suara dapat dibuat melalui kode tanpa sample                               |
| Penyimpanan | localStorage dengan wrapper dan fallback memori                            | Settings/best score tanpa backend                                          |
| Build       | Bundler kompatibel, misalnya esbuild, plus Tailwind CLI dan langkah inline | Menghasilkan script mandiri dan CSS statis                                 |
| Test        | Browser automation bila tersedia dan pengujian manual terarah              | Memeriksa alur dan kualitas yang tidak cukup dinilai dari kode             |

Versi dependency harus diperiksa dan dicatat saat implementasi; dokumen ini tidak mengklaim paket tertentu sudah terpasang. Dokumentasi Three.js mendukung alur npm/build tool [SRC-003]. WebGLRenderer yang didokumentasikan saat riset menggunakan WebGL 2 [SRC-004]; jangan menjanjikan fallback WebGL 1 otomatis.

### 14.2 Tanggung jawab modul

| Modul logis             | Tanggung jawab                                       |
| ----------------------- | ---------------------------------------------------- |
| AppController           | Boot, state machine, pengaturan lifecycle            |
| GameClock               | Waktu simulasi, fixed timestep, pause, dan catch-up  |
| InputManager            | Keyboard, pointer, input queue, cleanup              |
| CourseDefinition        | Encounter tetap, versi course, batas ritme           |
| CourseValidator         | Memeriksa waktu, overlap, dan lintasan aman          |
| GameSimulation          | Posisi, shield, collectible, collision, skor, finish |
| WorldRenderer           | Kamera, mesh, material, cahaya, resize, kualitas     |
| FeedbackSystem          | Partikel, animasi presentasi, event visual           |
| AudioEngine             | Synthesis, pooling voice, mute, pause, cleanup       |
| UIController            | Menu, HUD, dialog, fokus, responsive controls        |
| LocalStore              | Validasi data lokal, best score, settings, fallback  |
| Build/ArtifactValidator | Inline, dependency audit, ukuran, dan hash artefak   |

Pembagian ini adalah tanggung jawab, bukan kewajiban membuat framework internal atau satu class untuk setiap baris. Jaga struktur sederhana dan dapat diperbaiki agent.

### 14.3 Kontrak satu file

1. Pengembangan boleh memakai beberapa file source dan dependency lokal. Artefak penyerahan game tetap **tepat satu `index.html`**.
2. Compile Tailwind menjadi CSS statis dan sisipkan ke `<style>`. Dokumentasi Tailwind menjelaskan build CSS dari class source; Play CDN ditujukan untuk development [SRC-001, SRC-002].
3. Pastikan class untuk pause, error, active, dan responsive ikut terkompilasi. Hindari konstruksi nama class dinamis yang tidak dapat ditemukan compiler; gunakan pemetaan string lengkap atau mekanisme explicit source sesuai versi.
4. Bundle JavaScript game dan bagian engine yang digunakan menjadi script mandiri, misalnya IIFE klasik, lalu tanam dalam HTML. Tidak ada import/export yang belum diselesaikan, chunk eksternal, dynamic import, atau import map jaringan pada output.
5. Inline shader, konfigurasi course, credits, dan data case study. Icons menggunakan SVG/HTML yang dibuat melalui kode.
6. Tidak ada `script src`, stylesheet eksternal, CSS `@import`, remote `url()`, external font, loader GLB/texture/audio, analytics, request API, atau aset lokal terpisah yang dibutuhkan.
7. Hasil minifikasi harus aman untuk penyisipan HTML, termasuk penanganan rangkaian penutup script di string. Jangan menempel bundle secara naif tanpa pemeriksaan hasil parse.
8. Sertakan notice lisensi dependency yang relevan di HTML dan ringkasan credits. Gunakan notice yang sesuai dengan versi paket terpasang; lisensi Three.js dapat diperiksa pada sumber resminya [SRC-009].
9. Jalankan pengujian pada file hasil build, bukan hanya dev server.
10. Game harus tetap bekerja jika HTML dipindahkan ke folder kosong. Tidak bergantung pada cache, service worker, server Node, atau folder `node_modules` di perangkat reviewer.

Target offline desktop adalah membuka HTML langsung melalui `file://`. Pada mobile, pengujian gameplay melalui static hosting juga diperlukan karena cara membuka file HTML lokal berbeda antarperangkat. Keterbatasan persistensi `file://` ditangani melalui fallback, sesuai bagian 15.

### 14.4 Integritas dependency dan aset

Kode library yang dibundel dibedakan dari aset eksternal. Asumsi proyek mengizinkan kode engine open source di dalam HTML, sementara mesh, tekstur, suara, dan visual game harus diciptakan lewat kode sendiri. Jika assessment nyata melarang library, bagian renderer perlu disesuaikan; jangan mengklaim bahwa lowongan yang ditempel sudah menjawab aturan itu.

Tidak perlu menghubungkan API AI pada runtime. AI coding agent digunakan selama pengembangan; game yang dijalankan reviewer tidak memerlukan model, API key, atau koneksi AI.

## 15. Data lokal

Tidak ada tabel database atau migrasi server. Data transient hidup di memori; hanya settings dan best score yang disimpan bila browser mengizinkan.

| Struktur     | Field utama                                                                                                     | Validasi/lifecycle                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| GameConfig   | duration, lanePositions, laneMoveMs, shieldCount, invulnerabilityMs, scoreValues, courseVersion                 | Konstanta konsisten dengan PRD; tidak berasal dari remote                                     |
| CourseRow    | id, arrivalTime, obstacleLanes, signalLane atau null                                                            | ID unik; lane sah; waktu berurutan; lolos fairness; tidak ada obstacle aktif setelah 72 detik |
| RunState     | elapsed, position, targetLane, queuedMove, shield, invulnerableUntil, collectedIds, processedObstacleIds, score | Reset pada start/restart; hanya dimutasi saat state yang diizinkan                            |
| RunResult    | outcome, collectedSignals, pickupScore, finishBonus, totalScore, duration, courseVersion                        | Snapshot immutable saat terminal                                                              |
| Settings     | schemaVersion, muted, masterVolume, reducedMotion, quality                                                      | Boolean sah, volume 0–1, quality hanya Balanced/Low                                           |
| PersonalBest | schemaVersion, courseVersion, bestScore                                                                         | Integer nonnegatif dan sesuai rentang yang mungkin pada course                                |

Gunakan namespace seperti `aerova.settings.v1` dan `aerova.best.aerova-75-v1`. Jangan menghapus data situs lain dengan `localStorage.clear()`.

Semua pembacaan, parsing, dan penulisan storage harus berada dalam wrapper yang menangani exception. Data korup memakai default; data dengan versi tidak dikenal diabaikan secara aman. Jika penyimpanan ditolak, pertahankan settings dan best score selama sesi serta gunakan label `Best this session` bila persistensi tidak tersedia.

MDN menyatakan perilaku localStorage untuk URL `file:` tidak ditentukan secara seragam dan akses dapat ditolak [SRC-006]. Karena itu, kemampuan bermain offline wajib, sedangkan persistensi lintas sesi melalui file lokal tidak dijanjikan pada semua browser.

Best score lokal bukan data kompetisi tepercaya. Tidak perlu anti-cheat, login, atau validasi server untuk portofolio ini.

## 16. Performa, reliability, dan keamanan sesuai scope

### 16.1 Non-functional requirements

| ID      | Kebutuhan                | Target dan verifikasi                                                                                                                            |
| ------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-001 | Performa yang terukur    | Pada perangkat referensi: desktop median frame time ≤18 ms, p95 ≤28 ms; mobile median ≤33,5 ms, p95 ≤50 ms, sampel gameplay aktif satu run penuh |
| NFR-002 | Respons input            | Target SM-006; ukur input ke respons visual, bukan hanya handler dipanggil                                                                       |
| NFR-003 | Startup                  | Target menu interaktif ≤2 detik setelah dokumen lokal selesai dibaca pada perangkat referensi; catat waktu aktual                                |
| NFR-004 | Stabilitas resource      | Lima restart tidak menambah jumlah loop/listener/engine audio aktif; pool entity kembali ke keadaan dasar                                        |
| NFR-005 | Render budget awal       | Balanced: DPR maksimal 1,5 desktop dan 1,25 mobile; Low: DPR maksimal 1; target awal ≤100 draw calls dan ≤50.000 triangle terlihat               |
| NFR-006 | Efek terbatas            | Maksimum awal 160 partikel aktif Balanced dan 60 Low; pool digunakan ulang                                                                       |
| NFR-007 | Offline dan portabilitas | AC-020 lulus pada file final yang disalin ke folder kosong                                                                                       |
| NFR-008 | Aksesibilitas UI         | Fokus, keyboard, label, reduced motion, dan kontras diuji; batas gameplay visual dilaporkan akurat                                               |
| NFR-009 | Tidak ada transmisi data | Tidak ada telemetry, tracking, pengiriman skor, formulir identitas, atau secret                                                                  |
| NFR-010 | Reproducibility          | Dependency terkunci, course tetap, langkah build diketahui, dan artefak final dicatat ukuran/hash-nya                                            |
| NFR-011 | Browser                  | Uji Chrome dan Edge desktop; Firefox serta Safari/iOS bila perangkat tersedia; dukungan hanya dinyatakan sesuai hasil verifikasi                 |
| NFR-012 | Lifecycle                | Hidden/blur menghentikan simulasi dan audio; restart/recovery tidak meninggalkan event lama                                                      |

Anggaran geometri, partikel, dan draw call adalah kontrol desain awal, bukan jaminan fps. Optimasi dimulai dari resolusi render, jumlah objek, transparansi/overdraw, dan efek dekoratif. Jangan mengurangi ukuran jendela baca hazard atau mengubah collision demi mengejar performa.

Balanced/Low mengubah resolusi internal, partikel, detail canyon jauh, dan bayangan dekoratif. Aturan, ukuran collider, waktu, dan skor tetap sama. Tidak perlu auto quality yang berpindah-pindah; pilihan manual cukup untuk scope ini.

### 16.2 Reliability dan kegagalan

- Page Visibility digunakan untuk mengetahui perubahan visibilitas [SRC-007]; status kembali visible tidak otomatis me-resume.
- Context loss ditangani melalui event renderer/canvas [SRC-008]. Tampilkan DOM recovery, bukan layar kosong.
- Run yang terputus karena context loss boleh dimulai dari awal setelah pemulihan. Best score dari run yang sudah selesai tetap dipertahankan.
- Error audio dipisahkan dari error render. Audio gagal tidak membatalkan permainan.
- Jika JS dimatikan, `noscript` menjelaskan bahwa JavaScript diperlukan; tidak menampilkan tombol Play yang tampak berfungsi.
- Unexpected error harus menghasilkan pesan terbaca bila UI masih dapat berjalan. Jangan menelan error fatal dan mengklaim run normal.

### 16.3 Permukaan keamanan dan privasi

Tidak ada secret, endpoint, upload, autentikasi, atau data pribadi yang diperlukan. Settings dan skor lokal bukan HTML tepercaya; validasi tipe dan gunakan text rendering yang aman. Jangan menambahkan permission prompt, telemetry, atau integrasi pihak ketiga yang tidak diperlukan untuk game.

Link eksternal tidak dibutuhkan pada alur utama. Bila kreator menambahkan tautan portofolio yang benar pada tahap selanjutnya, tampilkan sebagai aksi pilihan yang jelas dan jangan memuat konten remote secara otomatis.

## 17. Case study dan bukti kemampuan mengarahkan AI

### 17.1 Konten di dalam HTML

Panel `About this project` memuat:

1. **Concept:** arcade hovercraft 3D, 75 detik, satu file, aset dari kode.
2. **My contribution:** keputusan konsep, art direction, brief/prompt, evaluasi UI/motion/audio, serta QA yang memang dilakukan kreator.
3. **Design decisions:** satu contoh konkret untuk visual, motion, audio, dan UI.
4. **AI iteration:** minimal tiga ringkasan iterasi yang telah terjadi.
5. **Technical credits:** teknologi dan versi yang benar-benar digunakan, plus notice yang relevan.

Kalimat peran boleh berbentuk “Game concept, art direction, interaction design, and AI-guided implementation.” Gunakan hanya bila proses aktual mendukungnya. Jangan mengklaim kode seluruhnya ditulis manual, pekerjaan klien, pengalaman studio, atau hasil pelatihan model.

Tidak ada tombol “View case study” yang membuka halaman kosong. Case study dibaca di dalam HTML yang sama dan tidak diwajibkan sebelum Play.

### 17.2 Format log iterasi internal

| Field     | Yang dicatat                                                     |
| --------- | ---------------------------------------------------------------- |
| Masalah   | Pengamatan spesifik dari game yang sudah berjalan                |
| Hipotesis | Mengapa masalah mengurangi keterbacaan, respons, atau kualitas   |
| Prompt    | Instruksi yang benar-benar diberikan kepada agent                |
| Perubahan | Perubahan yang benar-benar dibuat                                |
| Bukti     | Capture, rekaman lokal, data pengukuran, atau langkah reproduksi |
| Keputusan | Terima, revisi, atau rollback beserta alasan                     |

Contoh format, **bukan log yang sudah terjadi**: “Cincin sulit dibaca terhadap kabut → perjelas siluet dan pemisahan luminans tanpa menambah partikel → bandingkan frame pada course time yang sama.”

Minimal tiga iterasi bermakna dapat mencakup keterbacaan rintangan, rasa perpindahan lajur, dan keseimbangan audio/HUD. Jangan membuat catatan fiktif untuk memenuhi jumlah. Bukti pengembangan boleh disimpan dalam source project; runtime game tetap hanya satu HTML. Tidak perlu menanam video atau screenshot besar sebagai bagian dari game.

## 18. Acceptance criteria

Seluruh kriteria berikut merupakan rencana verifikasi. Tidak ada yang dinyatakan telah lulus pada tahap PRD.

| ID     | Given / When                                                                                                             | Then / bukti lulus                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-001 | File dibuka dan menu siap; pengguna memilih Play atau How to play                                                        | Menu lengkap, tujuan jelas, Play memulai countdown satu klik, controls dapat ditutup dengan keyboard                                                                                                   |
| AC-002 | Kamera dan kendaraan bergerak pada scene final                                                                           | Perspective, volume, occlusion, dan perbedaan kedalaman tampak; bukan hanya kartu CSS atau video                                                                                                       |
| AC-003 | Pemain menekan arah, menahan tombol, spam input, dan menyentuh tombol arah                                               | Satu press satu lajur, repeat diabaikan, antrean ≤1, tepi ter-clamp, collider mengikuti gerak visual, tidak ada input macet                                                                            |
| AC-004 | Course final divalidasi pada semua fase dan viewport minimum                                                             | Setiap lajur aman yang sah mempunyai kelanjutan aman; tersedia satu rute tanpa damage yang mengambil seluruh cincin; hazard terbaca ≥2,5 detik; tidak ada hazard aktif setelah detik 72                |
| AC-005 | Kendaraan melewati satu signal dan berada di volumenya beberapa frame                                                    | Skor bertambah tepat 100 satu kali; efek dan suara tidak dipicu berulang oleh ID yang sama                                                                                                             |
| AC-006 | Pemain menabrak satu obstacle lalu obstacle lain dalam 1.000 ms                                                          | Hit pertama mengurangi satu shield; periode kebal benar; satu obstacle tidak memberi damage berulang; nol shield memicu fail                                                                           |
| AC-007 | Run selesai normal; fixture simulasi terkontrol menguji collision fatal tepat saat finish                                | Timer aktif 75 detik; bonus hanya sekali; contoh aritmetika sesuai; fatal tick menghasilkan fail; snapshot tidak berubah; fixture terminal tidak menambahkan hazard pada course final setelah detik 72 |
| AC-008 | Gameplay ditampilkan di desktop dan portrait                                                                             | Skor, shield, progress, pause, mute terbaca dan tidak menutupi encounter penting                                                                                                                       |
| AC-009 | Penguji menjalankan move, pickup, damage, finish, dan fail                                                               | Setiap aksi mempunyai feedback yang dapat dibedakan, tepat waktu, dan tidak menghalangi kontrol/jalur                                                                                                  |
| AC-010 | SFX diuji dan source diperiksa                                                                                           | Suara utama terdengar setelah gesture; oscillator/noise/envelope berasal dari kode; tidak ada berkas sample                                                                                            |
| AC-011 | Sound off/on, volume nol, pause, dan penolakan aktivasi audio dicoba                                                     | UI menunjukkan state benar; tidak ada autoplay sebelum gesture; kegagalan audio tidak menghentikan game; tidak ada cue lama beruntun saat resume                                                       |
| AC-012 | Game di-pause dekat collision/finish, tab ditinggal, kemudian kembali                                                    | Waktu, skor, shield, posisi tidak berubah; tidak auto-resume; Resume memberi persiapan satu detik dan meneruskan run secara konsisten                                                                  |
| AC-013 | Penguji restart lima kali dan beberapa kali keluar ke menu                                                               | Satu loop utama; kontrol/kecepatan tidak berlipat; jumlah listener dan engine audio stabil; entity sementara dibersihkan                                                                               |
| AC-014 | Viewport 360×640, 390×844, 844×390, 1366×768, dan 1920×1080 dicoba                                                       | Tidak ada horizontal overflow; tiga lajur terlihat; tombol touch mudah dicapai; rotasi tidak mereset run                                                                                               |
| AC-015 | Menu dijalankan hanya dengan keyboard, zoom 200%, reduced motion dan sound off; objek diperiksa dengan mengabaikan warna | Fokus terlihat dan logis; modal dapat ditutup; kontrol penting tidak terpotong; shake hilang; informasi tetap terlihat tanpa suara; hazard dan signal dapat dibedakan melalui siluet/bentuk            |
| AC-016 | Data storage normal, rusak, diblokir, dan versi tidak sesuai dicoba                                                      | Tidak crash; default/fallback bekerja; best score dipisahkan per course; file lokal playable walau persistence gagal                                                                                   |
| AC-017 | Quality diubah saat menu atau pause                                                                                      | Balanced/Low berfungsi; run dan scoring tidak berubah; collider sama; renderer menyesuaikan tanpa loop tambahan                                                                                        |
| AC-018 | About dibuka sebelum dan sesudah bermain                                                                                 | Konten nyata, bahasa konsisten, kontribusi tidak berlebihan, credits tersedia, kembali ke layar pemicu bekerja                                                                                         |
| AC-019 | WebGL tidak tersedia atau context loss disimulasikan bila didukung                                                       | Ada pesan DOM, audio berhenti, tidak ada skor selesai palsu, restart setelah recovery memulai run baru                                                                                                 |
| AC-020 | Build final disalin ke folder kosong, jaringan mati, cache tidak dipakai                                                 | File dapat mulai, finish/fail, retry, membuka settings/about; tidak ada aset atau kode lain yang dibutuhkan                                                                                            |
| AC-021 | Output dan network activity diaudit                                                                                      | Tidak ada aset unduhan yang di-inline, remote font/CDN/API, berkas lokal tambahan, atau request subresource aplikasi                                                                                   |
| AC-022 | Build bersih dari dependency terkunci dijalankan                                                                         | Satu HTML valid, CSS/engine tertanam, notice dipertahankan, ukuran tercatat, tidak ada chunk yang tertinggal                                                                                           |
| AC-023 | Log proses dan ringkasan case study diperiksa                                                                            | Minimal tiga iterasi nyata dengan masalah, prompt, perubahan, bukti, dan keputusan; tidak ada hasil rekaan                                                                                             |
| AC-024 | Run menang, gagal, skor baru, dan storage fallback dicoba                                                                | Results menampilkan nilai benar, outcome jelas, label best tepat, Play again dan Main menu bekerja                                                                                                     |
| AC-025 | Ambient diaktifkan sebagai tambahan                                                                                      | Musik berasal dari kode, volume terpisah, mute/pause benar; bila tidak dibuat, fitur ditandai di luar build tanpa menu kosong                                                                          |
| AC-026 | Run penuh diukur pada perangkat referensi                                                                                | Laporan memuat perangkat/browser/viewport/DPR/preset, median/p95, ukuran file, stutter, serta status target NFR; tidak memakai perkiraan sebagai hasil                                                 |

## 19. Strategi pengujian

### 19.1 Prioritas pengujian

| Lapisan            | Kasus yang bermakna                                                    | Bukti                                                     |
| ------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------- |
| Aturan/simulasi    | Skor, finish bonus, final tick, damage cooldown, ID event, fixed clock | Tes deterministik dengan input dan waktu yang diketahui   |
| Course             | Validitas lane/waktu, collision path, lookahead, akhir tanpa hazard    | Validator course dan inspeksi debug pada course final     |
| State/UI           | Play, controls, pause, resume, settings, fail, finish, retry, About    | Browser automation atau langkah manual yang dapat diulang |
| Input              | Keyboard repeat, queue, opposites, touch, cancel, blur                 | Interaksi nyata dan event terarah                         |
| Lifecycle/resource | Hidden, stall, lima restart, context loss                              | Observasi state, resource count, audio, dan console       |
| Packaging          | Inline CSS/JS, dependency, no assets, ukuran, salinan offline          | Audit output dan Network pada browser profile bersih      |
| Visual/audio       | Komposisi, keterbacaan, pacing, timing SFX, level suara                | Playtest dan capture pada waktu course yang sama          |
| Performance        | Satu run penuh, preset, desktop/mobile                                 | Frame timing dan metadata lingkungan                      |

Hindari tes yang hanya membandingkan konstanta dengan konstanta yang sama. Uji perilaku yang bisa salah: double score, input tertinggal, pause menggeser timer, collision saat transisi, dan loop ganda.

### 19.2 Paket smoke test minimum

1. Buka build final dari folder kosong secara offline, mulai, mainkan, dan retry.
2. Selesaikan satu run dan pastikan bonus hanya satu kali.
3. Lakukan run tanpa input atau skenario collision terkontrol untuk mencapai fail; jangan mengandalkan course kebetulan pasti mematikan pemain diam.
4. Pause sebelum collision dan dekat finish; pindah tab setidaknya 10 detik; lanjutkan melalui Resume.
5. Coba mute/unmute, volume nol, storage ditolak, dan reduced motion.
6. Restart lima kali, termasuk restart dari pause, dan verifikasi suara/kecepatan tidak bertambah.
7. Uji ukuran layar pada AC-014; uji pointercancel dan resize.
8. Uji WebGL unsupported dan context loss jika fasilitas tersedia.
9. Periksa console, network, serta artefak yang akan diserahkan.

### 19.3 Kejujuran hasil uji

Catatan verifikasi implementasi harus menyebutkan perangkat, OS, browser/versi, viewport, DPR, quality, durasi sampel, median/p95 frame time, dan keterbatasan. Emulasi viewport mobile membuktikan layout/input tertentu, bukan performa pada ponsel fisik. Bila audio fisik atau iOS belum diuji, tulis demikian.

Tidak perlu menunda seluruh implementasi karena satu perangkat belum tersedia. Selesaikan pengujian yang dapat dilakukan dan batasi klaim dukungan pada bukti. Screenshot saja tidak membuktikan game fun atau audio bagus; sertakan pengamatan permainan dan suara.

## 20. Instruksi untuk AI coding agent dan fase implementasi

### 20.1 Aturan kerja agent

1. Baca PRD ini dan instruksi repository yang berlaku sebelum membuat perubahan.
2. Jika proyek sudah ada, periksa file, dependency, perubahan lokal, dan UI/scene yang ada. Petakan `Reuse / Extend / Add / Replace`; pertahankan pekerjaan valid dan jangan menimpa aset/source pengguna tanpa alasan.
3. Jika folder kosong, buat proyek frontend minimal. Jangan memasang Laravel, PHP, database, autentikasi, atau framework aplikasi besar untuk kebutuhan ini.
4. Periksa versi library dan dokumentasi yang cocok; kunci dependency. Pastikan strategi satu HTML terbukti sejak awal.
5. Skill frontend/game/3D atau browser testing yang sudah tersedia boleh dipakai jika relevan. Jangan mengarang skill, command, atau kemampuan yang belum tersedia; tidak perlu membuat skill baru sebagai syarat implementasi.
6. Jalankan fase secara berurutan dan lanjutkan pekerjaan yang sudah jelas tanpa menunggu persetujuan setiap fase. Laporkan keputusan dan masalah konkret secara singkat.
7. Setelah setiap perubahan visual/interaksi besar, jalankan game, amati hasil, dan perbaiki masalah terbesar. Jangan berhenti pada “kode berhasil dibuild”.
8. Gunakan target kualitas sebagai gate, bukan alasan menambahkan fitur. Bekukan mekanik setelah vertical slice berfungsi.
9. Catat proses yang benar-benar terjadi, termasuk prompt pengguna/creative direction dan evaluasi agent. Jangan mengarang playtest, fps, atau review manusia.
10. Pengujian akhir selalu memakai file yang akan diserahkan. Bila build berubah sesudah QA, ulangi smoke test yang relevan.
11. Penyerahan game berupa satu `index.html`; source dan catatan kerja boleh ada di lingkungan pengembangan. Publikasi atau pengiriman lamaran mengikuti instruksi pengguna yang terpisah.

### 20.2 Fase kerja dan exit criteria

| Fase                      | Pekerjaan                                                                               | Exit criteria                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 0 — Fondasi               | Baca proyek, tentukan versi, siapkan build inline, render scene sederhana, buka offline | Bukti satu HTML dengan Tailwind dan renderer dapat berjalan tanpa jaringan          |
| 1 — Vertical slice        | Kendaraan, tiga lajur, course awal, pickup, shield, skor, waktu, fail/finish/retry      | Satu run end-to-end; aturan BR konsisten; input dan collision dapat dipercaya       |
| 2 — Art direction         | Kendaraan khas, canyon, jalur, gate, material, lighting, kamera, menu/HUD               | Menu, gameplay, results memiliki identitas yang sama dan lookahead tetap jelas      |
| 3 — Motion dan audio      | Banking, pickup/damage feedback, SFX, mute, volume, reduced motion                      | Tiap aksi penting terbaca dan terdengar; pause/retry tidak menggandakan efek        |
| 4 — UI dan hardening      | Touch, responsive, fokus, settings, storage fallback, recovery, quality                 | Alur wajib lengkap dan kasus kegagalan terarah lulus                                |
| 5 — Evaluasi dan delivery | Playtest, iterasi, perf, offline audit, case study, build final                         | Hard gate lulus, rubrik internal tercatat, artefak final dan batas verifikasi jelas |

### 20.3 Prompt kickoff siap digunakan

```text
Baca prd.md ini secara menyeluruh, lalu kerjakan AEROVA: Signal Run sampai
menjadi game portofolio yang playable dan terverifikasi.

Mulai dengan memeriksa instruksi repository, source, dependency, serta
perubahan lokal. Pertahankan pekerjaan yang sudah valid. Jika folder kosong,
siapkan proyek HTML + Tailwind CSS + JavaScript yang minimal.

Ikuti konsep, aturan, state, art direction, audio, UI, dan acceptance criteria
dalam PRD. Hasil game yang diserahkan wajib tepat satu index.html mandiri.
Compile Tailwind dan inline CSS-nya. Bundle engine/JavaScript ke dalam HTML.
Seluruh mesh, material, ikon, partikel, dan audio harus dibuat melalui kode.
Tidak boleh memakai CDN, external assets, font remote, API, atau backend.

Kerjakan fase 0 sampai 5. Buktikan build offline sejak fase awal. Setelah
vertical slice berfungsi, fokuskan iterasi pada kualitas visual, kontrol,
feedback, audio, dan UI; jangan menambah mekanik di luar PRD.

Jalankan dan periksa game setelah perubahan penting. Dokumentasikan masalah,
prompt, perubahan, bukti, dan keputusan dari iterasi yang benar-benar terjadi.
Jangan mengarang hasil uji atau menganggap screenshot sebagai bukti gameplay.

Lanjutkan pekerjaan yang sudah jelas secara mandiri. Tanyakan hanya bila
informasi yang hilang benar-benar menghalangi keputusan penting. Bila satu
pengujian terhalang alat/perangkat, lanjutkan bagian lain dan laporkan batasnya.

Akhiri dengan index.html final yang sudah diuji, ringkasan perubahan, bukti
verifikasi yang benar, dan keterbatasan yang masih ada. Jangan berhenti pada
scaffold, mockup, rencana, atau build yang belum dimainkan.
```

### 20.4 Deployment dan rollback

Artefak yang sama dapat dipasang pada static hosting ketika pengguna meminta publikasi. Tidak perlu API/server application. Verifikasi host tidak menambahkan dependency aplikasi atau asumsi path yang merusak game; audit file final dan halaman yang disajikan.

Simpan versi build sebelumnya di source/version control bila tersedia. Jika perubahan merusak kontrol, keterbacaan, atau performa, pulihkan build terakhir yang lolos dan ulangi pemeriksaan terhadap bagian yang diubah. Tidak ada migrasi database; perubahan course menggunakan namespace best score baru.

## 21. Rubrik kualitas internal

Rubrik ini membantu iterasi portofolio; bukan rubrik employer dan bukan jaminan lolos seleksi.

| Aspek                         | Bobot | Pertanyaan penilaian                                                                            |
| ----------------------------- | ----: | ----------------------------------------------------------------------------------------------- |
| Art direction dan keterbacaan |    25 | Apakah scene memiliki identitas, komposisi kuat, depth, dan objek aksi yang jelas?              |
| Kontrol, motion, dan feedback |    25 | Apakah kendaraan responsif, collision terasa adil, dan setiap aksi mendapat respons yang tepat? |
| UI, onboarding, dan responsif |    20 | Apakah bisa langsung dimainkan dan seluruh state terasa selesai di desktop/mobile?              |
| Audio prosedural              |    15 | Apakah suara memperjelas aksi, nyaman didengar, dan lifecycle-nya benar?                        |
| Stabilitas dan performa       |    15 | Apakah run, restart, offline, storage, serta rendering dapat dipercaya?                         |

Skala tiap aspek 1–5. Nilai akhir = jumlah `(nilai aspek / 5) × bobot`. Target ≥85/100 dan tidak ada aspek di bawah 3/5. Sertakan alasan singkat dan bukti; penilaian mandiri harus diberi label sebagai penilaian internal.

### Hard gate sebelum karya dinyatakan siap ditinjau

- Satu HTML mandiri dan tanpa external asset.
- Gameplay inti dapat mencapai finish dan fail, dengan retry yang benar.
- Tidak ada error fatal pada alur yang diuji.
- Kontrol, collision, scoring, pause, serta audio tidak rusak.
- Ada respons keyboard dan touch, serta reduced motion yang berfungsi.
- Klaim hasil, proses, dan dukungan browser sesuai bukti.

Nilai visual tinggi tidak menghapus kegagalan hard gate. Jika hasil belum memenuhi target, prioritaskan masalah terbesar dalam aspek berbobot tinggi; jangan memperbesar scope.

## 22. Risiko dan mitigasi

| ID       | Risiko                                                       | Dampak                                             | Mitigasi                                                                                |
| -------- | ------------------------------------------------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| RISK-001 | Tampilan menjadi demo primitive generik                      | Lemah sebagai portofolio desain                    | Tetapkan siluet, palet, komposisi, dan detail kendaraan/canyon; review tiga state utama |
| RISK-002 | Tailwind/engine tertinggal sebagai dependency CDN            | File gagal mandiri                                 | Buktikan packaging inline pada fase 0 dan audit final                                   |
| RISK-003 | Gerak lajur halus tetapi collision terasa curang             | Game tidak menyenangkan                            | Collider mengikuti posisi kontinu, toleransi visual, swept check, course validation     |
| RISK-004 | Banyak efek menutupi hazard atau mengurangi fps              | Visual bagus tetapi tidak terbaca                  | Kurangi partikel, overdraw, dan shake; jaga lookahead                                   |
| RISK-005 | Audio diblokir atau berlipat setelah retry                   | First impression buruk                             | Gesture activation, fallback, gain ramp, voice cleanup, restart test                    |
| RISK-006 | Menambah mekanik untuk terlihat kompleks                     | Proyek melebar dan polish rendah                   | Bekukan scope setelah vertical slice; kembali ke empat area lowongan                    |
| RISK-007 | Course berbeda antar percobaan atau perubahan tidak tercatat | Perbandingan desain dan best score tidak konsisten | Course tetap, versioning, capture di waktu yang sama                                    |
| RISK-008 | Browser/perangkat tertentu tidak mendukung render            | Layar kosong                                       | Feature detection dan pesan DOM; catat dukungan yang diuji                              |
| RISK-009 | Nilai QA atau log iterasi dibuat tanpa bukti                 | Portofolio tidak dapat dipercaya                   | Pisahkan target dari hasil dan simpan observasi aktual                                  |
| RISK-010 | Brief assessment nantinya lebih ketat                        | Penyerahan formal tidak sesuai                     | Cocokkan instruksi tugas aktual sebelum menyerahkan; adaptasi bagian yang terdampak     |

## 23. Traceability dan definition of done

### 23.1 Pemetaan sumber ke kebutuhan

| Bukti/keputusan                   | Requirement                            | UI/arsitektur                    | Acceptance                             |
| --------------------------------- | -------------------------------------- | -------------------------------- | -------------------------------------- |
| REF-001: art direction dan 3D     | FR-002, FR-004, FR-021                 | Scene, camera, course            | AC-002, AC-004, AC-021                 |
| REF-001: animation/feedback       | FR-003, FR-005, FR-006, FR-009         | Input, simulation, feedback      | AC-003, AC-005, AC-006, AC-009         |
| REF-001: audio                    | FR-010, FR-011, FR-025                 | AudioEngine, Settings            | AC-010, AC-011, AC-025                 |
| REF-001: UI                       | FR-001, FR-008, FR-014, FR-015, FR-024 | UI-002–UI-008                    | AC-001, AC-008, AC-014, AC-015, AC-024 |
| REF-001: AI-guided work           | FR-018, FR-023                         | UI-009, log iterasi              | AC-018, AC-023                         |
| REF-001/REF-002: satu HTML statis | FR-020, FR-021, FR-022                 | Build/ArtifactValidator          | AC-020, AC-021, AC-022                 |
| ASM-002: aturan game              | FR-004–FR-007, FR-024                  | CourseDefinition, GameSimulation | AC-004–AC-007, AC-024                  |
| REF-003: lifecycle/reliability    | FR-012, FR-013, FR-016, FR-019         | Clock, LocalStore, recovery      | AC-012, AC-013, AC-016, AC-019         |
| Keputusan target performa         | FR-017, NFR-001–NFR-006                | Renderer, resource budgets       | AC-017, AC-026                         |

### 23.2 Definition of done untuk implementasi mendatang

- [ ] Semua FR berstatus Must memenuhi acceptance yang dipetakan.
- [ ] Semua BR diterapkan tanpa konflik timing atau perhitungan.
- [ ] Course akhir, input, collision, scoring, finish/fail, dan restart telah dijalankan.
- [ ] Art direction konsisten pada menu, gameplay, pause, dan results.
- [ ] SFX prosedural, mute/volume, pause, dan audio cleanup telah didengar serta diperiksa.
- [ ] Keyboard, touch, portrait, landscape, fokus, dan reduced motion diperiksa.
- [ ] Storage ditolak/korup dan render error memiliki perilaku yang benar.
- [ ] Build final tepat satu HTML, tidak memiliki ketergantungan aset/code jaringan, dan lolos uji salinan offline.
- [ ] Ukuran, versi dependency, notice, dan hash artefak dicatat.
- [ ] Performa dilaporkan dengan lingkungan uji; perangkat yang belum diuji disebutkan.
- [ ] Case study memuat kontribusi dan minimal tiga iterasi nyata tanpa klaim palsu.
- [ ] Rubrik internal dinilai dengan alasan dan seluruh hard gate lulus.

Checklist di atas sengaja belum dicentang: ini merupakan syarat implementasi, bukan laporan pekerjaan yang sudah dilakukan. Spesifikasi PRD selesai ketika kebutuhan, aturan, arsitektur, dan kriteria penerimaan lengkap dan konsisten; status itu terpisah dari kesiapan game untuk dipublikasikan.

## 24. Referensi teknis resmi

Diakses pada 4 Desember 2026. Referensi mendukung fakta platform; konsep, angka tuning, target performa, dan rubrik merupakan keputusan desain proyek ini.

| ID      | Sumber                                                                                                                    | Relevansi                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| SRC-001 | [Tailwind CSS — Tailwind CLI](https://tailwindcss.com/docs/installation/tailwind-cli)                                     | Menghasilkan CSS statis dari class source                        |
| SRC-002 | [Tailwind CSS — Play CDN](https://tailwindcss.com/docs/installation/play-cdn)                                             | Batas penggunaan Play CDN untuk development                      |
| SRC-003 | [Three.js — Installation](https://threejs.org/manual/pages/installation.html)                                             | Npm/build tool dan pemisahan alat development dari webpage akhir |
| SRC-004 | [Three.js — WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)                                             | Dukungan renderer WebGL 2                                        |
| SRC-005 | [MDN — Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)       | Aktivasi audio melalui gesture dan kontrol pengguna              |
| SRC-006 | [MDN — Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)                         | Exception storage dan ketidakpastian perilaku pada file URL      |
| SRC-007 | [MDN — Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)                         | Deteksi halaman tersembunyi                                      |
| SRC-008 | [MDN — webglcontextlost event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event) | Event kehilangan context dan pengujian pemulihan                 |
| SRC-009 | [Three.js — LICENSE](https://github.com/mrdoob/three.js/blob/dev/LICENSE)                                                 | Rujukan notice lisensi; cocokkan dengan versi yang dibundel      |
