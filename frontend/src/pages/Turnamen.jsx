import { useState, useEffect } from "react";
import api from "../api";
import Layout from "../components/Layout"; // sesuaikan path sesuai lokasi file kamu

const emptyForm = { nama: "", tanggal: "", lokasi: "", status: "Akan Datang", peserta: "" };

const statusConfig = {
  "Akan Datang": { bg: "linear-gradient(135deg, #FDB022, #F5A623)", text: "#1a1a1a" },
  "Berlangsung": { bg: "linear-gradient(135deg, #4ADE80, #16A34A)", text: "#fff" },
  "Selesai": { bg: "linear-gradient(135deg, #9CA3AF, #6B7280)", text: "#fff" },
};

const initials = (name) => name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
const avatarColors = ["#F5A623", "#7C3AED", "#16A34A", "#2563EB", "#DC2626", "#CA8A04"];
const avatarColor = (i) => avatarColors[i % avatarColors.length];

export default function Turnamen() {
  const [turnamen, setTurnamen] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState(null);
  const [brosurFile, setBrosurFile] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    fetchTurnamen();
  }, []);

  const fetchTurnamen = async () => {
    try {
      const res = await api.get("/turnamen");
      const data = Array.isArray(res.data) ? res.data : [];
      const formatted = data.map((t) => ({
        ...t,
        peserta: t.peserta ? t.peserta.split(",").map((p) => p.trim()).filter((p) => p) : [],
      }));
      setTurnamen(formatted);
    } catch (err) {
      console.error("Gagal mengambil data turnamen:", err);
      setTurnamen([]);
    }
  };

  const filtered = turnamen.filter((t) =>
    t.nama.toLowerCase().includes(search.toLowerCase())
  );

  const openTambah = () => {
    setEditId(null);
    setForm(emptyForm);
    setBrosurFile(null);
    setShowForm(true);
  };

  const openEdit = (t) => {
    setEditId(t.id);
    setForm({ ...t, peserta: t.peserta.join(", ") });
    setBrosurFile(null);
    setShowForm(true);
    setDetail(null);
  };

  const handleSimpan = async () => {
    if (!form.nama.trim()) return;
    try {
      const payload = { ...form };
      let turnamenId = editId;

      if (editId) {
        await api.put(`/turnamen/${editId}`, payload);
      } else {
        const res = await api.post("/turnamen", payload);
        turnamenId = res.data.id;
      }

      if (brosurFile) {
        const formData = new FormData();
        formData.append("file", brosurFile);
        await api.post(`/turnamen/${turnamenId}/brosur`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }

      await fetchTurnamen();
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
      setBrosurFile(null);
    } catch (err) {
      console.error("Gagal menyimpan turnamen:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan turnamen.");
    }
  };

  const handleHapus = async (id) => {
    try {
      await api.delete(`/turnamen/${id}`);
      await fetchTurnamen();
      setDetail(null);
      setConfirmDelete(null);
    } catch (err) {
      console.error("Gagal menghapus turnamen:", err);
      alert(err.response?.data?.detail || "Gagal menghapus turnamen.");
      setConfirmDelete(null);
    }
  };

  const formatTanggal = (tgl) =>
    new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

  return (
    <Layout pageTitle="Turnamen">
      <div style={styles.toolbar}>
        <input
          type="text"
          placeholder="Cari nama turnamen..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.searchInput}
        />
        <button style={styles.addBtn} onClick={openTambah}>+ Tambah Turnamen</button>
      </div>

      {filtered.length === 0 ? (
        <div style={styles.emptyState}>Tidak ada turnamen ditemukan.</div>
      ) : (
        <div style={styles.cardsGrid}>
          {filtered.map((t) => {
            const cfg = statusConfig[t.status] || statusConfig["Selesai"];
            return (
              <div key={t.id} style={styles.card}>
                <div style={{ ...styles.cardBanner, background: cfg.bg, overflow: "hidden" }} onClick={() => setDetail(t)}>
                  {t.brosur ? (
                    <img
                      src={`${api.defaults.baseURL}${t.brosur}`}
                      alt={t.nama}
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  ) : (
                    <span style={styles.cardBannerIcon}>🏆</span>
                  )}
                  <span style={{ ...styles.cardStatusPill, color: "#1a1a1a", background: "#ffffff" }}>
                    {t.status}
                  </span>
                </div>
                <div style={styles.cardBody} onClick={() => setDetail(t)}>
                  <div style={styles.cardTitle}>{t.nama}</div>
                  <div style={styles.cardRow}>
                    <span style={styles.cardIcon}>📅</span> {formatTanggal(t.tanggal)}
                  </div>
                  <div style={styles.cardRow}>
                    <span style={styles.cardIcon}>📍</span> {t.lokasi}
                  </div>
                </div>
                <div style={styles.cardFooter}>
                  <div style={styles.avatarStack}>
                    {t.peserta.slice(0, 4).map((p, i) => (
                      <div key={i} style={{ ...styles.avatar, background: avatarColor(i), zIndex: 10 - i }} title={p}>
                        {initials(p)}
                      </div>
                    ))}
                    {t.peserta.length > 4 && (
                      <div style={{ ...styles.avatar, background: "#e5e5e5", color: "#666", zIndex: 5 }}>
                        +{t.peserta.length - 4}
                      </div>
                    )}
                    {t.peserta.length === 0 && <span style={styles.noPeserta}>Belum ada peserta</span>}
                  </div>
                  <div style={styles.cardActions}>
                    <button style={styles.editBtn} onClick={() => openEdit(t)}>Edit</button>
                    <button style={styles.delBtn} onClick={() => setConfirmDelete(t)}>Hapus</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── MODAL DETAIL ── */}
      {detail && (
        <div style={styles.modalOverlay} onClick={() => setDetail(null)}>
          <div style={styles.modalBox} className="tn-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ ...styles.modalBanner, background: (statusConfig[detail.status] || statusConfig["Selesai"]).bg, overflow: "hidden" }}>
              {detail.brosur ? (
                <img
                  src={`${api.defaults.baseURL}${detail.brosur}`}
                  alt={detail.nama}
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              ) : (
                <span style={styles.cardBannerIcon}>🏆</span>
              )}
            </div>
            <div style={{ padding: 24 }}>
              <div style={styles.modalTitle}>{detail.nama}</div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Tanggal</span><span>{formatTanggal(detail.tanggal)}</span></div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Lokasi</span><span>{detail.lokasi}</span></div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Status</span><span>{detail.status}</span></div>

              <div style={{ marginTop: 14, fontSize: 12, color: "#999", marginBottom: 6 }}>Peserta ({detail.peserta.length})</div>
              <div style={styles.pesertaList}>
                {detail.peserta.length === 0 ? (
                  <div style={styles.noBukti}>Belum ada peserta terdaftar.</div>
                ) : (
                  detail.peserta.map((p, i) => (
                    <div key={i} style={styles.pesertaItem}>
                      <div style={{ ...styles.avatar, background: avatarColor(i), width: 24, height: 24, fontSize: 10 }}>{initials(p)}</div>
                      {p}
                    </div>
                  ))
                )}
              </div>

              <div style={styles.modalActions}>
                <button style={styles.cancelBtn} onClick={() => setDetail(null)}>Tutup</button>
                <button style={styles.saveBtn} onClick={() => openEdit(detail)}>Edit</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL KONFIRMASI HAPUS ── */}
      {confirmDelete && (
        <div style={styles.modalOverlay} onClick={() => setConfirmDelete(null)}>
          <div style={{ ...styles.modalBox, width: 340 }} className="tn-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: 24, textAlign: "center" }}>
              <div style={styles.confirmIcon}>!</div>
              <div style={styles.modalTitle}>Hapus turnamen ini?</div>
              <p style={styles.confirmText}>
                Data <strong>{confirmDelete.nama}</strong> akan dihapus secara permanen dan tidak bisa dikembalikan.
              </p>
              <div style={styles.modalActions}>
                <button style={styles.cancelBtn} onClick={() => setConfirmDelete(null)}>Batal</button>
                <button style={styles.confirmDelBtn} onClick={() => handleHapus(confirmDelete.id)}>Ya, Hapus</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL TAMBAH/EDIT ── */}
      {showForm && (
        <div style={styles.modalOverlay} onClick={() => setShowForm(false)}>
          <div style={styles.modalBox} className="tn-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: 24 }}>
              <div style={styles.modalTitle}>{editId ? "Edit Turnamen" : "Tambah Turnamen"}</div>

              <label style={styles.label}>Nama Turnamen</label>
              <input style={styles.input} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} />

              <label style={styles.label}>Tanggal</label>
              <input type="date" style={styles.input} value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />

              <label style={styles.label}>Lokasi</label>
              <input style={styles.input} value={form.lokasi} onChange={(e) => setForm({ ...form, lokasi: e.target.value })} />

              <label style={styles.label}>Status</label>
              <select style={styles.input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option>Akan Datang</option><option>Berlangsung</option><option>Selesai</option>
              </select>

              <label style={styles.label}>Peserta (pisahkan dengan koma)</label>
              <textarea
                style={{ ...styles.input, minHeight: 60, resize: "vertical" }}
                placeholder="Yohanes Ratu, Maria Tefa, ..."
                value={form.peserta}
                onChange={(e) => setForm({ ...form, peserta: e.target.value })}
              />
              <label style={styles.label}>Brosur/Poster Turnamen</label>
              <input
                type="file"
                accept="image/*"
                style={styles.input}
                onChange={(e) => setBrosurFile(e.target.files[0])}
              />
              {form.brosur && !brosurFile && (
                <img
                  src={`${api.defaults.baseURL}${form.brosur}`}
                  alt="Brosur saat ini"
                  style={{ width: "100%", marginTop: 8, borderRadius: 8 }}
                />
              )}
              <div style={styles.modalActions}>
                <button style={styles.cancelBtn} onClick={() => setShowForm(false)}>Batal</button>
                <button style={styles.saveBtn} onClick={handleSimpan}>Simpan</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 480px) {
          .tn-modal { width: 92vw !important; max-width: 92vw !important; }
        }
      `}</style>
    </Layout>
  );
}

const styles = {
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 },
  searchInput: { flex: 1, maxWidth: 320, padding: "9px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none" },
  addBtn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  emptyState: { textAlign: "center", color: "#aaa", padding: 60, background: "#fff", borderRadius: 12, border: "0.5px solid #eee" },
  cardsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 },
  card: { background: "#fff", borderRadius: 14, overflow: "hidden", border: "0.5px solid #eee", display: "flex", flexDirection: "column" },
  cardBanner: { height: 320, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", overflow: "hidden", background: "#f0f0f0" },
  cardBannerIcon: { fontSize: 34, opacity: 0.9 },
  cardStatusPill: { position: "absolute", top: 10, right: 10, fontSize: 10, fontWeight: 700, padding: "4px 12px", borderRadius: 20, boxShadow: "0 2px 6px rgba(0,0,0,0.25)" },
  cardBody: { padding: "14px 16px 6px", cursor: "pointer" },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 8 },
  cardRow: { fontSize: 12.5, color: "#666", marginBottom: 5, display: "flex", alignItems: "center", gap: 6 },
  cardIcon: { fontSize: 13 },
  cardFooter: { padding: "10px 16px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "0.5px solid #f5f5f5", marginTop: 8, paddingTop: 12 },
  avatarStack: { display: "flex", alignItems: "center" },
  avatar: { width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "#fff", border: "2px solid #fff", marginLeft: -8 },
  noPeserta: { fontSize: 11, color: "#bbb", fontStyle: "italic" },
  cardActions: { display: "flex", gap: 6 },
  editBtn: { background: "#EDE9FE", color: "#7C3AED", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer" },
  delBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer" },
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 },
  modalBox: { background: "#fff", borderRadius: 14, width: 380, maxHeight: "85vh", overflowY: "auto" },
  modalBanner: { height: 400, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: "#f0f0f0" },
  modalTitle: { fontSize: 17, fontWeight: 700, marginBottom: 14, color: "#1a1a1a" },
  label: { display: "block", fontSize: 12, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
  modalActions: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 },
  cancelBtn: { padding: "8px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
  saveBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#F5A623", color: "#1a1a1a", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  detailRow: { display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "0.5px solid #f0f0f0", fontSize: 13 },
  detailLabel: { color: "#999" },
  pesertaList: { display: "flex", flexDirection: "column", gap: 8, maxHeight: 140, overflowY: "auto" },
  pesertaItem: { display: "flex", alignItems: "center", gap: 8, background: "#f7f7f5", borderRadius: 6, padding: "6px 10px", fontSize: 12, color: "#333" },
  noBukti: { fontSize: 12, color: "#bbb", fontStyle: "italic", padding: "8px 0" },
  confirmIcon: { width: 44, height: 44, borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  confirmText: { fontSize: 13, color: "#666", lineHeight: 1.5, margin: "0 0 4px" },
  confirmDelBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#DC2626", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
};