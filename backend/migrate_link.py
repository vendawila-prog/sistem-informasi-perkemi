import sqlite3

conn = sqlite3.connect("perkemi.db")
cursor = conn.cursor()

try:
    cursor.execute("ALTER TABLE berita ADD COLUMN link TEXT;")
    conn.commit()
    print("✅ Kolom 'link' berhasil ditambahkan ke tabel berita.")
except sqlite3.OperationalError as e:
    if "duplicate column name" in str(e):
        print("ℹ️ Kolom 'link' sudah ada sebelumnya, tidak ada perubahan.")
    else:
        raise
finally:
    conn.close()# migrate_link.py — taruh di folder backend, jalankan sekali
import sqlite3

conn = sqlite3.connect("perkemi.db")
cursor = conn.cursor()

try:
    cursor.execute("ALTER TABLE berita ADD COLUMN link TEXT;")
    conn.commit()
    print("✅ Kolom 'link' berhasil ditambahkan.")
except sqlite3.OperationalError as e:
    if "duplicate column name" in str(e):
        print("ℹ️ Kolom 'link' sudah ada, tidak ada perubahan.")
    else:
        raise
finally:
    conn.close()