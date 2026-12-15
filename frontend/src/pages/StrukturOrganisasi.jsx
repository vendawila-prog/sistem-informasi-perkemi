import { useState } from "react";
import PublicLayout from "../components/PublicLayout";

/*
  CARA GANTI FOTO
  Taruh file foto/logo di folder:  frontend/public/struktur/
  Nama file harus sama dengan nilai "foto" di bawah, atau ubah nilainya.
  Kalau file belum ada, otomatis tampil kotak abu-abu "Foto".
*/
const BASE = "/struktur/";

const ketuaProvinsi = {
  nama: "Julie Sutrisno Laiskodat",
  jabatan: "Ketua Umum Pengurus Provinsi (Pengprov) Perkemi Nusa Tenggara Timur (NTT)",
  foto: "julie.jpeg",
};

const pengurus = [
  {
    nama: "dr. Christian Widodo",
    jabatan: "Pelindung / Pembina",
    foto: "christian.jpg",
  },
  {
    nama: "Jeffry Edward Pelt, S.H.",
    jabatan: "Ketua Umum Pengurus Persaudaraan Shorinji Kempo Indonesia (Perkemi) Kota Kupang",
    foto: "jeffry.jpg",
  },
  {
    nama: "George M. Hadjoh, S.H.",
    jabatan: "Ketua Harian Pengprov Perkemi NTT & Guru Besar Shorinji Kempo NTT",
    foto: "george.jpg",
  },
];

const dojo = { judul: "Dojo-dojo se-Kota Kupang", foto: "dojo.jpg" };

function Foto({ file, style }) {
  const [error, setError] = useState(false);
  if (error || !file) return <div style={{ ...style, ...styles.fotoKosong }}>Foto</div>;
  return <img src={BASE + file} alt="" style={style} onError={() => setError(true)} />;
}

export default function StrukturOrganisasi() {
  return (
    <PublicLayout>
      <section style={styles.wrap}>
        {/* Judul + dua logo */}
        <div style={styles.header}>
          <Foto file="logo-shorinji-kempo.png" style={styles.logo} />
          <h1 style={styles.title}>Struktur Organisasi Perkemi Pengkot Kota Kupang</h1>
          <Foto file="logo-perkemi-ntt.jpg" style={styles.logo} />
        </div>

        {/* Tingkat 1 */}
        <div style={{ ...styles.card, ...styles.cardUtama }}>
          <Foto file={ketuaProvinsi.foto} style={styles.fotoOrang} />
          <div>
            <div style={{ ...styles.nama, color: "#fff" }}>{ketuaProvinsi.nama}</div>
            <div style={{ ...styles.jabatan, color: "#dbe4f5" }}>{ketuaProvinsi.jabatan}</div>
          </div>
        </div>

        {/* Tingkat 2 */}
        <div style={styles.garisTegak} className="st-garis" />
        <div className="st-tiga" style={styles.tiga}>
          {pengurus.map((p) => (
            <div key={p.nama} className="st-item" style={styles.item}>
              <div style={styles.card}>
                <Foto file={p.foto} style={styles.fotoOrang} />
                <div>
                  <div style={styles.nama}>{p.nama}</div>
                  <div style={styles.jabatan}>{p.jabatan}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Tingkat 3 */}
        <div style={styles.garisTegak} className="st-garis" />
        <div style={styles.dojoCard}>
          <Foto file={dojo.foto} style={styles.fotoDojo} />
          <div style={styles.dojoJudul}>{dojo.judul}</div>
        </div>
      </section>

      <style>{`
        .st-tiga { position: relative; }
        .st-tiga::before {
          content: ""; position: absolute; top: 0; left: 16.6%; right: 16.6%;
          border-top: 2px solid #cbd5e1;
        }
        .st-item { position: relative; padding-top: 22px; }
        .st-item::before {
          content: ""; position: absolute; top: 0; left: 50%; height: 22px;
          border-left: 2px solid #cbd5e1;
        }
        @media (max-width: 820px) {
          .st-tiga { flex-direction: column !important; }
          .st-tiga::before, .st-item::before { display: none; }
          .st-item { padding-top: 0; }
        }
      `}</style>
    </PublicLayout>
  );
}

const styles = {
  wrap: { display: "flex", flexDirection: "column", alignItems: "center", padding: "8px 0 32px" },
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, width: "100%", marginBottom: 28, flexWrap: "wrap" },
  title: { flex: 1, minWidth: 240, textAlign: "center", fontSize: 24, fontWeight: 800, color: "#2f4470", margin: 0 },
  logo: { width: 84, height: 84, objectFit: "contain", borderRadius: 8 },

  card: { display: "flex", alignItems: "center", gap: 14, background: "#fff", border: "0.5px solid #e5e7eb", borderRadius: 14, padding: 14, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", height: "100%", boxSizing: "border-box" },
  cardUtama: { background: "#2f4470", maxWidth: 440, height: "auto" },
  nama: { fontSize: 15, fontWeight: 700, color: "#1a1a1a" },
  jabatan: { fontSize: 12, color: "#555", marginTop: 4, lineHeight: 1.5 },
  fotoOrang: { width: 76, height: 90, objectFit: "cover", borderRadius: 8, flexShrink: 0, background: "#e5e7eb" },

  garisTegak: { width: 2, height: 22, background: "#cbd5e1" },
  tiga: { display: "flex", gap: 16, width: "100%" },
  item: { flex: 1, minWidth: 0 },

  dojoCard: { width: "100%", background: "#fff", border: "0.5px solid #e5e7eb", borderRadius: 14, padding: 16, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", textAlign: "center", boxSizing: "border-box" },
  fotoDojo: { display: "block", margin: "0 auto", width: "100%", maxWidth: 420, height: 140, objectFit: "cover", borderRadius: 8, background: "#e5e7eb" },
  dojoJudul: { fontSize: 14, fontWeight: 700, color: "#1a1a1a", marginTop: 10 },

  fotoKosong: { display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: 12, background: "#e5e7eb", borderRadius: 8, flexShrink: 0 },
};