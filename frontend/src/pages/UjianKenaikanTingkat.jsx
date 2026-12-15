import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api";

const menuItems = [
  { icon: "🏠", label: "Dashboard", path: "/dashboard" },
  { icon: "👥", label: "Anggota", path: "/anggota" },
  { icon: "📅", label: "Jadwal", path: "/jadwal" },
  { icon: "🏆", label: "Turnamen", path: "/turnamen" },
  { icon: "💰", label: "Keuangan", path: "/keuangan" },
  { icon: "📝", label: "Pendaftaran", path: "/pendaftaran" },
  { icon: "🥋", label: "Ujian Kenaikan Tingkat", path: "/ujian-kenaikan-tingkat" },
  { icon: "📰", label: "Berita", path: "/berita" },
];

const emptyForm = {
  nama: "",
  tanggal: "",
  lokasi: "",
  tingkatUjian: "",
  penguji: "",
  status: "Akan Datang",
  peserta: "",
};

const statusConfig = {
  "Akan Datang": { bg: "linear-gradient(135deg, #FDB022, #F5A623)", text: "#1a1a1a" },
  "Berlangsung": { bg: "linear-gradient(135deg, #4ADE80, #16A34A)", text: "#fff" },
  "Selesai": { bg: "linear-gradient(135deg, #9CA3AF, #6B7280)", text: "#fff" },
};

const initials = (name) => name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
const avatarColors = ["#F5A623", "#7C3AED", "#16A34A", "#2563EB", "#DC2626", "#CA8A04"];
const avatarColor = (i) => avatarColors[i % avatarColors.length];

const MOBILE_BREAKPOINT = 768;

export default function UjianKenaikanTingkat() {
  const navigate = useNavigate();
  const location = useLocation();

  const [ujian, setUjian] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [menghapus, setMenghapus] = useState(false);

  // ── STATE RESPONSIF (pola sama dengan Keuangan.jsx & Pendaftaran.jsx) ──
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth <= MOBILE_BREAKPOINT : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    fetchUjian();
  }, []);

  const fetchUjian = async () => {
    try {
      const res = await api.get("/ujian-kenaikan-tingkat");
      const data = Array.isArray(res.data) ? res.data : [];
      const formatted = data.map((u) => ({
        ...u,
        peserta: u.peserta ? u.peserta.split(",").map((p) => p.trim()).filter((p) => p) : [],
      }));
      setUjian(formatted);
    } catch (err) {
      console.error("Gagal mengambil data ujian kenaikan tingkat:", err);
      setUjian([]);
    }
  };

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const filtered = ujian.filter((u) =>
    u.nama.toLowerCase().includes(search.toLowerCase())
  );

  const openTambah = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (u) => {
    setEditId(u.id);
    setForm({ ...u, peserta: u.peserta.join(", ") });
    setShowForm(true);
    setDetail(null);
  };

  const handleSimpan = async () => {
    if (!form.nama.trim()) return;
    try {
      const payload = { ...form };

      if (editId) {
        await api.put(`/ujian-kenaikan-tingkat/${editId}`, payload);
      } else {
        await api.post("/ujian-kenaikan-tingkat", payload);
      }

      await fetchUjian();
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
    } catch (err) {
      console.error("Gagal menyimpan ujian kenaikan tingkat:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan data ujian.");
    }
  };

  const handleHapus = async (id) => {
    setMenghapus(true);
    try {
      await api.delete(`/ujian-kenaikan-tingkat/${id}`);
      await fetchUjian();
      setDetail(null);
      setConfirmDelete(null);
    } catch (err) {
      console.error("Gagal menghapus ujian kenaikan tingkat:", err);
      alert(err.response?.data?.detail || "Gagal menghapus data ujian.");
      setConfirmDelete(null);
    } finally {
      setMenghapus(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const formatTanggal = (tgl) =>
    new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div style={styles.page}>
      {/* ── OVERLAY MOBILE ── */}
      {isMobile && sidebarOpen && (
        <div style={styles.overlay} onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── SIDEBAR ── */}
      <aside
        style={{
          ...styles.sidebar,
          ...(isMobile ? styles.sidebarMobile : {}),
          ...(isMobile && sidebarOpen ? styles.sidebarMobileOpen : {}),
        }}
      >
        <div style={styles.sbLogo}>
          <img src="/logo-perkemi.webp" alt="Logo PERKEMI" style={styles.sbLogoImg} />
          <div>
            <div style={styles.sbLogoTitle}><span style={styles.accent}>Perkemi</span></div>
            <div style={styles.sbLogoSub}>Dojo KONI NTT</div>
          </div>
          {isMobile && (
            <button style={styles.sbCloseBtn} onClick={() => setSidebarOpen(false)}>✕</button>
          )}
        </div>

        <nav style={styles.sbMenu}>
          <div style={styles.sbMenuLabel}>MENU</div>
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <div key={item.label} style={isActive ? styles.sbItemActive : styles.sbItem} onClick={() => navigate(item.path)}>
                <span style={isActive ? styles.sbIconActive : styles.sbIcon}>{item.icon}</span>
                <span style={isActive ? styles.sbLabelActive : styles.sbLabel}>{item.label}</span>
              </div>
            );
          })}
        </nav>

        <div style={styles.sbBottom}>
          <button onClick={handleLogout} style={styles.logoutBtn}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Keluar
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main style={isMobile ? styles.mainMobile : styles.main}>
        <div style={styles.topbar}>
          <div style={styles.topbarLeft}>
            {isMobile && (
              <button style={styles.hamburgerBtn} onClick={() => setSidebarOpen(true)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="3" y1="12" x2="21" y2="12"/>
                  <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
              </button>
            )}
            <div>
              <div style={isMobile ? styles.pageTitleMobile : styles.pageTitle}>
                {isMobile ? "Ujian Kenaikan Tingkat" : "Ujian Kenaikan Tingkat"}
              </div>
              {!isMobile && <div style={styles.pageDate}>{today}</div>}
            </div>
          </div>
          <div style={styles.adminBadge}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            {!isMobile && <span>Admin</span>}
          </div>
        </div>

        <div style={isMobile ? styles.contentMobile : styles.content}>
          <div style={isMobile ? styles.toolbarMobile : styles.toolbar}>
            <input
              type="text"
              placeholder="Cari nama ujian..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={isMobile ? styles.searchInputMobile : styles.searchInput}
            />
            <button style={isMobile ? styles.addBtnMobile : styles.addBtn} onClick={openTambah}>
              + Tambah Ujian
            </button>
          </div>

          {filtered.length === 0 ? (
            <div style={styles.emptyState}>Tidak ada ujian kenaikan tingkat ditemukan.</div>
          ) : (
            <div style={isMobile ? styles.cardsGridMobile : styles.cardsGrid}>
              {filtered.map((u) => {
                const cfg = statusConfig[u.status] || statusConfig["Selesai"];
                return (
                  <div key={u.id} style={styles.card}>
                    <div style={{ ...styles.cardBanner, background: cfg.bg }} onClick={() => setDetail(u)}>
                      <span style={styles.cardBannerIcon}>🥋</span>
                      <span style={{ ...styles.cardStatusPill, color: "#1a1a1a", background: "#ffffff" }}>
                        {u.status}
                      </span>
                    </div>
                    <div style={styles.cardBody} onClick={() => setDetail(u)}>
                      <div style={styles.cardTitle}>{u.nama}</div>
                      <div style={styles.cardRow}>
                        <span style={styles.cardIcon}>📅</span> {formatTanggal(u.tanggal)}
                      </div>
                      <div style={styles.cardRow}>
                        <span style={styles.cardIcon}>📍</span> {u.lokasi}
                      </div>
                      {u.tingkatUjian && (
                        <div style={styles.cardRow}>
                          <span style={styles.cardIcon}>🎖️</span> {u.tingkatUjian}
                        </div>
                      )}
                      {u.penguji && (
                        <div style={styles.cardRow}>
                          <span style={styles.cardIcon}>🧑‍🏫</span> {u.penguji}
                        </div>
                      )}
                    </div>
                    <div style={styles.cardFooter}>
                      <div style={styles.avatarStack}>
                        {u.peserta.slice(0, 4).map((p, i) => (
                          <div key={i} style={{ ...styles.avatar, background: avatarColor(i), zIndex: 10 - i }} title={p}>
                            {initials(p)}
                          </div>
                        ))}
                        {u.peserta.length > 4 && (
                          <div style={{ ...styles.avatar, background: "#e5e5e5", color: "#666", zIndex: 5 }}>
                            +{u.peserta.length - 4}
                          </div>
                        )}
                        {u.peserta.length === 0 && <span style={styles.noPeserta}>Belum ada peserta</span>}
                      </div>
                      <div style={styles.cardActions}>
                        <button style={styles.editBtn} onClick={() => openEdit(u)}>Edit</button>
                        <button style={styles.delBtn} onClick={() => setConfirmDelete(u)}>Hapus</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* ── MODAL DETAIL ── */}
      {detail && (
        <div style={styles.modalOverlay} onClick={() => setDetail(null)}>
          <div style={isMobile ? styles.modalBoxMobile : styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ ...styles.modalBanner, background: (statusConfig[detail.status] || statusConfig["Selesai"]).bg }}>
              <span style={{ fontSize: 48 }}>🥋</span>
            </div>
            <div style={{ padding: isMobile ? 18 : 24 }}>
              <div style={styles.modalTitle}>{detail.nama}</div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Tanggal</span><span>{formatTanggal(detail.tanggal)}</span></div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Lokasi</span><span>{detail.lokasi}</span></div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Tingkat Diujikan</span><span>{detail.tingkatUjian || "-"}</span></div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Penguji</span><span>{detail.penguji || "-"}</span></div>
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
        <div style={styles.modalOverlay} onClick={() => !menghapus && setConfirmDelete(null)}>
          <div style={{ ...(isMobile ? styles.modalBoxMobile : { ...styles.modalBox, width: 340 }), textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: isMobile ? 18 : 24 }}>
              <div style={styles.confirmIcon}>!</div>
              <div style={styles.modalTitle}>Hapus ujian ini?</div>
              <p style={styles.confirmText}>
                Ujian <strong>{confirmDelete.nama}</strong> akan dihapus secara permanen dan tidak bisa dikembalikan.
              </p>
              <div style={{ ...styles.modalActions, justifyContent: "center" }}>
                <button style={styles.cancelBtn} onClick={() => setConfirmDelete(null)} disabled={menghapus}>Batal</button>
                <button style={styles.confirmDelBtn} onClick={() => handleHapus(confirmDelete.id)} disabled={menghapus}>
                  {menghapus ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL TAMBAH/EDIT ── */}
      {showForm && (
        <div style={styles.modalOverlay} onClick={() => setShowForm(false)}>
          <div style={isMobile ? styles.modalBoxMobile : styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: isMobile ? 18 : 24 }}>
              <div style={styles.modalTitle}>{editId ? "Edit Ujian Kenaikan Tingkat" : "Tambah Ujian Kenaikan Tingkat"}</div>

              <label style={styles.label}>Nama Ujian</label>
              <input
                style={styles.input}
                placeholder="Ujian Kenaikan Tingkat Agustus 2026"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
              />

              <label style={styles.label}>Tanggal</label>
              <input type="date" style={styles.input} value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />

              <label style={styles.label}>Lokasi</label>
              <input style={styles.input} value={form.lokasi} onChange={(e) => setForm({ ...form, lokasi: e.target.value })} />

              <label style={styles.label}>Tingkat/Sabuk yang Diujikan</label>
              <input
                style={styles.input}
                placeholder="cth: Sabuk Kuning ke Sabuk Hijau"
                value={form.tingkatUjian}
                onChange={(e) => setForm({ ...form, tingkatUjian: e.target.value })}
              />

              <label style={styles.label}>Penguji</label>
              <input
                style={styles.input}
                placeholder="cth: Sensei Yohanes Ratu"
                value={form.penguji}
                onChange={(e) => setForm({ ...form, penguji: e.target.value })}
              />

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

              <div style={styles.modalActions}>
                <button style={styles.cancelBtn} onClick={() => setShowForm(false)}>Batal</button>
                <button style={styles.saveBtn} onClick={handleSimpan}>Simpan</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { display: "flex", minHeight: "100vh", fontFamily: "'Inter','Segoe UI',sans-serif", background: "#f7f7f5" },

  sidebar: { width: 220, background: "#1a1a1a", display: "flex", flexDirection: "column", minHeight: "100vh" },
  sidebarMobile: {
    position: "fixed",
    top: 0,
    left: 0,
    zIndex: 100,
    width: 240,
    transform: "translateX(-100%)",
    transition: "transform 0.25s ease",
    boxShadow: "2px 0 12px rgba(0,0,0,0.25)",
  },
  sidebarMobileOpen: { transform: "translateX(0)" },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 90 },

  sbLogo: { padding: "20px 16px", borderBottom: "1px solid #2a2a2a", display: "flex", alignItems: "center", gap: 10, position: "relative" },
  sbLogoIcon: { width: 36, height: 36, background: "#F5A623", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  sbLogoImg: { width: 40, height: 40, objectFit: "contain", flexShrink: 0 },
  sbLogoTitle: { fontSize: 14, fontWeight: 600, color: "#fff" },
  sbLogoSub: { fontSize: 11, color: "#666", marginTop: 1 },
  sbCloseBtn: { position: "absolute", right: 12, top: 16, background: "none", border: "none", color: "#999", fontSize: 18, cursor: "pointer", lineHeight: 1 },
  accent: { color: "#F5A623" },
  sbMenu: { padding: "12px 8px", flex: 1 },
  sbMenuLabel: { fontSize: 10, color: "#444", padding: "6px 10px 4px", letterSpacing: 1 },
  sbItem: { display: "flex", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 2 },
  sbItemActive: { display: "flex", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 2, background: "#F5A623" },
  sbIcon: { fontSize: 15, width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center" },
  sbIconActive: { fontSize: 15, width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.18)", borderRadius: 8 },
  sbLabel: { fontSize: 13, color: "#777" },
  sbLabelActive: { fontSize: 13, color: "#1a1a1a", fontWeight: 600 },
  sbBottom: { padding: "12px 10px", borderTop: "1px solid #2a2a2a" },
  logoutBtn: { width: "100%", background: "#2a2a2a", border: "none", borderRadius: 7, padding: "9px 12px", color: "#F5A623", fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 },

  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  mainMobile: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", width: "100%" },

  topbar: { background: "#fff", padding: "14px 24px", borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between" },
  topbarLeft: { display: "flex", alignItems: "center", gap: 12 },
  hamburgerBtn: { background: "none", border: "none", padding: 4, cursor: "pointer", display: "flex", alignItems: "center" },
  pageTitle: { fontSize: 18, fontWeight: 600, color: "#1a1a1a" },
  pageTitleMobile: { fontSize: 15, fontWeight: 600, color: "#1a1a1a" },
  pageDate: { fontSize: 12, color: "#aaa", marginTop: 2 },
  adminBadge: { display: "flex", alignItems: "center", gap: 6, background: "#1a1a1a", borderRadius: 20, padding: "6px 14px", fontSize: 12, color: "#F5A623" },

  content: { padding: 20, flex: 1, overflowY: "auto" },
  contentMobile: { padding: "14px 12px", flex: 1, overflowY: "auto" },

  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  toolbarMobile: { display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 },
  searchInput: { flex: 1, maxWidth: 320, padding: "9px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none" },
  searchInputMobile: { width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none", boxSizing: "border-box" },
  addBtn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  addBtnMobile: { width: "100%", background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "12px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer" },

  emptyState: { textAlign: "center", color: "#aaa", padding: 60, background: "#fff", borderRadius: 12, border: "0.5px solid #eee" },

  cardsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 },
  cardsGridMobile: { display: "grid", gridTemplateColumns: "1fr", gap: 12 },

  card: { background: "#fff", borderRadius: 14, overflow: "hidden", border: "0.5px solid #eee", display: "flex", flexDirection: "column" },
  cardBanner: { height: 110, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", overflow: "hidden" },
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

  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16, boxSizing: "border-box" },
  modalBox: { background: "#fff", borderRadius: 14, width: 380, maxHeight: "85vh", overflowY: "auto" },
  modalBoxMobile: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 420, maxHeight: "88vh", overflowY: "auto", boxSizing: "border-box" },
  modalBanner: { height: 140, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" },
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
  confirmIcon: { width: 44, height: 44, borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  confirmText: { fontSize: 13, color: "#666", lineHeight: 1.5, margin: "0 0 4px" },
  confirmDelBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#DC2626", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  noBukti: { fontSize: 12, color: "#bbb", fontStyle: "italic", padding: "8px 0" },
};