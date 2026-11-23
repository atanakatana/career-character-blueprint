# INTEGRATION_PLAN — Reskin UI LifeQuest pakai desain Mk42

> Status: analisis, belum ada kode yang diubah. Sumber desain: `_design-ref/LifeQuest-Reluma-Mk42-*` (folder ini masuk `.gitignore`).
> Aturan main: **UI boleh diganti total, logika & sistem tidak.** Backend, API contract, `lib/game/types.ts`, `lib/game/api.ts`, `lib/game/lpc.ts` tidak diubah.

## 0. Project ini tentang apa

**Character Career Blueprint** adalah produk laporan karier. User mengisi tipe MBTI dan data lahir (untuk Human Design). Backend lalu meminta AI (Gemini) menyusun laporan "blueprint" karier. Pembuatan laporan jalan di worker Celery, dan prompt-nya disusun dari knowledge JSON (MBTI, tipe HD, authority, profile). Laporan ini dijual lewat Mayar.

**LifeQuest** adalah fitur paket Pro (tier2): habit tracker yang dibuat seperti RPG.
- Tiap hari ada quest kecil, dari pool, dari jalur karier, buatan sendiri, atau rencana AI. Quest yang selesai memberi XP, gold, dan career XP.
- Ada level, rank, atribut, dan streak dengan tameng.
- Ada boss mingguan dengan kelemahan per kategori. Boss terluka setiap kali player menyelesaikan quest.
- Ada skill tree, toko dan equipment (karakter LPC), pet, jurnal, kalender, tracker lamaran kerja, dan statistik.
- Personalisasinya membaca laporan karier user.

Asal-usul LifeQuest:
1. LifeQuest awalnya prototype HTML tunggal ("LifeQuest Reluma") buatan kakak ipar dengan Claude.
2. Ata membangun ulang versi **Mk40** prototype itu di repo ini, dengan server sebagai satu-satunya sumber kebenaran: XP, gold, damage, dan level dihitung di server, tidak di browser.
3. `_design-ref` berisi versi **Mk42** prototype, dengan UI dan aset yang lebih baru.
4. Prototype Mk42 sendiri mengambil palet dari landing page repo ini (commit `202f948`). Karena itu warnanya sudah sama, dan yang berubah adalah layout, tipografi, dan aset.

## 1. Tech stack, struktur repo, cara run lokal

### Stack
| Lapisan | Isi |
|---|---|
| Frontend | Next.js ^14.2 (App Router), React 18, TypeScript 5, Tailwind 3.4, framer-motion 11 (tidak dipakai game), lucide-react, cva/clsx/tailwind-merge. Font via `next/font/google`: Pixelify Sans, Press Start 2P, VT323, Inter (`frontend/src/app/layout.tsx`) |
| Backend | Python 3.11, FastAPI 0.115, SQLAlchemy 2 async + asyncpg, Alembic (migrasi bernomor manual `001`–`005`), Pydantic 2, Celery 5.4 + Redis, google-genai |
| Infra | Docker Compose: postgres:16 (5432), redis:7 (6379), backend (8000, `uvicorn --reload`), worker (Celery), frontend (3000, node:20-alpine), nginx (80) |
| Test | Backend: pytest (`backend/tests`, butuh Postgres). Frontend: **tidak ada test**. Cek frontend cukup `npx tsc --noEmit` + `npm run lint` |

### Struktur (yang relevan)
```
backend/app/
  api/routes/game.py      ← semua endpoint /api/game/* (± 45 endpoint)
  game/                   ← aturan LifeQuest: rewards.py, bosses.py, content.py (data quest/boss/shop/skill), career.py, tracker.py
  core/dependencies.py    ← get_pro_user (403 upgrade_required)
backend/alembic/versions/ ← 005_gamification.py = tabel game
frontend/src/
  app/dashboard/tracker/  ← semua halaman LifeQuest (layout + 10 page)
  components/game/        ← 23 file komponen game (~2.180 baris)
  components/ui/          ← PixelPanel, PixelButton, PixelInput, ... (dipakai juga oleh landing/report)
  lib/game/               ← api.ts, types.ts, lpc.ts, ui.ts, useAsync.ts
  hooks/usePrefersReducedMotion.ts
frontend/public/game/     ← bosses/ items/ lpc/ pets/ ui/ (79 PNG + manifest.json + credits.json)
docs/GAMIFICATION.md      ← desain lengkap game (wajib baca sebelum ngoding)
```

### Cara run lokal
```bash
cp .env.example .env
#   - set DEV_UNLOCK_HABIT_TRACKER=true   → semua user login dianggap Pro (khusus tracker)
#   - kosongkan MAYAR_API_KEY kalau mau pakai alur /dev-mock-payment (endpoint mock 404 kalau key terisi)
docker compose up --build
docker compose exec backend alembic upgrade head      # migrasi TIDAK jalan otomatis
docker compose exec backend python -m scripts.seed    # admin + config AI (idempotent)
```
- Buka `http://localhost:3000`, lalu register/login dan masuk ke `/dashboard/tracker`. API ada di `:8000/docs`.
- Alternatif akses Pro tanpa flag: `docker compose exec backend python -m scripts.grant_demo_payment <email> tier2`.
- Kalau mau frontend lebih cepat waktu ngoding UI: matikan container `frontend` dan `nginx`, lalu dari `frontend/` jalankan `npm install && npm run dev`. API tetap diarahkan ke `localhost:8000`, dan CORS sudah mengizinkan `:3000`.
- `next build` memang gagal di `/create` (masalah lama, `useSearchParams` tanpa Suspense). Itu bukan regresi dari pekerjaan ini.

## 2. Komponen & halaman yang termasuk UI gamifikasi

### Route (`frontend/src/app/dashboard/tracker/`)
| Route | Komponen | Catatan |
|---|---|---|
| `layout.tsx` | `Hud`, nav 9 tab, `RewardModal`, `Onboarding`, `UpgradeScreen`, `GameProvider` | State machine `loading → upgrade / error / onboard / ready`. Ini pintu Pro gate |
| `/` (`page.tsx`) | `QuestBoard` → `QuestCard`, `QuestDetailModal`, `HabitManager` | Halaman default = Quest |
| `/boss` | `BossArena` (+ `BossSprite`) | |
| `/character` | `CharacterProfile`, `CompanionWidget`, `CharacterEquipment`, `AchievementsList` | `CharacterSprite` (canvas LPC) |
| `/skills` | `SkillTree` | |
| `/shop` | `RewardShop` + `ItemCard` | |
| `/journal` | `JournalEditor` | |
| `/calendar` | `ProductivityCalendar` | |
| `/stats` | `ProgressDashboard` | SVG chart buatan sendiri |
| `/jobs` | `JobHunt` | |
| `/credits` | markup sendiri | Membaca `/game/lpc/credits.json` |

### Komponen pendukung
- `GameProvider` (context: `state`, `setState`, `celebrate`, `reward`), `Modal` (focus trap), `CharacterSprite`, `Onboarding`/`AppearancePicker`, `RewardModal`, `UpgradeScreen`.
- Di luar folder tracker:
  - kartu "Habit Tracker" di `app/dashboard/page.tsx:28-37`
  - tombol di `components/layout/PixelNavbar.tsx:27-31`
  - copy fitur di `app/pricing/page.tsx` dan `components/landing/PricingSection.tsx`

  Semua ini cukup dicek tampilannya, tidak wajib ikut di-reskin.

### Seberapa "murni UI" komponennya
Hanya `Hud.tsx`, `QuestCard.tsx`, `ItemCard.tsx`, dan `UpgradeScreen.tsx` yang benar-benar presentational. Sisanya menyimpan state, memanggil `gameApi`, atau menghitung sesuatu di file yang sama dengan JSX-nya. Jadi reskin = **mengedit JSX/className di file yang juga berisi logika** (lihat §5).

## 3. Mapping: repo vs `_design-ref` (Mk42)

**Penting:** Mk42 bukan React. Isinya vanilla JS yang merender string HTML, lalu di-build `build.py` jadi satu file HTML 9 MB. Yang kita port adalah **tampilan** (CSS, struktur markup, aset), bukan kodenya. Gaya visual yang dipakai adalah tata letak **"Ringkas"** (Mk40, dipoles di Mk42).

### 3a. Design language: repo sekarang vs Mk42
| Aspek | Repo sekarang | Mk42 | Sumber |
|---|---|---|---|
| Palet | `pixel-bg #10141F`, `pixel-panel #1C2434`, `pixel-gold #F5C542`, dll. | **Sama persis**. Tambahan netral: `#141c2b` (panel dalam), `#0b111c` (track bar), `#40536f` (border bar), `#0d1220` (sidebar), teks isi `#b7c3d6` / `#acb8cc` | `reluma-theme.css:2-3` |
| Font kecil | `font-press` 0,34–0,6rem (±5–10px) | **Inter, minimal 12px**. Press Start 2P tidak dipakai | `reluma-mk42.css:22-38` |
| Judul | `font-pixel` | Pixelify Sans 600, 22–38px; angka besar 26–60px | `reluma-mk40.css:43,53,63` |
| Kicker | font-press uppercase | Inter 12px, uppercase, emas, letter-spacing 1.6px | `reluma-theme.css:13` |
| Panel | `.pixel-panel` border **emas** | border 2px `#2e3b52`, radius 0, `box-shadow: 4px 4px 0 #0008, inset 2px 2px 0 #ffffff05`. Border emas hanya untuk panel yang disorot | `reluma-theme.css:11`, `reluma-mk40.css:42,51` |
| Tombol | `PixelButton` (cva) | Primary: emas, border `#c4a033`, shadow 3px, min-height 46px. Alt: navy `#172235` / `#4d6380`. Ghost. Hover geser 1px, active 3px | `reluma-theme.css:15-19` |
| Input | `.pixel-input` | 2px `#3c4d67`, bg `#10141f`, min-height 46px, focus emas | `reluma-theme.css:20-21` |
| Progress bar | variasi per komponen | tinggi 8–10px, border 1px `#40536f`, track `#0b111c` | `reluma-mk40.css:32-33,57,69` |
| Background | polos | Aurora radial emas/biru/hijau + grid 44px + titik twinkle (mati saat reduced motion) | `reluma-theme.css:6-8,49` |
| Target sentuh | tidak konsisten | 40px desktop, 44px HP | `reluma-mk42.css:40-48` |
| Ikon | emoji / glyph | Ikon garis SVG 16px (path data) | `reluma-mk38.js:3-6`, `reluma-mk40.js:19-40` |

### 3b. Mapping per komponen
| Repo | Padanan Mk42 | Referensi | Catatan adaptasi |
|---|---|---|---|
| `tracker/layout.tsx` → `Shell` (Hud + nav tab horizontal) | Shell Ringkas: **sidebar 252px** (≥1000px) berisi logo, kartu player (avatar, nama, LV, gelar), dompet mini, nav bergrup. **Top bar** berisi kicker, judul, dan meter. **Tab bar bawah** 5 item di HP | `reluma-mk40.js:76-124`, `reluma-mk40.css:1-36, 95-116`, `reluma-mk42.css:50-66` | Grup nav dipetakan ke route yang ADA: **Utama** (Misi, Boss, Jurnal, Kalender), **Karier** (Lamaran, Statistik), **Dunia** (Karakter, Toko, Skill), **Bantuan** (Kredit). Tab HP: Misi, Boss, Jurnal, Karakter, Lainnya (sheet). Meter "Energi" diganti meter yang datanya ada (XP + streak). Tombol musik/SFX dibuang |
| `Hud.tsx` (LevelBadge, XPProgressBar, StreakIndicator, GoldCounter) | `.r40-player`, `.r40-meters`, `.r40-wallet-mini`, tile `.r40-stat` | `reluma-mk40.css:5-13, 29-33, 60-64` | Data tetap dari `state.progress` / `state.streak` |
| *(baru, opsional)* ringkasan "HARI INI" | `r40Today` + `r40BossCard` (+ agenda) | `reluma-mk40.js:133-162`, `reluma-mk40.css:39-79` | Hanya memakai data yang ada: `board.done/total`, `state.streak`, `state.progress.gold`, `GET /boss`. Lihat Keputusan #2 |
| `QuestBoard` | heading `.r37-heading` + progress, list `.r37-missions` | `reluma-quest.css:1-3` | Progress = `board.done / board.total` dari server, **bukan** angka 3 hard-code seperti di prototype |
| `QuestCard` | `.r37-mission` (ikon kategori 40px, judul Pixelify 25px, meta, tombol) | `reluma-quest.css:1` | `.selected` / `.done` ke `quest.completed` |
| `QuestDetailModal` | `.r37-detail` (panel samping sticky di desktop) | `reluma-quest.css:1-2` | Disarankan tetap pakai `Modal` (focus trap, validasi `MIN=15`) dan cuma diganti gayanya. Lihat Keputusan #3 |
| `HabitManager` | `.r37-custom` ("Tambah quest sendiri") | `reluma-quest.css:1` | Batas judul ≥ 3 karakter dan menit 1–240 tetap |
| `BossArena` / `BossSprite` | `.r35-boss-layout`: stage dengan **latar arena** dan hero LPC di kiri, boss **96px sheet** 288px di kanan, `.r35-battle-controls`, aside `.r35-facts`, `.r35-battle-log` | `reluma-theme.css:38-51`, `legacy-base.html:8749-8760` | Tombol **Serang** (antrean muatan) **dibuang** karena di repo damage otomatis saat klaim quest. Yang dipertahankan: **Serangan Pamungkas** (`POST /boss/ultimate`). Mapping sprite: §4 |
| `RewardModal` | `.r-portrait-modal` + `.r-dialog` (potret Poro + teks) | `reluma-theme.css:27-33` | Field tetap dari `CompleteResult`. Potret Poro sifatnya dekorasi |
| `Modal` | `.r-modal` | `reluma-theme.css:3` | Perilaku a11y tidak diubah |
| `Onboarding` / `AppearancePicker` | Onboarding Mk42 bergaya "World" (bacaan → prolog → camp) | `reluma-world.css` | Cukup ganti gaya. Alur 3 langkah repo tetap, **tanpa** prolog/Murkroot |
| `CharacterProfile`, `CharacterEquipment` | Layar Karakter (legacy, `.rx-wardrobe`) | `legacy-base.html` (`renderKarakter`) | Canvas `CharacterSprite` tidak diubah, cuma dibingkai ulang |
| `CompanionWidget` | Tidak ada padanan langsung (Poro adalah NPC, bukan pet) | — | Restyle pakai token baru saja |
| `AchievementsList` | Layar Pencapaian (legacy) | `legacy-base.html` | |
| `RewardShop` + `ItemCard` | Toko Poro + **bar kategori** `.r42-shopbar` + grid `.lq-item` di HP | `reluma-mk42.css:68-82` | Filter slot yang sudah ada (`RewardShop.tsx:34`) dipakai sebagai bar kategori |
| `SkillTree` | Skill tree (legacy) | `legacy-base.html` (`renderSkillTree`) | `branch.color` tetap dari server |
| `JournalEditor` | `.r35-diary-layout`, `.r35-empty`, `.r35-list-head` | `reluma-theme.css:43-44` | Mk42 menggabungkan Diary, Keuangan, dan Kalender dalam tab. Di repo, Jurnal dan Kalender tetap route terpisah. **Keuangan tidak ada** |
| `ProductivityCalendar` | Kalender di tab Jurnal + `.r37-calendar-note` | `reluma-quest.css:4` | Grid Senin-pertama tetap |
| `ProgressDashboard` | Rekap perkembangan: `.lq-tiles`, `.r35-category-chart`, gaya sumbu chart | `reluma-theme.css:45-46` | Hex hard-code di SVG diganti token |
| `JobHunt` | Tracker lamaran (legacy) | `legacy-base.html` (`renderJobHunt`) | |
| `UpgradeScreen` | Tidak ada (prototype tidak punya paywall) | — | Restyle pakai token |
| `credits/page.tsx` | Kredit aset (`.r42-credit`) | `reluma-mk42.css:84` | **Tambahkan kredit aset baru** (§4) |

**Ada di Mk42 tapi tidak punya backend di repo (di luar scope, jangan dibuatkan UI-nya):** camp/peta dunia, 14 NPC, dialog Poro/Liora dan unlock 24 jam, Energi/HP player, mata uang **Pecahan ◆**, antrean muatan dan tombol Serang, fase Elite dan minggu istirahat boss, BGM/SFX, Ritme & Tarot, Pindai CV + kredit, Keuangan, Arsip & portofolio, Prestige, Perjalanan 90 hari, batas 3 quest/hari, 6 stat (`ilmu/karya/...`). **Repo memakai 7 kategori** sendiri (`discipline, focus, wellbeing, productivity, knowledge, social, creativity`) dan kategori ini yang dipakai.

## 4. Aset

Fakta penting: **79/79 PNG di `frontend/public/game/` byte-identik dengan file di `_design-ref/.../assets/legacy/`** (dicek SHA-256). Pet, ikon senjata, layer LPC, dan strip boss lama sudah ada di repo. Yang benar-benar baru di Mk42 cuma kelompok di bawah ini.

### Langsung pakai (copy apa adanya ke `frontend/public/game/...`)
| Aset | Dimensi / ukuran | Dipakai untuk |
|---|---|---|
| `assets/bosses/{kabut,sirene,bara,ragu,rutinitas,hidra}-sheet.png` | 384×384 (sel 96×96, 4 kolom × 4 baris: idle/roar/hit/defeat), 160–172 KB | Ganti `BossSprite`. Mapping `boss.id` di backend ke sheet: `procrastination→kabut`, `distraction→sirene`, `burnout→bara`, `impostor→ragu`, `comfort-zone→rutinitas`, `overthinking→hidra`. Nama boss di `backend/app/game/content.py:126-136` sama persis. Mapping cukup di frontend, **backend tidak diubah** |
| `assets/bosses/manifest.json` | — | Referensi frame dan baseline kaki (85). Tidak wajib di-ship |
| `assets/brand/lifequest-lantern-icon.webp` | 128×128, 3,5 KB | Logo di sidebar/top bar tracker |
| `assets/optimized/poro-portrait.webp` | 460×420, 61 KB | Potret di `RewardModal` / empty state (dekorasi). **Jangan** pakai `cast/poro-portrait.png` (1,5 MB) |
| `assets/cast/poro-sheet.png` | 256×256 (64×64, 4×4) | Opsional: sprite Poro kecil di empty state |
| `assets/cast/murkroot-sheet.png` | 384×384 (96×96, 4×4) | Opsional: fallback boss ke-7 (lihat Keputusan #4) |
| Ikon SVG 16px | path data di `reluma-mk38.js:4` dan `reluma-mk40.js:19-36` | Port jadi komponen `<GameIcon name=… />`. Ini kode, bukan file |

### Perlu dikonversi / di-crop / di-resize
| Aset | Masalah | Tindakan |
|---|---|---|
| `assets/optimized/arena-atlas.webp` (1536×1024, 615 KB) | Atlas 2 kolom × 3 baris berisi 6 latar arena (`legacy-base.html:8750-8752`). Urutannya: Hutan Penundaan, Menara Sinyal, Benteng Bara, Aula Bayangan, Reruntuhan Waktu, Rawa Pikiran, sama dengan urutan boss | Crop jadi 6 file WebP ±768×341 (1024/3 tidak bulat, jadi cek tepi crop), satu per boss. Halaman boss cukup memuat 1 file. Alternatif tanpa crop: `background-position` seperti `rxPos()`, tapi semua halaman boss memuat 615 KB |
| Animasi boss sheet | Sheet 2D (baris = state). Prototype memutar idle ping-pong `0,1,2,3,2,1` @5fps, roar 6fps, hit 10fps, defeat 5fps lalu tahan frame terakhir | Bisa CSS (`background-position-y` = baris, `steps()`), atau timer kecil seperti `CharacterSprite`. Reduced motion: frame diam. `boss.tint` dari server **jangan** diterapkan ke sheet baru karena tint itu disetel untuk strip lama |
| `assets/camp-hd-mk38.png` (1536×1024, **3,1 MB**) | Terlalu berat | Kalau dipakai sebagai banner: ambil `optimized/camp-hd-mk38.webp` (580 KB), lalu resize ke lebar 1024/768 |
| `assets/brand/reluma-lantern.webp` (220×220) | Tepi putih | Pakai versi `lifequest-lantern-icon.webp` saja |
| `assets/fonts/*` | Sudah dimuat via `next/font` (Pixelify Sans, Inter) | **Jangan** copy TTF. `Inter-subset.ttf` khusus HTML offline |

### Tidak dipakai (tidak ada fitur di repo)
`npcs/*` (14 NPC + lineup), `kingdom.png`, `village.webp`, `camp-empty.png`, `poro-cart.png`, `audio/*` (score/MIDI), `jobs/*`, `quests/quest-library.json` (repo punya pool quest sendiri di `content.py`), `bosses/source/*` dan `cast/source/*` (art mentah 1254×1254), sisa `legacy/*` (392 file: layer NPC dan sheet jalan).

### Lisensi
- Boss baru, Poro, Murkroot, dan latar arena berasal dari **ImageGen** (bukan LPC). Docs Mk42 sendiri menulis "belum ada audit lisensi komersial" (`handoff/05-ASSET-DAN-AUDIO.md:88`).
- **Sebelum rilis:** konfirmasi izin pakai dan komersial ke pemilik aset (kakak ipar), lalu tambahkan entri di halaman Kredit.
- Lisensi pet, item, dan boss lama juga belum tercatat (`docs/GAMIFICATION.md` §8).

## 5. Bagian yang berisiko merusak logika

1. **Pro gate & fase layout** (`tracker/layout.tsx:59-94`). Shell baru (sidebar dan tab bar) hanya dirender di fase `ready`. Fase `loading / upgrade / error / onboard` dan penanganan `UpgradeRequiredError` jangan berubah perilakunya.
2. **Alur reward** (`GameProvider.tsx:32-35`, `QuestBoard.tsx:26-33`). Urutannya `complete → tutup modal → celebrate(r) → reload board & habits`, termasuk skip saat `duplicate`. Setiap mutasi memanggil `setState(r.state)` dari response server. Saat merombak markup, **jangan** hapus atau ubah urutan pemanggilan ini, dan jangan tambah optimistic update.
3. **Komponen campur logika & markup** (19 dari 23 file). Teknik yang aman: ubah hanya JSX/className/teks. Handler, `useState`, `useAsync`, dan panggilan `gameApi` tidak disentuh. Waktu review, cek `git diff` tidak menyentuh baris yang berisi `gameApi.`, `set*(`, atau `await`. Jangan sekalian refactor container/presentational.
4. **Server authority.** UI tidak boleh menghitung XP, gold, damage, atau level. Elemen desain Mk42 yang menyiratkan mekanik lain (Energi, Pecahan, muatan Serang, 3 quest/hari, fase Elite) **tidak dibuatkan**, termasuk angka palsunya.
5. **Aturan yang di-hard-code di UI** harus dipertahankan persis:
   - evidence minimal 15 karakter (`QuestDetailModal.tsx:10`)
   - bacaan minimal 30 karakter (`QuestBoard.tsx:36`)
   - judul habit minimal 3 karakter dan menit 1–240 (`HabitManager.tsx:77,91`)
   - teks "×1,8" (`BossArena.tsx:81`)
   - maksimal 3 reward lamaran per hari (`JobHunt.tsx:54`)

   Teks boleh diganti, angkanya tidak.
6. **Style dari server.** `boss.color` / `boss.tint`, `branch.color`, `mood.color`, dan URL ikon item/pet datang dari `content.py`. Mapping boss ke sheet baru dilakukan di frontend berdasarkan `boss.id`. Ada fallback ke strip lama (pakai `/game/bosses/{anim}_{sprite}.png` + tint) untuk id yang tidak ter-mapping. Jangan ubah field `sprite` di backend.
7. **"Hari ini" & timezone.** Pakai `state.today` dari server (dan `fmtDate` di `lib/game/ui.ts`). **Jangan** meniru `r40DateLabel()` Mk42 yang memakai `new Date()` browser, karena hari player ditentukan timezone di server.
8. **Aksesibilitas.**
   - Pertahankan `role`, `aria-*`, `aria-current`, `aria-pressed`, id target `aria-labelledby` (`ap-gender`, `ap-style`, `ap-hair`, `ap-skin`, `#hb-min`, `#j-date`), dan focus trap `Modal`.
   - Semua animasi baru (boss sheet, twinkle background, Poro, hover tombol) wajib menghormati `usePrefersReducedMotion`.
9. **CSS global bocor.** Jangan import CSS prototype mentah-mentah, dan jangan ubah kelas global `.pixel-*` / `PixelPanel` / `PixelButton`, karena landing page dan report juga memakainya. Buat token dan komponen khusus game (misalnya `components/game/ui/*` dan kelas berawalan `lq-` di layer CSS tersendiri), dengan scope di bawah wrapper tracker.
10. **Layout bersarang.** Tracker dirender di dalam `dashboard/layout.tsx` (`PixelLayout` + navbar + bar "Dashboard/Log out"). Akibatnya:
    - sidebar sticky perlu offset atas
    - tab bar `position: fixed` di HP butuh padding bawah di konten dan z-index di bawah `Modal`
    - pastikan tidak ada scroll horizontal di 320px
11. **`CharacterSprite` / `lpc.ts`.** Pipeline canvas, recolor, dan manifest tidak diubah, cuma ukuran dan bingkainya. (Bug lama: hanya `w-latihan` yang punya layer senjata. Ini **bukan** bagian reskin.)
12. **Aset tidak boleh dirujuk dari `_design-ref/`.** Folder itu di-gitignore. Semua aset yang dipakai harus dicopy ke `frontend/public/game/` supaya ikut ter-commit.
13. **Regresi tidak tertangkap test.** Frontend tidak punya test, jadi verifikasi manual per tab wajib (§6).

## 6. Urutan kerja yang diusulkan (setelah dokumen ini disetujui)

0. **Referensi visual.** Jalankan `py -3 build.py` di `_design-ref/LifeQuest-Reluma-Mk42-Source/` (Python stdlib saja). Buka HTML hasilnya di 1440px dan 390px lalu screenshot tiap layar. Paket ini tidak menyertakan screenshot atau HTML jadi.
1. **Fondasi.** Token tambahan di `tailwind.config.ts` (netral baru, shadow `4px 4px 0 #0008`), background aurora (scoped), komponen game: `GamePanel`, `GameButton`, `GameMeter`, `Kicker`, `GameIcon`.
2. **Shell.** `tracker/layout.tsx` → sidebar, top bar, tab bar HP, sheet "Lainnya". Ganti `Hud`.
3. **Aset.** Copy boss sheet, logo, potret Poro, dan crop arena ke `public/game/`. Buat `BossSprite` baru dengan mapping dan fallback.
4. **Layar inti.** Quest (card, detail, habit), Boss, RewardModal.
5. **Layar lain.** Karakter, Toko, Skill, Jurnal, Kalender, Statistik, Lamaran, Onboarding, Upgrade, Kredit (+ kredit aset baru).
6. **Polish.** Font minimal 12px, target sentuh 40/44px, reduced motion, 320–1440px.

File yang **boleh** berubah: `frontend/src/app/dashboard/tracker/**`, `frontend/src/components/game/**`, `frontend/src/lib/game/ui.ts` (konstanta tampilan saja), `frontend/tailwind.config.ts` / `globals.css` (tambahan scoped), dan `frontend/public/game/**`.
File yang **tidak boleh** berubah: `backend/**`, `frontend/src/lib/game/{api,types,lpc,useAsync}.ts`, `frontend/src/components/ui/**`.

### Verifikasi
- `cd frontend && npx tsc --noEmit && npm run lint`
- `git diff --stat -- backend frontend/src/lib/game/api.ts frontend/src/lib/game/types.ts frontend/src/lib/game/lpc.ts` harus **kosong**. Backend: `docker compose exec backend pytest` tetap hijau.
- Manual di `localhost:3000` dengan `DEV_UNLOCK_HABIT_TRACKER=true`:
  - user baru → onboarding → klaim quest → RewardModal (crit, level up, boss hit)
  - Pamungkas
  - beli item → equip, unequip, forge
  - unlock skill
  - interaksi pet
  - jurnal simpan/hapus
  - kalender tambah/centang/hapus
  - lamaran tambah/ubah/hapus
  - statistik week/month/quarter
  - rest day
- Dengan flag `false` dan user tanpa pembayaran → `UpgradeScreen` muncul.
- Lebar 320 / 390 / 768 / 1440, mode reduced motion, navigasi keyboard (Tab, Esc di modal).

## 7. Keputusan yang perlu disepakati (Alex & Ata)

1. **Shell.** Pakai sidebar dan tab bar Ringkas di dalam layout dashboard yang ada (rekomendasi), atau sembunyikan header dashboard khusus di route tracker? Opsi kedua menyentuh `dashboard/layout.tsx`, di luar area game.
2. **Beranda "HARI INI".** Rekomendasi: panel ringkas di atas halaman Misi, supaya URL tetap. Alternatif: route baru `/dashboard/tracker/home`.
3. **Detail quest.** Tetap modal (rekomendasi, risiko kecil), atau panel samping sticky seperti Mk42 di desktop?
4. **Boss ke-7 "Kanvas Kosong"** (`blank-canvas`) tidak punya sheet baru. Pilihan: strip lama + tint (rekomendasi, tanpa mengarang), sheet Murkroot, atau minta art baru ke kakak ipar.
5. **Poro** (potret/sprite) sebagai dekorasi di RewardModal dan empty state. Mau dipakai? Poro karakter cerita di prototype, sedangkan di repo belum ada narasinya.
6. **Lisensi aset ImageGen.** Perlu izin tertulis dari pemilik sebelum rilis.

## Lampiran: temuan sampingan (di luar scope, cuma dicatat)
- `.env.example:55` berisi nilai `MAYAR_API_KEY` yang terlihat asli (mode sandbox). Sebaiknya dikosongkan dan key-nya dirotasi.
- `CLAUDE.md` masih menyebut folder `ReLuma/`, padahal sudah dihapus di commit `aec52f0`. File zip besarnya masih ada di history git (`fa6b82d`).
- Root `package.json` + `node_modules/` (cuma `@types/react@19`) ter-commit dan tidak dipakai.
- `RewardModal.tsx:48` meng-hard-code "+25 gold" untuk pencapaian, padahal response punya `achievement_gold`. `skill_point_gained` tidak ditampilkan.
- Strip `attack_*.png` boss lama tidak pernah dipakai.
