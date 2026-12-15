"""
Menampilkan isi database perkemi.db di CMD (mode baca saja, tidak bisa mengubah data).

Cara pakai (di folder backend, tempat perkemi.db berada):
    python lihat_db.py                  -> daftar semua tabel + jumlah baris
    python lihat_db.py anggota          -> isi tabel anggota (15 baris pertama)
    python lihat_db.py prestasi 30      -> isi tabel prestasi (30 baris pertama)
    python lihat_db.py anggota --semua  -> tampilkan juga kolom pribadi (hp, alamat, dll)

Secara bawaan kolom data pribadi disembunyikan agar aman ditampilkan di depan penguji.
"""
import sqlite3
import sys

DB = "perkemi.db"
SEMBUNYI = {"hp", "alamat", "tempat_lahir", "tanggal_lahir", "agama"}  # kolom pribadi
LEBAR_MAKS = 26  # potong teks panjang supaya tabel muat di layar

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

args = [a for a in sys.argv[1:] if a != "--semua"]
semua = "--semua" in sys.argv[1:]

try:
    conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    tabel = [r[0] for r in conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
except sqlite3.Error as e:
    print(f"Tidak bisa membuka {DB}: {e}")
    print("Pastikan Anda menjalankan perintah ini di folder yang berisi perkemi.db.")
    sys.exit(1)


def potong(v):
    s = "" if v is None else str(v).replace("\n", " ")
    return s if len(s) <= LEBAR_MAKS else s[: LEBAR_MAKS - 3] + "..."


if not args:
    print(f"\nDatabase: {DB}  ({len(tabel)} tabel)\n")
    print(f"{'No':<4}{'Nama tabel':<28}{'Jumlah baris':>12}")
    print("-" * 44)
    for i, t in enumerate(tabel, 1):
        n = conn.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
        print(f"{i:<4}{t:<28}{n:>12}")
    print("\nLihat isi tabel:  python lihat_db.py nama_tabel")
else:
    nama = args[0]
    if nama not in tabel:
        print(f"Tabel '{nama}' tidak ada. Pilihan: {', '.join(tabel)}")
        sys.exit(1)
    batas = int(args[1]) if len(args) > 1 and args[1].isdigit() else 15

    cur = conn.execute(f'SELECT * FROM "{nama}" LIMIT ?', (batas,))
    kolom = [d[0] for d in cur.description]
    idx = [i for i, k in enumerate(kolom) if semua or k not in SEMBUNYI]
    tersembunyi = [k for k in kolom if k in SEMBUNYI and not semua]
    baris = [[potong(r[i]) for i in idx] for r in cur.fetchall()]
    judul = [kolom[i] for i in idx]

    lebar = [max(len(judul[j]), *(len(b[j]) for b in baris)) if baris else len(judul[j]) for j in range(len(judul))]
    garis = "-+-".join("-" * w for w in lebar)
    total = conn.execute(f'SELECT COUNT(*) FROM "{nama}"').fetchone()[0]

    print(f"\nTabel: {nama}  (menampilkan {len(baris)} dari {total} baris)\n")
    print(" | ".join(judul[j].ljust(lebar[j]) for j in range(len(judul))))
    print(garis)
    for b in baris:
        print(" | ".join(b[j].ljust(lebar[j]) for j in range(len(judul))))
    if tersembunyi:
        print(f"\n(kolom pribadi disembunyikan: {', '.join(tersembunyi)}; tambahkan --semua untuk menampilkan)")