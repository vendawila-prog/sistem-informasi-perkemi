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
    pilih = input("Pilih nomor file database yang dipakai aplikasi: ").strip()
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
    kolom = [row[1] for row in cur.fetchall()]

    if "nama_arsip" in kolom:
        print("Kolom 'nama_arsip' sudah ada. Migrasi ini sepertinya sudah pernah dijalankan. Tidak ada yang diubah.")
        conn.close()
        return

    if "nama" not in kolom:
        print("Kolom 'nama' tidak ditemukan di tabel keuangan. Cek lagi nama tabel/kolomnya.")
        conn.close()
        return

    try:
        cur.execute("ALTER TABLE keuangan RENAME COLUMN nama TO nama_arsip")
        # kolom metode_bayar mungkin belum ada di database lama -- tambahkan kalau belum
        cur.execute("PRAGMA table_info(keuangan)")
        kolom_setelah = [row[1] for row in cur.fetchall()]
        if "metode_bayar" not in kolom_setelah:
            cur.execute("ALTER TABLE keuangan ADD COLUMN metode_bayar TEXT")
        conn.commit()
        print("\nBerhasil! Kolom 'nama' di tabel keuangan sudah di-rename jadi 'nama_arsip'.")
        print("Data lama tidak hilang -- cuma nama kolomnya yang berubah.")
    except sqlite3.OperationalError as e:
        print(f"\nGagal migrasi: {e}")
        print("Kemungkinan versi SQLite kamu belum mendukung RENAME COLUMN (butuh SQLite 3.25+).")
        print("Cek versi SQLite kamu dulu sebelum lanjut.")
    finally:
        conn.close()


if __name__ == "__main__":
    main()