from sqlalchemy import text
from database import engine

PERINTAH = [
    "ALTER TABLE pendaftaran ADD COLUMN metode_bayar VARCHAR(20)",
    "ALTER TABLE pendaftaran ADD COLUMN status_bayar VARCHAR(30) DEFAULT 'Belum Bayar'",
    "ALTER TABLE pendaftaran ADD COLUMN bukti_bayar VARCHAR(255)",
]

for sql in PERINTAH:
    try:
        with engine.begin() as conn:
            conn.execute(text(sql))
        print("OK   :", sql)
    except Exception as e:
        print("SKIP :", sql, "->", str(e).splitlines()[0])

print("Selesai.")