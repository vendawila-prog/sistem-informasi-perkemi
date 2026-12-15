import { useState, useEffect, useCallback } from "react";
import api from "../api";

/**
 * Komentar + pencatat pembaca untuk satu berita.
 *
 * Props:
 *  - beritaId : id berita yang sedang dibuka
 *  - peran    : "admin" | "kenshi" | "publik"
 *               admin  -> bisa menghapus komentar
 *               kenshi -> nama diambil otomatis dari akun
 *               publik -> wajib isi nama
 *
 * Pakai: <KomentarBerita beritaId={berita.id} peran="kenshi" />
 * Komponen dipasang di dalam detail berita, jadi pembaca tercatat saat detail dibuka.
 */
const WARNA_PERAN = {
  admin: { bg: "#1a1a1a", fg: "#F5A623", label: "Admin" },
  kenshi: { bg: "#FEF3CD", fg: "#CA8A04", label: "Kenshi" },
  publik: { bg: "#F1F1F1", fg: "#777", label: "Pengunjung" },
};

function waktuRelatif(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const selisih = (Date.now() - d.getTime()) / 1000;
  if (selisih < 60) return "baru saja";
  if (selisih < 3600) return `${Math.floor(selisih / 60)} menit lalu`;
  if (selisih < 86400) return `${Math.floor(selisih / 3600)} jam lalu`;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export default function KomentarBerita({ beritaId, peran = "publik" }) {
  const [daftar, setDaftar] = useState([]);
  const [isi, setIsi] = useState("");
  const [nama, setNama] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, jangan ditampilkan
  const [kirim, setKirim] = useState(false);
  const [pesan, setPesan] = useState(null);

  const muat = useCallback(async () => {
    try {
      const res = await api.get(`/berita/${beritaId}/komentar`);
      setDaftar(res.data);
    } catch (e) {
      console.error("Gagal memuat komentar:", e);
    }
  }, [beritaId]);

  useEffect(() => {
    if (!beritaId) return;
    muat();
    api.post(`/berita/${beritaId}/dilihat`).catch(() => {}); // catat pembaca (1x per hari per pembaca)
  }, [beritaId, muat]);

  const kirimKomentar = async (e) => {
    e.preventDefault();
    setPesan(null);
    if (!isi.trim()) return;
    if (peran === "publik" && nama.trim().length < 2) {
      setPesan({ jenis: "err", teks: "Nama wajib diisi." });
      return;
    }
    setKirim(true);
    try {
      await api.post(`/berita/${beritaId}/komentar`, {
        isi: isi.trim(),
        nama: peran === "publik" ? nama.trim() : undefined,
        website,
      });
      setIsi("");
      setPesan({ jenis: "ok", teks: "Komentar terkirim." });
      muat();
    } catch (err) {
      const d = err?.response?.data?.detail;
      setPesan({ jenis: "err", teks: typeof d === "string" ? d : "Gagal mengirim komentar." });
    } finally {
      setKirim(false);
    }
  };

  const hapus = async (id) => {
    if (!window.confirm("Hapus komentar ini?")) return;
    try {
      await api.delete(`/komentar/${id}`);
      setDaftar((d) => d.filter((k) => k.id !== id));
    } catch (e) {
      alert("Gagal menghapus komentar.");
    }
  };

  return (
    <div style={s.wrap}>
      <div style={s.judul}>Komentar ({daftar.length})</div>

      <form onSubmit={kirimKomentar} style={s.form}>
        {peran === "publik" && (
          <input
            style={s.input}
            placeholder="Nama Anda"
            value={nama}
            maxLength={60}
            onChange={(e) => setNama(e.target.value)}
          />
        )}
        <textarea
          style={{ ...s.input, minHeight: 70, resize: "vertical" }}
          placeholder="Tulis komentar..."
          value={isi}
          maxLength={500}
          onChange={(e) => setIsi(e.target.value)}
        />
        {/* honeypot anti-bot: tersembunyi dari manusia */}
        <input
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: "absolute", left: "-9999px", height: 0, opacity: 0 }}
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
        <div style={s.baris}>
          <span style={s.hitung}>{isi.length}/500</span>
          <button type="submit" disabled={kirim || !isi.trim()} style={{ ...s.btn, opacity: kirim || !isi.trim() ? 0.5 : 1 }}>
            {kirim ? "Mengirim..." : "Kirim"}
          </button>
        </div>
        {pesan && <div style={{ ...s.pesan, color: pesan.jenis === "ok" ? "#16A34A" : "#DC2626" }}>{pesan.teks}</div>}
      </form>

      {daftar.length === 0 ? (
        <div style={s.kosong}>Belum ada komentar. Jadilah yang pertama.</div>
      ) : (
        daftar.map((k) => {
          const w = WARNA_PERAN[k.peran] || WARNA_PERAN.publik;
          return (
            <div key={k.id} style={s.item}>
              <div style={s.itemHead}>
                <strong style={{ fontSize: 13 }}>{k.nama}</strong>
                <span style={{ ...s.badge, background: w.bg, color: w.fg }}>{w.label}</span>
                <span style={s.waktu}>{waktuRelatif(k.dibuat_pada)}</span>
                {peran === "admin" && (
                  <button onClick={() => hapus(k.id)} style={s.hapus} title="Hapus komentar">
                    Hapus
                  </button>
                )}
              </div>
              <div style={s.isi}>{k.isi}</div>
            </div>
          );
        })
      )}
    </div>
  );
}

const s = {
  wrap: { marginTop: 20, paddingTop: 16, borderTop: "0.5px solid #eee" },
  judul: { fontSize: 14, fontWeight: 600, color: "#1a1a1a", marginBottom: 12 },
  form: { position: "relative", display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 },
  input: { width: "100%", boxSizing: "border-box", padding: "8px 10px", fontSize: 13, border: "0.5px solid #ddd", borderRadius: 8, fontFamily: "inherit" },
  baris: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  hitung: { fontSize: 11, color: "#aaa" },
  btn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "7px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  pesan: { fontSize: 12 },
  kosong: { fontSize: 12, color: "#aaa", textAlign: "center", padding: "12px 0" },
  item: { padding: "10px 0", borderBottom: "0.5px solid #f2f2f2" },
  itemHead: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 },
  badge: { fontSize: 10, fontWeight: 600, padding: "1px 8px", borderRadius: 20 },
  waktu: { fontSize: 11, color: "#aaa" },
  hapus: { marginLeft: "auto", background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "2px 10px", fontSize: 11, cursor: "pointer" },
  isi: { fontSize: 13, color: "#333", lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" },
};