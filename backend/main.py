from fastapi import File, UploadFile
from fastapi.staticfiles import StaticFiles
from fastapi.responses import StreamingResponse
from io import BytesIO
from datetime import datetime
import os, shutil, uuid, random, string
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from keuangan_export import router as keuangan_export_router
from keuangan_pdf import router as keuangan_pdf_router

import akun_anggota
import models
import schemas
import auth
from database import engine, SessionLocal, Base
from iuran_service import get_or_create_tagihan_bulan_ini
from notifikasi_service import buat_notifikasi
import prestasi
import berita_interaksi


Base.metadata.create_all(bind=engine)


app = FastAPI(title="Perkemi API")
app.include_router(akun_anggota.router)
app.include_router(prestasi.router)
app.include_router(keuangan_export_router) 
app.include_router(keuangan_pdf_router)
app.include_router(berita_interaksi.router)
UPLOAD_DIR = "uploads/turnamen"
os.makedirs(UPLOAD_DIR, exist_ok=True)

UPLOAD_DIR_FOTO = "uploads/pendaftaran"
os.makedirs(UPLOAD_DIR_FOTO, exist_ok=True)

UPLOAD_DIR_BERITA = "uploads/berita"
os.makedirs(UPLOAD_DIR_BERITA, exist_ok=True)

UPLOAD_DIR_BUKTI = "uploads/bukti_iuran"
os.makedirs(UPLOAD_DIR_BUKTI, exist_ok=True)

UPLOAD_DIR_PRESTASI = "uploads/prestasi"
os.makedirs(UPLOAD_DIR_PRESTASI, exist_ok=True)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
# Izinkan frontend React (localhost:5173) mengakses backend ini
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_origin_regex=r"http://(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):5173",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Fungsi bantu untuk membuka & menutup koneksi database tiap request
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.on_event("startup")
def on_startup():
    # Bikin akun admin default kalau belum ada sama sekali (lihat auth.py untuk username/password default)
    db = SessionLocal()
    try:
        auth.seed_admin(db)
    finally:
        db.close()


@app.get("/")
def root():
    return {"message": "Perkemi API is running"}


# =========================================================
# AUTH — login, cek user yang sedang login
# =========================================================

@app.post("/auth/login", response_model=schemas.TokenResponse)
def login(data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == data.username).first()
    if not user or not auth.verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Username atau password salah")

    token = auth.create_access_token({"user_id": user.id, "role": user.role})

    nama = None
    status_pendaftaran = None
    if user.role == "kenshi" and user.anggota_id:
        anggota = db.query(models.Anggota).filter(models.Anggota.id == user.anggota_id).first()
        nama = anggota.nama if anggota else None
    elif user.role == "calon" and user.pendaftaran_id:
        pendaftar = db.query(models.Pendaftaran).filter(models.Pendaftaran.id == user.pendaftaran_id).first()
        if pendaftar:
            nama = pendaftar.nama
            status_pendaftaran = pendaftar.status
    elif user.role == "admin":
        nama = user.username

    return schemas.TokenResponse(
        access_token=token,
        role=user.role,
        nama=nama,
        status_pendaftaran=status_pendaftaran,
    )


@app.get("/auth/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# =========================================================
# ANGGOTA (khusus admin: CRUD penuh)
# =========================================================

@app.get("/anggota", response_model=list[schemas.AnggotaResponse])
def get_anggota(db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))):
    anggota_list = db.query(models.Anggota).all()

    # Kumpulkan username per anggota_id (kalau anggota itu sudah punya akun)
    username_per_anggota = {
        row.anggota_id: row.username
        for row in db.query(models.User.anggota_id, models.User.username)
        .filter(models.User.anggota_id.isnot(None))
        .all()
    }

    for a in anggota_list:
        a.punya_akun = a.id in username_per_anggota
        a.username = username_per_anggota.get(a.id)

    return anggota_list


@app.get("/anggota/export")
def export_anggota_excel(db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))):
    anggota_list = db.query(models.Anggota).all()

    data = []
    for a in anggota_list:
        data.append({
            "Nama": a.nama,
            "Sabuk": a.sabuk,
            "No. HP": a.hp,
            "Alamat": a.alamat,
            "Tanggal Gabung": a.gabung,
            "Usia": a.usia,
        })

    from openpyxl import Workbook
    from openpyxl.styles import Font

    wb = Workbook()
    ws = wb.active
    ws.title = "Anggota"

    headers = list(data[0].keys()) if data else []
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)
    for row in data:
        ws.append([row.get(h) for h in headers])

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    filename = f"Data_Anggota_{datetime.now().strftime('%Y-%m-%d')}.xlsx"

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@app.get("/anggota/{anggota_id}", response_model=schemas.AnggotaResponse)
def get_anggota_by_id(
    anggota_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")
    return anggota


@app.post("/anggota", response_model=schemas.AnggotaResponse)
def create_anggota(
    anggota: schemas.AnggotaCreate, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    new_anggota = models.Anggota(**anggota.dict())
    db.add(new_anggota)
    db.commit()
    db.refresh(new_anggota)
    return new_anggota


@app.put("/anggota/{anggota_id}", response_model=schemas.AnggotaResponse)
def update_anggota(
    anggota_id: int,
    data: schemas.AnggotaCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")
    for key, value in data.dict().items():
        setattr(anggota, key, value)
    db.commit()
    db.refresh(anggota)
    return anggota


@app.delete("/anggota/{anggota_id}")
def delete_anggota(
    anggota_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")
 
    # tagihan yang belum menghasilkan uang (Belum Bayar / Ditolak) ikut dihapus
    db.query(models.Keuangan).filter(
        models.Keuangan.anggota_id == anggota_id,
        models.Keuangan.status.in_(["Belum Bayar", "Ditolak"]),
    ).delete(synchronize_session=False)
 
    # pembukuan (Lunas, dan Menunggu Verifikasi yang mungkin sudah ada uangnya)
    # tetap disimpan sebagai riwayat -- nama anggota disalin ke nama_arsip
    # dulu (snapshot), BARU anggota_id dikosongkan, supaya laporan keuangan
    # tidak kehilangan jejak siapa pembayarnya.
    baris_keuangan_lama = db.query(models.Keuangan).filter(
        models.Keuangan.anggota_id == anggota_id
    ).all()
    for k in baris_keuangan_lama:
        k.nama_arsip = anggota.nama
        k.anggota_id = None
 
    # akun login anggota ini ikut dihapus
    db.query(models.User).filter(models.User.anggota_id == anggota_id).delete(
        synchronize_session=False
    )
    db.delete(anggota)
    db.commit()
    return {"message": "Anggota berhasil dihapus"}


# Kenshi: lihat profil sendiri saja
@app.get("/anggota/saya/profil", response_model=schemas.AnggotaResponse)
def get_profil_saya(
    db: Session = Depends(get_db), current_user: models.User = Depends(auth.require_role("kenshi"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == current_user.anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Profil anggota tidak ditemukan")
    return anggota


# admin generate akun login untuk anggota lama yang datanya diinput manual
def generate_username_anggota(anggota: models.Anggota) -> str:
    """Username diambil dari No. HP (unik & gampang diingat anggota)."""
    if anggota.hp and anggota.hp.strip():
        return anggota.hp.strip()
    slug = anggota.nama.lower().replace(" ", "")[:10]
    return f"{slug}{anggota.id}"


def generate_password_anggota() -> str:
    """Password default acak 6 digit angka, gampang ditulis di kertas."""
    return "".join(random.choices(string.digits, k=6))


@app.post("/anggota/{anggota_id}/buat-akun")
def buat_akun_anggota(
    anggota_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")

    existing_user = db.query(models.User).filter(models.User.anggota_id == anggota_id).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Anggota ini sudah punya akun")

    username = generate_username_anggota(anggota)

    if db.query(models.User).filter(models.User.username == username).first():
        raise HTTPException(
            status_code=400,
            detail=f"Username '{username}' sudah dipakai. Cek No. HP anggota ini, kemungkinan duplikat.",
        )

    plain_password = generate_password_anggota()

    new_user = models.User(
        username=username,
        password_hash=auth.hash_password(plain_password),
        role="kenshi",
        anggota_id=anggota.id,
    )
    db.add(new_user)
    db.commit()

    # Password asli HANYA dikembalikan di sini, satu kali saja.
    return {"username": username, "password": plain_password}


# admin reset password anggota yang lupa password lamanya.
# Password lama tidak pernah bisa dilihat lagi (karena disimpan dalam bentuk hash),
# jadi solusinya generate password baru untuk menggantikan yang lama.
@app.post("/anggota/{anggota_id}/reset-password")
def reset_password_anggota(
    anggota_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    user = db.query(models.User).filter(models.User.anggota_id == anggota_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Anggota ini belum punya akun")

    plain_password = generate_password_anggota()
    user.password_hash = auth.hash_password(plain_password)
    db.commit()

    # Password baru HANYA dikembalikan di sini, satu kali saja.
    return {"username": user.username, "password": plain_password}


# =========================================================
# JADWAL (admin: CRUD, kenshi: lihat saja)
# =========================================================

@app.get("/jadwal", response_model=list[schemas.JadwalResponse])
def get_jadwal(db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))):
    return db.query(models.Jadwal).all()


@app.get("/jadwal/{jadwal_id}", response_model=schemas.JadwalResponse)
def get_jadwal_by_id(
    jadwal_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))
):
    jadwal = db.query(models.Jadwal).filter(models.Jadwal.id == jadwal_id).first()
    if not jadwal:
        raise HTTPException(status_code=404, detail="Jadwal tidak ditemukan")
    return jadwal


@app.post("/jadwal", response_model=schemas.JadwalResponse)
def create_jadwal(
    jadwal: schemas.JadwalCreate, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    new_jadwal = models.Jadwal(**jadwal.dict())
    db.add(new_jadwal)
    db.commit()
    db.refresh(new_jadwal)
    buat_notifikasi(
        db,
        judul="Jadwal latihan baru",
        pesan=f"{new_jadwal.hari}, {new_jadwal.waktu_mulai}-{new_jadwal.waktu_selesai} di {new_jadwal.tempat}.",
        link="/dashboard-kenshi?tab=jadwal",
        untuk_role="kenshi",
    )
    db.commit()
    return new_jadwal


@app.put("/jadwal/{jadwal_id}", response_model=schemas.JadwalResponse)
def update_jadwal(
    jadwal_id: int,
    data: schemas.JadwalCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    jadwal = db.query(models.Jadwal).filter(models.Jadwal.id == jadwal_id).first()
    if not jadwal:
        raise HTTPException(status_code=404, detail="Jadwal tidak ditemukan")
    for key, value in data.dict().items():
        setattr(jadwal, key, value)
    db.commit()
    db.refresh(jadwal)
    buat_notifikasi(
        db,
        judul="Jadwal latihan diperbarui",
        pesan=f"{jadwal.hari}, {jadwal.waktu_mulai}-{jadwal.waktu_selesai} di {jadwal.tempat}.",
        link="/dashboard-kenshi?tab=jadwal",
        untuk_role="kenshi",
    )
    db.commit()
    return jadwal


@app.delete("/jadwal/{jadwal_id}")
def delete_jadwal(
    jadwal_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    jadwal = db.query(models.Jadwal).filter(models.Jadwal.id == jadwal_id).first()
    if not jadwal:
        raise HTTPException(status_code=404, detail="Jadwal tidak ditemukan")
    db.delete(jadwal)
    db.commit()
    return {"message": "Jadwal berhasil dihapus"}


# =========================================================
# TURNAMEN (admin: CRUD, kenshi: lihat saja)
# =========================================================

@app.get("/turnamen", response_model=list[schemas.TurnamenResponse])
def get_turnamen(db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))):
    return db.query(models.Turnamen).all()


@app.get("/turnamen/{turnamen_id}", response_model=schemas.TurnamenResponse)
def get_turnamen_by_id(
    turnamen_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))
):
    turnamen = db.query(models.Turnamen).filter(models.Turnamen.id == turnamen_id).first()
    if not turnamen:
        raise HTTPException(status_code=404, detail="Turnamen tidak ditemukan")
    return turnamen


@app.post("/turnamen", response_model=schemas.TurnamenResponse)
def create_turnamen(
    turnamen: schemas.TurnamenCreate, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    new_turnamen = models.Turnamen(**turnamen.dict())
    db.add(new_turnamen)
    db.commit()
    db.refresh(new_turnamen)
    buat_notifikasi(
        db,
        judul="Info pertandingan baru",
        pesan=f"{new_turnamen.nama}, {new_turnamen.tanggal} di {new_turnamen.lokasi}.",
        link="/dashboard-kenshi?tab=turnamen",
        untuk_role="kenshi",
    )
    db.commit()
    return new_turnamen


@app.put("/turnamen/{turnamen_id}", response_model=schemas.TurnamenResponse)
def update_turnamen(
    turnamen_id: int,
    data: schemas.TurnamenCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    turnamen = db.query(models.Turnamen).filter(models.Turnamen.id == turnamen_id).first()
    if not turnamen:
        raise HTTPException(status_code=404, detail="Turnamen tidak ditemukan")
    for key, value in data.dict().items():
        setattr(turnamen, key, value)
    db.commit()
    db.refresh(turnamen)
    return turnamen


@app.delete("/turnamen/{turnamen_id}")
def delete_turnamen(
    turnamen_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    turnamen = db.query(models.Turnamen).filter(models.Turnamen.id == turnamen_id).first()
    if not turnamen:
        raise HTTPException(status_code=404, detail="Turnamen tidak ditemukan")
    db.delete(turnamen)
    db.commit()
    return {"message": "Turnamen berhasil dihapus"}


@app.post("/turnamen/{turnamen_id}/brosur", response_model=schemas.TurnamenResponse)
def upload_brosur(
    turnamen_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    turnamen = db.query(models.Turnamen).filter(models.Turnamen.id == turnamen_id).first()
    if not turnamen:
        raise HTTPException(status_code=404, detail="Turnamen tidak ditemukan")

    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    turnamen.brosur = f"/uploads/turnamen/{filename}"
    db.commit()
    db.refresh(turnamen)
    return turnamen


# =========================================================
# KEUANGAN / IURAN (admin: CRUD penuh, kenshi: lihat & bayar iuran sendiri)
# =========================================================

@app.get("/keuangan", response_model=list[schemas.KeuanganResponse])
def get_keuangan(db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))):
    return db.query(models.Keuangan).all()


@app.get("/keuangan/saya", response_model=list[schemas.KeuanganResponse])
def get_keuangan_saya(
    db: Session = Depends(get_db), current_user: models.User = Depends(auth.require_role("kenshi"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == current_user.anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Profil anggota tidak ditemukan")

    # otomatis bikin tagihan iuran bulan berjalan kalau belum ada (+ notifikasi ke kenshi)
    get_or_create_tagihan_bulan_ini(db, anggota)

    # dicocokkan lewat anggota_id (bukan nama lagi, lebih aman)
    return db.query(models.Keuangan).filter(models.Keuangan.anggota_id == anggota.id).all()


@app.get("/keuangan/{keuangan_id}", response_model=schemas.KeuanganResponse)
def get_keuangan_by_id(
    keuangan_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    return keuangan


@app.post("/keuangan", response_model=schemas.KeuanganResponse)
def create_keuangan(
    keuangan: schemas.KeuanganCreate, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == keuangan.anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")
 
    new_keuangan = models.Keuangan(**keuangan.dict())
    db.add(new_keuangan)
    db.commit()
    db.refresh(new_keuangan)
    return new_keuangan


@app.put("/keuangan/{keuangan_id}", response_model=schemas.KeuanganResponse)
def update_keuangan(
    keuangan_id: int,
    data: schemas.KeuanganCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
 
    anggota = db.query(models.Anggota).filter(models.Anggota.id == data.anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")
 
    for key, value in data.dict().items():
        setattr(keuangan, key, value)
    db.commit()
    db.refresh(keuangan)
    return keuangan


@app.delete("/keuangan/{keuangan_id}")
def delete_keuangan(
    keuangan_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    db.delete(keuangan)
    db.commit()
    return {"message": "Transaksi berhasil dihapus"}


# kenshi upload bukti transfer untuk satu tagihan
# ---- alasan penolakan bukti iuran: disimpan di kolom keterangan sebagai "[Ditolak: ...]" ----
import re as _re
_POLA_TOLAK = _re.compile(r"\s*\[Ditolak: .*?\]\s*$", _re.S)


def _bersihkan_alasan(keterangan):
    """Buang bagian '[Ditolak: ...]' dari keterangan; catatan asli tetap."""
    return _POLA_TOLAK.sub("", keterangan or "").strip() or None

@app.post("/keuangan/{keuangan_id}/bayar", response_model=schemas.KeuanganResponse)
def upload_bukti_bayar(
    keuangan_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role("kenshi")),
):
    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    if keuangan.anggota_id != current_user.anggota_id:
        raise HTTPException(status_code=403, detail="Tagihan ini bukan milik kamu")
    if keuangan.status == "Lunas":
        raise HTTPException(status_code=400, detail="Tagihan ini sudah lunas")

    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_BUKTI, filename)

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    keuangan.bukti = f"/uploads/bukti_iuran/{filename}"
    keuangan.status = "Menunggu Verifikasi"
    keuangan.keterangan = _bersihkan_alasan(keuangan.keterangan)

    db.commit()
    db.refresh(keuangan)
    buat_notifikasi(
        db,
        judul="Bukti iuran menunggu verifikasi",
        pesan=f"{keuangan.nama} mengunggah bukti pembayaran {keuangan.kategori.lower()}.",
        link="/keuangan",
        untuk_role="admin",
    )
    db.commit()
    return keuangan


# admin konfirmasi lunas / tolak
@app.put("/keuangan/{keuangan_id}/verifikasi", response_model=schemas.KeuanganResponse)
def verifikasi_keuangan(
    keuangan_id: int,
    data: schemas.VerifikasiKeuangan,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    if data.status not in ("Lunas", "Ditolak"):
        raise HTTPException(status_code=400, detail="Status harus 'Lunas' atau 'Ditolak'")

    alasan = None
    if data.status == "Ditolak":
        alasan = (data.alasan or "").strip().replace("[", "(").replace("]", ")")[:200]
        if len(alasan) < 3:
            raise HTTPException(status_code=400, detail="Alasan penolakan wajib diisi (minimal 3 karakter)")

    keuangan = db.query(models.Keuangan).filter(models.Keuangan.id == keuangan_id).first()
    if not keuangan:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")

    keuangan.status = data.status
    if data.status == "Ditolak":
        keuangan.bukti = None  # biar kenshi bisa upload ulang bukti yang baru
        asli = _bersihkan_alasan(keuangan.keterangan) or ""
        keuangan.keterangan = f"{asli} [Ditolak: {alasan}]".strip()
    else:
        keuangan.keterangan = _bersihkan_alasan(keuangan.keterangan)

    db.commit()
    db.refresh(keuangan)
    if keuangan.anggota_id:
        linked_user = db.query(models.User).filter(models.User.anggota_id == keuangan.anggota_id).first()
        if linked_user:
            if data.status == "Lunas":
                buat_notifikasi(
                    db,
                    judul="Iuran dikonfirmasi",
                    pesan=f"Pembayaran {keuangan.kategori.lower()} kamu sudah dikonfirmasi Lunas.",
                    link="/dashboard-kenshi?tab=iuran",
                    user_id=linked_user.id,
                )
            else:
                buat_notifikasi(
                    db,
                    judul="Bukti iuran ditolak",
                    pesan=f"Bukti pembayaran {keuangan.kategori.lower()} kamu ditolak. Alasan: {alasan}. Silakan unggah ulang.",
                    link="/dashboard-kenshi?tab=iuran",
                    user_id=linked_user.id,
                )
            db.commit()
    return keuangan


# =========================================================
# UJIAN (format lama: per anggota, admin: CRUD, kenshi: lihat milik sendiri)
# =========================================================

@app.get("/ujian", response_model=list[schemas.UjianResponse])
def get_ujian(db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))):
    return db.query(models.Ujian).all()


@app.get("/ujian/saya", response_model=list[schemas.UjianResponse])
def get_ujian_saya(
    db: Session = Depends(get_db), current_user: models.User = Depends(auth.require_role("kenshi"))
):
    return db.query(models.Ujian).filter(models.Ujian.anggota_id == current_user.anggota_id).all()


@app.post("/ujian", response_model=schemas.UjianResponse)
def create_ujian(
    data: schemas.UjianCreate, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    anggota = db.query(models.Anggota).filter(models.Anggota.id == data.anggota_id).first()
    if not anggota:
        raise HTTPException(status_code=404, detail="Anggota tidak ditemukan")
    new_ujian = models.Ujian(**data.dict())
    db.add(new_ujian)
    db.commit()
    db.refresh(new_ujian)
    return new_ujian


@app.put("/ujian/{ujian_id}", response_model=schemas.UjianResponse)
def update_ujian(
    ujian_id: int,
    data: schemas.UjianCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    ujian = db.query(models.Ujian).filter(models.Ujian.id == ujian_id).first()
    if not ujian:
        raise HTTPException(status_code=404, detail="Data ujian tidak ditemukan")
    for key, value in data.dict().items():
        setattr(ujian, key, value)
    db.commit()
    db.refresh(ujian)
    return ujian


@app.delete("/ujian/{ujian_id}")
def delete_ujian(
    ujian_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    ujian = db.query(models.Ujian).filter(models.Ujian.id == ujian_id).first()
    if not ujian:
        raise HTTPException(status_code=404, detail="Data ujian tidak ditemukan")
    db.delete(ujian)
    db.commit()
    return {"message": "Data ujian berhasil dihapus"}


# =========================================================
# UJIAN KENAIKAN TINGKAT (dipakai halaman frontend
# "Ujian Kenaikan Tingkat": satu event, banyak peserta sekaligus)
# =========================================================

@app.get("/ujian-kenaikan-tingkat", response_model=list[schemas.UjianKenaikanTingkatResponse])
def get_ujian_kenaikan_tingkat(
    db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))
):
    return db.query(models.UjianKenaikanTingkat).all()


@app.post("/ujian-kenaikan-tingkat", response_model=schemas.UjianKenaikanTingkatResponse)
def create_ujian_kenaikan_tingkat(
    data: schemas.UjianKenaikanTingkatCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    new_data = models.UjianKenaikanTingkat(**data.dict())
    db.add(new_data)
    db.commit()
    db.refresh(new_data)
    buat_notifikasi(
        db,
        judul="Ujian kenaikan tingkat baru",
        pesan=f"{new_data.nama}, {new_data.tanggal} di {new_data.lokasi}.",
        link="/dashboard-kenshi?tab=ujian",
        untuk_role="kenshi",
    )
    db.commit()
    return new_data


@app.put("/ujian-kenaikan-tingkat/{ukt_id}", response_model=schemas.UjianKenaikanTingkatResponse)
def update_ujian_kenaikan_tingkat(
    ukt_id: int,
    data: schemas.UjianKenaikanTingkatCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    item = db.query(models.UjianKenaikanTingkat).filter(models.UjianKenaikanTingkat.id == ukt_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Data ujian kenaikan tingkat tidak ditemukan")
    for key, value in data.dict().items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    buat_notifikasi(
        db,
        judul="Data ujian diperbarui",
        pesan=f"{item.nama}, {item.tanggal} di {item.lokasi}.",
        link="/dashboard-kenshi?tab=ujian",
        untuk_role="kenshi",
    )
    db.commit()
    return item


@app.delete("/ujian-kenaikan-tingkat/{ukt_id}")
def delete_ujian_kenaikan_tingkat(
    ukt_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    item = db.query(models.UjianKenaikanTingkat).filter(models.UjianKenaikanTingkat.id == ukt_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Data ujian kenaikan tingkat tidak ditemukan")
    db.delete(item)
    db.commit()
    return {"message": "Data ujian kenaikan tingkat berhasil dihapus"}


# =========================================================
# BERITA (admin: CRUD penuh, kenshi: lihat saja)
# =========================================================

@app.get("/berita", response_model=list[schemas.BeritaResponse])
def get_berita(db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))):
    return db.query(models.Berita).all()


@app.get("/berita/{berita_id}", response_model=schemas.BeritaResponse)
def get_berita_by_id(
    berita_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin", "kenshi"))
):
    berita = db.query(models.Berita).filter(models.Berita.id == berita_id).first()
    if not berita:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")
    return berita


@app.post("/berita", response_model=schemas.BeritaResponse)
def create_berita(
    berita: schemas.BeritaCreate, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    new_berita = models.Berita(**berita.dict())
    db.add(new_berita)
    db.commit()
    db.refresh(new_berita)
    buat_notifikasi(
        db,
        judul="Berita baru",
        pesan=new_berita.judul,
        link="/dashboard-kenshi?tab=berita",
        untuk_role="kenshi",
    )
    db.commit()
    return new_berita


@app.put("/berita/{berita_id}", response_model=schemas.BeritaResponse)
def update_berita(
    berita_id: int,
    data: schemas.BeritaCreate,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    berita = db.query(models.Berita).filter(models.Berita.id == berita_id).first()
    if not berita:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")
    for key, value in data.dict().items():
        setattr(berita, key, value)
    db.commit()
    db.refresh(berita)
    return berita


@app.delete("/berita/{berita_id}")
def delete_berita(
    berita_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    berita = db.query(models.Berita).filter(models.Berita.id == berita_id).first()
    if not berita:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")
    db.delete(berita)
    db.commit()
    return {"message": "Berita berhasil dihapus"}


@app.post("/berita/{berita_id}/gambar", response_model=schemas.BeritaResponse)
def upload_gambar_berita(
    berita_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    berita = db.query(models.Berita).filter(models.Berita.id == berita_id).first()
    if not berita:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")

    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_BERITA, filename)

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    berita.gambar = f"/uploads/berita/{filename}"
    db.commit()
    db.refresh(berita)
    return berita


@app.post("/prestasi/{prestasi_id}/foto")
def upload_foto_prestasi(
    prestasi_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role("admin", "kenshi")),
):
    p = db.query(models.Prestasi).filter(models.Prestasi.id == prestasi_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Prestasi tidak ditemukan")
    # kenshi hanya boleh mengunggah foto untuk prestasinya sendiri
    if current_user.role == "kenshi" and p.anggota_id != current_user.anggota_id:
        raise HTTPException(status_code=403, detail="Prestasi ini bukan milik kamu")

    ext = (file.filename or "").split(".")[-1].lower()
    if ext not in ("jpg", "jpeg", "png", "webp"):
        raise HTTPException(status_code=400, detail="Foto harus berformat JPG, PNG, atau WEBP")

    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_PRESTASI, filename)
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    p.foto = f"/uploads/prestasi/{filename}"
    db.commit()
    return {"id": p.id, "foto": p.foto}


# =========================================================
# PENDAFTARAN (publik: daftar akun baru, admin: kelola pendaftar)
# =========================================================

@app.get("/pendaftaran", response_model=list[schemas.PendaftaranResponse])
def get_pendaftaran(db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))):
    return db.query(models.Pendaftaran).all()


# POST — publik mengisi formulir pendaftaran (sekaligus bikin akun login role "calon")
@app.post("/pendaftaran", response_model=schemas.PendaftaranResponse)
def create_pendaftaran(data: schemas.PendaftaranCreate, db: Session = Depends(get_db)):
    existing_user = db.query(models.User).filter(models.User.username == data.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username sudah dipakai, pilih username lain")

    pendaftaran_data = data.dict(exclude={"username", "password"})
    new_pendaftar = models.Pendaftaran(**pendaftaran_data)
    db.add(new_pendaftar)
    db.commit()
    db.refresh(new_pendaftar)

    new_user = models.User(
        username=data.username,
        password_hash=auth.hash_password(data.password),
        role="calon",
        pendaftaran_id=new_pendaftar.id,
    )
    db.add(new_user)
    buat_notifikasi(
        db,
        judul="Pendaftar baru",
        pesan=f"{new_pendaftar.nama} baru saja mengisi formulir pendaftaran.",
        link="/pendaftaran",
        untuk_role="admin",
    )
    db.commit()

    return new_pendaftar


# POST — upload foto untuk pendaftaran yang baru dibuat (dipanggil setelah create_pendaftaran)
@app.post("/pendaftaran/{pendaftaran_id}/foto", response_model=schemas.PendaftaranResponse)
def upload_foto_pendaftaran(
    pendaftaran_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    p = db.query(models.Pendaftaran).filter(models.Pendaftaran.id == pendaftaran_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Data pendaftaran tidak ditemukan")

    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_FOTO, filename)

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    p.foto = f"/uploads/pendaftaran/{filename}"
    db.commit()
    db.refresh(p)
    return p


# DELETE — admin menolak/menghapus pendaftar
@app.delete("/pendaftaran/{pendaftaran_id}")
def delete_pendaftaran(
    pendaftaran_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    p = db.query(models.Pendaftaran).filter(models.Pendaftaran.id == pendaftaran_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")

    # Hapus juga akun login yang terhubung, kalau ada
    linked_user = db.query(models.User).filter(models.User.pendaftaran_id == pendaftaran_id).first()
    if linked_user:
        db.delete(linked_user)

    db.delete(p)
    db.commit()
    return {"message": "Pendaftar dihapus"}


# POST — admin konfirmasi: pindahkan dari pendaftaran ke anggota resmi + upgrade akun jadi role "kenshi"
@app.post("/pendaftaran/{pendaftaran_id}/konfirmasi", response_model=schemas.AnggotaResponse)
def konfirmasi_pendaftaran(
    pendaftaran_id: int, db: Session = Depends(get_db), _=Depends(auth.require_role("admin"))
):
    p = db.query(models.Pendaftaran).filter(models.Pendaftaran.id == pendaftaran_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")

    # uang pendaftaran harus lunas dulu
    if p.status_bayar != "Lunas":
        raise HTTPException(
            status_code=400,
            detail="Uang pendaftaran belum lunas. Verifikasi pembayaran terlebih dahulu.",
        )

    usia = None
    if p.tanggal_lahir:
        try:
            lahir = datetime.strptime(p.tanggal_lahir, "%Y-%m-%d").date()
            hari_ini = datetime.now().date()
            usia = hari_ini.year - lahir.year - (
                (hari_ini.month, hari_ini.day) < (lahir.month, lahir.day)
            )
        except ValueError:
            pass

    anggota_baru = models.Anggota(
        nama=p.nama,
        sabuk="Putih",
        hp=p.hp,
        alamat=p.alamat,
        gabung=p.tanggal_daftar,
        usia=usia,
    )
    db.add(anggota_baru)
    db.flush()  # dapat id anggota tanpa commit dulu

    # catat uang pendaftaran otomatis ke tabel Keuangan
    db.add(models.Keuangan(
        anggota_id=anggota_baru.id,
        kategori="Uang Pendaftaran",
        jumlah=BIAYA_PENDAFTARAN,
        tanggal=datetime.now().strftime("%Y-%m-%d"),
        keterangan=f"Uang pendaftaran anggota baru ({p.metode_bayar or 'Tunai'})",
        metode_bayar=p.metode_bayar or "Tunai",
        status="Lunas",
        bukti=p.bukti_bayar,
    ))

    linked_user = db.query(models.User).filter(models.User.pendaftaran_id == pendaftaran_id).first()
    if linked_user:
        linked_user.role = "kenshi"
        linked_user.anggota_id = anggota_baru.id
        linked_user.pendaftaran_id = None
        buat_notifikasi(
            db,
            judul="Pendaftaran disetujui! 🎉",
            pesan="Selamat! Kamu sudah resmi menjadi anggota Dojo KONI NTT.",
            link="/dashboard-kenshi",
            user_id=linked_user.id,
        )
    db.delete(p)

    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Pendaftaran ini sudah diproses atau data pembayarannya sudah ada.",
        )
    db.refresh(anggota_baru)
    return anggota_baru


# =========================================================
# PUBLIK — bisa diakses tanpa login (Pengunjung/calon anggota)
# =========================================================

@app.get("/publik/profil")
def get_profil_publik():
    """
    Data profil dojo bersifat statis (belum ada tabel khusus di database),
    diambil dari Bab II proposal (2.4.1 Profil Dojo KONI NTT & 2.4.2 Visi Misi).
    """
    return {
        "nama": "Dojo KONI NTT",
        "deskripsi": (
            "PERKEMI (Persaudaraan Beladiri Kempo Indonesia) adalah organisasi yang "
            "mengembangkan seni bela diri Shorinji Kempo di Indonesia. Dojo KONI NTT "
            "didirikan untuk memfasilitasi pelatihan dan pengembangan Kempo di Nusa "
            "Tenggara Timur, sekaligus menjadi pusat kegiatan Kempo termasuk "
            "penyelenggaraan ujian kenaikan tingkat, kompetisi, dan promosi Kempo "
            "di kalangan masyarakat."
        ),
        "alamat": "Jl. W.J. Lalamentik, Oebufu, Kec. Oebobo, Kota Kupang, Nusa Tenggara Timur",
        "visi": [
            "Menghasilkan atlet kempo yang berprestasi di tingkat nasional dan internasional",
            "Membangun lingkungan yang mendukung bagi para kenshi untuk berlatih dan berkembang secara optimal",
        ],
        "misi": [
            "Pelatihan berkualitas: mengadakan program pelatihan yang terstruktur dan berkualitas",
            "Pengembangan karakter: mengedepankan nilai disiplin, kerja keras, dan sportivitas dalam setiap kegiatan",
            "Menyelenggarakan kejuaraan dan kompetisi secara berkala untuk mengasah kemampuan kenshi",
        ],
    }


@app.get("/publik/jadwal", response_model=list[schemas.JadwalResponse])
def get_jadwal_publik(db: Session = Depends(get_db)):
    """Hanya jadwal berstatus Aktif yang ditampilkan ke pengunjung."""
    return db.query(models.Jadwal).filter(models.Jadwal.status == "Aktif").all()


@app.get("/publik/berita", response_model=list[schemas.BeritaResponse])
def get_berita_publik(db: Session = Depends(get_db)):
    return db.query(models.Berita).order_by(models.Berita.tanggal.desc()).all()


@app.get("/publik/berita/{berita_id}", response_model=schemas.BeritaResponse)
def get_berita_publik_by_id(berita_id: int, db: Session = Depends(get_db)):
    berita = db.query(models.Berita).filter(models.Berita.id == berita_id).first()
    if not berita:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")
    return berita


@app.get("/publik/turnamen")
def get_turnamen_publik(db: Session = Depends(get_db)):
    """Daftar pertandingan untuk pengunjung (tanpa data peserta)."""
    daftar = db.query(models.Turnamen).order_by(models.Turnamen.tanggal.desc()).all()
    return [
        {
            "id": t.id,
            "nama": t.nama,
            "tanggal": t.tanggal,
            "lokasi": t.lokasi,
            "status": t.status,
            "brosur": t.brosur,
        }
        for t in daftar
    ]


@app.get("/publik/prestasi")
def get_prestasi_publik(db: Session = Depends(get_db)):
    """
    Prestasi atlet untuk pengunjung (tanpa login). Frontend mengelompokkan per atlet.
    - Hanya yang berstatus 'Terverifikasi'.
    - 'Partisipasi' tidak ditampilkan (hanya medali / juara).
    - Data pribadi (HP, alamat, usia) TIDAK dikirim.
    """
    daftar = (
        db.query(models.Prestasi)
        .filter(models.Prestasi.status == "Terverifikasi")
        .filter(~models.Prestasi.hasil.ilike("%partisipasi%"))
        .order_by(models.Prestasi.tanggal.desc())
        .limit(300)
        .all()
    )
    return [
        {
            "id": p.id,
            "atlet_id": p.anggota_id,
            "nama": p.anggota.nama,
            "sabuk": p.anggota.sabuk,
            "nama_kejuaraan": p.nama_kejuaraan,
            "kategori": p.kategori,
            "tingkat": p.tingkat,
            "hasil": p.hasil,
            "tanggal": p.tanggal,
            "foto": p.foto,
            "foto_atlet": p.anggota.foto,
            "profil": p.anggota.profil_singkat,
        }
        for p in daftar
        if p.anggota is not None
    ]


# ---------- ENDPOINT PEMBAYARAN ----------

BIAYA_PENDAFTARAN = 150000  # ubah di sini kalau nominalnya berubah

UPLOAD_DIR_BUKTI_DAFTAR = "uploads/bukti_pendaftaran"
os.makedirs(UPLOAD_DIR_BUKTI_DAFTAR, exist_ok=True)


def _pendaftaran_milik(db: Session, user: models.User) -> models.Pendaftaran:
    p = db.query(models.Pendaftaran).filter(models.Pendaftaran.id == user.pendaftaran_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Data pendaftaran tidak ditemukan")
    return p


# Calon anggota: lihat status pendaftaran & pembayaran sendiri
@app.get("/pendaftaran/saya", response_model=schemas.PendaftaranSayaResponse)
def get_pendaftaran_saya(
    db: Session = Depends(get_db), current_user: models.User = Depends(auth.require_role("calon"))
):
    p = _pendaftaran_milik(db, current_user)
    data = schemas.PendaftaranResponse.model_validate(p).model_dump()
    data["biaya"] = BIAYA_PENDAFTARAN
    return data


# Calon anggota: bayar lewat transfer (unggah bukti)
@app.post("/pendaftaran/saya/bayar-transfer", response_model=schemas.PendaftaranResponse)
def bayar_transfer(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role("calon")),
):
    p = _pendaftaran_milik(db, current_user)
    if p.status_bayar == "Lunas":
        raise HTTPException(status_code=400, detail="Uang pendaftaran sudah lunas")

    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR_BUKTI_DAFTAR, filename)
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    p.bukti_bayar = f"/uploads/bukti_pendaftaran/{filename}"
    p.metode_bayar = "Transfer"
    p.status_bayar = "Menunggu Verifikasi"
    db.commit()
    db.refresh(p)
    buat_notifikasi(
        db,
        judul="Bukti pembayaran pendaftaran",
        pesan=f"{p.nama} mengunggah bukti transfer uang pendaftaran, menunggu verifikasi.",
        link="/pendaftaran",
        untuk_role="admin",
    )
    db.commit()
    return p


# Calon anggota: memilih bayar tunai di dojo (admin yang menandai lunas saat uang diterima)
@app.post("/pendaftaran/saya/bayar-tunai", response_model=schemas.PendaftaranResponse)
def bayar_tunai(
    db: Session = Depends(get_db), current_user: models.User = Depends(auth.require_role("calon"))
):
    p = _pendaftaran_milik(db, current_user)
    if p.status_bayar == "Lunas":
        raise HTTPException(status_code=400, detail="Uang pendaftaran sudah lunas")

    p.metode_bayar = "Tunai"
    p.bukti_bayar = None
    p.status_bayar = "Menunggu Verifikasi"
    db.commit()
    db.refresh(p)
    buat_notifikasi(
        db,
        judul="Pendaftaran bayar tunai",
        pesan=f"{p.nama} memilih bayar tunai uang pendaftaran di dojo.",
        link="/pendaftaran",
        untuk_role="admin",
    )
    db.commit()
    return p


# Admin: tandai Lunas / Tolak (bisa juga langsung Lunas untuk yang bayar tunai di tempat)
@app.put("/pendaftaran/{pendaftaran_id}/pembayaran", response_model=schemas.PendaftaranResponse)
def verifikasi_pembayaran(
    pendaftaran_id: int,
    data: schemas.VerifikasiPembayaran,
    db: Session = Depends(get_db),
    _=Depends(auth.require_role("admin")),
):
    if data.status not in ("Lunas", "Ditolak"):
        raise HTTPException(status_code=400, detail="Status harus 'Lunas' atau 'Ditolak'")

    p = db.query(models.Pendaftaran).filter(models.Pendaftaran.id == pendaftaran_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Data tidak ditemukan")

    p.status_bayar = data.status
    if data.status == "Lunas" and not p.metode_bayar:
        p.metode_bayar = "Tunai"  # admin menandai lunas langsung = uang diterima tunai
    if data.status == "Ditolak":
        p.bukti_bayar = None      # supaya calon bisa mengulang pembayaran
        p.metode_bayar = None

    db.commit()
    db.refresh(p)
    linked_user = db.query(models.User).filter(models.User.pendaftaran_id == pendaftaran_id).first()
    if linked_user:
        if data.status == "Lunas":
            buat_notifikasi(
                db,
                judul="Pembayaran dikonfirmasi",
                pesan="Uang pendaftaran kamu sudah dikonfirmasi Lunas. Menunggu admin menyetujui keanggotaan.",
                user_id=linked_user.id,
            )
        else:
            buat_notifikasi(
                db,
                judul="Pembayaran ditolak",
                pesan="Bukti pembayaran pendaftaran kamu ditolak admin. Silakan bayar ulang.",
                user_id=linked_user.id,
            )
        db.commit()
    return p


# ---------- NOTIFIKASI ----------
# Notifikasi khusus 1 akun (user_id)   -> status dibaca disimpan di kolom Notifikasi.dibaca
# Notifikasi broadcast (untuk_role)    -> status dibaca dicatat PER AKUN di tabel NotifikasiDibaca,
#                                         jadi satu orang membaca tidak memengaruhi orang lain.

def _id_broadcast_sudah_dibaca(db: Session, user_id: int) -> set:
    rows = (
        db.query(models.NotifikasiDibaca.notifikasi_id)
        .filter(models.NotifikasiDibaca.user_id == user_id)
        .all()
    )
    return {r[0] for r in rows}


@app.get("/notifikasi", response_model=list[schemas.NotifikasiResponse])
def get_notifikasi(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    daftar = (
        db.query(models.Notifikasi)
        .filter(
            (models.Notifikasi.user_id == current_user.id)
            | (models.Notifikasi.untuk_role == current_user.role)
        )
        .order_by(models.Notifikasi.id.desc())
        .limit(30)
        .all()
    )
    sudah_dibaca = _id_broadcast_sudah_dibaca(db, current_user.id)

    hasil = []
    for n in daftar:
        # lepas dari session supaya perubahan 'dibaca' di bawah tidak ikut tersimpan ke database
        db.expunge(n)
        if n.user_id != current_user.id:
            n.dibaca = n.id in sudah_dibaca
        hasil.append(n)
    return hasil


@app.get("/notifikasi/jumlah-belum-dibaca")
def get_jumlah_notifikasi_belum_dibaca(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    # 1) notifikasi khusus akun ini yang belum dibaca
    jumlah_pribadi = (
        db.query(models.Notifikasi)
        .filter(models.Notifikasi.user_id == current_user.id)
        .filter(models.Notifikasi.dibaca == False)  # noqa: E712
        .count()
    )

    # 2) notifikasi broadcast untuk role akun ini yang belum dibaca OLEH AKUN INI
    sudah_dibaca = _id_broadcast_sudah_dibaca(db, current_user.id)
    query_role = db.query(models.Notifikasi).filter(
        models.Notifikasi.untuk_role == current_user.role
    )
    if sudah_dibaca:
        query_role = query_role.filter(~models.Notifikasi.id.in_(sudah_dibaca))
    jumlah_role = query_role.count()

    return {"jumlah": jumlah_pribadi + jumlah_role}


@app.put("/notifikasi/{notifikasi_id}/baca")
def tandai_notifikasi_dibaca(
    notifikasi_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    notif = db.query(models.Notifikasi).filter(models.Notifikasi.id == notifikasi_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notifikasi tidak ditemukan")

    if notif.user_id == current_user.id:
        notif.dibaca = True
    elif notif.untuk_role == current_user.role:
        sudah = (
            db.query(models.NotifikasiDibaca)
            .filter(
                models.NotifikasiDibaca.notifikasi_id == notif.id,
                models.NotifikasiDibaca.user_id == current_user.id,
            )
            .first()
        )
        if not sudah:
            db.add(models.NotifikasiDibaca(notifikasi_id=notif.id, user_id=current_user.id))
    else:
        raise HTTPException(status_code=403, detail="Bukan notifikasi kamu")

    db.commit()
    return {"message": "ok"}


@app.put("/notifikasi/baca-semua")
def tandai_semua_notifikasi_dibaca(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    # notifikasi khusus akun ini
    db.query(models.Notifikasi).filter(
        models.Notifikasi.user_id == current_user.id
    ).update({"dibaca": True}, synchronize_session=False)

    # notifikasi broadcast untuk role akun ini: catat hanya untuk akun ini
    sudah_dibaca = _id_broadcast_sudah_dibaca(db, current_user.id)
    id_role = [
        r[0]
        for r in db.query(models.Notifikasi.id)
        .filter(models.Notifikasi.untuk_role == current_user.role)
        .all()
    ]
    for nid in id_role:
        if nid not in sudah_dibaca:
            db.add(models.NotifikasiDibaca(notifikasi_id=nid, user_id=current_user.id))

    db.commit()
    return {"message": "ok"}