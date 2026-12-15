import sqlite3

con = sqlite3.connect("perkemi.db")
cur = con.cursor()

print("Keuangan yatim (anggota_id tidak ada di tabel anggota):")
for r in cur.execute("""
    SELECT k.id, k.nama, k.kategori, k.anggota_id
    FROM keuangan k LEFT JOIN anggota a ON a.id = k.anggota_id
    WHERE k.anggota_id IS NOT NULL AND a.id IS NULL
"""):
    print(" ", r)

print("Keuangan yang namanya beda dengan anggota-nya:")
for r in cur.execute("""
    SELECT k.id, k.nama, a.nama, k.anggota_id
    FROM keuangan k JOIN anggota a ON a.id = k.anggota_id
    WHERE lower(trim(k.nama)) != lower(trim(a.nama))
"""):
    print(" ", r)

print("Akun yatim (anggota_id tidak ada di tabel anggota):")
for r in cur.execute("""
    SELECT u.id, u.username, u.anggota_id
    FROM users u LEFT JOIN anggota a ON a.id = u.anggota_id
    WHERE u.anggota_id IS NOT NULL AND a.id IS NULL
"""):
    print(" ", r)
con.close()