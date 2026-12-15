# migrate_metode_bayar.py — taruh di folder backend, jalankan SEKALI: python migrate_metode_bayar.py
import sqlite3

conn = sqlite3.connect("perkemi.db")
cursor = conn.cursor()

try:
    cursor.execute("ALTER TABLE keuangan ADD COLUMN metode_bayar TEXT;")
    conn.commit()
    print("✅ Kolom 'metode_bayar' berhasil ditambahkan ke tabel keuangan.")
except sqlite3.OperationalError as e:
    if "duplicate column name" in str(e):
        print("ℹ️ Kolom 'metode_bayar' sudah ada, tidak ada perubahan.")
    else:
        raise
finally:
    conn.close()