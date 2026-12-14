# Sistem Informasi PERKEMI Berbasis Web pada Dojo KONI NTT

Kode program skripsi **Perancangan Sistem Informasi PERKEMI Berbasis Web pada Dojo KONI NTT**
oleh Gaverin N.F Rade Wila, Pendidikan Teknik Elektro, FKIP, Universitas Nusa Cendana.

## Teknologi
- Frontend: React (Vite)
- Backend: FastAPI (Python)
- Basis data: SQLite

## Peran pengguna
Admin, Kenshi (anggota), dan Calon Anggota. Pengunjung dapat melihat halaman publik.

## Struktur folder
- `backend/` : API, model basis data, dan layanan (FastAPI)
- `frontend/` : antarmuka pengguna (React + Vite)

## Menjalankan backend
    cd backend
    python -m venv venv
    venv\Scripts\activate
    pip install -r requirements.txt
    python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload

## Menjalankan frontend
    cd frontend
    npm install
    npm run dev

Catatan: file basis data (.db) dan data pengguna tidak disertakan di repositori ini.
