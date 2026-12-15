import sqlite3

con = sqlite3.connect("perkemi.db")
cur = con.cursor()
for r in cur.execute("""
    SELECT id, nama, kategori, metode_bayar, keterangan, bukti
    FROM keuangan
    WHERE kategori = 'Uang Pendaftaran'
    ORDER BY id
"""):
    print(r)
con.close()