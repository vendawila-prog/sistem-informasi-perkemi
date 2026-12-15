import { useEffect, useState } from "react";
import PublicLayout from "../components/PublicLayout";
import api from "../api";
import KomentarBerita from "./komentarberita";

export default function BeritaPublik() {
  const [berita, setBerita] = useState([]);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/publik/berita")
      .then((res) => setBerita(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.error("Gagal mengambil berita:", err))
      .finally(() => setLoading(false));
  }, []);

  const formatTanggal = (tgl) =>
    tgl ? new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "";

  const ringkas = (teks, panjang = 100) =>
    teks && teks.length > panjang ? teks.slice(0, panjang) + "…" : teks;

  return (
    <PublicLayout>
      <div style={styles.header}>
        <div style={styles.title}>Berita & Informasi</div>
        <div style={styles.subtitle}>Kabar terbaru seputar kegiatan Dojo KONI NTT</div>
      </div>

      {loading ? (
        <div style={styles.loading}>Memuat berita...</div>
      ) : berita.length === 0 ? (
        <div style={styles.empty}>Belum ada berita yang dipublikasikan.</div>
      ) : (
        <div style={styles.grid} className="bp-grid">
          {berita.map((b) => (
            <div key={b.id} style={styles.card} onClick={() => setDetail(b)}>
              <div style={b.gambar ? styles.bannerAuto : styles.banner}>
                {b.gambar ? (
                  <img src={`${api.defaults.baseURL}${b.gambar}`} alt={b.judul} style={styles.bannerImg} />
                ) : (
                  <span style={{ fontSize: 30 }}>📰</span>
                )}
              </div>
              <div style={styles.body}>
                <div style={styles.cardTitle}>{b.judul}</div>
                <div style={styles.cardMeta}>
                  📅 {formatTanggal(b.tanggal)}{b.penulis ? ` · ✍️ ${b.penulis}` : ""}
                </div>
                <div style={styles.excerpt}>{ringkas(b.isi)}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {detail && (
        <div style={styles.overlay} onClick={() => setDetail(null)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={detail.gambar ? styles.modalBannerAuto : styles.modalBanner}>
              {detail.gambar ? (
                <img src={`${api.defaults.baseURL}${detail.gambar}`} alt={detail.judul} style={styles.bannerImg} />
              ) : (
                <span style={{ fontSize: 34 }}>📰</span>
              )}
            </div>
            <div style={{ padding: 24 }}>
              <div style={styles.modalTitle}>{detail.judul}</div>
              <div style={styles.cardMeta}>
                📅 {formatTanggal(detail.tanggal)}{detail.penulis ? ` · ✍️ ${detail.penulis}` : ""}
              </div>
              {detail.link && (
                <a href={detail.link} target="_blank" rel="noopener noreferrer" style={styles.link}>
                  🔗 Buka sumber asli
                </a>
              )}
              <div style={styles.isi}>{detail.isi}</div>
              <KomentarBerita beritaId={detail.id} peran="publik" />
              <button style={styles.closeBtn} onClick={() => setDetail(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 720px) {
          .bp-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </PublicLayout>
  );
}

const styles = {
  header: { marginBottom: 22 },
  title: { fontSize: 22, fontWeight: 800, color: "#1a1a1a" },
  subtitle: { fontSize: 13, color: "#888", marginTop: 4 },
  loading: { textAlign: "center", padding: "50px 0", color: "#aaa", fontSize: 13 },
  empty: { textAlign: "center", padding: "50px 0", color: "#aaa", fontSize: 13, background: "#fff", borderRadius: 12, border: "0.5px solid #eee" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 },
  card: { background: "#fff", borderRadius: 14, overflow: "hidden", border: "0.5px solid #eee", cursor: "pointer" },
  banner: { height: 150, background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center" },
  bannerAuto: { background: "#f0f0f0", display: "flex" },
  bannerImg: { width: "100%", height: "auto", display: "block" },
  body: { padding: "14px 16px 16px" },
  cardTitle: { fontSize: 14.5, fontWeight: 700, color: "#1a1a1a", marginBottom: 6 },
  cardMeta: { fontSize: 11.5, color: "#999", marginBottom: 6 },
  excerpt: { fontSize: 12.5, color: "#777", lineHeight: 1.5 },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 },
  modal: { background: "#fff", borderRadius: 16, width: "100%", maxWidth: 460, maxHeight: "85vh", overflowY: "auto" },
  modalBanner: { height: 200, background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center" },
  modalBannerAuto: { background: "#f0f0f0", display: "flex", maxHeight: "60vh", overflow: "hidden" },
  modalTitle: { fontSize: 17, fontWeight: 700, color: "#1a1a1a", marginBottom: 6 },
  link: { display: "inline-block", marginTop: 4, marginBottom: 10, fontSize: 12.5, color: "#7C3AED", fontWeight: 600, textDecoration: "none" },
  isi: { fontSize: 13, color: "#333", lineHeight: 1.7, whiteSpace: "pre-wrap", marginTop: 8 },
  closeBtn: { marginTop: 20, padding: "9px 18px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
};