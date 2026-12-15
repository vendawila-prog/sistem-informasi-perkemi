
from datetime import datetime
from typing import Optional
 
from sqlalchemy.orm import Session
 
import models
 
 
def buat_notifikasi(
    db: Session,
    judul: str,
    pesan: str,
    link: Optional[str] = None,
    user_id: Optional[int] = None,
    untuk_role: Optional[str] = None,
) -> models.Notifikasi:
    """
    Buat satu baris notifikasi baru.
 
    - user_id diisi    -> notifikasi khusus untuk 1 akun (calon/kenshi tertentu)
    - untuk_role diisi  -> notifikasi broadcast ke SEMUA akun dengan role itu
                            (misalnya untuk_role="admin" dilihat oleh semua admin)
    Isi salah satu saja.
 
    PENTING: fungsi ini sengaja TIDAK memanggil db.commit() — supaya jadi satu
    transaksi dengan perubahan lain di endpoint yang memanggilnya. Panggil
    db.commit() setelah ini di endpoint-mu (lihat contoh di
    TAMBAHKAN_PEMICU_NOTIFIKASI_KE_main.py).
    """
    notif = models.Notifikasi(
        user_id=user_id,
        untuk_role=untuk_role,
        judul=judul,
        pesan=pesan,
        link=link,
        dibaca=False,
        dibuat_pada=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    )
    db.add(notif)
    return notif