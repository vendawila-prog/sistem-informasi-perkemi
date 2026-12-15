from sqlalchemy import Column, Integer, String, ForeignKey, Index, text, Boolean, UniqueConstraint
from sqlalchemy.orm import relationship
from database import Base
 
 
class Anggota(Base):
    __tablename__ = "anggota"
 
    id = Column(Integer, primary_key=True, index=True)
    nama = Column(String, nullable=False)
    sabuk = Column(String, nullable=False)
    hp = Column(String, nullable=True)
    alamat = Column(String, nullable=True)
    gabung = Column(String, nullable=True)
    usia = Column(Integer, nullable=True)
    foto = Column(String, nullable=True)
    profil_singkat = Column(String, nullable=True)
 
class Jadwal(Base):
    __tablename__ = "jadwal"
 
    id = Column(Integer, primary_key=True, index=True)
    hari = Column(String, nullable=False)
    waktu_mulai = Column(String, nullable=False)
    waktu_selesai = Column(String, nullable=False)
    tempat = Column(String, nullable=False)
    pelatih = Column(String, nullable=False)
    status = Column(String, default="Aktif")
 
 
class Turnamen(Base):
    __tablename__ = "turnamen"
 
    id = Column(Integer, primary_key=True, index=True)
    nama = Column(String, nullable=False)
    tanggal = Column(String, nullable=False)
    lokasi = Column(String, nullable=False)
    status = Column(String, default="Akan Datang")
    peserta = Column(String, default="")  # disimpan sebagai teks dipisah koma
    brosur = Column(String, nullable=True)
 
 
class Keuangan(Base):
    __tablename__ = "keuangan"
 
    id = Column(Integer, primary_key=True, index=True)
    # Kolom arsip -- JANGAN diisi manual dari form. Hanya diisi otomatis
    # oleh backend saat anggota pemilik transaksi ini dihapus dari sistem.
    nama_arsip = Column(String, nullable=True)
    anggota_id = Column(Integer, ForeignKey("anggota.id"), nullable=True)
    kategori = Column(String, default="Iuran Bulanan")
    jumlah = Column(Integer)
    tanggal = Column(String)
    keterangan = Column(String, nullable=True)
    status = Column(String, default="Menunggu Verifikasi")
    bukti = Column(String, nullable=True)
    metode_bayar = Column(String, nullable=True)
 
    anggota = relationship("Anggota")
 
    __table_args__ = (
        Index(
            "idx_keuangan_uang_pendaftaran_unik",
            "anggota_id",
            unique=True,
            sqlite_where=text("kategori = 'Uang Pendaftaran'"),
        ),
    )
 
    @property
    def nama(self):
        """
        Nama pembayar, dihitung otomatis (bukan kolom database):
        - anggota masih aktif → ambil live dari relasi anggota.nama
        - anggota sudah dihapus → ambil dari nama_arsip (snapshot riwayat)
        """
        if self.anggota_id and self.anggota:
            return self.anggota.nama
        return self.nama_arsip or "(Anggota telah dihapus)"
class Pendaftaran(Base):
    __tablename__ = "pendaftaran"
 
    id = Column(Integer, primary_key=True, index=True)
    nama = Column(String, nullable=False)
    tempat_lahir = Column(String, nullable=True)
    tanggal_lahir = Column(String, nullable=True)
    agama = Column(String, nullable=True)
    alamat = Column(String, nullable=True)
    hp = Column(String, nullable=True)
    tanggal_daftar = Column(String, nullable=True)
    foto = Column(String, nullable=True)  # path/URL file foto
    status = Column(String, default="Menunggu Konfirmasi")
    metode_bayar = Column(String, nullable=True)
    status_bayar = Column(String, default="Belum Bayar")
    bukti_bayar = Column(String, nullable=True)
 
# ============ BARU ============
 
class Ujian(Base):
    """Ujian kenaikan tingkat sabuk (per anggota, format lama)."""
    __tablename__ = "ujian"
 
    id = Column(Integer, primary_key=True, index=True)
    anggota_id = Column(Integer, ForeignKey("anggota.id"), nullable=False)
    tingkat_saat_ini = Column(String, nullable=False)
    tingkat_target = Column(String, nullable=False)
    tanggal_ujian = Column(String, nullable=False)
    tempat = Column(String, nullable=True)
    status = Column(String, default="Menunggu")  # Menunggu / Lulus / Tidak Lulus
    catatan = Column(String, nullable=True)
 
    anggota = relationship("Anggota")
 
 
# ============ BARU: dipakai oleh halaman "Ujian Kenaikan Tingkat" di frontend ============
 
class UjianKenaikanTingkat(Base):
    """Event ujian kenaikan tingkat sabuk (satu event, banyak peserta sekaligus)."""
    __tablename__ = "ujian_kenaikan_tingkat"
 
    id = Column(Integer, primary_key=True, index=True)
    nama = Column(String, nullable=False)
    tanggal = Column(String, nullable=False)
    lokasi = Column(String, nullable=False)
    tingkatUjian = Column(String, nullable=True)
    penguji = Column(String, nullable=True)
    status = Column(String, default="Akan Datang")
    peserta = Column(String, default="")  # disimpan sebagai teks dipisah koma
 
 
class User(Base):
    """Akun login untuk 3 role: admin, kenshi, calon (anggota baru)."""
    __tablename__ = "users"
 
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, default="calon")  # admin | kenshi | calon
 
    # terhubung ke anggota resmi setelah disetujui admin
    anggota_id = Column(Integer, ForeignKey("anggota.id"), nullable=True)
    # terhubung ke data pendaftaran selama masih calon anggota
    pendaftaran_id = Column(Integer, ForeignKey("pendaftaran.id"), nullable=True)
 
    anggota = relationship("Anggota")
    pendaftaran = relationship("Pendaftaran")
 
 
class Berita(Base):
    __tablename__ = "berita"
 
    id = Column(Integer, primary_key=True, index=True)
    judul = Column(String, nullable=False)
    tanggal = Column(String, nullable=False)
    penulis = Column(String, nullable=True)
    isi = Column(String, nullable=False)
    gambar = Column(String, nullable=True)
    link = Column(String, nullable=True)   # ← ini harus ada
 

class Notifikasi(Base):
    """
    Notifikasi bel di topbar.
    - user_id diisi      -> notifikasi khusus untuk 1 akun (misalnya calon/kenshi tertentu)
                            status dibacanya disimpan di kolom 'dibaca'
    - untuk_role diisi    -> notifikasi broadcast ke SEMUA akun dengan role itu (misalnya "admin")
                            status dibacanya dicatat PER AKUN di tabel NotifikasiDibaca
    Hanya salah satu dari keduanya yang diisi per baris.
    """
    __tablename__ = "notifikasi"
 
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    untuk_role = Column(String, nullable=True)  # "admin" atau "kenshi"
    judul = Column(String, nullable=False)
    pesan = Column(String, nullable=False)
    link = Column(String, nullable=True)        # halaman tujuan saat notifikasi diklik, cth: "/pendaftaran"
    dibaca = Column(Boolean, default=False)     # hanya dipakai untuk notifikasi khusus 1 akun (user_id)
    dibuat_pada = Column(String, nullable=False)


class NotifikasiDibaca(Base):
    """
    Catatan siapa saja yang sudah membaca notifikasi broadcast (untuk_role).
    Satu baris = satu akun sudah membaca satu notifikasi.
    Tabel ini dibuat otomatis oleh Base.metadata.create_all saat server dijalankan.
    """
    __tablename__ = "notifikasi_dibaca"
    __table_args__ = (UniqueConstraint("notifikasi_id", "user_id", name="uq_notifikasi_user"),)

    id = Column(Integer, primary_key=True, index=True)
    notifikasi_id = Column(Integer, ForeignKey("notifikasi.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)


# ============ Profil Atlet & Portofolio Prestasi ============

class Prestasi(Base):
    """Satu catatan prestasi/kejuaraan milik seorang anggota."""
    __tablename__ = "prestasi"

    id = Column(Integer, primary_key=True, index=True)
    anggota_id = Column(Integer, ForeignKey("anggota.id"), nullable=False)
    nama_kejuaraan = Column(String, nullable=False)
    tanggal = Column(String, nullable=False)  # format YYYY-MM-DD
    tingkat = Column(String, nullable=False)  # cth: Kota/Kabupaten, Provinsi, Nasional, Internasional
    kategori = Column(String, nullable=True)  # cth: Kumite -60kg, Kata Perorangan
    hasil = Column(String, nullable=False)    # cth: Emas, Perak, Perunggu, Juara 1, Partisipasi
    catatan = Column(String, nullable=True)
    status = Column(String, default="Terverifikasi")  # Terverifikasi / Menunggu Verifikasi / Ditolak
    dibuat_oleh = Column(String, default="admin")      # admin / kenshi
    foto = Column(String, nullable=True)

    anggota = relationship("Anggota")