"""
Static game content for the LifeQuest habit tracker.

Everything here is *data* — no database access, no randomness. Rewards are
never read from the client; the server looks quests, items and skills up in
these tables by id. Content is adapted from the standalone LifeQuest Reluma
prototype (Mk40) and re-keyed to English identifiers so ids stay stable in
the database while the player-facing copy stays Indonesian, matching the
rest of the tracker UI.
"""
from __future__ import annotations

# ── Categories / attributes ──────────────────────────────────────────────────
# A quest category and a character attribute share the same key on purpose:
# completing a "focus" quest raises the Focus attribute. Nothing is arbitrary.
CATEGORIES: tuple[str, ...] = (
    "focus", "discipline", "knowledge", "creativity",
    "wellbeing", "social", "productivity",
)

ATTRIBUTE_META: dict[str, dict] = {
    "focus":        {"label": "Fokus",         "desc": "Perhatian penuh pada satu hal. Menambah damage ke boss.",         "effect": "+0,4% damage boss per poin"},
    "discipline":   {"label": "Disiplin",      "desc": "Ritme yang dipegang teguh. Memperbesar kapasitas Tameng Streak.", "effect": "+1 kapasitas Tameng tiap 40 poin"},
    "knowledge":    {"label": "Ilmu",          "desc": "Belajar dan memahami. Mempercepat XP.",                           "effect": "+0,4% XP per poin"},
    "creativity":   {"label": "Kreativitas",   "desc": "Membuat hal baru. Menambah peluang Critical.",                    "effect": "+0,15% peluang Critical per poin"},
    "wellbeing":    {"label": "Raga",          "desc": "Tubuh dan tenaga yang terawat. Memberi lebih banyak hari istirahat.", "effect": "+1 hari istirahat/minggu tiap 50 poin"},
    "social":       {"label": "Sosial",        "desc": "Relasi dan jaringan. Menambah gold.",                             "effect": "+0,4% gold per poin"},
    "productivity": {"label": "Produktivitas", "desc": "Output kerja yang nyata. Menambah ATK.",                          "effect": "+1 ATK tiap 8 poin"},
}

ATTRIBUTE_CAP = 100

DIFFICULTIES: dict[str, dict] = {
    "easy":   {"label": "Mudah",  "mult": 0.8},
    "normal": {"label": "Sedang", "mult": 1.0},
    "hard":   {"label": "Sulit",  "mult": 1.3},
    "epic":   {"label": "Epik",   "mult": 1.6},
}

# ── Daily quest pool ─────────────────────────────────────────────────────────
# xp/gold are the *base* reward. `minutes` is the honest time estimate shown
# on the card. Five quests are chosen per day from this pool deterministically
# (see quests.daily_pool) so a reload never reshuffles the board.
def _q(id_: str, title: str, desc: str, category: str, xp: int, gold: int, minutes: int) -> dict:
    return {"id": id_, "title": title, "description": desc, "category": category,
            "xp": xp, "gold": gold, "minutes": minutes}

QUEST_POOL: list[dict] = [
    # focus
    _q("pomodoro", "Ayunan Pedang Pomodoro", "Kerjakan satu tugas inti selama dua puluh lima menit tanpa jeda. Ponsel dibalik, tab lain ditutup.", "focus", 40, 18, 25),
    _q("mute-notif", "Segel Peredam Notifikasi", "Matikan semua notifikasi selama dua jam kerja penuh. Buka pesan hanya di akhir sesi.", "focus", 30, 12, 15),
    _q("quiet-hour", "Ruang Hening Sejam", "Pilih satu jam paling tenang di harimu dan pakai seluruhnya untuk tugas paling berat.", "focus", 35, 15, 60),
    _q("one-tab", "Satu Tab Saja", "Kerjakan satu tugas dengan hanya satu tab dan satu aplikasi terbuka. Tutup sisanya.", "focus", 25, 10, 20),
    _q("eat-frog", "Tumbangkan Katak Pagi", "Selesaikan tugas yang paling kamu hindari sebelum menyentuh yang lain. Langsung kerjakan, jangan dinegosiasikan.", "focus", 45, 20, 30),
    # discipline
    _q("early-rise", "Bangkit Sebelum Fajar", "Bangun di jam yang sama seperti kemarin, tanpa menunda alarm.", "discipline", 35, 14, 5),
    _q("three-steps", "Ritual Tiga Langkah", "Tulis tiga hal terpenting hari ini sebelum mulai kerja. Bukan sepuluh. Tiga yang benar-benar selesai.", "discipline", 30, 12, 5),
    _q("tidy-desk", "Rapikan Meja Perang", "Bereskan meja dan folder kerjamu selama sepuluh menit saja.", "discipline", 20, 8, 10),
    _q("close-day", "Tutup Buku Harian", "Tetapkan jam berhenti kerja hari ini dan patuhi. Tulis satu baris tentang apa yang selesai.", "discipline", 25, 10, 5),
    _q("prep-tomorrow", "Janji Untuk Diri Besok", "Siapkan malam ini apa yang kamu butuhkan besok pagi: pakaian, tas, dan daftar tugas.", "discipline", 30, 13, 10),
    # knowledge
    _q("read-20", "Dua Puluh Menit Membaca", "Baca dua puluh menit tentang bidangmu, lalu tulis satu kalimat inti dengan bahasamu sendiri.", "knowledge", 25, 10, 20),
    _q("one-module", "Satu Modul Ditaklukkan", "Selesaikan satu modul kursus online sampai tuntas, termasuk latihannya.", "knowledge", 40, 18, 45),
    _q("new-spell", "Mantra Baru Dihafal", "Pelajari satu fungsi, rumus, atau teknik baru lalu praktikkan langsung pada pekerjaan nyata.", "knowledge", 35, 15, 30),
    _q("ask-dumb", "Tanya Yang Bodoh", "Tulis satu hal yang selama ini kamu pura-pura paham, lalu cari jawabannya sampai jelas.", "knowledge", 25, 11, 15),
    _q("teach-back", "Jelaskan Ulang", "Jelaskan satu konsep yang baru kamu pelajari dengan kata-katamu sendiri, seolah ke teman yang belum tahu.", "knowledge", 30, 12, 15),
    # creativity
    _q("portfolio-brick", "Satu Bata Portofolio", "Kerjakan satu bagian kecil dari proyek pribadimu hari ini. Sekecil apa pun, asal ada yang bertambah.", "creativity", 40, 18, 30),
    _q("dissect-work", "Bedah Karya Orang", "Pelajari satu karya bagus di bidangmu dan tulis tiga hal yang membuatnya berhasil.", "creativity", 30, 12, 20),
    _q("work-story", "Tulis Satu Kisah Kerja", "Tulis satu paragraf tentang masalah yang pernah kamu pecahkan, caranya, dan hasilnya.", "creativity", 30, 13, 20),
    # wellbeing
    _q("walk-20", "Seribu Langkah Pengurai Buntu", "Jalan kaki minimal dua puluh menit hari ini, tanpa tujuan dan tanpa ponsel.", "wellbeing", 30, 12, 20),
    _q("move-15", "Gerakan Lima Belas Menit", "Olahraga ringan lima belas menit: peregangan, angkat beban, atau apa pun yang membuat napasmu naik sedikit.", "wellbeing", 30, 12, 15),
    _q("sleep-7", "Tidur Tujuh Jam", "Tidur minimal tujuh jam malam ini dan simpan ponsel di luar jangkauan.", "wellbeing", 40, 16, 0),
    _q("hydrate", "Air Delapan Cawan", "Minum air yang cukup sepanjang hari dan jangan lewatkan makan siang.", "wellbeing", 20, 8, 5),
    _q("hourly-break", "Jeda Setiap Satu Jam", "Berdiri dan regangkan badan setiap satu jam kerja, dua menit saja sudah cukup.", "wellbeing", 25, 10, 5),
    # social
    _q("greet-one", "Sapa Satu Orang", "Hubungi satu orang di bidangmu yang belum kamu ajak bicara bulan ini. Tanya kabarnya, jangan langsung meminta sesuatu.", "social", 35, 14, 10),
    _q("ask-expert", "Bertanya Pada Yang Ahli", "Ajukan satu pertanyaan spesifik kepada orang yang lebih berpengalaman darimu.", "social", 40, 17, 15),
    _q("share-know", "Bagikan Yang Kamu Tahu", "Bantu satu orang hari ini dengan hal yang kamu kuasai, tanpa mengharap balasan.", "social", 35, 15, 15),
    _q("reply-pending", "Balas Yang Tertunda", "Balas pesan atau email yang sudah menggantung lebih dari tiga hari.", "social", 25, 10, 10),
    _q("thank-you", "Ucapkan Terima Kasih Tulus", "Kirim satu pesan tulus kepada orang yang pernah membantumu, sebutkan hal spesifik yang dia lakukan.", "social", 25, 11, 10),
    # productivity
    _q("update-cv", "Perbarui Gulungan Riwayat", "Tambahkan satu pencapaian terbaru ke CV atau profil profesionalmu, lengkap dengan angka kalau ada.", "productivity", 35, 15, 20),
    _q("ship-it", "Kirim Yang Belum Rampung", "Publikasikan atau kirimkan satu karya yang menurutmu belum sempurna. Delapan puluh persen yang terkirim mengalahkan sempurna di dalam laci.", "productivity", 45, 20, 30),
    _q("gather-proof", "Rapikan Bukti Kerja", "Kumpulkan tangkapan layar, tautan, atau dokumen dari pekerjaanmu bulan ini ke dalam satu folder.", "productivity", 30, 12, 20),
]

QUEST_POOL_BY_ID: dict[str, dict] = {q["id"]: q for q in QUEST_POOL}

DAILY_BOARD_SIZE = 5       # pool quests shown per day
DAILY_CAREER_QUESTS = 2    # extra quests drawn from the user's Blueprint
MAX_ACTIVE_HABITS = 8      # custom/habit quests a player may keep active at once
MAX_REWARDED_HABITS_PER_DAY = 4  # anti-farming: custom habits that pay out per day
WEEKLY_REST_DAYS = 1       # base; +1 per 50 Physical Wellbeing

# ── Ranks (career progression shown next to RPG level) ───────────────────────
RANKS: list[dict] = [
    {"rank": "Junior",        "min": 0},
    {"rank": "Associate",     "min": 1400},
    {"rank": "Mid-Level",     "min": 4500},
    {"rank": "Senior",        "min": 10000},
    {"rank": "Lead",          "min": 20000},
    {"rank": "Principal",     "min": 37000},
    {"rank": "Head of Craft", "min": 61000},
    {"rank": "Director",      "min": 96000},
]

# ── Weekly modifiers ─────────────────────────────────────────────────────────
# Modifiers change the *size* of rewards for a week, never whether a quest
# counts. mult keys: xp, gold, dmg (boss damage), hp (boss HP), crit,
# boss_reward; cat_xp / cat_gold are per-category multipliers.
MODIFIERS: list[dict] = [
    {"id": "focus",  "name": "Minggu Fokus",  "desc": "Quest fokus & disiplin memberi 1,5x XP.",         "xp": 1,    "gold": 1,    "dmg": 1,   "hp": 1,   "crit": 1, "boss_reward": 1,   "cat_xp": {"focus": 1.5, "discipline": 1.5}},
    {"id": "quiet",  "name": "Minggu Sunyi",  "desc": "HP boss -20%, tapi gold yang jatuh -25%.",        "xp": 1,    "gold": 0.75, "dmg": 1,   "hp": 0.8, "crit": 1, "boss_reward": 1},
    {"id": "harvest","name": "Minggu Panen",  "desc": "Semua gold 1,4x. Waktunya belanja.",              "xp": 1,    "gold": 1.4,  "dmg": 1,   "hp": 1,   "crit": 1, "boss_reward": 1},
    {"id": "steel",  "name": "Minggu Baja",   "desc": "Damage ke boss 1,3x, tapi XP quest 0,9x.",         "xp": 0.9,  "gold": 1,    "dmg": 1.3, "hp": 1,   "crit": 1, "boss_reward": 1},
    {"id": "scholar","name": "Minggu Guru",   "desc": "XP 1,35x, gold 0,8x. Belajar dulu, kaya nanti.",  "xp": 1.35, "gold": 0.8,  "dmg": 1,   "hp": 1,   "crit": 1, "boss_reward": 1},
    {"id": "storm",  "name": "Minggu Badai",  "desc": "HP boss +30%, hadiah mengalahkan boss 1,6x.",      "xp": 1,    "gold": 1,    "dmg": 1,   "hp": 1.3, "crit": 1, "boss_reward": 1.6},
    {"id": "blessed","name": "Minggu Berkah", "desc": "Peluang Critical dua kali lipat.",                "xp": 1,    "gold": 1,    "dmg": 1,   "hp": 1,   "crit": 2, "boss_reward": 1},
    {"id": "body",   "name": "Minggu Raga",   "desc": "Quest raga & sosial memberi 1,6x gold.",           "xp": 1,    "gold": 1,    "dmg": 1,   "hp": 1,   "crit": 1, "boss_reward": 1,   "cat_gold": {"wellbeing": 1.6, "social": 1.6}},
]

# ── Bosses (one per category weakness; rotate by ISO week) ───────────────────
BOSSES: list[dict] = [
    {"id": "procrastination", "name": "Kabut Penunda",     "tag": "Prokrastinasi", "weak": "discipline",  "sprite": "dark", "tint": "grayscale(.6) brightness(1.1)",            "color": "#8892A4",
     "desc": "Kabut yang membisikkan \"nanti saja\". Tiap tugas yang kamu tuntaskan menipiskan kabutnya.", "hint": "Ritme yang dipegang teguh membuat kabutnya tidak punya tempat berteduh."},
    {"id": "distraction",     "name": "Sirene Notifikasi", "tag": "Distraksi",     "weak": "focus",       "sprite": "blue", "tint": "hue-rotate(15deg) saturate(1.4)",            "color": "#4DA6FF",
     "desc": "Bunyi tanpa henti yang menarik perhatianmu. Fokus adalah pedangnya.", "hint": "Satu sesi fokus penuh membuat sirenenya kehilangan suara."},
    {"id": "burnout",         "name": "Bara Kelelahan",    "tag": "Burnout",       "weak": "wellbeing",   "sprite": "red",  "tint": "hue-rotate(-12deg) saturate(1.5)",           "color": "#FF6B6B",
     "desc": "Api yang membakar habis tanpa hasil. Ritme sehat memadamkannya.", "hint": "Tubuh yang dirawat memadamkan baranya lebih cepat dari tekad mana pun."},
    {"id": "impostor",        "name": "Bayangan Ragu",     "tag": "Impostor",      "weak": "productivity","sprite": "dark", "tint": "hue-rotate(210deg) saturate(1.3)",           "color": "#7A6BB5",
     "desc": "Bayangan yang berkata kamu tidak layak. Bukti kerja membuatnya pudar.", "hint": "Tiap bukti kerja yang nyata membuat bayangannya menipis."},
    {"id": "comfort-zone",    "name": "Golem Rutinitas",   "tag": "Zona Nyaman",   "weak": "knowledge",   "sprite": "horn", "tint": "hue-rotate(-30deg) saturate(1.2) brightness(1.05)", "color": "#C4A033",
     "desc": "Batu raksasa yang menahanmu di tempat. Kebiasaan baru meretakkannya.", "hint": "Hal baru yang kamu pelajari meretakkan batunya dari dalam."},
    {"id": "overthinking",    "name": "Hidra Pikiran",     "tag": "Overthinking",  "weak": "social",      "sprite": "horn", "tint": "hue-rotate(75deg) saturate(1.4)",            "color": "#5CE27A",
     "desc": "Tiap satu pikiran dipotong, tumbuh dua. Tindakan kecil memenggalnya.", "hint": "Satu percakapan jujur memenggal lebih banyak kepala daripada satu malam berpikir."},
    {"id": "blank-canvas",    "name": "Kanvas Kosong",     "tag": "Blank Page",    "weak": "creativity",  "sprite": "blue", "tint": "hue-rotate(250deg) saturate(1.5)",           "color": "#E56DB1",
     "desc": "Halaman putih yang membuat tangan beku. Satu goresan kasar sudah cukup untuk menghancurkannya.", "hint": "Satu draf kasar lebih mematikan baginya daripada seribu rencana."},
]
BOSS_BY_ID: dict[str, dict] = {b["id"]: b for b in BOSSES}

# ── Shop catalogue ───────────────────────────────────────────────────────────
# slot: weapon | armor | boots | helm | pet | None (consumable).
# atk raises boss damage; guard protects the streak (see rewards.shield_cap).
SLOTS = ("weapon", "armor", "boots", "helm", "pet")
FORGE_SLOTS = ("weapon", "armor", "boots", "helm")
FORGE_MAX = 15
SHIELD_ITEM_ID = "u-shield"
SHIELD_MAX = 3  # hard ceiling on stored shields (before attribute/gear bonus)

def _i(id_, slot, name, price, atk=0, guard=0, desc="", icon=None) -> dict:
    return {"id": id_, "slot": slot, "name": name, "price": price, "atk": atk,
            "guard": guard, "desc": desc, "icon": icon, "consumable": False}

SHOP_ITEMS: list[dict] = [
    # weapons
    _i("w-latihan", "weapon", "Pedang Latihan", 120, atk=1, desc="ATK +1 · pedang pertama pemula", icon="/game/items/w-latihan.png"),
    _i("w-belati", "weapon", "Belati Permata", 220, atk=1, desc="ATK +1 · ringan dan cepat", icon="/game/items/w-belati.png"),
    _i("w-bayangan", "weapon", "Pedang Bayangan", 300, atk=2, desc="ATK +2 · ditempa dari sisa malam", icon="/game/items/w-bayangan.png"),
    _i("w-arcane", "weapon", "Tongkat Arcane", 350, atk=2, desc="ATK +2 · memperkuat fokus belajar", icon="/game/items/w-arcane.png"),
    _i("w-kapak", "weapon", "Kapak Baja", 400, atk=1, desc="ATK +1 · berat, kasar, jujur", icon="/game/items/w-kapak.png"),
    _i("w-busur", "weapon", "Busur Panjang", 420, atk=2, desc="ATK +2 · jangkauan jauh", icon="/game/items/w-busur.png"),
    _i("w-wand", "weapon", "Wand Bintang", 480, atk=2, desc="ATK +2 · sihir bintang", icon="/game/items/w-wand.png"),
    _i("w-kristal", "weapon", "Pedang Kristal", 600, atk=2, desc="ATK +2 · resonansi kristal", icon="/game/items/w-kristal.png"),
    _i("w-tombak", "weapon", "Tombak Baja", 700, atk=3, desc="ATK +3 · tusukan menembus", icon="/game/items/w-tombak.png"),
    _i("w-palu", "weapon", "Palu Perang", 850, atk=3, guard=1, desc="ATK +3 GUARD +1 · penghancur pertahanan", icon="/game/items/w-palu.png"),
    _i("w-orb", "weapon", "Orb Arcane", 900, atk=3, desc="ATK +3 · inti energi murni", icon="/game/items/w-orb.png"),
    _i("w-sabit", "weapon", "Sabit Malam", 1200, atk=3, desc="ATK +3 · pemanen waktu terbuang", icon="/game/items/w-sabit.png"),
    # armor
    _i("c-leather", "armor", "Leather Armor", 150, guard=1, desc="GUARD +1 · kulit tersamak petualang"),
    _i("c-plate", "armor", "Iron Plate", 400, guard=2, desc="GUARD +2 · baja tempaan"),
    _i("c-knight", "armor", "Knight Regalia", 900, atk=1, guard=3, desc="ATK +1 GUARD +3 · zirah ksatria berjubah"),
    _i("c-dragon", "armor", "Dragon Scale", 2000, atk=2, guard=5, desc="ATK +2 GUARD +5 · sisik naga merah"),
    _i("c-gold", "armor", "Zirah Emas", 40000, atk=3, guard=12, desc="ATK +3 GUARD +12 · hanya untuk yang bertahan paling lama"),
    # boots
    _i("b-leather", "boots", "Sepatu Kulit", 180, guard=1, desc="GUARD +1 · ringan, cocok untuk jalan jauh"),
    _i("b-plate", "boots", "Sepatu Baja", 900, guard=2, desc="GUARD +2 · berat tapi tak tergoyahkan"),
    _i("b-gold", "boots", "Sepatu Emas", 22000, guard=6, desc="GUARD +6 · langkah yang tak pernah mundur"),
    # helms
    _i("h-nasal", "helm", "Helm Nasal", 200, guard=1, desc="GUARD +1 · pelindung hidung sederhana"),
    _i("h-kettle", "helm", "Helm Kettle", 600, guard=2, desc="GUARD +2 · topi baja lebar"),
    _i("h-barbuta", "helm", "Barbuta", 1400, guard=3, desc="GUARD +3 · celah sempit, pandangan ke depan"),
    _i("h-bascinet", "helm", "Bascinet", 3000, guard=4, desc="GUARD +4 · helm ksatria berkurung penuh"),
    _i("h-legion", "helm", "Helm Legion", 5000, atk=1, guard=5, desc="ATK +1 GUARD +5 · sepasang dengan Knight Regalia"),
    _i("h-greathelm", "helm", "Greathelm", 9000, guard=6, desc="GUARD +6 · sepenuhnya tertutup baja"),
    _i("h-horned", "helm", "Helm Bertanduk", 15000, atk=2, guard=6, desc="ATK +2 GUARD +6 · tanduk yang membuat orang mundur duluan"),
    _i("h-gold", "helm", "Helm Emas", 35000, atk=2, guard=10, desc="ATK +2 GUARD +10 · mahkota bagi yang paling tekun"),
    # companions
    _i("pet-slime", "pet", "Frost Slime", 500, desc="Slime es kecil · setia menemani", icon="/game/pets/pet-slime.png"),
    _i("pet-bat", "pet", "Luna Imp", 800, desc="Kelelawar bulan · penjaga begadang sehat", icon="/game/pets/pet-bat.png"),
    _i("pet-sprite", "pet", "Forest Sprite", 1100, desc="Peri hutan · pembawa ketenangan", icon="/game/pets/pet-sprite.png"),
    _i("pet-fox", "pet", "Kitsune Kecil", 1500, desc="Rubah dua ekor · simbol keberuntungan", icon="/game/pets/pet-fox.png"),
    _i("pet-owl", "pet", "Owl Cahaya", 1900, desc="Burung hantu cahaya · penuntun ilmu", icon="/game/pets/pet-owl.png"),
    _i("pet-dragon", "pet", "Azure Dragonet", 2500, desc="Naga biru muda · simbol tekad tertinggi", icon="/game/pets/pet-dragon.png"),
]
SHOP_BY_ID: dict[str, dict] = {i["id"]: i for i in SHOP_ITEMS}

SHIELD_ITEM = {
    "id": SHIELD_ITEM_ID, "slot": None, "name": "Tameng Streak", "price": 300, "atk": 0,
    "guard": 0, "consumable": True, "icon": None,
    "desc": "Menahan satu hari terlewat · streak tidak putus",
}


def rarity_of(price: int) -> str:
    if price >= 6000:
        return "legendary"
    if price >= 1500:
        return "epic"
    if price >= 600:
        return "rare"
    if price >= 300:
        return "uncommon"
    return "common"


def forge_cost(level: int) -> int:
    """Gold needed to take a piece from `level` to `level + 1`."""
    return round(250 * (1.65 ** level))


# ── Skill tree ───────────────────────────────────────────────────────────────
# Six branches x three tiers. Each node grants attribute points on the
# branch's linked attribute, so the tree has real, derived effects (see
# ATTRIBUTE_META) instead of being decorative. Skill points are derived:
# one per character level gained, minus the cost of unlocked nodes.
SKILL_BRANCHES: list[dict] = [
    {"id": "technical",     "name": "Keahlian Teknis",   "attribute": "knowledge",    "color": "#4DA6FF", "keywords": ["code", "coding", "program", "software", "backend", "frontend", "api", "database", "data", "sql", "python", "teknis", "analisis", "engineering", "tools", "excel", "cloud", "devops", "security"]},
    {"id": "communication", "name": "Komunikasi",        "attribute": "social",       "color": "#5CE27A", "keywords": ["komunikasi", "communication", "presentasi", "presentation", "negosiasi", "negotiation", "networking", "jaringan", "writing", "menulis", "storytelling", "public speaking", "kolaborasi", "collaboration", "client", "klien"]},
    {"id": "creativity",    "name": "Kreativitas",       "attribute": "creativity",   "color": "#E56DB1", "keywords": ["desain", "design", "kreatif", "creative", "ux", "ui", "konten", "content", "video", "visual", "branding", "ide", "ideation", "inovasi", "innovation"]},
    {"id": "leadership",    "name": "Kepemimpinan",      "attribute": "productivity", "color": "#F5C542", "keywords": ["leadership", "kepemimpinan", "manajemen", "management", "mentoring", "mentor", "strategi", "strategy", "tim", "team", "project", "proyek", "product", "produk", "stakeholder", "delegasi"]},
    {"id": "discipline",    "name": "Disiplin",          "attribute": "discipline",   "color": "#B98CFF", "keywords": ["disiplin", "discipline", "konsisten", "consistency", "manajemen waktu", "time management", "kebiasaan", "habit", "organisasi", "organization", "planning", "perencanaan", "prioritas"]},
    {"id": "critical",      "name": "Berpikir Kritis",   "attribute": "focus",        "color": "#FF9F6B", "keywords": ["kritis", "critical", "problem", "masalah", "riset", "research", "analitis", "analytical", "logika", "logic", "keputusan", "decision", "evaluasi", "debug"]},
]
SKILL_BRANCH_BY_ID: dict[str, dict] = {b["id"]: b for b in SKILL_BRANCHES}

_SKILL_NAMES = {
    "technical":     ["Dasar Teknis", "Praktik Mendalam", "Arsitek Solusi"],
    "communication": ["Komunikator Jelas", "Pendengar Aktif", "Penghubung Ulung"],
    "creativity":    ["Percikan Ide", "Perajin Ide", "Visioner"],
    "leadership":    ["Inisiator", "Penggerak Tim", "Pemimpin Teruji"],
    "discipline":    ["Ritme Harian", "Tekad Baja", "Zen Konsisten"],
    "critical":      ["Penanya Tajam", "Penimbang Bukti", "Pemecah Masalah"],
}
_SKILL_DESCS = {
    1: "Fondasi cabang ini. Atribut terkait naik.",
    2: "Pendalaman. Butuh node tingkat 1.",
    3: "Penguasaan. Butuh node tingkat 2.",
}

SKILLS: list[dict] = []
for _b in SKILL_BRANCHES:
    for _t, (_cost, _gain) in enumerate([(1, 2), (2, 4), (3, 8)], start=1):
        SKILLS.append({
            "id": f"{_b['id']}-{_t}", "branch": _b["id"], "tier": _t, "cost": _cost, "gain": _gain,
            "name": _SKILL_NAMES[_b["id"]][_t - 1], "attribute": _b["attribute"],
            "requires": [f"{_b['id']}-{_t - 1}"] if _t > 1 else [],
            "desc": _SKILL_DESCS[_t],
        })
SKILL_BY_ID: dict[str, dict] = {s["id"]: s for s in SKILLS}

# ── Achievements ─────────────────────────────────────────────────────────────
# `stat` is a key into the stats dict built by service.achievement_stats();
# an achievement unlocks once stats[stat] >= target. Pure data, evaluated
# server-side from stored records only.
ACHIEVEMENTS: list[dict] = [
    {"id": "first-quest", "name": "Langkah Pertama", "desc": "Selesaikan quest pertamamu.", "stat": "quests", "target": 1, "glyph": "⚔"},
    {"id": "quests-10", "name": "Disiplin Dasar", "desc": "Selesaikan 10 quest.", "stat": "quests", "target": 10, "glyph": "⚔"},
    {"id": "quests-50", "name": "Tak Kenal Lelah", "desc": "Selesaikan 50 quest.", "stat": "quests", "target": 50, "glyph": "⚔"},
    {"id": "quests-250", "name": "Ahli Waris Kebiasaan", "desc": "Selesaikan 250 quest.", "stat": "quests", "target": 250, "glyph": "⚔"},
    {"id": "boss-first", "name": "Slayer", "desc": "Kalahkan boss pertamamu.", "stat": "bosses", "target": 1, "glyph": "☠"},
    {"id": "boss-3", "name": "Nightbane", "desc": "Kalahkan 3 boss.", "stat": "bosses", "target": 3, "glyph": "☠"},
    {"id": "boss-10", "name": "Pemburu Kawakan", "desc": "Kalahkan 10 boss.", "stat": "bosses", "target": 10, "glyph": "☠"},
    {"id": "streak-3", "name": "Pemantik", "desc": "Capai streak 3 hari.", "stat": "best_streak", "target": 3, "glyph": "ϟ"},
    {"id": "streak-7", "name": "Berkobar", "desc": "Capai streak 7 hari.", "stat": "best_streak", "target": 7, "glyph": "ϟ"},
    {"id": "streak-30", "name": "Inferno", "desc": "Capai streak 30 hari.", "stat": "best_streak", "target": 30, "glyph": "ϟ"},
    {"id": "level-5", "name": "Petualang", "desc": "Capai level 5.", "stat": "level", "target": 5, "glyph": "★"},
    {"id": "level-10", "name": "Veteran", "desc": "Capai level 10.", "stat": "level", "target": 10, "glyph": "★"},
    {"id": "rank-mid", "name": "Naik Mid-Level", "desc": "Capai pangkat Mid-Level.", "stat": "rank_index", "target": 2, "glyph": "★"},
    {"id": "rank-senior", "name": "Senior Sage", "desc": "Capai pangkat Senior.", "stat": "rank_index", "target": 3, "glyph": "★"},
    {"id": "attr-50", "name": "Terasah", "desc": "Satu atribut mencapai 50.", "stat": "max_attribute", "target": 50, "glyph": "◗"},
    {"id": "skill-first", "name": "Pohon Bertunas", "desc": "Buka skill pertamamu.", "stat": "skills", "target": 1, "glyph": "✦"},
    {"id": "collector", "name": "Kolektor", "desc": "Miliki 5 item.", "stat": "items", "target": 5, "glyph": "▤"},
    {"id": "forge-5", "name": "Tangan Pandai Besi", "desc": "Tempa satu perlengkapan sampai +5.", "stat": "max_forge", "target": 5, "glyph": "⚒"},
    {"id": "journal-7", "name": "Sang Pencatat", "desc": "Tulis 7 catatan jurnal.", "stat": "journal", "target": 7, "glyph": "❖"},
    {"id": "journal-30", "name": "Juru Kisah", "desc": "Tulis 30 catatan jurnal.", "stat": "journal", "target": 30, "glyph": "❖"},
    {"id": "job-first", "name": "Surat Pertama", "desc": "Catat lamaran pertamamu.", "stat": "jobs", "target": 1, "glyph": "▦"},
    {"id": "job-interview", "name": "Dipanggil Raja", "desc": "Capai tahap interview.", "stat": "job_interviews", "target": 1, "glyph": "◈"},
    {"id": "job-offer", "name": "Sang Terpilih", "desc": "Terima satu tawaran kerja.", "stat": "job_offers", "target": 1, "glyph": "★"},
    {"id": "gold-1000", "name": "Berkilau", "desc": "Kumpulkan 1000 gold sepanjang perjalanan.", "stat": "gold_earned", "target": 1000, "glyph": "◈"},
    {"id": "crit-10", "name": "Tangan Panas", "desc": "Dapatkan 10 Critical.", "stat": "crits", "target": 10, "glyph": "✦"},
]
ACHIEVEMENT_BY_ID: dict[str, dict] = {a["id"]: a for a in ACHIEVEMENTS}
ACHIEVEMENT_GOLD = 25  # one-time gold per achievement

# ── Companion ────────────────────────────────────────────────────────────────
# Moods are *encouraging at every level*: the lowest state is "resting", never
# "sad". A break is not punished — the companion simply waits.
COMPANION_MOODS: dict[str, dict] = {
    "resting": {"label": "Beristirahat", "color": "#8892A4", "lines": [
        "meringkuk nyaman. Tidak menghakimi, hanya menunggu kapan pun kamu siap.",
        "menguap pelan lalu tersenyum. Istirahat juga bagian dari perjalanan.",
        "menyenggol tanganmu pelan, lalu kembali tenang.",
    ]},
    "calm": {"label": "Tenang", "color": "#4DA6FF", "lines": [
        "duduk di sampingmu dan ikut memperhatikan papan quest.",
        "berputar sekali lalu menempel di kakimu.",
        "mendengkur pendek — sepertinya hari ini cukup baik.",
    ]},
    "joyful": {"label": "Berbinar", "color": "#5CE27A", "lines": [
        "melompat dua kali dan hampir menjatuhkan gelas.",
        "berlari mengitari ruangan lalu berhenti tepat di depanmu.",
        "menatapmu dengan mata yang jelas-jelas bangga.",
    ]},
}
COMPANION_INTERACT_GOLD = 5  # once per local day

# ── Job pipeline ─────────────────────────────────────────────────────────────
JOB_STATUSES = ("applied", "interview", "offer", "rejected")
JOB_REWARDS = {"applied": 10, "interview": 30, "offer": 100}  # XP, once per application per stage
MAX_JOB_REWARDS_PER_DAY = 3  # shared across all stages

# ── Calendar ─────────────────────────────────────────────────────────────────
EVENT_KINDS = ("interview", "deadline", "meeting", "work", "study", "exercise", "personal", "other")

# ── Onboarding / appearance ──────────────────────────────────────────────────
GENDERS = ("male", "female")
HAIR_STYLES = {"male": ("short", "spiky", "long"), "female": ("long", "pony", "braid")}
SKIN_TONES = ("#f5d0a9", "#e0ac69", "#c68642", "#8d5524", "#5c3a21")
HAIR_COLORS = ("#1c130a", "#3a2a1a", "#7a4a1e", "#caa04a", "#c93a3a", "#8a2f2f", "#e56db1", "#3a2f5a", "#d8d8e0")
DEFAULT_JOBS = ("Software Engineer", "UI/UX Designer", "Data Analyst", "Content Writer",
                "Digital Marketer", "Product Manager", "Video Editor")
DEFAULT_TIMEZONE = "Asia/Jakarta"

# ── World / camp ─────────────────────────────────────────────────────────────
# The camp grows with the player. A stage opens only when BOTH gates are met
# (days since the tracker was created AND total quests ever completed), and it
# is derived on every read (game/world.py), so it can never regress and the
# client can't move it. Only the first stage exists so far; later stages and
# NPCs are rows in these tables, no service change needed.
WORLD_STAGES = (
    {"index": 0, "id": "camp", "name": "Persinggahan pertama", "scene": "camp", "min_days": 0, "min_quests": 0},
)
# `x`/`y` are percentages of the 3:2 scene art. `look` (kind "lpc") is rendered
# with the same layered LPC sprites as the player; kind "cast" is a bespoke sheet.
WORLD_NPCS = (
    {"id": "poro", "name": "Poro", "role": "Pedagang", "kind": "cast", "min_days": 0, "min_quests": 0,
     "x": 35, "y": 60,
     "line": "Lapakku sudah buka. Gold dari quest yang kamu selesaikan bisa ditukar dengan perlengkapan di sini.",
     "action": {"label": "Buka toko", "href": "/dashboard/tracker/shop"}},
    {"id": "liora", "name": "Liora", "role": "Pengelola camp", "kind": "lpc", "min_days": 1, "min_quests": 0,
     "x": 65, "y": 58,
     "look": {"gender": "female", "hair_style": "braid", "hair_color": "#caa04a", "skin_tone": "#e0ac69",
              "equipped": {"armor": "c-leather"}},
     "line": "Selamat datang. Satu quest hari ini lebih berharga dari sepuluh rencana besar. Papan misimu sudah menunggu.",
     "action": {"label": "Lihat papan misi", "href": "/dashboard/tracker"}},
)
