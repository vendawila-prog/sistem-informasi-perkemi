import { useEffect, useState } from "react";
import PublicLayout from "../components/PublicLayout";
import api from "../api";

const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export default function JadwalPublik() {
  const [jadwalList, setJadwalList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get("/publik/jadwal")
      .then((res) => setJadwalList(Array.isArray(res.data) ? res.data : []))
      .catch((err) => {
        console.error("Gagal mengambil jadwal:", err);
        setError("Gagal memuat jadwal latihan. Coba muat ulang halaman.");
      })
      .finally(() => setLoading(false));
  }, []);

  const sorted = [...jadwalList].sort((a, b) => HARI.indexOf(a.hari) - HARI.indexOf(b.hari));
  const perHari = HARI.map((h) => ({ hari: h, jadwal: sorted.filter((j) => j.hari === h) }));

  return (
    <PublicLayout>
      <div style={styles.header}>
        <div style={styles.title}>Jadwal Latihan</div>
        <div style={styles.subtitle}>Jadwal latihan rutin Dojo KONI NTT yang sedang aktif</div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {loading ? (
        <div style={styles.loading}>Memuat jadwal...</div>
      ) : sorted.length === 0 ? (
        <div style={styles.empty}>Belum ada jadwal latihan yang dipublikasikan.</div>
      ) : (
        <div style={styles.grid} className="jp-grid">
          {perHari.map(({ hari, jadwal }) => (
            <div key={hari} style={styles.dayCol}>
              <div style={jadwal.length > 0 ? styles.dayHeaderActive : styles.dayHeader}>{hari}</div>
              {jadwal.length === 0 ? (
                <div style={styles.emptyDay}>Tidak ada sesi</div>
              ) : (
                jadwal.map((j) => (
                  <div key={j.id} style={styles.card}>
                    <div style={styles.time}>🕐 {j.waktu_mulai} – {j.waktu_selesai}</div>
                    <div style={styles.meta}>📍 {j.tempat}</div>
                    <div style={styles.meta}>👤 {j.pelatih}</div>
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .jp-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 480px) {
          .jp-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </PublicLayout>
  );
}

const styles = {
  header: { marginBottom: 22 },
  title: { fontSize: 22, fontWeight: 800, color: "#1a1a1a" },
  subtitle: { fontSize: 13, color: "#888", marginTop: 4 },
  errorBox: { background: "#FEE2E2", color: "#DC2626", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 13 },
  loading: { textAlign: "center", padding: "50px 0", color: "#aaa", fontSize: 13 },
  empty: { textAlign: "center", padding: "50px 0", color: "#aaa", fontSize: 13, background: "#fff", borderRadius: 12, border: "0.5px solid #eee" },
  grid: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 10 },
  dayCol: { display: "flex", flexDirection: "column", gap: 8 },
  dayHeader: { background: "#eee", borderRadius: 7, padding: "8px 0", textAlign: "center", fontSize: 12, fontWeight: 600, color: "#999" },
  dayHeaderActive: { background: "#1a1a1a", borderRadius: 7, padding: "8px 0", textAlign: "center", fontSize: 12, fontWeight: 600, color: "#F5A623" },
  emptyDay: { background: "#fafafa", border: "1px dashed #e0e0e0", borderRadius: 8, padding: "20px 8px", textAlign: "center", fontSize: 11, color: "#ccc" },
  card: { background: "#fff", border: "0.5px solid #eee", borderRadius: 8, padding: "10px 10px 8px" },
  time: { fontSize: 12, fontWeight: 600, color: "#1a1a1a", marginBottom: 4 },
  meta: { fontSize: 11, color: "#888", marginBottom: 2 },
};