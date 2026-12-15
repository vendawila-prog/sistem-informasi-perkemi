"""
Router Prestasi (Profil Atlet & Portofolio Prestasi).

Aturan akses:
- Admin  : boleh lihat semua, tambah/edit/hapus prestasi siapa saja, dan
           memverifikasi prestasi yang diinput kenshi.
- Kenshi : boleh lihat & tambah prestasi miliknya sendiri saja. Prestasi yang
           ditambah kenshi otomatis berstatus "Menunggu Verifikasi" dan baru
           bisa diedit/dihapus sendiri selama belum diverifikasi admin.

Notifikasi:
- Kenshi menambah prestasi  -> notifikasi ke semua admin (link ke profil atlet).
- Admin verifikasi / tolak  -> notifikasi ke kenshi pemilik prestasi.

Cara pasang: taruh file ini sejajar dengan main.py, lalu di main.py tambahkan
    import prestasi
    app.include_router(prestasi.router)
"""

import os
import shutil
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session
from pydantic import BaseModel

import models
from auth import get_db, get_current_user, require_role
from notifikasi_service import buat_notifikasi

router = APIRouter(tags=["Prestasi"])

STATUS_VALID = {"Terverifikasi", "Menunggu Verifikasi", "Ditolak"}

# Folder foto prestasi (sudah ikut ter-serve lewat app.mount("/uploads") di main.py)
UPLOAD_DIR_PRESTASI = "uploads/prestasi"
os.makedirs(UPLOAD_DIR_PRESTASI, exist_ok=True)
FOTO_EXT_VALID = ("jpg", "jpeg", "png", "webp")

# Folder foto profil atlet
UPLOAD_DIR_ATLET = "uploads/atlet"
os.makedirs(UPLOAD_DIR_ATLET, exist_ok=True)


def _hapus_file_foto(path_url: Optional[str]) -> None:
    """Hapus file foto lama dari disk (aman: hanya file di dalam uploads/prestasi atau uploads/atlet)."""
    if not path_url:
        return
    lokal = path_url.lstrip("/")
    if lokal.startswith(("uploads/prestasi/", "uploads/atlet/")) and os.path.isfile(lokal):
        try:
            os.remove(lokal)
        except OSError:
            pass


# ── Schemas ──
class PrestasiCreate(BaseModel):
    anggota_id: Optional[int] = None  # wajib diisi kalau yang request admin
    nama_kejuaraan: str
    tanggal: str
    tingkat: str
    kategori: Optional[str] = None
    hasil: str
    catatan: Optional[str] = None


class PrestasiUpdate(BaseModel):
    nama_kejuaraan: Optional[str] = None
    tanggal: Optional[str] = None
    tingkat: Optional[str] = None
    kategori: Optional[str] = None
    hasil: Optional[str] = None
    catatan: Optional[str] = None


class PrestasiVerifikasi(BaseModel):
    status: str  # "Terverifikasi" atau "Ditolak"


class ProfilAtletUpdate(BaseModel):
    profil_singkat: Optional[str] = None  # catatan singkat tentang atlet (tampil di Beranda)


MAKS_PROFIL = 500  # batas karakter catatan profil


def _atlet_ke_dict(a: models.Anggota) -> dict:
    return {"anggota_id": a.id, "foto": a.foto, "profil_singkat": a.profil_singkat}


def _ke_dict(p: models.Prestasi, nama_anggota: str | None = None) -> dict:
    return {
        "id": p.id,
        "anggota_id": p.anggota_id,
        "anggota_nama": nama_anggota,
        "nama_kejuaraan": p.nama_kejuaraan,
        "tanggal": p.tanggal,
        "tingkat": p.tingkat,
        "kategori": p.kategori,
        "hasil": p.hasil,
        "catatan": p.catatan,
        "status": p.status,
        "dibuat_oleh": p.dibuat_oleh,
        "foto": p.foto,
    }


# ── GET /prestasi (admin) — semua, atau difilter satu anggota ──
@router.get("/prestasi")
def list_prestasi(
    anggota_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    q = db.query(models.Prestasi)
    if anggota_id is not None:
        q = q.filter(models.Prestasi.anggota_id == anggota_id)
    data = q.order_by(models.Prestasi.tanggal.desc()).all()

    hasil = []
    for p in data:
        nama = p.anggota.nama if p.anggota else None
        hasil.append(_ke_dict(p, nama))
    return hasil


# ── GET /prestasi/saya (kenshi) ──
@router.get("/prestasi/saya")
def prestasi_saya(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("kenshi")),
):
    if not current_user.anggota_id:
        raise HTTPException(400, "Akun ini belum terhubung dengan data anggota")

    data = (
        db.query(models.Prestasi)
        .filter(models.Prestasi.anggota_id == current_user.anggota_id)
        .order_by(models.Prestasi.tanggal.desc())
        .all()
    )
    return [_ke_dict(p) for p in data]


# ── POST /prestasi (admin & kenshi) ──
@router.post("/prestasi")
def tambah_prestasi(
    payload: PrestasiCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin", "kenshi")),
):
    if current_user.role == "admin":
        if not payload.anggota_id:
            raise HTTPException(400, "anggota_id wajib diisi")
        anggota = db.query(models.Anggota).filter(models.Anggota.id == payload.anggota_id).first()
        if anggota is None:
            raise HTTPException(404, "Anggota tidak ditemukan")
        anggota_id = payload.anggota_id
        status = "Terverifikasi"
        dibuat_oleh = "admin"
    else:  # kenshi
        if not current_user.anggota_id:
            raise HTTPException(400, "Akun ini belum terhubung dengan data anggota")
        anggota_id = current_user.anggota_id
        status = "Menunggu Verifikasi"
        dibuat_oleh = "kenshi"

    prestasi = models.Prestasi(
        anggota_id=anggota_id,
        nama_kejuaraan=payload.nama_kejuaraan,
        tanggal=payload.tanggal,
        tingkat=payload.tingkat,
        kategori=payload.kategori,
        hasil=payload.hasil,
        catatan=payload.catatan,
        status=status,
        dibuat_oleh=dibuat_oleh,
    )
    db.add(prestasi)
    db.commit()
    db.refresh(prestasi)

    # kenshi mengajukan prestasi -> beri tahu admin lewat lonceng notifikasi
    if dibuat_oleh == "kenshi":
        nama_atlet = prestasi.anggota.nama if prestasi.anggota else "Seorang kenshi"
        buat_notifikasi(
            db,
            judul="Prestasi baru menunggu verifikasi",
            pesan=f"{nama_atlet} mengajukan prestasi: {prestasi.nama_kejuaraan} ({prestasi.hasil}).",
            link=f"/profil-atlet/{prestasi.anggota_id}",
            untuk_role="admin",
        )
        db.commit()

    return _ke_dict(prestasi, prestasi.anggota.nama if prestasi.anggota else None)


# ── PUT /prestasi/{id} (admin: bebas; kenshi: punya sendiri & masih Menunggu Verifikasi) ──
@router.put("/prestasi/{prestasi_id}")
def edit_prestasi(
    prestasi_id: int,
    payload: PrestasiUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin", "kenshi")),
):
    prestasi = db.query(models.Prestasi).filter(models.Prestasi.id == prestasi_id).first()
    if prestasi is None:
        raise HTTPException(404, "Data prestasi tidak ditemukan")

    if current_user.role == "kenshi":
        if prestasi.anggota_id != current_user.anggota_id:
            raise HTTPException(403, "Ini bukan prestasi milikmu")
        if prestasi.status != "Menunggu Verifikasi":
            raise HTTPException(403, "Prestasi yang sudah diverifikasi tidak bisa diubah sendiri, hubungi admin")

    for key, value in payload.dict(exclude_unset=True).items():
        setattr(prestasi, key, value)

    db.commit()
    db.refresh(prestasi)
    return _ke_dict(prestasi, prestasi.anggota.nama if prestasi.anggota else None)


# ── DELETE /prestasi/{id} ──
@router.delete("/prestasi/{prestasi_id}")
def hapus_prestasi(
    prestasi_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin", "kenshi")),
):
    prestasi = db.query(models.Prestasi).filter(models.Prestasi.id == prestasi_id).first()
    if prestasi is None:
        raise HTTPException(404, "Data prestasi tidak ditemukan")

    if current_user.role == "kenshi":
        if prestasi.anggota_id != current_user.anggota_id:
            raise HTTPException(403, "Ini bukan prestasi milikmu")
        if prestasi.status != "Menunggu Verifikasi":
            raise HTTPException(403, "Prestasi yang sudah diverifikasi tidak bisa dihapus sendiri, hubungi admin")

    _hapus_file_foto(prestasi.foto)
    db.delete(prestasi)
    db.commit()
    return {"ok": True}


def _ambil_prestasi_boleh_diubah(prestasi_id: int, db: Session, current_user: models.User) -> models.Prestasi:
    """Admin: bebas. Kenshi: hanya prestasi sendiri yang masih Menunggu Verifikasi."""
    prestasi = db.query(models.Prestasi).filter(models.Prestasi.id == prestasi_id).first()
    if prestasi is None:
        raise HTTPException(404, "Data prestasi tidak ditemukan")
    if current_user.role == "kenshi":
        if prestasi.anggota_id != current_user.anggota_id:
            raise HTTPException(403, "Ini bukan prestasi milikmu")
        if prestasi.status != "Menunggu Verifikasi":
            raise HTTPException(403, "Prestasi yang sudah diverifikasi tidak bisa diubah sendiri, hubungi admin")
    return prestasi


# ── POST /prestasi/{id}/foto (admin & kenshi) — unggah / ganti foto kejuaraan ──
@router.post("/prestasi/{prestasi_id}/foto")
def upload_foto_prestasi(
    prestasi_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin", "kenshi")),
):
    prestasi = _ambil_prestasi_boleh_diubah(prestasi_id, db, current_user)

    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in FOTO_EXT_VALID:
        raise HTTPException(400, "Foto harus berformat JPG, PNG, atau WEBP")

    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_PRESTASI, filename)
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    _hapus_file_foto(prestasi.foto)  # buang foto lama kalau ada
    prestasi.foto = f"/uploads/prestasi/{filename}"
    db.commit()
    db.refresh(prestasi)
    return _ke_dict(prestasi, prestasi.anggota.nama if prestasi.anggota else None)


# ── DELETE /prestasi/{id}/foto (admin & kenshi) — hapus foto saja ──
@router.delete("/prestasi/{prestasi_id}/foto")
def hapus_foto_prestasi(
    prestasi_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin", "kenshi")),
):
    prestasi = _ambil_prestasi_boleh_diubah(prestasi_id, db, current_user)
    _hapus_file_foto(prestasi.foto)
    prestasi.foto = None
    db.commit()
    db.refresh(prestasi)
    return _ke_dict(prestasi, prestasi.anggota.nama if prestasi.anggota else None)


# =========================================================
# PROFIL PUBLIK ATLET (foto + catatan singkat) — khusus admin
# Tampil di kartu atlet pada Beranda.
# =========================================================

def _ambil_anggota(anggota_id: int, db: Session) -> models.Anggota:
    a = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if a is None:
        raise HTTPException(404, "Anggota tidak ditemukan")
    return a


@router.get("/atlet/{anggota_id}/profil")
def get_profil_atlet(
    anggota_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    return _atlet_ke_dict(_ambil_anggota(anggota_id, db))


@router.put("/atlet/{anggota_id}/profil")
def update_profil_atlet(
    anggota_id: int,
    payload: ProfilAtletUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    a = _ambil_anggota(anggota_id, db)
    teks = (payload.profil_singkat or "").strip()
    if len(teks) > MAKS_PROFIL:
        raise HTTPException(400, f"Catatan profil maksimal {MAKS_PROFIL} karakter")
    a.profil_singkat = teks or None
    db.commit()
    db.refresh(a)
    return _atlet_ke_dict(a)


@router.post("/atlet/{anggota_id}/foto")
def upload_foto_atlet(
    anggota_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    a = _ambil_anggota(anggota_id, db)

    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in FOTO_EXT_VALID:
        raise HTTPException(400, "Foto harus berformat JPG, PNG, atau WEBP")

    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_ATLET, filename)
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    _hapus_file_foto(a.foto)  # buang foto lama kalau ada
    a.foto = f"/uploads/atlet/{filename}"
    db.commit()
    db.refresh(a)
    return _atlet_ke_dict(a)


@router.delete("/atlet/{anggota_id}/foto")
def hapus_foto_atlet(
    anggota_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    a = _ambil_anggota(anggota_id, db)
    _hapus_file_foto(a.foto)
    a.foto = None
    db.commit()
    db.refresh(a)
    return _atlet_ke_dict(a)


# ── PUT /prestasi/{id}/verifikasi (admin saja) ──
@router.put("/prestasi/{prestasi_id}/verifikasi")
def verifikasi_prestasi(
    prestasi_id: int,
    payload: PrestasiVerifikasi,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_role("admin")),
):
    if payload.status not in STATUS_VALID:
        raise HTTPException(400, "Status tidak valid")

    prestasi = db.query(models.Prestasi).filter(models.Prestasi.id == prestasi_id).first()
    if prestasi is None:
        raise HTTPException(404, "Data prestasi tidak ditemukan")

    status_lama = prestasi.status
    prestasi.status = payload.status
    db.commit()
    db.refresh(prestasi)

    # beri tahu kenshi pemilik prestasi (hanya kalau statusnya benar-benar berubah)
    if (
        prestasi.dibuat_oleh == "kenshi"
        and status_lama != payload.status
        and payload.status in ("Terverifikasi", "Ditolak")
    ):
        pemilik = db.query(models.User).filter(models.User.anggota_id == prestasi.anggota_id).first()
        if pemilik:
            disetujui = payload.status == "Terverifikasi"
            buat_notifikasi(
                db,
                judul="Prestasi diverifikasi" if disetujui else "Prestasi ditolak",
                pesan=(
                    f"Prestasi {prestasi.nama_kejuaraan} kamu sudah diverifikasi admin."
                    if disetujui
                    else f"Prestasi {prestasi.nama_kejuaraan} kamu ditolak admin. Hubungi admin untuk keterangan."
                ),
                link="/dashboard-kenshi?tab=prestasi",
                user_id=pemilik.id,
            )
            db.commit()

    return _ke_dict(prestasi, prestasi.anggota.nama if prestasi.anggota else None)