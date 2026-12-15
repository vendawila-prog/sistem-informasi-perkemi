import os
import secrets
from datetime import datetime
from io import BytesIO
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

import auth
import models
from database import SessionLocal

router = APIRouter()

# True  = PDF dikunci: bisa dibuka & dicetak, tapi tidak bisa diedit / disalin / diberi anotasi
#         lewat aplikasi PDF biasa.
# False = PDF tidak dikunci (hanya tampilan rapi).
KUNCI_PDF = True

# Password pemilik (untuk membuka kunci). Lebih baik diisi lewat environment variable
# PERKEMI_PDF_OWNER_PASSWORD; kalau kosong, dibuat acak setiap kali (artinya tidak ada
# yang bisa membuka kuncinya, termasuk Anda -- cukup untuk arsip final).
OWNER_PASSWORD = os.environ.get("PERKEMI_PDF_OWNER_PASSWORD") or secrets.token_hex(16)

NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
              "Agustus", "September", "Oktober", "November", "Desember"]

ORANYE = colors.HexColor("#F5A623")
GELAP = colors.HexColor("#1a1a1a")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _rupiah(angka) -> str:
    return "Rp " + f"{int(angka or 0):,}".replace(",", ".")


def _nama(t) -> str:
    """Nama pembayar: nama anggota, atau nama arsip kalau anggotanya sudah dihapus."""
    nama = getattr(t, "nama", None)
    if nama:
        return nama
    anggota = getattr(t, "anggota", None)
    if anggota is not None and getattr(anggota, "nama", None):
        return anggota.nama
    return getattr(t, "nama_arsip", None) or "-"


def _label_periode(bulan: Optional[int], tahun: Optional[int]) -> str:
    if bulan and tahun:
        return f"{NAMA_BULAN[bulan - 1]} {tahun}"
    if tahun:
        return f"Tahun {tahun}"
    if bulan:
        return f"Bulan {NAMA_BULAN[bulan - 1]} (semua tahun)"
    return "Semua periode"


class _NumberedCanvas(rl_canvas.Canvas):
    """Canvas yang menulis footer 'Halaman X dari Y' di setiap halaman."""

    footer_kiri = ""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._halaman_tersimpan = []

    def showPage(self):
        self._halaman_tersimpan.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._halaman_tersimpan)
        for state in self._halaman_tersimpan:
            self.__dict__.update(state)
            self._gambar_footer(total)
            super().showPage()
        super().save()

    def _gambar_footer(self, total):
        lebar, _ = self._pagesize
        self.setStrokeColor(colors.HexColor("#dddddd"))
        self.line(1.5 * cm, 1.4 * cm, lebar - 1.5 * cm, 1.4 * cm)
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#777777"))
        self.drawString(1.5 * cm, 0.9 * cm, self.footer_kiri)
        self.drawRightString(lebar - 1.5 * cm, 0.9 * cm, f"Halaman {self._pageNumber} dari {total}")


def buat_pdf(rows, bulan: Optional[int], tahun: Optional[int], dicetak_oleh: str) -> BytesIO:
    sekarang = datetime.now()
    waktu_cetak = sekarang.strftime("%d-%m-%Y %H:%M")
    nomor_dok = "KEU-" + sekarang.strftime("%Y%m%d-%H%M%S")

    buffer = BytesIO()
    enkripsi = None
    if KUNCI_PDF:
        enkripsi = StandardEncryption(
            userPassword="",  # kosong = siapa pun boleh membuka & membaca
            ownerPassword=OWNER_PASSWORD,
            canPrint=1,
            canModify=0,
            canCopy=0,
            canAnnotate=0,
            strength=128,
        )

    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=1.5 * cm, rightMargin=1.5 * cm,
        topMargin=1.5 * cm, bottomMargin=2 * cm,
        title=f"Laporan Keuangan - {_label_periode(bulan, tahun)}",
        author="Perkemi - Dojo KONI NTT",
        encrypt=enkripsi,
    )

    gaya = getSampleStyleSheet()
    judul = ParagraphStyle("judul", parent=gaya["Title"], fontSize=17, leading=21, textColor=GELAP, alignment=0, spaceAfter=2)
    sub = ParagraphStyle("sub", parent=gaya["Normal"], fontSize=10, leading=14, textColor=colors.HexColor("#555555"))
    sel = ParagraphStyle("sel", parent=gaya["Normal"], fontSize=8.5, leading=11)
    sel_kanan = ParagraphStyle("sel_kanan", parent=sel, alignment=TA_RIGHT)

    elemen = [
        Paragraph("Laporan Keuangan", judul),
        Paragraph("Perkemi &ndash; Dojo KONI NTT", sub),
        Spacer(1, 6),
        Paragraph(f"<b>Periode:</b> {_label_periode(bulan, tahun)}", sub),
        Paragraph(f"<b>Dicetak:</b> {waktu_cetak} oleh {dicetak_oleh} &nbsp;&nbsp;|&nbsp;&nbsp; <b>No. dokumen:</b> {nomor_dok}", sub),
        Spacer(1, 12),
    ]

    # ── tabel transaksi ──
    data = [["No", "Nama", "Kategori", "Metode", "Jumlah", "Tanggal", "Status"]]
    for i, t in enumerate(rows, start=1):
        data.append([
            str(i),
            Paragraph(_nama(t).replace("&", "&amp;"), sel),
            Paragraph(t.kategori or "-", sel),
            t.metode_bayar or "-",
            Paragraph(_rupiah(t.jumlah), sel_kanan),
            t.tanggal or "-",
            t.status or "-",
        ])
    if len(data) == 1:
        data.append(["", "Tidak ada transaksi pada periode ini.", "", "", "", "", ""])

    lebar_kolom = [1.1 * cm, 7.0 * cm, 4.4 * cm, 2.8 * cm, 3.6 * cm, 3.0 * cm, 4.5 * cm]
    tabel = Table(data, colWidths=lebar_kolom, repeatRows=1)
    tabel.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), GELAP),
        ("TEXTCOLOR", (0, 0), (-1, 0), ORANYE),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f7f7f5")]),
        ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#e5e5e5")),
        ("ALIGN", (0, 0), (0, -1), "CENTER"),
        ("ALIGN", (4, 0), (4, 0), "RIGHT"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    elemen.append(tabel)
    elemen.append(Spacer(1, 14))

    # ── ringkasan (sama dengan kartu di halaman Keuangan) ──
    total_lunas = sum(int(t.jumlah or 0) for t in rows if t.status == "Lunas")
    total_menunggu = sum(int(t.jumlah or 0) for t in rows if t.status == "Menunggu Verifikasi")
    jumlah_menunggu = sum(1 for t in rows if t.status == "Menunggu Verifikasi")

    ringkasan = Table(
        [
            ["Total Lunas", _rupiah(total_lunas)],
            [f"Menunggu Verifikasi ({jumlah_menunggu} transaksi)", _rupiah(total_menunggu)],
            ["Total Keseluruhan", _rupiah(total_lunas + total_menunggu)],
        ],
        colWidths=[7.5 * cm, 4.0 * cm],
        hAlign="RIGHT",
    )
    ringkasan.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("LINEBELOW", (0, 0), (-1, -2), 0.25, colors.HexColor("#e5e5e5")),
        ("LINEABOVE", (0, -1), (-1, -1), 0.8, GELAP),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    elemen.append(KeepTogether([ringkasan]))

    class _Canvas(_NumberedCanvas):
        footer_kiri = f"Perkemi - Dojo KONI NTT  |  {nomor_dok}  |  Dokumen ini dibuat otomatis oleh sistem"

    doc.build(elemen, canvasmaker=_Canvas)
    buffer.seek(0)
    return buffer


@router.get("/keuangan/export-pdf")
def export_keuangan_pdf(
    bulan: Optional[int] = None,
    tahun: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role("admin")),
):
    if bulan is not None and not (1 <= bulan <= 12):
        raise HTTPException(status_code=400, detail="Bulan harus antara 1 sampai 12")

    semua = db.query(models.Keuangan).all()

    def cocok(t) -> bool:
        tgl = t.tanggal or ""  # format YYYY-MM-DD
        if tahun and tgl[:4] != str(tahun):
            return False
        if bulan:
            try:
                if int(tgl[5:7]) != bulan:
                    return False
            except ValueError:
                return False
        return True

    rows = sorted((t for t in semua if cocok(t)), key=lambda t: (t.tanggal or "", t.id))
    pdf = buat_pdf(rows, bulan, tahun, getattr(current_user, "username", "admin"))

    periode = "-".join([str(tahun)] if tahun else []) 
    if bulan:
        periode = (periode + "-" if periode else "") + str(bulan).zfill(2)
    nama_file = f"laporan-keuangan{'-' + periode if periode else ''}.pdf"

    return StreamingResponse(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={nama_file}"},
    )