from pydantic import BaseModel
from typing import Optional


class AnggotaCreate(BaseModel):
    nama: str
    sabuk: str = "Putih"
    hp: Optional[str] = ""
    alamat: Optional[str] = ""
    gabung: Optional[str] = ""
    usia: Optional[int] = None


# GANTI class AnggotaResponse yang lama di schemas.py dengan ini:

class AnggotaResponse(AnggotaCreate):
    id: int
    punya_akun: bool = False       # status apakah anggota ini sudah punya akun login
    username: Optional[str] = None # username akun anggota ini (kalau sudah punya)

    class Config:
        from_attributes = True


class JadwalCreate(BaseModel):
    hari: str
    waktu_mulai: str
    waktu_selesai: str
    tempat: str
    pelatih: str
    status: str = "Aktif"


class JadwalResponse(JadwalCreate):
    id: int

    class Config:
        from_attributes = True


class TurnamenCreate(BaseModel):
    nama: str
    tanggal: str
    lokasi: str
    status: str = "Akan Datang"
    peserta: str = ""  # contoh: "Yohanes Ratu, Maria Tefa"
    brosur: Optional[str] = None


class TurnamenResponse(TurnamenCreate):
    id: int

    class Config:
        from_attributes = True


class KeuanganCreate(BaseModel):
    anggota_id: int  # wajib: pilih dari anggota yang sudah terdaftar
    kategori: str = "Iuran Bulanan"
    jumlah: int
    tanggal: str
    keterangan: Optional[str] = ""
    status: str = "Menunggu Verifikasi"
    bukti: Optional[str] = None
    metode_bayar: Optional[str] = None


class KeuanganResponse(BaseModel):
    id: int
    nama: str
    anggota_id: Optional[int] = None
    kategori: str
    jumlah: int
    tanggal: str
    keterangan: Optional[str] = ""
    status: str
    bukti: Optional[str] = None
    metode_bayar: Optional[str] = None

    class Config:
        from_attributes = True


# ← BARU: dipakai admin waktu konfirmasi lunas/tolak
class VerifikasiKeuangan(BaseModel):
    status: str  # "Lunas" atau "Ditolak"
    alasan: Optional[str] = None  # wajib diisi bila status == "Ditolak"

# Data pendaftaran (tanpa kredensial login, ini yang dikembalikan ke client)
class PendaftaranBase(BaseModel):
    nama: str
    tempat_lahir: Optional[str] = ""
    tanggal_lahir: Optional[str] = None
    agama: Optional[str] = ""
    alamat: Optional[str] = ""
    hp: Optional[str] = ""
    tanggal_daftar: Optional[str] = None
    foto: Optional[str] = None
    status: str = "Menunggu Konfirmasi"


# Dipakai saat calon anggota mengisi form pendaftaran (butuh bikin akun login juga)
class PendaftaranCreate(PendaftaranBase):
    username: str
    password: str


class PendaftaranResponse(PendaftaranBase):
    id: int
    metode_bayar: Optional[str] = None
    status_bayar: Optional[str] = "Belum Bayar"
    bukti_bayar: Optional[str] = None

    class Config:
        from_attributes = True

class PendaftaranSayaResponse(PendaftaranResponse):
    biaya: int  # nominal uang pendaftaran, untuk ditampilkan di halaman calon
 
 
class VerifikasiPembayaran(BaseModel):
    status: str  # "Lunas" atau "Ditolak"

# ============ BARU: Ujian kenaikan tingkat (format lama, per anggota) ============

class UjianCreate(BaseModel):
    anggota_id: int
    tingkat_saat_ini: str
    tingkat_target: str
    tanggal_ujian: str
    tempat: Optional[str] = ""
    status: str = "Menunggu"
    catatan: Optional[str] = ""


class UjianResponse(UjianCreate):
    id: int

    class Config:
        from_attributes = True


# ============ BARU: dipakai oleh halaman "Ujian Kenaikan Tingkat" di frontend ============

class UjianKenaikanTingkatCreate(BaseModel):
    nama: str
    tanggal: str
    lokasi: str
    tingkatUjian: Optional[str] = ""
    penguji: Optional[str] = ""
    status: str = "Akan Datang"
    peserta: str = ""  # contoh: "Yohanes Ratu, Maria Tefa"


class UjianKenaikanTingkatResponse(UjianKenaikanTingkatCreate):
    id: int

    class Config:
        from_attributes = True


class BeritaCreate(BaseModel):
    judul: str
    tanggal: str
    penulis: Optional[str] = ""
    isi: str
    link: Optional[str] = ""


class BeritaResponse(BeritaCreate):
    id: int
    gambar: Optional[str] = None

    class Config:
        from_attributes = True


# ============ BARU: Auth ============

class UserLogin(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: int
    username: str
    role: str
    anggota_id: Optional[int] = None
    pendaftaran_id: Optional[int] = None

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    nama: Optional[str] = None
    status_pendaftaran: Optional[str] = None  # cuma diisi kalau role == "calon"


class NotifikasiResponse(BaseModel):
    id: int
    judul: str
    pesan: str
    link: Optional[str] = None
    dibaca: bool
    dibuat_pada: str
 
    class Config:
        from_attributes = True