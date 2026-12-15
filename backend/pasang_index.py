import sqlite3

con = sqlite3.connect("perkemi.db")
con.execute("""
CREATE UNIQUE INDEX IF NOT EXISTS ux_keuangan_pendaftaran
ON keuangan(anggota_id) WHERE kategori = 'Uang Pendaftaran'
""")
con.commit()
con.close()
print("index dibuat")