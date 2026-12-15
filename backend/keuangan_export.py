"""keuangan_export.py - GET /keuangan/export?bulan=..&tahun=.. -> laporan keuangan Excel."""
from io import BytesIO
from datetime import date, datetime
from collections import defaultdict

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

from database import SessionLocal
from models import Keuangan
import auth

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

NAMA_BULAN = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
              "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
STATUS_LIST = ["Lunas", "Menunggu Verifikasi", "Belum Bayar", "Ditolak"]


def _ke_tanggal(s):
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return s  # kalau format aneh, biarkan apa adanya


@router.get("/keuangan/export")
def export_keuangan(
    bulan: int | None = None,
    tahun: int | None = None,
    db: Session = Depends(get_db),
    admin=Depends(auth.require_role("admin")),
):
    q = db.query(Keuangan)
    if tahun and bulan:
        q = q.filter(Keuangan.tanggal.like(f"{tahun}-{bulan:02d}-%"))
    elif tahun:
        q = q.filter(Keuangan.tanggal.like(f"{tahun}-%"))
    elif bulan:
        q = q.filter(Keuangan.tanggal.like(f"%-{bulan:02d}-%"))
    data = q.order_by(Keuangan.tanggal).all()

    # ---------- styling ----------
    kuning = PatternFill("solid", fgColor="F5A623")
    tebal = Font(bold=True)
    tipis = Side(style="thin", color="DDDDDD")
    garis = Border(left=tipis, right=tipis, top=tipis, bottom=tipis)
    rupiah = '"Rp" #,##0'

    wb = Workbook()

    # ---------- Sheet 1: Rekap ----------
    rk = wb.active
    rk.title = "Rekap"

    periode = "Semua Periode"
    if tahun and bulan:
        periode = f"{NAMA_BULAN[bulan]} {tahun}"
    elif tahun:
        periode = f"Tahun {tahun}"
    elif bulan:
        periode = f"Bulan {NAMA_BULAN[bulan]} (semua tahun)"

    rk["A1"] = "LAPORAN KEUANGAN PERKEMI - DOJO KONI NTT"
    rk["A1"].font = Font(bold=True, size=14)
    rk["A2"] = f"Periode: {periode}"
    rk["A3"] = f"Tanggal cetak: {date.today():%d-%m-%Y}"

    total_status = defaultdict(int)
    for k in data:
        total_status[k.status] += k.jumlah

    rk["A5"], rk["B5"] = "Ringkasan", "Jumlah"
    baris = 6
    for st in STATUS_LIST:
        rk.cell(baris, 1, st)
        rk.cell(baris, 2, total_status[st]).number_format = rupiah
        baris += 1
    rk.cell(baris, 1, "Uang masuk (Lunas)").font = tebal
    c = rk.cell(baris, 2, total_status["Lunas"])
    c.font, c.number_format = tebal, rupiah
    baris += 2

    kategori_list = sorted({k.kategori for k in data if k.kategori})
    header_row = baris
    for i, h in enumerate(["Kategori"] + STATUS_LIST + ["Total"], 1):
        rk.cell(header_row, i, h)
    baris += 1
    for kat in kategori_list:
        rk.cell(baris, 1, kat)
        total_baris = 0
        for j, st in enumerate(STATUS_LIST, 2):
            nilai = sum(k.jumlah for k in data if k.kategori == kat and k.status == st)
            rk.cell(baris, j, nilai).number_format = rupiah
            total_baris += nilai
        rk.cell(baris, len(STATUS_LIST) + 2, total_baris).number_format = rupiah
        baris += 1

    # tabel uang masuk (Lunas) per metode pembayaran
    baris += 1
    metode_header = baris
    rk.cell(baris, 1, "Uang Masuk per Metode")
    rk.cell(baris, 2, "Jumlah")
    baris += 1
    per_metode = defaultdict(int)
    for k in data:
        if k.status == "Lunas":
            per_metode[k.metode_bayar or "Belum dicatat"] += k.jumlah
    for m in ["Transfer", "Tunai", "Belum dicatat"]:
        rk.cell(baris, 1, m)
        rk.cell(baris, 2, per_metode[m]).number_format = rupiah
        baris += 1

    for cell in list(rk[5][:2]) + list(rk[header_row][:len(STATUS_LIST) + 2]) + list(rk[metode_header][:2]):
        cell.fill, cell.font = kuning, tebal
        cell.alignment = Alignment(horizontal="center")
    rk.column_dimensions["A"].width = 30
    for col in "BCDEF":
        rk.column_dimensions[col].width = 22

    # ---------- Sheet 2: Transaksi ----------
    ws = wb.create_sheet("Transaksi")
    ws.append(["No", "Nama", "Kategori", "Metode", "Jumlah", "Tanggal", "Status", "Keterangan"])
    for i, k in enumerate(data, 1):
        ws.append([i, k.nama, k.kategori, k.metode_bayar or "-", k.jumlah, _ke_tanggal(k.tanggal), k.status, k.keterangan or ""])

    for cell in ws[1]:
        cell.fill, cell.font, cell.border = kuning, tebal, garis
        cell.alignment = Alignment(horizontal="center")
    for row in ws.iter_rows(min_row=2):
        row[4].number_format = rupiah
        row[5].number_format = "DD-MM-YYYY"
        for cell in row:
            cell.border = garis
    for col, w in zip("ABCDEFGH", [6, 32, 22, 12, 16, 14, 22, 30]):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )