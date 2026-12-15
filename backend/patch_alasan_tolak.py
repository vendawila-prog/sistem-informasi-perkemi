"""
Menambahkan fitur ALASAN PENOLAKAN bukti iuran ke backend.

Pemakaian (dari folder backend, tempat main.py dan schemas.py berada):
    python patch_alasan_tolak.py

Yang dilakukan:
  - schemas.py : VerifikasiKeuangan mendapat field `alasan`
  - main.py    : endpoint PUT /keuangan/{id}/verifikasi mewajibkan alasan saat Ditolak,
                 menyimpannya di kolom keterangan dengan format "<catatan lama> [Ditolak: <alasan>]",
                 dan mencantumkannya di notifikasi kenshi. Saat kenshi mengunggah ulang bukti,
                 bagian "[Ditolak: ...]" dibersihkan otomatis (catatan lama tetap utuh).

Aman: file asli dicadangkan dulu (main.py.bak_alasan, schemas.py.bak_alasan), dan script
berhenti tanpa mengubah apa pun bila potongan kode yang dicari tidak ditemukan persis satu kali
(misalnya karena main.py kamu sudah berbeda). Script ini hanya perlu dijalankan SEKALI.
"""
import shutil
import sys


def baca(path):
    with open(path, "rb") as f:
        mentah = f.read().decode("utf-8")
    crlf = "\r\n" in mentah
    return mentah.replace("\r\n", "\n"), crlf


def tulis(path, teks, crlf):
    if crlf:
        teks = teks.replace("\n", "\r\n")
    with open(path, "wb") as f:
        f.write(teks.encode("utf-8"))


def ganti(teks, lama, baru, nama):
    n = teks.count(lama)
    if n != 1:
        sys.exit(f"BERHENTI: bagian '{nama}' ditemukan {n} kali (harus 1). Tidak ada file yang diubah.")
    return teks.replace(lama, baru)


# ---------- schemas.py ----------
sch, sch_crlf = baca("schemas.py")
if "alasan" in sch.split("class VerifikasiKeuangan")[1].split("class ")[0]:
    sys.exit("schemas.py sudah memuat field alasan. Script ini sudah pernah dijalankan.")
sch_baru = ganti(
    sch,
    'class VerifikasiKeuangan(BaseModel):\n    status: str  # "Lunas" atau "Ditolak"\n',
    'class VerifikasiKeuangan(BaseModel):\n    status: str  # "Lunas" atau "Ditolak"\n'
    "    alasan: Optional[str] = None  # wajib diisi bila status == \"Ditolak\"\n",
    "schemas.VerifikasiKeuangan",
)

# ---------- main.py ----------
main, main_crlf = baca("main.py")
if "_POLA_TOLAK" in main:
    sys.exit("main.py sudah memuat fitur alasan. Script ini sudah pernah dijalankan.")

HELPER = '''# ---- alasan penolakan bukti iuran: disimpan di kolom keterangan sebagai "[Ditolak: ...]" ----
import re as _re
_POLA_TOLAK = _re.compile(r"\\s*\\[Ditolak: .*?\\]\\s*$", _re.S)


def _bersihkan_alasan(keterangan):
    """Buang bagian '[Ditolak: ...]' dari keterangan; catatan asli tetap."""
    return _POLA_TOLAK.sub("", keterangan or "").strip() or None


# kenshi upload bukti transfer untuk satu tagihan
'''
main = ganti(main, "# kenshi upload bukti transfer untuk satu tagihan\n", HELPER, "komentar awal endpoint /bayar")

main = ganti(
    main,
    '    keuangan.bukti = f"/uploads/bukti_iuran/{filename}"\n    keuangan.status = "Menunggu Verifikasi"\n',
    '    keuangan.bukti = f"/uploads/bukti_iuran/{filename}"\n    keuangan.status = "Menunggu Verifikasi"\n'
    "    keuangan.keterangan = _bersihkan_alasan(keuangan.keterangan)  # hapus alasan penolakan lama\n",
    "simpan bukti di endpoint /bayar",
)

main = ganti(
    main,
    '''    if data.status not in ("Lunas", "Ditolak"):
        raise HTTPException(status_code=400, detail="Status harus 'Lunas' atau 'Ditolak'")

    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    keuangan.status = data.status
''',
    '''    if data.status not in ("Lunas", "Ditolak"):
        raise HTTPException(status_code=400, detail="Status harus 'Lunas' atau 'Ditolak'")

    alasan = None
    if data.status == "Ditolak":
        alasan = (data.alasan or "").strip().replace("[", "(").replace("]", ")")[:200]
        if len(alasan) < 3:
            raise HTTPException(status_code=400, detail="Alasan penolakan wajib diisi (minimal 3 karakter)")

    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    keuangan.status = data.status
''',
    "validasi status verifikasi",
)

main = ganti(
    main,
    '''    if data.status == "Ditolak":
        keuangan.bukti = None  # biar kenshi bisa upload ulang bukti yang baru
''',
    '''    if data.status == "Ditolak":
        keuangan.bukti = None  # biar kenshi bisa upload ulang bukti yang baru
        asli = _bersihkan_alasan(keuangan.keterangan) or ""
        keuangan.keterangan = f"{asli} [Ditolak: {alasan}]".strip()
    else:
        keuangan.keterangan = _bersihkan_alasan(keuangan.keterangan)
''',
    "simpan alasan di keterangan",
)

main = ganti(
    main,
    'pesan=f"Bukti pembayaran {keuangan.kategori.lower()} kamu ditolak. Silakan unggah ulang.",',
    'pesan=f"Bukti pembayaran {keuangan.kategori.lower()} kamu ditolak. Alasan: {alasan}. Silakan unggah ulang.",',
    "pesan notifikasi penolakan",
)

# ---------- tulis (setelah semua pengecekan lolos) ----------
shutil.copy("schemas.py", "schemas.py.bak_alasan")
shutil.copy("main.py", "main.py.bak_alasan")
tulis("schemas.py", sch_baru, sch_crlf)
tulis("main.py", main, main_crlf)
print("Selesai. Cadangan: schemas.py.bak_alasan dan main.py.bak_alasan")
print("Restart backend (uvicorn) agar perubahan berlaku.")