import sqlite3, shutil

shutil.copy("perkemi.db", "perkemi_backup_sebelum_tagihan.db")
print("backup dibuat\n")

con = sqlite3.connect("perkemi.db")
cur = con.cursor()

# tagihan Belum Bayar / Ditolak milik anggota yang sudah tidak ada
# (anggota_id kosong, atau menunjuk anggota yang sudah dihapus)
kandidat = cur.execute("""
    SELECT k.id, k.nama, k.kategori, k.tanggal, k.status, k.anggota_id
    FROM keuangan k
    LEFT JOIN anggota a ON a.id = k.anggota_id
    WHERE k.status IN ('Belum Bayar', 'Ditolak')
      AND (k.anggota_id IS NULL OR a.id IS NULL)
    ORDER BY k.id
""").fetchall()

if not kandidat:
    print("Tidak ada tagihan sisa yang perlu dibersihkan.")
else:
    print("Tagihan berikut akan DIHAPUS (anggotanya sudah tidak ada):")
    for r in kandidat:
        print("  ", r)
    jawab = input("\nKetik 'ya' untuk menghapus, Enter untuk batal: ").strip().lower()
    if jawab == "ya":
        ids = [r[0] for r in kandidat]
        cur.executemany("DELETE FROM keuangan WHERE id = ?", [(i,) for i in ids])
        con.commit()
        print("terhapus:", len(ids))
    else:
        print("dibatalkan, tidak ada yang diubah")

con.close()