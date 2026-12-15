from datetime import date

from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

import models
from notifikasi_service import buat_notifikasi

# Nominal default kalau belum ada pengaturan khusus.
# Ganti angka ini sesuai iuran bulanan dojo kamu.
NOMINAL_IURAN_DEFAULT = 15000


def get_periode_sekarang() -> str:
    """Format periode: '2026-08' (tahun-bulan berjalan)."""
    return date.today().strftime("%Y-%m")


def get_or_create_tagihan_bulan_ini(db: Session, anggota: models.Anggota) -> models.Keuangan:
    """
    Panggil fungsi ini setiap kali kenshi membuka halaman 'Iuran Saya'.

    Kalau tagihan periode bulan berjalan belum ada untuk anggota ini,
    otomatis dibuatkan satu record baru di tabel 'keuangan' berstatus
    'Belum Bayar' (dan kenshi dikirimi notifikasi sekali). Kalau sudah ada,
    langsung dikembalikan (tidak dobel).
    """
    periode = get_periode_sekarang()  # contoh: "2026-08"

    tagihan = (
        db.query(models.Keuangan)
        .filter(
            models.Keuangan.anggota_id == anggota.id,
            models.Keuangan.kategori == "Iuran Bulanan",
            models.Keuangan.tanggal.like(f"{periode}%"),
        )
        .first()
    )
    if tagihan:
        return tagihan

    tagihan_baru = models.Keuangan(
        anggota_id=anggota.id,
        kategori="Iuran Bulanan",
        jumlah=NOMINAL_IURAN_DEFAULT,
        tanggal=date.today().isoformat(),
        keterangan=f"Tagihan iuran bulan {periode}",
        status="Belum Bayar",
    )
    db.add(tagihan_baru)

    try:
        db.commit()
    except IntegrityError:
        # dua request nyaris bersamaan mencoba generate tagihan periode yang sama
        db.rollback()
        return (
            db.query(models.Keuangan)
            .filter(
                models.Keuangan.anggota_id == anggota.id,
                models.Keuangan.kategori == "Iuran Bulanan",
                models.Keuangan.tanggal.like(f"{periode}%"),
            )
            .first()
        )

    db.refresh(tagihan_baru)

    # Tagihan baru saja dibuat (bukan tagihan lama), jadi aman kirim notifikasi sekali
    akun = db.query(models.User).filter(models.User.anggota_id == anggota.id).first()
    if akun:
        nominal = f"{NOMINAL_IURAN_DEFAULT:,}".replace(",", ".")
        buat_notifikasi(
            db,
            judul="Tagihan iuran bulan ini",
            pesan=f"Iuran bulanan {periode} sebesar Rp {nominal} belum dibayar.",
            link="/dashboard-kenshi?tab=iuran",
            user_id=akun.id,
        )
        db.commit()

    return tagihan_baru


def generate_tagihan_semua_anggota(db: Session):
    """
    Opsional: kalau nanti mau pakai cron job/scheduler (mis. APScheduler)
    yang jalan tiap tanggal 1, tanpa nunggu anggota login dulu.
    """
    semua_anggota = db.query(models.Anggota).all()
    for a in semua_anggota:
        get_or_create_tagihan_bulan_ini(db, a)