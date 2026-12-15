import { useEffect, useState } from "react";
import PublicLayout from "../components/PublicLayout";
import api from "../api";

const FILTERS = ["Semua", "Akan Datang", "Berlangsung", "Selesai"];

const statusStyle = {
  "Akan Datang": { background: "#FEF3CD", color: "#CA8A04" },
  "Berlangsung": { background: "#DCFCE7", color: "#16A34A" },
  "Selesai": { background: "#F3F4F6", color: "#6B7280" },
};

const formatTanggal = (tgl) =>
  new Date(tgl).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// Berlangsung & Akan Datang di atas (terdekat dulu), Selesai di bawah (terbaru dulu)
const urutkan = (list) => {
  const aktif = list
    .filter((t) => t.status !== "Selesai")
    .sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  const selesai = list
    .filter((t) => t.status === "Selesai")
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
  return [...aktif, ...selesai];
};

export default function TurnamenPublik() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState("Semua");
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    api.get("/publik/turnamen")
      .then((res) => setData(Array.isArray(res.data) ? urutkan(res.data) : []))
      .catch((err) => {
        console.error("Gagal mengambil data pertandingan:", err);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const tampil = data.filter((t) => filter === "Semua" || t.status === filter);
  const brosurUrl = (t) => `${api.defaults.baseURL}${t.brosur}`;

  return (
    <PublicLayout>
      <div style={styles.header}>
        <h1 style={styles.title}>Jadwal Pertandingan</h1>
        <p style={styles.subtitle}>
          Kejuaraan dan kegiatan Kempo yang diselenggarakan atau diikuti Dojo KONI NTT.
        </p>
      </div>

      <div style={styles.filters}>
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={filter === f ? styles.filterActive : styles.filterBtn}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={styles.empty}>Memuat jadwal pertandingan...</div>
      ) : error ? (
        <div style={styles.empty}>Jadwal pertandingan belum bisa dimuat. Coba lagi nanti.</div>
      ) : tampil.length === 0 ? (
        <div style={styles.empty}>
          {filter === "Semua"
            ? "Belum ada pertandingan yang diumumkan."
            : `Tidak ada pertandingan dengan status "${filter}".`}
        </div>
      ) : (
        <div style={styles.grid}>
          {tampil.map((t) => (
            <button key={t.id} style={styles.card} onClick={() => setDetail(t)}>
              <div style={styles.banner}>
                {t.brosur ? (
                  <img src={brosurUrl(t)} alt={t.nama} style={styles.bannerImg} />
                ) : (
                  <span style={styles.bannerIcon}>🏆</span>
                )}
              </div>
              <div style={styles.cardBody}>
                <span style={{ ...styles.pill, ...(statusStyle[t.status] || statusStyle["Selesai"]) }}>
                  {t.status}
                </span>
                <div style={styles.cardTitle}>{t.nama}</div>
                <div style={styles.cardRow}>📅 {formatTanggal(t.tanggal)}</div>
                <div style={styles.cardRow}>📍 {t.lokasi}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {detail && (
        <div style={styles.overlay} onClick={() => setDetail(null)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            {detail.brosur && (
              <div style={styles.modalImgWrap}>
                <img src={brosurUrl(detail)} alt={detail.nama} style={styles.modalImg} />
              </div>
            )}
            <div style={{ padding: 22 }}>
              <span style={{ ...styles.pill, ...(statusStyle[detail.status] || statusStyle["Selesai"]) }}>
                {detail.status}
              </span>
              <div style={styles.modalTitle}>{detail.nama}</div>
              <div style={styles.detailRow}>
                <span style={styles.detailLabel}>Tanggal</span>
                <span>{formatTanggal(detail.tanggal)}</span>
              </div>
              <div style={styles.detailRow}>
                <span style={styles.detailLabel}>Lokasi</span>
                <span>{detail.lokasi}</span>
              </div>
              <div style={{ textAlign: "right", marginTop: 18 }}>
                <button style={styles.closeBtn} onClick={() => setDetail(null)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}

const styles = {
  header: { textAlign: "center", marginBottom: 18 },
  title: { fontSize: 26, fontWeight: 800, color: "#1a1a1a", margin: "0 0 6px" },
  subtitle: { fontSize: 14, color: "#777", margin: 0 },
  filters: { display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 22 },
  filterBtn: { background: "#fff", color: "#555", border: "1px solid #e2e2e2", borderRadius: 20, padding: "7px 16px", fontSize: 13, cursor: "pointer" },
  filterActive: { background: "#1a1a1a", color: "#fff", border: "1px solid #1a1a1a", borderRadius: 20, padding: "7px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  empty: { textAlign: "center", color: "#aaa", padding: 60, background: "#fff", borderRadius: 12, border: "0.5px solid #eee", fontSize: 14 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 },
  card: { background: "#fff", borderRadius: 14, overflow: "hidden", border: "0.5px solid #eee", padding: 0, textAlign: "left", cursor: "pointer", display: "flex", flexDirection: "column", fontFamily: "inherit" },
  banner: { height: 280, background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  bannerImg: { width: "100%", height: "100%", objectFit: "contain" },
  bannerIcon: { fontSize: 40, opacity: 0.85 },
  cardBody: { padding: "14px 16px 18px" },
  pill: { display: "inline-block", fontSize: 11, fontWeight: 700, padding: "4px 12px", borderRadius: 20, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 8 },
  cardRow: { fontSize: 12.5, color: "#666", marginBottom: 5 },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 },
  modal: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 420, maxHeight: "90vh", overflowY: "auto" },
  modalImgWrap: { background: "#f0f0f0" },
  modalImg: { width: "100%", maxHeight: "60vh", objectFit: "contain", display: "block" },
  modalTitle: { fontSize: 18, fontWeight: 700, color: "#1a1a1a", margin: "4px 0 14px" },
  detailRow: { display: "flex", justifyContent: "space-between", gap: 16, padding: "9px 0", borderBottom: "0.5px solid #f0f0f0", fontSize: 13 },
  detailLabel: { color: "#999", flexShrink: 0 },
  closeBtn: { padding: "8px 18px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
};