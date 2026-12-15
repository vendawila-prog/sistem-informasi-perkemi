import sqlite3, shutil

shutil.copy("perkemi.db", "perkemi_backup_sebelum_metode.db")
print("backup dibuat")

con = sqlite3.connect("perkemi.db")
cur = con.cursor()

# baris Uang Pendaftaran lama yang kolom metode_bayar-nya masih kosong:
# isi dari keterangan, misalnya "Uang pendaftaran anggota baru (Transfer)"
cur.execute("""
UPDATE keuangan SET metode_bayar = 'Transfer'
WHERE kategori = 'Uang Pendaftaran'
  AND (metode_bayar IS NULL OR metode_bayar = '')
  AND keterangan LIKE '%(Transfer)%'
""")
print("diisi Transfer:", cur.rowcount)

cur.execute("""
UPDATE keuangan SET metode_bayar = 'Tunai'
WHERE kategori = 'Uang Pendaftaran'
  AND (metode_bayar IS NULL OR metode_bayar = '')
  AND keterangan LIKE '%(Tunai)%'
""")
print("diisi Tunai:", cur.rowcount)

con.commit()
con.close()