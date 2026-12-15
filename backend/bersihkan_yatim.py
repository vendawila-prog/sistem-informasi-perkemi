import sqlite3, shutil

shutil.copy("perkemi.db", "perkemi_backup_sebelum_yatim.db")
print("backup dibuat")

con = sqlite3.connect("perkemi.db")
cur = con.cursor()

# sisa anggota ive (anggota 54 sudah tidak ada)
cur.execute("DELETE FROM keuangan WHERE id IN (18, 19) AND anggota_id = 54")
print("keuangan ive terhapus:", cur.rowcount)
cur.execute("DELETE FROM users WHERE id = 22 AND anggota_id = 54")
print("akun ive terhapus:", cur.rowcount)

# tagihan milik Alda yang menempel ke tirsa: jadikan atas nama tirsa
cur.execute("UPDATE keuangan SET nama = 'tirsa' WHERE id = 16 AND anggota_id = 53")
print("tagihan 16 diperbarui:", cur.rowcount)

con.commit()
con.close()