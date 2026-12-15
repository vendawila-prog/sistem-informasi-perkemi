"""
Jalankan sekali: python tambah_kolom_anggota_id.py
(dari folder yang sama dengan database.py & models.py kamu)

Script ini menambahkan kolom 'anggota_id' ke tabel 'keuangan' yang SUDAH ADA,
tanpa menghapus atau mengubah data yang sudah tersimpan.
Aman dijalankan berkali-kali -> kalau kolomnya sudah ada, script cuma
kasih tahu dan tidak melakukan apa-apa lagi.
"""

from sqlalchemy import text
from database import engine  # kalau nama variabelnya beda di database.py kamu, sesuaikan di sini


def main():
    with engine.connect() as conn:
        hasil = conn.execute(text("PRAGMA table_info(keuangan)"))
        kolom_sekarang = [baris[1] for baris in hasil]  # index 1 = nama kolom

        if "anggota_id" in kolom_sekarang:
            print("Kolom 'anggota_id' sudah ada di tabel 'keuangan'. Tidak perlu ditambah lagi.")
            return

        conn.execute(text("ALTER TABLE keuangan ADD COLUMN anggota_id INTEGER"))
        conn.commit()
        print("Berhasil: kolom 'anggota_id' ditambahkan ke tabel 'keuangan'.")
        print("Data lama tidak berubah — baris yang sudah ada otomatis anggota_id = NULL.")


if __name__ == "__main__":
    main()