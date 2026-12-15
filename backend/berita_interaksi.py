"""
Router Interaksi Berita: komentar + statistik pembaca.

Aturan akses:
- Lihat komentar        : siapa saja (publik, kenshi, admin).
- Tulis komentar        : siapa saja. Jika login (kenshi/admin), nama & peran diambil
                          dari akun. Pengunjung publik wajib mengisi nama.
- Hapus komentar        : hanya admin (untuk spam / komentar tidak jelas).
- Catat pembaca berita  : siapa saja (1 pembaca dihitung 1x per berita per hari).
- Statistik berita      : hanya admin (untuk grafik di Dashboard).

Cara pasang: taruh file ini sejajar dengan main.py, lalu di main.py tambahkan
    import berita_interaksi
    app.include_router(berita_interaksi.router)
Tabel baru (berita_dilihat, komentar_berita) dibuat otomatis oleh
Base.metadata.create_all, asalkan file ini sudah di-import SEBELUM create_all dijalankan.
"""

import hashlib
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Session

import models
import auth
from auth import get_db, require_role
from notifikasi_service import buat_notifikasi

router = APIRouter(tags=["Interaksi Berita"])

Base = models.Base


# ── Tabel ──
class BeritaDilihat(Base):
    __tablename__ = "berita_dilihat"
    id = Column(Integer, primary_key=True, index=True)
    berita_id = Column(Integer, ForeignKey("berita.id", ondelete="CASCADE"), index=True, nullable=False)
    visitor_key = Column(String(64), index=True, nullable=False)  # hash IP/akun, bukan data mentah
    dilihat_pada = Column(DateTime, default=datetime.now, index=True)


class KomentarBerita(Base):
    __tablename__ = "komentar_berita"
    id = Column(Integer, primary_key=True, index=True)
    berita_id = Column(Integer, ForeignKey("berita.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    nama = Column(String(60), nullable=False)
    peran = Column(String(10), nullable=False, default="publik")  # admin | kenshi | publik
    isi = Column(Text, nullable=False)
    dibuat_pada = Column(DateTime, default=datetime.now, index=True)


# ── Auth opsional (publik boleh tanpa token) ──
_bearer_opsional = HTTPBearer(auto_error=False)


def user_opsional(
    cred: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_opsional),
    db: Session = Depends(get_db),
):
    """Kembalikan user bila token Bearer valid, selain itu None (pengunjung publik)."""
    if not cred or not cred.credentials:
        return None
    try:
        payload = jwt.decode(cred.credentials, auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            return None
        return db.query(models.User).filter(models.User.id == user_id).first()
    except JWTError:
        return None


# ── Pembatas laju sederhana (di memori) ──
_riwayat = defaultdict(deque)


def _batasi(kunci: str, maks: int, detik: int):
    now = time.time()
    q = _riwayat[kunci]
    while q and now - q[0] > detik:
        q.popleft()
    if len(q) >= maks:
        raise HTTPException(429, "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.")
    q.append(now)


def _ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "?"


def _hash(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()[:40]


def _nama_user(db: Session, user) -> str:
    if getattr(user, "role", "") == "admin":
        return "Admin PERKEMI"
    aid = getattr(user, "anggota_id", None)
    if aid:
        a = db.query(models.Anggota).filter(models.Anggota.id == aid).first()
        n = getattr(a, "nama", None) or getattr(a, "nama_lengkap", None)
        if n:
            return n
    return getattr(user, "username", None) or "Kenshi"


# ── Schemas ──
class KomentarIn(BaseModel):
    isi: str
    nama: Optional[str] = None
    website: Optional[str] = None  # honeypot: harus kosong


def _out(k: KomentarBerita):
    return {
        "id": k.id,
        "berita_id": k.berita_id,
        "nama": k.nama,
        "peran": k.peran,
        "isi": k.isi,
        "dibuat_pada": k.dibuat_pada.isoformat() if k.dibuat_pada else None,
    }


def _berita_atau_404(db: Session, berita_id: int):
    b = db.query(models.Berita).filter(models.Berita.id == berita_id).first()
    if not b:
        raise HTTPException(404, "Berita tidak ditemukan")
    return b


# ── Komentar ──
@router.get("/berita/{berita_id}/komentar")
def daftar_komentar(berita_id: int, db: Session = Depends(get_db)):
    _berita_atau_404(db, berita_id)
    rows = (
        db.query(KomentarBerita)
        .filter(KomentarBerita.berita_id == berita_id)
        .order_by(KomentarBerita.dibuat_pada.desc(), KomentarBerita.id.desc())
        .all()
    )
    return [_out(k) for k in rows]


@router.post("/berita/{berita_id}/komentar", status_code=201)
def tambah_komentar(
    berita_id: int,
    data: KomentarIn,
    request: Request,
    db: Session = Depends(get_db),
    user=Depends(user_opsional),
):
    berita = _berita_atau_404(db, berita_id)

    if data.website:  # bot mengisi honeypot -> pura-pura berhasil
        return {"id": 0, "ok": True}

    isi = " ".join((data.isi or "").split())  # rapikan spasi/baris kosong
    if len(isi) < 2:
        raise HTTPException(400, "Komentar terlalu pendek")
    if len(isi) > 500:
        raise HTTPException(400, "Komentar maksimal 500 karakter")
    if isi.lower().count("http") > 1 or "www." in isi.lower() and isi.lower().count("www.") > 1:
        raise HTTPException(400, "Komentar berisi terlalu banyak tautan")

    kunci = f"u{user.id}" if user else f"ip{_ip(request)}"
    _batasi("menit:" + kunci, 3, 60)
    _batasi("jam:" + kunci, 20, 3600)

    if user:
        nama = _nama_user(db, user)
        peran = "admin" if getattr(user, "role", "") == "admin" else "kenshi"
        uid = user.id
    else:
        nama = " ".join((data.nama or "").split())
        if len(nama) < 2:
            raise HTTPException(400, "Nama wajib diisi (minimal 2 karakter)")
        nama, peran, uid = nama[:60], "publik", None

    # Cegah komentar identik berulang pada berita yang sama
    kembar = (
        db.query(KomentarBerita)
        .filter(
            KomentarBerita.berita_id == berita_id,
            KomentarBerita.nama == nama,
            KomentarBerita.isi == isi,
        )
        .first()
    )
    if kembar:
        raise HTTPException(400, "Komentar yang sama sudah pernah dikirim")

    k = KomentarBerita(berita_id=berita_id, user_id=uid, nama=nama, peran=peran, isi=isi)
    db.add(k)
    db.commit()
    db.refresh(k)

    # Beri tahu admin (kecuali admin sendiri yang berkomentar)
    if peran != "admin":
        try:
            buat_notifikasi(
                db,
                judul="Komentar baru pada berita",
                pesan=f"{nama} ({peran}) berkomentar di \"{(berita.judul or '')[:50]}\"",
                link="/berita",
                untuk_role="admin",
            )
            db.commit()
        except Exception:
            db.rollback()  # notifikasi gagal tidak boleh menggagalkan komentar
    return _out(k)


@router.delete("/komentar/{komentar_id}")
def hapus_komentar(
    komentar_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    k = db.query(KomentarBerita).filter(KomentarBerita.id == komentar_id).first()
    if not k:
        raise HTTPException(404, "Komentar tidak ditemukan")
    db.delete(k)
    db.commit()
    return {"ok": True}


# ── Pembaca ──
@router.post("/berita/{berita_id}/dilihat")
def catat_dilihat(
    berita_id: int,
    request: Request,
    db: Session = Depends(get_db),
    user=Depends(user_opsional),
):
    _berita_atau_404(db, berita_id)
    kunci = _hash(f"u{user.id}" if user else f"ip{_ip(request)}|{request.headers.get('user-agent', '')}")
    awal_hari = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    ada = (
        db.query(BeritaDilihat)
        .filter(
            BeritaDilihat.berita_id == berita_id,
            BeritaDilihat.visitor_key == kunci,
            BeritaDilihat.dilihat_pada >= awal_hari,
        )
        .first()
    )
    if not ada:
        db.add(BeritaDilihat(berita_id=berita_id, visitor_key=kunci))
        db.commit()
    return {"ok": True}


# ── Statistik untuk grafik Dashboard admin ──
@router.get("/statistik/berita")
def statistik_berita(
    bulan: int = 6,
    db: Session = Depends(get_db),
    user=Depends(require_role("admin")),
):
    bulan = max(1, min(bulan, 24))

    # Top 5 berita paling banyak dibaca
    dibaca = (
        db.query(BeritaDilihat.berita_id, func.count(BeritaDilihat.id).label("n"))
        .group_by(BeritaDilihat.berita_id)
        .subquery()
    )
    komen = (
        db.query(KomentarBerita.berita_id, func.count(KomentarBerita.id).label("n"))
        .group_by(KomentarBerita.berita_id)
        .subquery()
    )
    baris = (
        db.query(
            models.Berita.id,
            models.Berita.judul,
            func.coalesce(dibaca.c.n, 0),
            func.coalesce(komen.c.n, 0),
        )
        .outerjoin(dibaca, dibaca.c.berita_id == models.Berita.id)
        .outerjoin(komen, komen.c.berita_id == models.Berita.id)
        .order_by(func.coalesce(dibaca.c.n, 0).desc(), func.coalesce(komen.c.n, 0).desc())
        .limit(5)
        .all()
    )
    top = [
        {
            "id": i,
            "judul": j or "",
            "judul_singkat": (j or "")[:28] + ("…" if j and len(j) > 28 else ""),
            "pembaca": int(p),
            "komentar": int(c),
        }
        for i, j, p, c in baris
    ]

    # Pembaca & komentar per bulan (N bulan terakhir, bulan kosong tetap tampil)
    sekarang = datetime.now()
    daftar = []
    y, m = sekarang.year, sekarang.month
    for _ in range(bulan):
        daftar.append((y, m))
        m -= 1
        if m == 0:
            m, y = 12, y - 1
    daftar.reverse()
    mulai = datetime(daftar[0][0], daftar[0][1], 1)

    peta = {f"{y}-{m:02d}": {"pembaca": 0, "komentar": 0} for y, m in daftar}
    for (waktu,) in db.query(BeritaDilihat.dilihat_pada).filter(BeritaDilihat.dilihat_pada >= mulai):
        if waktu and waktu.strftime("%Y-%m") in peta:
            peta[waktu.strftime("%Y-%m")]["pembaca"] += 1
    for (waktu,) in db.query(KomentarBerita.dibuat_pada).filter(KomentarBerita.dibuat_pada >= mulai):
        if waktu and waktu.strftime("%Y-%m") in peta:
            peta[waktu.strftime("%Y-%m")]["komentar"] += 1

    nama_bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
    per_bulan = [
        {"bulan": f"{nama_bulan[int(k[5:]) - 1]} {k[2:4]}", **v} for k, v in peta.items()
    ]

    return {
        "top_berita": top,
        "per_bulan": per_bulan,
        "total_pembaca": db.query(func.count(BeritaDilihat.id)).scalar() or 0,
        "total_komentar": db.query(func.count(KomentarBerita.id)).scalar() or 0,
    }