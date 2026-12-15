import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

const POLLING_MS = 15000; // cek jumlah belum dibaca tiap 15 detik

function waktuRelatif(dibuatPada) {
  if (!dibuatPada) return "";
  const dibuat = new Date(dibuatPada.replace(" ", "T"));
  const detik = Math.floor((Date.now() - dibuat.getTime()) / 1000);
  if (detik < 60) return "Baru saja";
  const menit = Math.floor(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  return `${hari} hari lalu`;
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [jumlah, setJumlah] = useState(0);
  const [list, setList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const wrapRef = useRef(null);

  const ambilJumlah = async () => {
    try {
      const res = await api.get("/notifikasi/jumlah-belum-dibaca");
      setJumlah(res.data?.jumlah || 0);
    } catch (err) {
      // diamkan — jangan ganggu pengguna kalau polling gagal sesekali
    }
  };

  const ambilList = async () => {
    setLoadingList(true);
    try {
      const res = await api.get("/notifikasi");
      setList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Gagal mengambil notifikasi:", err);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    ambilJumlah();
    const interval = setInterval(ambilJumlah, POLLING_MS);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (open) ambilList();
  }, [open]);

  useEffect(() => {
    const handleClickLuar = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickLuar);
    return () => document.removeEventListener("mousedown", handleClickLuar);
  }, []);

  const klikNotif = async (notif) => {
    if (!notif.dibaca) {
      try {
        await api.put(`/notifikasi/${notif.id}/baca`);
      } catch (err) {
        console.error("Gagal menandai notifikasi dibaca:", err);
      }
      setList((prev) => prev.map((n) => (n.id === notif.id ? { ...n, dibaca: true } : n)));
      setJumlah((prev) => Math.max(0, prev - 1));
    }
    setOpen(false);
    if (notif.link) navigate(notif.link);
  };

  const tandaiSemua = async () => {
    try {
      await api.put("/notifikasi/baca-semua");
      setList((prev) => prev.map((n) => ({ ...n, dibaca: true })));
      setJumlah(0);
    } catch (err) {
      console.error("Gagal menandai semua notifikasi:", err);
    }
  };

  return (
    <div style={styles.wrap} ref={wrapRef}>
      <button style={styles.bellBtn} onClick={() => setOpen((v) => !v)} aria-label="Notifikasi">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {jumlah > 0 && <span style={styles.badge}>{jumlah > 9 ? "9+" : jumlah}</span>}
      </button>

      {open && (
        <div style={styles.dropdown}>
          <div style={styles.dropdownHeader}>
            <span style={styles.dropdownTitle}>Notifikasi</span>
            {jumlah > 0 && (
              <button style={styles.btnTandaiSemua} onClick={tandaiSemua}>Tandai semua dibaca</button>
            )}
          </div>
          <div style={styles.dropdownList}>
            {loadingList ? (
              <div style={styles.emptyState}>Memuat...</div>
            ) : list.length === 0 ? (
              <div style={styles.emptyState}>Belum ada notifikasi.</div>
            ) : (
              list.map((n) => (
                <div
                  key={n.id}
                  style={n.dibaca ? styles.item : styles.itemBelumDibaca}
                  onClick={() => klikNotif(n)}
                >
                  {!n.dibaca && <span style={styles.dotBaru} />}
                  <div style={{ flex: 1 }}>
                    <div style={styles.itemJudul}>{n.judul}</div>
                    <div style={styles.itemPesan}>{n.pesan}</div>
                    <div style={styles.itemWaktu}>{waktuRelatif(n.dibuat_pada)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  wrap: { position: "relative" },
  bellBtn: {
    position: "relative", background: "rgba(0,0,0,0.06)", border: "none", borderRadius: 10,
    width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center",
    cursor: "pointer", color: "#555",
  },
  badge: {
    position: "absolute", top: -4, right: -4, background: "#DC2626", color: "#fff",
    fontSize: 10, fontWeight: 700, borderRadius: 20, minWidth: 16, height: 16,
    display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px",
    border: "2px solid #fff",
  },
  dropdown: {
    position: "absolute", top: 46, right: 0, width: 320, maxWidth: "88vw",
    background: "#fff", borderRadius: 12, border: "0.5px solid #eee",
    boxShadow: "0 10px 32px rgba(0,0,0,0.14)", zIndex: 200, overflow: "hidden",
  },
  dropdownHeader: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "12px 14px", borderBottom: "0.5px solid #eee",
  },
  dropdownTitle: { fontSize: 13.5, fontWeight: 700, color: "#1a1a1a" },
  btnTandaiSemua: { background: "none", border: "none", color: "#7C3AED", fontSize: 11.5, fontWeight: 600, cursor: "pointer" },
  dropdownList: { maxHeight: 360, overflowY: "auto" },
  emptyState: { padding: "28px 14px", textAlign: "center", color: "#aaa", fontSize: 12.5 },
  item: { display: "flex", gap: 8, padding: "12px 14px", borderBottom: "0.5px solid #f5f5f5", cursor: "pointer" },
  itemBelumDibaca: { display: "flex", gap: 8, padding: "12px 14px", borderBottom: "0.5px solid #f5f5f5", cursor: "pointer", background: "#FFFBEB" },
  dotBaru: { width: 7, height: 7, borderRadius: "50%", background: "#F5A623", flexShrink: 0, marginTop: 5 },
  itemJudul: { fontSize: 12.5, fontWeight: 700, color: "#1a1a1a" },
  itemPesan: { fontSize: 12, color: "#666", marginTop: 2, lineHeight: 1.4 },
  itemWaktu: { fontSize: 10.5, color: "#aaa", marginTop: 4 },
};