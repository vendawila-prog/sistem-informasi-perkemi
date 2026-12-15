"""
Ganti password akun admin yang SUDAH ada di database (mis. admin123 -> password baru).

Dipakai karena seed_admin hanya membuat admin bila belum ada, jadi mengubah
ADMIN_PASSWORD saja tidak mengubah akun yang sudah terlanjur dibuat.

Cara pakai (di folder backend, venv aktif):
    python ganti_password_admin.py            # ganti password user admin pertama
    python ganti_password_admin.py namauser   # ganti password user tertentu
"""
import sys
from getpass import getpass

import models
from auth import hash_password
from database import SessionLocal


def main():
    username = sys.argv[1] if len(sys.argv) > 1 else None
    db = SessionLocal()
    try:
        q = db.query(models.User)
        if username:
            user = q.filter(models.User.username == username).first()
        else:
            user = q.filter(models.User.role == "admin").order_by(models.User.id).first()
        if not user:
            print("User tidak ditemukan.")
            return

        print(f"Mengganti password untuk: {user.username} (role: {user.role})")
        baru = getpass("Password baru (min. 8 karakter): ")
        if len(baru) < 8:
            print("Dibatalkan: password minimal 8 karakter.")
            return
        if baru != getpass("Ulangi password baru: "):
            print("Dibatalkan: kedua password tidak sama.")
            return

        user.password_hash = hash_password(baru)
        db.commit()
        print("Selesai. Password berhasil diganti.")
    finally:
        db.close()


if __name__ == "__main__":
    main()