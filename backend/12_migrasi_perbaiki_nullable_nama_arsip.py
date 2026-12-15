import sqlite3
import glob
import sys
 
 
def cari_file_db():
    kandidat = glob.glob("*.db") + glob.glob("*.sqlite") + glob.glob("*.sqlite3")
    if not kandidat:
        print("Tidak menemukan file database (.db/.sqlite) di folder ini.")
        sys.exit(1)
    if len(kandidat) == 1:
        return kandidat[0]
    print("Ditemukan beberapa file database:")
    for i, f in enumerate(kandidat, 1):
        print(f"  {i}. {f}")
    pilih = input("Pilih nomor file database yang dipakai aplikasi (pilih yang 'perkemi.db'): ").strip()
    try:
        return kandidat[int(pilih) - 1]
    except (ValueError, IndexError):
        print("Pilihan tidak valid.")
        sys.exit(1)
 
 
def main():
    db_path = cari_file_db()
    print(f"\nMembuka database: {db_path}")
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
 
    cur.execute("PRAGMA table_info(keuangan)")
    info = cur.fetchall()
    kolom_info = {row[1]: row for row in info}  # nama_kolom -> (cid, name, type, notnull, dflt, pk)
 
    if "nama_arsip" not in kolom_info:
        print("Kolom 'nama_arsip' tidak ditemukan. Jalankan dulu 11_migrasi_rename_kolom_nama.py.")
        conn.close()
        return
 
    if kolom_info["nama_arsip"][3] == 0:
        print("Kolom 'nama_arsip' sudah boleh kosong (NOT NULL sudah tidak ada). Tidak ada yang perlu diperbaiki.")
        conn.close()
        return
 
    print("Kolom 'nama_arsip' masih NOT NULL. Memperbaiki struktur tabel...")
 
    try:
        cur.execute("PRAGMA foreign_keys=off")
        cur.execute("BEGIN TRANSACTION")
 
        cur.execute("""
            CREATE TABLE keuangan_new (
                id INTEGER PRIMARY KEY,
                nama_arsip VARCHAR,
                anggota_id INTEGER,
                kategori VARCHAR,
                jumlah INTEGER,
                tanggal VARCHAR,
                keterangan VARCHAR,
                status VARCHAR,
                bukti VARCHAR,
                metode_bayar VARCHAR,
                FOREIGN KEY(anggota_id) REFERENCES anggota(id)
            )
        """)
 
        cur.execute("""
            INSERT INTO keuangan_new
                (id, nama_arsip, anggota_id, kategori, jumlah, tanggal, keterangan, status, bukti, metode_bayar)
            SELECT
                id, nama_arsip, anggota_id, kategori, jumlah, tanggal, keterangan, status, bukti, metode_bayar
            FROM keuangan
        """)
 
        cur.execute("DROP TABLE keuangan")
        cur.execute("ALTER TABLE keuangan_new RENAME TO keuangan")
 
        cur.execute("""
            CREATE UNIQUE INDEX IF NOT EXISTS idx_keuangan_uang_pendaftaran_unik
            ON keuangan(anggota_id)
            WHERE kategori = 'Uang Pendaftaran'
        """)
 
        conn.commit()
        cur.execute("PRAGMA foreign_keys=on")
        print("\nBerhasil! Kolom 'nama_arsip' sekarang boleh kosong (NULL).")
        print("Semua data lama tetap utuh, dan index unik Uang Pendaftaran sudah dipasang ulang.")
 
        cur.execute("SELECT COUNT(*) FROM keuangan")
        jumlah = cur.fetchone()[0]
        print(f"Total baris di tabel keuangan setelah migrasi: {jumlah} (pastikan sama dengan sebelumnya).")
 
    except Exception as e:
        conn.rollback()
        print(f"\nGagal migrasi, perubahan dibatalkan: {e}")
    finally:
        conn.close()
 
 
if __name__ == "__main__":
    main()
 