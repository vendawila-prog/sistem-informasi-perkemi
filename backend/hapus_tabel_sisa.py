"""
hapus_tabel_sisa.py
Menghapus tabel sisa 'iuran' dan 'pengaturan_iuran' dari perkemi.db.

Cara pakai (di folder backend, venv aktif, backend DIMATIKAN dulu):
    python hapus_tabel_sisa.py

Aman karena:
  1. Membuat cadangan perkemi.db dulu (perkemi_sebelum_hapus_tabel_<waktu>.db).
  2. Hanya menghapus tabel yang BENAR-BENAR kosong.
  3. Hanya menyentuh dua tabel itu, tabel lain tidak diubah.
"""
import os
import shutil
import sqlite3
import sys
from datetime import datetime

DB = "perkemi.db"
TABEL_SISA = ["iuran", "pengaturan_iuran"]

if not os.path.exists(DB):
    sys.exit(f"File {DB} tidak ditemukan. Jalankan skrip ini di folder backend.")

# 1) cadangan
waktu = datetime.now().strftime("%Y%m%d_%H%M%S")
cadangan = f"perkemi_sebelum_hapus_tabel_{waktu}.db"
shutil.copy2(DB, cadangan)
print(f"Cadangan dibuat: {cadangan}")

con = sqlite3.connect(DB)
cur = con.cursor()
ada = {r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'")}

# 2) cek kosong, lalu hapus
for t in TABEL_SISA:
    if t not in ada:
        print(f"- {t}: tidak ada, dilewati")
        continue
    jumlah = cur.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
    if jumlah > 0:
        print(f"- {t}: ISI {jumlah} baris, TIDAK dihapus (cek manual)")
        continue
    cur.execute(f'DROP TABLE "{t}"')
    print(f"- {t}: kosong, dihapus")

con.commit()

sisa = [r[0] for r in cur.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
con.close()
print(f"\nJumlah tabel sekarang: {len(sisa)}")
for i, n in enumerate(sisa, 1):
    print(f"{i:>3}  {n}")