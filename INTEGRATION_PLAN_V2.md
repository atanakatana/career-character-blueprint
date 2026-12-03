# INTEGRATION_PLAN v2: scope, temuan, dan daftar kerja

> Diperbarui 23 November 2026 · Branch: `feat/lifequest-mk42-reskin`
> Dokumen ini melanjutkan [INTEGRATION_PLAN.md](INTEGRATION_PLAN.md) (v1). Rincian teknis (mapping per komponen, daftar aset, risiko) tetap ada di v1. Dokumen ini berisi **keputusan scope**, **temuan selama analisis**, dan **daftar kerja** yang disusun berdasarkan perlu/tidaknya konfirmasi.

## 0. Status terakhir (3 Des 2026)

- **Selesai, di-commit dan di-push (s.d. `bca1835`):** kerangka + navigasi (`1a5932b`); papan quest, detail quest, popup hadiah, Jurnal, Kalender, revisi kolom tanggal/waktu (`41cce1a`); Karakter (`89a0d47`); Onboarding + Pencapaian dilipat (`3535682`); Boss (`867b921`); Toko (`4a48f1b`, lore di §8 D5); Skill Tree (`bca1835`, pertanyaan cabang Raga di §9 no. 5).
- **Selesai, di-commit (3 Des):** Tracker Lamaran + Rekap Perkembangan, grup Karier (`d78d422`); layar pendukung: Upgrade, Memuat/Error, Kredit (lihat §3).
- **Selesai, belum di-commit (3 Des):** Polish (lihat §3). Dengan ini **Fase 1 selesai**.
- **Berikutnya:** Fase 2 (🟡), mulai dari Beranda "Hari Ini".
- **Laporan progres:** satu file `_reports/perbandingan-ui.html`, di-update tiap tahap. Alat, screenshot, dan tes E2E per tahap ada di `_reports/tools/` (lihat README di sana; folder ini tidak di-commit).
- **Cara melanjutkan:** jalankan `docker compose up -d`, baca dokumen ini (§3 checklist, §5 guardrail, §8 diskusi), lalu lanjut dari "Berikutnya".

## 1. Tujuan & keputusan scope

- **Tujuan:** menyamakan tampilan LifeQuest dengan desain **Mk42 buatan Tantus** (`_design-ref/`). Aturan main dan sistem buatan Ata (backend, API, rumus reward) **tidak diubah**.
- **Urutan kerja:**
  1. **Fase 1 (✅):** semua yang murni tampilan dan datanya sudah ada. Tidak perlu konfirmasi siapa pun.
  2. **Fase 2 (🟡):** bentuk dari Mk42, isi dari sistem Ata. Juga tanpa konfirmasi Ata/Tantus; cukup Alex yang menentukan detail UX-nya.
  3. **Fase ❌:** menunggu konfirmasi, karena butuh perubahan aturan main atau fitur baru di backend.
- **Pertanyaan besar yang belum dijawab:** apakah "nyamain" berarti *reskin saja* (✅ + 🟡), atau juga *membawa fitur Mk42* (❌)? Yang kedua adalah proyek fitur baru yang menyentuh backend.

## 2. Temuan selama analisis

### 2.1 Isi `_design-ref`
| Isi | Apa itu |
|---|---|
| `LifeQuest-Reluma-Mk42-Source/` | "Dapur"-nya: CSS/JS, aset, dokumentasi handoff, dan script build (`build.py`) |
| `LifeQuest-Reluma-Mk42-Documentation/` | Dokumentasi saja (sama dengan isi `handoff/` di Source) |
| `LifeQuest-Reluma-Mk42.html` (dari drive Tantus) | "Masakan jadi"-nya: hasil build Source Kit, ±9 MB, bisa dibuka langsung di browser |

- HTML itu **persis** hasil build Source Kit: SHA-256-nya `2d2b23d0…f81f`, sama dengan yang tercatat di `Source/build-info.json`. Jadi HTML dan Source **bukan dua desain berbeda**.
- Prototype Mk42 bukan React. Kodenya vanilla JS yang merender string HTML, jadi yang dibawa ke repo adalah **tampilannya**, bukan kodenya.
- Palet warna Mk42 **sudah sama** dengan repo, karena Mk42 dulu mengambil palet dari landing page repo ini. Perbedaannya ada di layout, ukuran dan jenis font, gaya panel/tombol, dan aset.

### 2.2 Menjalankan dan membandingkan
- **Versi Ata (lokal):** Docker Compose. Status di laptop Alex per 23 Nov:
  - semua container jalan
  - migrasi di `005 (head)`
  - `.env` sudah berisi `DEV_UNLOCK_HABIT_TRACKER=true` dan `MAYAR_API_KEY` kosong

  Langkah lengkap ada di v1 §1. Buka `localhost:3000` → register → `/dashboard/tracker`.
- **Database:** akun yang didaftarkan masuk ke Postgres **lokal** (container `ccb_postgres`, database `ccblueprint`, Docker volume `postgres_data`). Register **tidak mengirim email** (`backend/app/api/routes/auth.py:27-49`). Data baru hilang kalau menjalankan `docker compose down -v`.
- **Versi Tantus:** buka `LifeQuest-Reluma-Mk42.html` langsung. Progres disimpan di localStorage browser, tanpa akun.
- **Alur awal Mk42** sebelum masuk tampilan "Ringkas" (sidebar), yang jadi target desain:
  1. bikin karakter
  2. tempel bacaan atau pilih quest contoh
  3. selesaikan 3 quest tutorial
  4. Serang 3× sampai Murkroot kalah
  5. masuk camp dan ikuti panduan Poro
- **Padanan layar** untuk membandingkan:

  | Localhost (tab) | Mk42 (sidebar) | Catatan |
  |---|---|---|
  | Quest | Utama → Misi | |
  | Boss | Utama → Boss | |
  | Karakter | Dunia → Karakter | |
  | Jurnal | Utama → Jurnal → Diary | |
  | Kalender | Utama → Jurnal → Kalender | |
  | Toko | Dunia → Toko Poro | 🔒 24 jam di Mk42 |
  | Skill | Dunia → Skill tree | 🔒 24 jam |
  | Lamaran | Karier → Tracker lamaran | 🔒 24 jam |
  | Statistik | Karier → Rekap perkembangan | 🔒 24 jam |

  - Gembok Mk42 terbuka **24 jam penuh** setelah tiba di camp. Mengganti tanggal di laptop tidak membukanya.
  - Tampilan HP: DevTools → `Ctrl+Shift+M`.

### 2.3 Perbedaan yang ternyata bukan sekadar tampilan
1. **Pembuatan karakter (onboarding).**
   - Ata: 3 langkah (nama + tujuan karier → rupa → kategori favorit, "Apa yang ingin kamu asah?").
   - Mk42: karakter → tempel bacaan ReLuma → tinjau 3 quest → prolog Murkroot.
   - Fitur "tempel bacaan → AI bikin quest" **sudah ada** di versi Ata (`POST /api/game/quests/generate`, form di papan quest), hanya letaknya beda.
   - Di app Ata, laporan karier user juga **otomatis terbaca dari akun** (`backend/app/game/career.py`). Mk42 harus menempel manual karena tidak punya akun.
2. **Camp / peta dunia** beserta NPC, Poro, Liora, dan camp yang tumbuh selama 90 hari adalah **fitur yang tidak pernah dibangun** di backend Ata, bukan tampilan yang hilang.
3. **Atribut 5 vs 7.** Ini **aturan main**, bukan tampilan.

   | | Mk42 (`source/legacy-base.html:3217-3224`) | Ata (`backend/app/game/content.py:13-27`) |
   |---|---|---|
   | Atribut | 5: Fisik, Ilmu, Sosial, Karya, Mental | 7: Fokus, Disiplin, Ilmu, Kreativitas, Raga, Sosial, Produktivitas |
   | Kategori quest | 6 stat (ilmu, karya, disiplin, raga, fokus, sosial) yang dipetakan ke 5 atribut | Kategori quest = atribut (kunci sama) |
   | Efek | — | Tiap atribut punya efek ke rumus (contoh: Fokus → damage boss, Sosial → gold, Produktivitas → ATK) |

4. **Mekanik lain yang berbeda:**
   - Mk42 punya tombol **Serang** dengan antrean muatan. Di Ata, damage masuk otomatis saat quest diklaim, ditambah Serangan Pamungkas sekali sehari.
   - Mk42 membatasi **3 quest/hari**. Ata memakai jumlah dari server.
   - Mk42 punya **Energi/HP player**, mata uang **Pecahan ◆**, dan **fase Elite** / minggu istirahat boss. Ata tidak punya ketiganya.

### 2.4 Aset
- **79/79 PNG** di `frontend/public/game/` byte-identik dengan `_design-ref/.../assets/legacy/`. Pet, ikon senjata, layer LPC, dan strip boss lama sudah ada di repo.
- Aset yang benar-benar baru dan relevan:
  - 6 sprite boss 96px (`assets/bosses/*-sheet.png`)
  - atlas 6 latar arena (`assets/optimized/arena-atlas.webp`, perlu di-crop)
  - logo lentera (`assets/brand/lifequest-lantern-icon.webp`)
  - potret/sprite Poro
  - set ikon garis 16px (berupa kode SVG)

  Rinciannya di v1 §4.
- Mapping boss ke sprite baru: `procrastination→kabut`, `distraction→sirene`, `burnout→bara`, `impostor→ragu`, `comfort-zone→rutinitas`, `overthinking→hidra`. Boss ke-7 **`blank-canvas` (Kanvas Kosong) tidak punya sprite baru.**

## 3. Daftar kerja

### ✅ Fase 1: bisa langsung (tampilan saja, data sudah ada)
- [x] **Fondasi visual** (23 Nov): token `lq-*` (Tailwind), background aurora + grid + twinkle, dan komponen `components/game/ui/` (`GamePanel`, `GameButton`, `GameMeter`, `Kicker`, `GameIcon`), plus logo lentera. **Tidak** mengubah `components/ui/*` atau kelas `.pixel-*` global
- [x] **Navigasi** (23 Nov): `components/game/shell/` berisi sidebar (desktop ≥1024px), top bar, tab bar bawah (HP), dan sheet "Lainnya". Menggantikan `Hud` dan tab horizontal (`Hud.tsx` dihapus). Kredit pindah ke menu Bantuan
- [x] **Pembuatan karakter / Onboarding** (30 Nov): layout Mk42 `rCreate` (`reluma-world.js`): header logo LifeQuest, strip langkah "01 Karakter · 02 Rupa · 03 Fokus" (langkah selesai bertanda ✓), kicker + judul besar, panggung avatar dengan glow di samping form. Alur, validasi, teks error, batas karakter, dan `finish()` (termasuk fallback timezone) **tidak berubah**.
  - Sprite pratinjau tampil di **ketiga** langkah (di Ata hanya di langkah 2), dengan nama dan "Tujuan: …" yang ikut terisi saat mengetik. Di HP panggung avatar dibuat satu baris ringkas supaya kolom nama tetap terlihat tanpa scroll (dicek sampai 320×700).
  - Kategori favorit jadi kartu berwarna dengan kotak centang. Zona waktu tampil sebagai catatan bergaris biru.
  - Saat pindah langkah, fokus keyboard pindah ke judul langkah baru (sebelumnya hilang ke `<body>` karena tombolnya diganti).
  - **Tidak dibawa dari Mk42:** kotak "Lanjutkan progres" (impor berkas; di sini progres ada di akun), langkah tempel bacaan dan prolog Murkroot (alur Mk42 berbeda; tempel bacaan masuk Fase 2 🟡).
  - Onboarding hanya bisa dilihat sekali per akun. Tes `onboarding.test.cjs` membuat akun lokal sekali pakai `qa-onboard-<waktu>-a/b@example.com`.
- [x] **Papan quest** (24 Nov): header + kotak progres (`board.done/total` dari server), catatan modifier mingguan, tombol hari istirahat, kartu misi gaya `.r37-mission`, detail quest (tetap modal), "Kebiasaan & quest buatanmu" (`HabitManager`), dan "Rencana personal dari bacaanmu". Komponen form game baru: `GameInput`/`GameTextarea`/`GameSelect` (`components/game/ui/GameField.tsx`). Bingkai `Modal` jadi gaya Mk42; perilaku focus trap/Esc tidak berubah
- [x] **Boss** (30 Nov, boss minggu ini Kabut Penunda): layout Mk42 Ringkas (`reluma-mk35.js` `renderBoss`): header "Gerbang Tantangan · {tag}", arena dengan latar per boss + hero LPC + boss + kotak HP, kontrol di bawah arena, panel "Petunjuk" di samping (kelemahan ×1,8, bonus minggu ini, Pamungkas, ATK, petunjuk boss, "Cari quest ringan"), "Riwayat serangan · N kali" yang dilipat (`<details>`, seperti Mk42), dan Riwayat boss mingguan versi Ata.
  - **Aset baru** di `public/game/mk42/`: 6 sheet boss 96px (`bosses/*-sheet.png`) dan 6 latar hasil crop atlas (`arena/*.webp`, ±70–88 KB). Pemetaan `boss.id` → gambar di `lib/game/ui.ts` (`BOSS_ART`); `boss.tint` server tidak dipakai untuk sheet baru.
  - **Hero hadap kanan + tebasan pedang:** strip LPC hadap kanan diambil dari tabel `LPCA` Mk42 (`source/legacy-base.html:1254`, file `assets/legacy/asset-NNN.png` via `source/embedded-assets.json`). Untuk 43 layer yang dipakai repo: `right_combat` (fallback `right_idle` untuk 8 layer baju/jubah, seperti Mk42) dan `right_slash` (pedang latihan `w-latihan` tidak punya, ditahan di frame diam, seperti Mk42). Dicek: urutan layer dan `z` sama dengan repo, versi hadap depan byte-identik dengan file repo, tidak ada strip terpangkas/oversize. Disimpan di `public/game/mk42/lpc-right/` (96 PNG, 136 KB) + `combat.json` / `slash.json` berformat `LpcManifest` yang sama, jadi `lib/game/lpc.ts` tidak diubah. `CharacterSprite` dapat prop `pose` (default `front`, layar lain tidak berubah), `frameMs`, `loop`, dan `preloadCharacterSprite`. Kredit: sumber LPC yang sama dengan yang sudah ada di `credits.json` (dicatat per sumber sheet, bukan per arah).
  - **Animasi hanya untuk Serangan Pamungkas (keputusan Alex, 30 Nov):** hero menerjang sambil mengayun pedang (6 frame × 70 ms, `reluma-mk35.js` `r35Strike`), boss main baris "kena pukul", angka damage melayang, bar HP turun. Damage dari quest tetap otomatis saat klaim, tanpa animasi di halaman Boss. Boss idle bergerak (5 fps ping-pong), boss tumbang memutar baris "tumbang" lalu diam. Semua diam saat reduced motion. Kecepatan frame sama dengan `reluma-sprites.js`.
  - **Tidak dibawa:** tombol Serang + muatan, Energi, kartu Poro, "hadiah dasar" sebelum boss kalah (server Ata baru mengirim hadiah setelah tumbang), popup kemenangan Mk42 (Alex: tetap kotak "Boss tumbang" versi Ata), suara.
  - **Latar arena beda dengan yang tampil di Mk42 = bossnya beda, bukan salah mapping.** Mk42 memilih boss di browser (`weekIndex() % BOSSES.length`, `legacy-base.html:1836`; minggu 49 → Sirene Notifikasi), server Ata punya rotasi sendiri (minggu 2026-W49 → Kabut Penunda). Dicek dengan memaksa Mk42 ke Kabut Penunda: latarnya identik. Satu beda kecil yang disengaja: Mk42 menarik gambar penuh ke kotak arena (agak gepeng), versi kita `cover` (proporsi tetap, pinggir sedikit terpotong) supaya tidak tergencet di HP. Alex setuju (30 Nov).
  - **Kanvas Kosong (`blank-canvas`)** sementara memakai strip lama 32px + tint di atas latar gradien polos. Terlihat kasar dibanding boss lain. Catatan: Mk42 sendiri punya aturan untuk boss tanpa sprite, yaitu memakai sheet lain berdasarkan kelemahan (`reluma-mk35.js:5` `r35BossId`; kreativitas/"karya" → `ragu`).
  - Tes `boss.test.cjs` mencegat respons Pamungkas, "tumbang", dan Kanvas Kosong di browser; HP boss di server dicek tidak berubah.
- [x] **Popup hadiah quest** (24 Nov): kotak dialog Mk42 dengan sprite karakter player di slot potret, tile XP/Gold/Career XP. Isi dan "+25 gold" tetap persis seperti versi Ata
  - Angka besar (progres, tile hadiah) memakai Inter tebal, bukan Pixelify, karena di Pixelify Sans "5"≈"S", "8"≈"B", "0"≈"D" (lihat §7). Judul tetap Pixelify
- [x] **Karakter** (27 Nov): layout Mk42 `renderKarakter` (kartu karakter dengan glow biru + panel "Ubah penampilan" berdampingan, ≥768px), kartu atribut gaya `attrCards` (tetap 7 atribut, isi `desc`/`effect` dari server), Companion + Career Blueprint, Perlengkapan, Pencapaian (yang belum terbuka diberi bar progres `progress/target`). Komponen baru `SectionTitle` (`components/game/ui/`).
  - **Edit karakter, pola hybrid (keputusan Alex, 27 Nov):** panel rupa selalu terbuka seperti Mk42 dan sprite langsung jadi pratinjau, tapi **tidak auto-save**. Begitu ada perubahan, muncul bar "Perubahan belum disimpan · Batal · Simpan perubahan". Alasannya: di Mk42 auto-save gratis (localStorage), sedangkan di sini tiap simpan = request ke server, dan di HP swatch gampang tersentuh tidak sengaja. Nama, tujuan karier, dan kategori favorit tetap di balik tombol "Ubah profil" (pola Ata), sekarang dalam modal. Mk42 sendiri tidak punya edit nama/karier.
  - Simpan rupa hanya mengirim 4 field rupa, simpan profil hanya nama/karier/kategori. Endpoint tetap `PUT /character` (partial update, tanpa efek samping; `backend/app/game/tracker.py` `apply_onboarding`).
  - Di HP (<768px) ada pratinjau mini di panel rupa, karena sprite besar sudah ter-scroll ke atas saat memilih warna.
  - **Beda dari Mk42:** daftar "Gear terpasang" tidak dipindah ke kartu karakter, karena nama item butuh data inventaris yang di-fetch terpisah (tetap di panel Perlengkapan). HP MAKS/DEF Mk42 diganti stat Ata (ATK, Guard, Crit, Tameng).
  - **Pencapaian dilipat (masukan Alex, 30 Nov):** awalnya 3 kartu di HP dan 6 di desktop (urutan server), tombol "Tampilkan semua (25)" / "Ringkas". Saat diringkas, halaman kembali ke judul Pencapaian.
  - **Ikut berubah di layar lain:** `AppearancePicker` (dipakai Onboarding langkah 2) dan `ItemStats`/`RarityTag`/`ItemIcon` (dipakai Toko) sudah bergaya Mk42, meski panel di sekitarnya belum.
- [x] **Toko** (30 Nov): layout Mk42 (`renderToko`): header + chip gold, tab kategori (Senjata · Zirah · Sepatu · Helm · Companion · Habis pakai · Semua; **tab awal Senjata** seperti Mk42, supaya halaman tidak panjang), satu panel per kategori ("⚔ Senjata · 12"), kartu 2 kolom di desktop dengan garis warna rarity, deskripsi `desc` server, chip selisih stat, dan tombol harga di kanan (di HP di bawah). Tameng Streak pindah ke tab **Habis pakai**. Riwayat belanja dilipat. Alur beli, cek gold, pesan, dan tombol Tameng tidak berubah.
  - **Chip selisih stat** ("+1 ATK (slot kosong)", "−4 ATK (vs Tombak Baja +2)"): selisih `total_atk`/`total_guard` item dibanding item yang sedang dipakai di slot yang sama. Dicek: backend menjumlahkan stat gear yang dipakai termasuk level tempa (`game/tracker.py` `gear_totals`, `rewards.player_atk`), dengan aturan yang sama seperti `total_atk`/`total_guard` di respons toko (`game/character.py:85-86`), jadi angkanya persis. Tidak ada chip untuk Companion (tanpa stat) dan untuk item yang sedang dipakai.
  - **Ikon zirah/sepatu/helm (16 item):** di Ata maupun Mk42 tidak ada file gambarnya (`content.py` `icon=None`; sebelumnya tampil emoji yang sama per jenis). Mk42 menggambarnya di browser dari layer LPC item itu sendiri (`legacy-base.html:2249-2300` `gearIcon`): layer frame 0 → warna item → potong ke piksel yang terisi → diperbesar kelipatan bulat. Versi kita sama: `gearIconUrl` di `CharacterSprite.tsx`, pemetaan item → layer/warna diambil dari `lpcAssetIds()` (`lpc.ts` tidak diubah), cache per item + gender, emoji tampil sampai gambar siap. Dipakai otomatis di Toko dan Karakter (Perlengkapan/Inventaris) lewat `ItemIcon`. 16 ikon dicek berbeda semua. **Keputusan Alex (30 Nov): cara ini (digambar browser) untuk sekarang.** Alternatif yang sempat dibahas: render sekali jadi 32 file PNG (16 item × 2 gender) di `public/game/mk42/gear-icons/`; hasil visual sama, tampil tanpa jeda, tapi harus dibuat ulang kalau warna/layer item berubah.
  - **Tidak dibawa:** tier Mk42 (Perak/Emas; Ata tidak punya tier), tab Tempa (tempa ada di Karakter), tab Pecahan (sistemnya tidak ada), nama "Toko Poro Pengu", dan lore item (§8 D5).
  - Tes `shop.test.cjs`: jumlah per tab sesuai server, chip dihitung ulang terpisah dari data server (termasuk skenario item dipakai + tempa, dicegat), pembelian dicegat; gold & item di server dicek tidak berubah.
- [x] **Skill Tree** (30 Nov): layout pohon Mk42 (`legacy-base.html` `renderSkillTree`, `.lq-tree`): satu kolom per cabang dengan glyph + nama cabang berwarna dan "Atribut Ilmu · 4", node bertumpuk dengan garis penghubung (putus-putus; penuh berwarna cabang kalau node sebelumnya sudah diambil), kartu node "Tingkat N", nama, "+2 Ilmu · 1 SP", deskripsi server, tombol **Ambil · N SP** / **Butuh N SP** / **Terkunci** / "✓ Diambil". Header: chip "✦ N SP tersedia" + "didapat · dipakai" dari server. "★ Disarankan" (fitur Ata dari Blueprint) tetap: bingkai emas + alasan + catatan di atas. Alur ambil skill tidak berubah.
  - **Lebar layar:** ≥1360px 6 kolom berjejer, 1024–1359px 3 per baris, tablet 2 per baris.
  - **HP (keputusan Alex, 30 Nov):** chip cabang seperti tab Toko, satu cabang tampil sekaligus (awal: cabang ★ Disarankan, kalau tidak ada cabang pertama), plus chip **"Semua"** untuk menampilkan keenam cabang. Mk42 menumpuk semua cabang (±4.400px di HP).
  - **Tidak dibawa:** 5 cabang atribut Mk42 dan nama node berbahasa Inggris (pohon Ata adalah aturan main: 6 cabang karier), lore per node (ditulis untuk node Mk42, tidak ada padanannya), saran Mk42 "pakai di cabang terlemah". Tidak ada cabang untuk Raga: lihat pertanyaan untuk Ata §9 no. 5.
  - Tes `skill.test.cjs`: semua node dicek terhadap server, ambil skill & tampilan "★ Disarankan" dicegat; SP di server dicek tidak berubah.
- [x] **Perbaikan HP + penamaan** (23 Nov, masukan Alex):
  - Halaman tracker dikunci supaya hanya bisa di-scroll vertikal (`overflow-x: clip`, seperti `.r-app` di Mk42). Pinch-zoom sengaja tetap aktif demi aksesibilitas.
  - Input/textarea minimal 16px di HP, supaya iPhone tidak auto-zoom saat mengetik (penyebab halaman jadi bisa digeser dan tab bar "hilang").
  - Judul top bar dan label menu memakai Title Case ("Gerbang Tantangan", "Skill Tree", …).
- [x] **Jurnal** (24 Nov):
  - Header + editor dan "Catatan terbaru" berdampingan di desktop (Mk42 `.r35-diary-layout`), plus empty state bergaris putus-putus saat belum ada catatan.
  - **Mood:** dropdown kata + emoji (😞 Berat … 😄 Sangat baik, plus "Tidak dipilih"), tetap skala Ata 1–5. Diuji ke server: Berat=1, Baik=4, Sangat baik=5, Tidak dipilih=null. Lihat D1.
  - **Riwayat aktivitas, versi aman:** jenis + waktu 12px (sebelumnya 5,8px), garis warna per jenis (quest kuning, jurnal biru, boss merah, pencapaian hijau, lamaran ungu), label kategori, jarak lebih lega. Strukturnya tidak diubah: tidak dikelompokkan per hari, dan bukti tetap tampil penuh (lihat D4).
- [x] **Kalender** (24 Nov): grid bulan dengan angka 13–14px (sebelumnya ±6px), hari ini bertanda biru, tombol bulan berupa ikon, panel agenda, checkbox acara dengan area sentuh 40px, dan form tambah acara memakai `GameInput`/`GameSelect`. Aritmetika bulan, grid Senin-pertama, dan add/toggle/delete identik dengan versi Ata.
  - **Revisi kolom tanggal/waktu (masukan Alex, 24 Nov):** ikon pemilih bawaan browser tadinya hitam di atas latar gelap, jadi tidak terlihat. Perbaikan di `GameInput` (berlaku untuk semua kolom `date`/`time`):
    (1) `color-scheme: dark` membuat ikon terang dan window pemilih ikut tema gelap;
    (2) klik di mana pun di kotak membuka pemilih (`showPicker()`), tidak hanya di ikon.
    Ketik manual lewat keyboard (Tab ke kolom lalu ketik) tetap bisa, demi aksesibilitas. **Konsekuensi:** kalau diklik pakai mouse lalu langsung diketik, ketikan tidak masuk selama pemilih terbuka. Ini trade-off yang memang diterima di opsi Alex. Di HP, browser sudah membuka pemilih bawaan begitu kolom disentuh.
- [x] **Tracker Lamaran** (3 Des): layout Mk42 `renderJobHunt`: 4 kotak status (corong), banner emas "N lamaran belum ada kabar lebih dari seminggu" (dihitung dari `needs_follow_up` server: status Dilamar dan > 7 hari), satu panel "Daftar lamaran · N" dengan tombol + Tambah dan form di dalamnya, kartu per lamaran (kotak inisial, perusahaan/posisi/tanggal, garis kiri warna status, tag "Perlu follow up", tombol CV/Lowongan). Hadiah XP per tahap ditampilkan dari `rewards` server (Dilamar +10 · Interview +30 · Offer +100). Panggilan create/update/delete, `window.confirm` hapus, dan teks "maks 3 hadiah lamaran per hari" tidak berubah.
  - **Beda dari Mk42:** status tetap berupa pilihan (select), bukan badge yang diklik berputar (berputar bisa melewati tahap dan memicu hadiah tidak sengaja). Catatan dan riwayat status versi Ata tetap ada (riwayat dilipat). Tombol ✕ hapus ada di samping status.
  - Tes `karier.test.cjs`: corong/kartu/hadiah dicek terhadap server; tambah, ganti status, dan hapus dicegat; data contoh (dicegat) untuk banner, tag, link; 390/320/768. Lamaran & state server dicek tidak berubah.
- [x] **Rekap Perkembangan** (3 Des): bentuk blok Mk42 `renderRekap` (`.rk-blok`, baris "LABEL ……… angka berwarna"), isi dari `GET /analytics` Ata, pilihan 7/30/90 hari tetap.
  - Blok **"Quest · N hari terakhir"** (per periode: quest, XP, gold, hari aktif, hari dengan jurnal, capaian target). Quest, XP, gold, dan hari aktif diberi pembanding dengan periode sepanjang yang sama tepat sebelumnya (`analytics.py`: `prev_end = start − 1 hari`), ditulis dengan tanggal dan angka periode itu, misalnya "▲ 4 vs 5 Okt – 3 Nov (13 quest)". Ini pilihan Alex (3 Des), menggantikan "vs 30 hari sebelumnya" yang ambigu. Jurnal dan capaian target tanpa pembanding karena server tidak mengirim angka periode sebelumnya untuk keduanya. dan **"Karakter · saat ini"** (level + XP menuju level berikutnya, streak, rekor streak, boss tumbang). Dipisah karena di backend boss/streak/level/atribut dihitung **sepanjang waktu**, bukan per periode (`backend/app/game/analytics.py`).
  - **Grafik (masukan Alex, 3 Des: "grafiknya nggak ada angkanya"):** komponen baru `StatsChart.tsx`. Sumbu kiri berisi angka bulat, sumbu bawah tanggal (hari ini selalu berlabel, jumlah label menyesuaikan lebar), garis grid tipis, dan tooltip tanggal + quest/XP/gold/jurnal saat batang/titik di-hover, di-ketuk (HP), atau difokus keyboard (← → Home End Esc, dibacakan lewat `aria-live`). Grafik digambar dalam piksel asli, jadi teks sumbu tetap 12px di HP. Garis XP kumulatif memberi angka akhir di ujung garis. Tabel data tersembunyi untuk pembaca layar tetap ada.
  - Sebaran kategori + atribut gaya Mk42 (label teks putih, warna kategori di glyph dan bar); Perbandingan mingguan dilipat.
  - **Tidak dibawa dari Mk42:** pilihan per bulan dan "Level 3 → 5" (Mk42 menyimpan potret bulanan di browser; server Ata tidak punya), blok Kalender/Keuangan (tidak ada di endpoint ini / fiturnya tidak ada), "Peristiwa bulan ini", tombol salin teks/unduh CSV.
  - Tes `karier.test.cjs`: semua angka blok dicek terhadap server untuk 7/30/90 hari, jumlah batang = hari dengan quest, tooltip hover/keyboard/ketuk = data server hari itu, sumbu berangka, 390/320/768.
- [x] **Layar pendukung** (3 Des):
  - **Upgrade (non-Pro):** Mk42 tidak punya paywall, jadi dirakit dari komponen Mk42: logo lentera, panel emas, kicker "🔒 Fitur Pro", daftar 8 fitur berikon (isi sama dengan kalimat lama Ata), tombol emas "Lihat Paket" → `/pricing`. Tombol sekarang berupa link bergaya tombol; sebelumnya `<button>` di dalam `<a>`, yang tidak valid.
  - **Memuat / Error** (`tracker/layout.tsx`, JSX saja; fase loading → upgrade/error → onboard → ready tidak berubah): logo lentera berdenyut + "Memuat LifeQuest…" (diam saat reduced motion), dan panel error bergaris merah dengan pesan server + "Coba Lagi". Keduanya memakai latar `lq-app`.
  - **Kredit:** layout Mk42 `renderKredit` (panel LPC + tombol sumber, Penulis, Lisensi per aset yang bergulir di dalam panel ≤420px seperti Mk42, bisa difokus keyboard). Setiap file tetap tertulis dengan penulis + lisensinya. Panel baru **"Aset LifeQuest lainnya"**, isinya diambil dari halaman kredit Mk42 sendiri (`reluma-mk42.js:98`, `reluma-world.js:89`, `legacy-base.html:8765`): logo lentera (aset proyek ReLuma), 6 sprite boss 96px + 6 latar arena (OpenAI imagegen untuk ReLuma), ikon/antarmuka (SVG/CSS Mk42), karakter hadap kanan + ikon zirah/sepatu/helm (lapisan LPC yang sama), font Pixelify Sans + Inter (SIL OFL). Tidak menyebut nama orang.
  - **Koreksi teks lama:** halaman Kredit Ata menulis sumber sprite boss/companion lama "tercatat di docs/GAMIFICATION.md", padahal §8 dokumen itu menyatakan sebaliknya (lisensinya *tidak* tercatat, perlu konfirmasi sebelum rilis). Diganti dengan catatan Mk42: "dari koleksi aset Career Hub" (`legacy-base.html:3746`). Lihat juga §7.
  - Tes `support.test.cjs`: Upgrade (403 dicegat) + link /pricing, Memuat (respons ditahan) + reduced motion, Error (500 dicegat) + Coba Lagi, Kredit (jumlah penulis/item, 53 baris file vs `credits.json`, entri Mk42), 1440/390/320/768.
- [x] **Polish** (3 Des): audit `polish.test.cjs` menyisir 10 halaman + Onboarding, popup detail quest / hadiah / ubah profil, dan sheet Lainnya, di 320/390/768/1440. Yang dicek: geser samping, teks ≥12px dan tanpa Press Start, target sentuh, reduced motion (tidak ada animasi CSS atau sprite canvas yang bergerak), dan fokus keyboard terlihat.
  - **Target sentuh mengikuti aturan Mk42** (`reluma-mk42.css:40-48`): 40px mulai lebar 1000px, 44px di bawahnya; `<summary>` selalu 44px; swatch warna boleh 36px di HP. Temuan: semua tombol kecil, tab, dan chip masih 40px di HP. Diperbaiki di satu tempat (`GameButton` ukuran `sm`: `min-h-11 min-[1000px]:min-h-10`) plus tab/chip yang punya kelas sendiri (Toko, Skill, Rekap, Onboarding, Ubah profil, Habit), select status + ✕ di Lamaran, checkbox + ✕ acara di Kalender, `summary` "Riwayat status" (32px) dan "Lihat buktimu".
  - **Fokus keyboard:** ikon kalender di kolom tanggal/waktu adalah stop Tab sendiri, dan di situ kolomnya tidak cocok `:focus`, jadi cincin fokus hilang. Ditambah gaya `focus-within` di `GameInput` untuk kolom pemilih.
  - **Sisa gaya lama:** tanda "?" saat sprite karakter gagal dimuat masih Press Start 8px → Inter 14px.
  - Geser samping, ukuran teks, dan reduced motion sudah lolos di semua halaman sebelum perbaikan. Hasil akhir 197/197.

- [ ] **Setelah Fase 1 selesai: laporan perbandingan (opsi A, disetujui Alex).** Satu file HTML offline dengan screenshot per layar dalam 3 kolom: Ata (`main`, diambil dari `git worktree` terpisah), hasil reskin, dan Tantus (`LifeQuest-Reluma-Mk42.html`). Ukuran desktop dan HP. Untuk dibagikan ke Ata/Tantus
  - Tidak membuat HTML offline interaktif versi Ata, karena aturan game Ata ada di server Python. Menjalankannya offline berarti menulis ulang backend di JavaScript, dan hasilnya jadi versi tiruan

### 🟡 Fase 2: bentuk Mk42, isi dari sistem Ata
- [ ] **Beranda "HARI INI":** progres quest (`board.done/total`), streak, gold, kartu boss. **Tanpa** Energi, Pecahan, dan tombol Serang
- [ ] **Langkah opsional "tempel bacaan"** di pembuatan karakter, memakai endpoint `quests/generate` yang sudah ada
- [ ] **Gambar camp sebagai latar hiasan statis** (tidak tumbuh, tanpa NPC)
- [x] **Kartu atribut gaya Mk42**, tetap 7 atribut: sudah dikerjakan di tahap Karakter (27 Nov, lihat §3 Karakter)

### ❌ Menunggu konfirmasi (butuh perubahan sistem atau fitur baru)
| Item | Alasan | Konfirmasi ke |
|---|---|---|
| Atribut jadi 5 | Mengubah aturan main, rumus efek, data pemain lama, dan tes backend | Ata + Tantus |
| Camp/peta yang tumbuh, NPC, Poro/Liora, gembok 24 jam | Fitur baru, butuh backend | Ata + Tantus |
| Prolog Murkroot, Serang + muatan, batas 3 quest/hari, Energi, Pecahan, fase Elite | Mekanik game berbeda dari sistem Ata | Ata + Tantus |
| Keuangan, Arsip & portofolio, Prestige, Perjalanan 90 hari, Ritme & Tarot, Pindai CV + kredit, musik/SFX | Fitur baru | Alex (scope) |
| Pilihan mood versi Tantus (Tenang, Semangat, Letih, Ragu, Bersyukur) | Itu *kategori* perasaan, sedangkan Ata menyimpan *skala* 1–5 (dipakai di data jurnal). Mengganti isinya berarti mengubah data di backend | Ata + Tantus |
| Rekap per bulan dengan "awal → akhir" (Level 1 → 3, pangkat, skill, pencapaian baru, fase Elite) | Mk42 menyimpan potret bulanan di browser (`rekapCatat`). Server Ata menghitung rekap dari catatan per rentang hari dan tidak menyimpan potret, jadi butuh tabel/endpoint baru | Ata |
| Sprite boss ke-7 "Kanvas Kosong" | Belum dibuat | Tantus |
| Izin pakai/komersial aset ImageGen (boss, Poro, arena) | Belum ada izin tercatat; blocker **rilis**, bukan blocker development | Tantus |

## 4. Default yang dipakai di Fase 1 (koreksi kalau tidak setuju)
| Hal | Default | Alasan |
|---|---|---|
| Tempat navigasi baru | Di dalam layout dashboard yang ada. `dashboard/layout.tsx` tidak diubah | Tetap di area game, risiko kecil |
| Detail quest | Tetap modal, gayanya diganti | Fokus keyboard dan validasi sudah teruji |
| Boss ke-7 | Tetap pakai sprite lama + tint dari server | Tidak mengarang aset |
| Poro | Belum dipakai di Fase 1. Slot potret di popup hadiah diisi sprite karakter player | Poro tokoh cerita yang belum ada narasinya di repo |
| Lokasi aset baru | `frontend/public/game/mk42/…` (boss, arena, brand) | Aset lama tidak tertimpa, gampang dilacak |
| Copy/teks | Tetap Bahasa Indonesia. Teks boleh dirapikan, angka aturan tidak | Lihat guardrail #4 |

## 5. Guardrail implementasi (ringkas; lengkapnya v1 §5)
1. **Boleh diubah:**
   - `frontend/src/app/dashboard/tracker/**`
   - `frontend/src/components/game/**`
   - `frontend/src/lib/game/ui.ts` (konstanta tampilan)
   - `frontend/tailwind.config.ts` / `globals.css` (tambahan scoped)
   - `frontend/public/game/**`
2. **Tidak boleh diubah:**
   - `backend/**`
   - `frontend/src/lib/game/{api,types,lpc,useAsync}.ts`
   - `frontend/src/components/ui/**`
3. Di komponen yang mencampur logika dan JSX, hanya JSX/className/teks yang diubah. Panggilan `gameApi`, `setState(r.state)`, `celebrate`, urutan alur reward, dan fase layout (`loading/upgrade/error/onboard/ready`) tetap.
4. Angka aturan di UI tetap:
   - evidence ≥ 15 karakter
   - bacaan ≥ 30 karakter
   - judul habit ≥ 3 karakter, menit 1–240
   - teks "×1,8"
   - max 3 reward lamaran per hari
5. Tidak ada perhitungan XP/gold/damage/level di browser. Tidak menampilkan mekanik yang tidak ada di server.
6. "Hari ini" diambil dari `state.today` server, bukan `new Date()`.
7. Pertahankan `role`/`aria-*`, focus trap modal, dan `usePrefersReducedMotion` untuk semua animasi baru.
8. Aset tidak dirujuk dari `_design-ref/` (folder itu di-gitignore). Semua aset dicopy ke `frontend/public/game/`.

## 6. Verifikasi setiap tahap
- `cd frontend && npx tsc --noEmit && npm run lint`
- `git diff --stat main -- backend frontend/src/lib/game/api.ts frontend/src/lib/game/types.ts frontend/src/lib/game/lpc.ts frontend/src/components/ui` harus **kosong**
- Manual di `localhost:3000` untuk alur per tab (daftar lengkap di v1 §6), di lebar 320/390/768/1440, dengan reduced motion dan navigasi keyboard
- Bandingkan berdampingan dengan `LifeQuest-Reluma-Mk42.html`

## 7. Temuan sampingan (di luar scope; detail di lampiran v1)
- `.env.example` berisi nilai `MAYAR_API_KEY` yang terlihat asli (sandbox). Sebaiknya dikosongkan dan key-nya dirotasi.
- `CLAUDE.md` masih menyebut folder `ReLuma/` yang sudah dihapus.
- Di Pixelify Sans, **"5" dan "S", "8" dan "B", "0" dan "D" hampir identik**. Sudah dibandingkan dengan `PixelifySans.ttf` milik Tantus: sama, jadi ini desain font-nya, bukan versi Google. Mk42 juga memakai Pixelify untuk angka (misalnya "0 / 3"). Di versi kita, angka yang berdiri sendiri memakai Inter tebal.
- Font Pixelify Sans punya ligatur "fi"/"fl" yang tampil seperti huruf "A" ("fitur" terbaca "Atur"). Di halaman tracker sudah dimatikan (`globals.css`, `body:has(.lq-app)`), tapi halaman lain situs yang memakai `font-pixel` belum.
- Navbar situs (`PixelNavbar`) melebar 2px di layar 320px, di semua halaman termasuk `/dashboard`. Ini masalah lama di luar area game.
- `frontend/tsconfig.tsbuildinfo` (cache TypeScript) ter-commit di repo dan berubah setiap kali `tsc` dijalankan. Sebaiknya masuk `.gitignore`.
- Lint belum dikonfigurasi: `npm run lint` malah menawarkan setup ESLint.
- Tabel "Sprint Status" di `README.md` sudah usang: sprint 2–10 masih tertulis "⏳", padahal git log `main` menunjukkan sprint 7–15 sudah di-commit, dan halamannya (admin, blueprint, create, pricing, tracker) ada di kode. Keterbatasan yang memang masih ada tercatat di `docs/GAMIFICATION.md` §11.
- **Asal aset lama dan aset Mk42 belum jelas lisensinya** (3 Des). `docs/GAMIFICATION.md` §8: lisensi pet, ikon senjata, dan sprite boss lama "not recorded", perlu konfirmasi sebelum rilis. Mk42 hanya menulis "koleksi aset Career Hub". Untuk boss 96px dan arena (imagegen), izin pakainya juga belum tercatat (§3 ❌, pertanyaan Tantus no. 1). Kalimat §8 di dokumen itu soal ikon zirah/sepatu/helm berupa emoji juga sudah usang: sekarang digambar dari lapisan LPC (tahap Toko).
- **Bug backend: `GET /state` bisa 500 di kunjungan pertama akun baru** (3 Des, ditemukan saat audit polish; tidak diperbaiki karena di backend). Akun baru belum punya baris tracker. Kalau dua request pertama datang bersamaan, keduanya membuat baris itu; yang kalah kena `IntegrityError` lalu `db.rollback()` (`backend/app/game/tracker.py:56-57`). Rollback membuat objek `user` kedaluwarsa, sehingga `user.email` di `api/routes/game.py:37` memicu lazy load di SQLAlchemy async → `MissingGreenlet` → 500 (tanpa header CORS, jadi browser melaporkannya sebagai error CORS). Di mode dev hampir pasti terjadi, karena React menjalankan efek dua kali; di produksi hanya kalau dua request kebetulan bersamaan. Akibatnya user baru bisa melihat layar "LifeQuest gagal dimuat" di kunjungan pertama; "Coba Lagi" berhasil karena barisnya sudah ada. Lihat §9 Ata no. 6.
- `RewardModal` meng-hard-code "+25 gold" untuk pencapaian. Ini akan **tetap** di Fase 1 karena mengubahnya berarti mengubah perilaku; akan ditanyakan ke Ata.

## 8. List yang perlu didiskusikan (masukan Alex, 23 Nov)
Hal-hal di bawah ini **belum dikerjakan**. Sebagian murni UI tapi menyangkut selera atau area di luar game, jadi perlu disepakati dulu.

| # | Topik | Kondisi sekarang (sudah dicek) | Opsi / catatan |
|---|---|---|---|
| D1 | **Isi pilihan mood jurnal** | **Keputusan Alex (24 Nov): ikut Ata (skala 1–5) dalam bentuk dropdown kata + emoji.** Tantus memakai kategori perasaan (Tenang, Semangat, Letih, Ragu, Bersyukur; `reluma-mk36.js:124`). Di backend Ata, mood disimpan sebagai angka: kolom `SmallInteger` `# 1..5` (`backend/app/models/game.py:179`), validasi `ge=1, le=5` (`schemas/game.py:77`, diuji di `tests/test_game_api.py:534-540`). Mood hanya disimpan dan ditampilkan (jurnal + riwayat, `game/journal.py:30,90`). Tidak dipakai di perhitungan XP, statistik, maupun mood pet (mood pet dihitung terpisah dari aktivitas) | Kategori Tantus *bisa* ditumpangkan ke angka 1–5 tanpa ubah backend, tapi **tidak disarankan**: arti data lama jadi rusak ("4 = Baik" terbaca "4 = Ragu"), dan rata-rata/tren mood jadi tidak bermakna. Cara yang benar: kolom baru (mis. teks `feeling`) + migrasi data → keputusan Ata. Alternatif: skala 1–5 tetap, plus tag perasaan opsional ala Tantus sebagai kolom baru (juga butuh Ata). Kelebihan versi Tantus: lebih ekspresif dan suportif (tidak ada pilihan negatif seperti "Berat") |
| D2 | **Header sticky** (judul halaman + XP + streak tetap terlihat saat scroll) | Top bar ikut ter-scroll. Navbar situs (56px) sudah sticky. Di Mk42 top bar juga **tidak** sticky | Bisa dikerjakan tanpa menyentuh logika. Pertimbangan di HP: navbar 56px + top bar ±95px + tab bar 66px ≈ 26% layar 844px tertutup permanen. Opsi: top bar versi ringkas saat di-scroll (judul + XP satu baris), atau sembunyikan navbar situs di tracker |
| D3 | **Posisi bar "Dashboard / Log out"** | Bar ini ada di `app/dashboard/layout.tsx` (di luar area game), muncul di antara navbar situs dan top bar tracker, dengan teks pixel kecil. Rasanya janggal | Opsi: (a) di halaman tracker, pindahkan "Dashboard" dan "Log out" ke sidebar/sheet "Lainnya" dan sembunyikan bar-nya; (b) restyle bar-nya saja. Keduanya menyentuh layout dashboard → disepakati dengan Ata (lihat default §4) |
| D4 | **Layout riwayat aktivitas di Jurnal** | Terkonfirmasi sulit dibaca di PC maupun HP (tampilan sama): baris jenis + waktu 5,8px, label kategori ±5,4px (font pixel), antar item rapat, dan bukti quest ditampilkan penuh di setiap item. Saat dicek, angka "18.09" sempat terbaca "15.09" karena hurufnya terlalu kecil | Keterbacaan (font ≥12px, jarak, ikon) masuk ✅ tahap Jurnal. Yang perlu didiskusikan: dikelompokkan per hari? Bukti quest dilipat (klik untuk buka)? Di desktop dibuat dua kolom (editor kiri, riwayat kanan) seperti `.r35-diary-layout` Mk42? |
| D5 | **Teks lore item di Toko** (masukan Alex, 30 Nov) | Mk42 menampilkan kalimat "lore" miring per item (objek `FLAVOR`, `source/legacy-base.html:1362-1386`), terpisah dari `desc`. `desc` Ata sudah sama persis dengan Mk42 dan sudah tampil. Dicocokkan per id dengan `SHOP_ITEMS` di `backend/app/game/content.py`: hanya **22 dari 34** item yang punya lore (12 senjata, 4 dari 5 zirah, 6 pet). **Tidak punya:** Zirah Emas, ketiga sepatu, kedelapan helm. Lore Tameng Streak ada, tapi dengan id `u-tameng` (di Ata `u-shield`). **Keputusan Alex: sementara lore tidak dibawa sama sekali**, karena tidak semua item punya lore; kalau sebagian saja, tab Sepatu dan Helm akan terlihat polos dibanding tab lain | Minta Tantus menulis lore untuk 12 item yang kosong. Kalau sudah lengkap, tempatnya sebaiknya di `content.py` bersama data item lain (keputusan Ata), bukan konstanta frontend |

## 9. Daftar pertanyaan
**Untuk Ata**
1. Setuju reskin dilakukan di branch ini dengan guardrail §5?
2. Atribut 5 vs 7: ada rencana menyamakan dengan Mk42?
3. "+25 gold" di popup pencapaian: sengaja, atau seharusnya memakai `achievement_gold` dari response?
4. **Kategori favorit (onboarding & Ubah profil): efeknya memang sengaja sekecil ini?** Dicek di `backend/app/game/quests.py:58-78` (`daily_pool`) dan `tests/test_game_rewards.py:232`: papan harian berisi 5 quest dari 5 kategori berbeda (dari 7); tiap hari 2 kategori "istirahat", dan yang istirahat dipilih dari kategori yang *tidak* difavoritkan. Jadi favorit hanya menentukan 2 kategori mana yang boleh hilang hari itu; tanpa favorit pun 5 dari 7 tetap muncul. Quest Blueprint dan habit tidak terpengaruh. Selain itu, kalau user memilih 6–7 favorit, jaminan "selalu muncul" tidak berlaku lagi (slotnya hanya 5), padahal teks onboarding berbunyi "kategori ini akan selalu muncul" tanpa batas. **Keputusan Alex (30 Nov): tampilan dibiarkan dulu, tanya Ata.** Opsi yang sempat dibahas: perjelas teks + peringatan kalau >5, atau batasi 5 di UI (menambah aturan yang tidak ada di server).

5. **Skill Tree tanpa cabang Raga: sengaja?** (temuan 30 Nov) Ada 7 atribut tapi hanya 6 cabang skill (`backend/app/game/content.py:228-235`: Ilmu, Sosial, Kreativitas, Produktivitas, Disiplin, Fokus). **Raga** hanya naik dari quest kategori Raga, tanpa bonus Skill Tree, padahal teks atribut di Karakter berbunyi "Naik +1 setiap quest kategori terkait diselesaikan, plus bonus dari skill tree". Mk42 punya cabang **Fisik** (padanan terdekat Raga). Menambah cabang = mengubah aturan main dan backend, jadi tidak dilakukan di reskin.

6. **`GET /state` 500 di kunjungan pertama akun baru** (temuan 3 Des, detail di §7): race saat membuat baris tracker, `rollback()` lalu `user.email` → `MissingGreenlet`. Perbaikannya di backend, misalnya ambil `user.email` sebelum `read_tracker`, atau `refresh`/ambil ulang user setelah rollback. Mau diperbaiki?

**Untuk Tantus**
1. Izin pakai (dan komersial) aset ImageGen: boss, Poro, latar arena, logo.
2. Bisa buatkan sprite untuk boss ke-7 "Kanvas Kosong"?
3. Fitur Mk42 mana yang memang diharapkan ikut ke app (camp, Serang/muatan, Pecahan, Keuangan, dst.)?
