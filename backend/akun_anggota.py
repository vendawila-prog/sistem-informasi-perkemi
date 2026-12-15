"""
Router akun anggota: buat akun & reset password.

Aturan:
- Username  : nama depan (huruf kecil) + 4 digit terakhir No. HP, contoh: devita9175
              (kalau sudah dipakai orang lain, ditambah angka 2, 3, ...)
- Password  : 8 karakter acak yang mudah dibaca, HANYA dikirim ke admin satu kali
- Hash      : dilakukan SATU kali di sini (hash_password dari auth.py),
              sama dengan yang dipakai verify_password saat login.
- Data yang ditampilkan ke admin = data yang benar-benar tersimpan di database.

PENTING: hapus endpoint lama "/anggota/{id}/buat-akun" dan
"/anggota/{id}/reset-password" dari router anggota kamu. Kalau tidak dihapus,
FastAPI tetap memakai yang lama karena terdaftar lebih dulu.
"""

import re
import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
from auth import get_db, hash_password, require_role  # sesuaikan kalau nama file auth kamu berbeda

router = APIRouter(tags=["Akun Anggota"])

# Tanpa karakter yang mirip (0/o, 1/l/i) supaya mudah dibaca dan diketik
ALFABET = "abcdefghjkmnpqrstuvwxyz23456789"


def buat_password(panjang: int = 8) -> str:
    return "".join(secrets.choice(ALFABET) for _ in range(panjang))


def buat_username(db: Session, nama: str, hp: str, abaikan_user_id: int | None = None) -> str:
    kata = (nama or "").split()
    depan = re.sub(r"[^a-z]", "", (kata[0] if kata else "kenshi").lower()) or "kenshi"
    akhir = re.sub(r"\D", "", hp or "")[-4:]
    dasar = f"{depan}{akhir}"

    username, urutan = dasar, 1
    while True:
        q = db.query(models.User).filter(models.User.username == username)
        if abaikan_user_id is not None:
            q = q.filter(models.User.id != abaikan_user_id)
        if q.first() is None:
            return username
        urutan += 1
        username = f"{dasar}{urutan}"


@router.post("/anggota/{anggota_id}/buat-akun")
def buat_akun(
    anggota_id: int,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_role("admin")),
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if anggota is None:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")

    sudah_ada = db.query(models.User).filter(models.User.anggota_id == anggota_id).first()
    if sudah_ada:
        raise HTTPException(status_code=400, detail="Anggota ini sudah punya akun")

    username = buat_username(db, anggota.nama, anggota.hp)
    password = buat_password()

    user = models.User(
        username=username,
        password_hash=hash_password(password),
        role="kenshi",
        anggota_id=anggota.id,
    )
    db.add(user)
    db.commit()

    return {"username": username, "password": password}


@router.post("/anggota/{anggota_id}/reset-password")
def reset_password(
    anggota_id: int,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_role("admin")),
):
    user = db.query(models.User).filter(models.User.anggota_id == anggota_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="Akun anggota tidak ditemukan")

    anggota = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if anggota is None:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")

    # username acak lama diganti dengan format tetap, password dibuat baru
    user.username = buat_username(db, anggota.nama, anggota.hp, abaikan_user_id=user.id)
    password = buat_password()
    user.password_hash = hash_password(password)
    db.commit()

    return {"username": user.username, "password": password}