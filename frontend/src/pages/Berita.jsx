import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api";
import KomentarBerita from "./komentarberita";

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

const emptyForm = { judul: "", tanggal: "", penulis: "", isi: "", link: "" };

const MOBILE_BREAKPOINT = 768;

export default function Berita() {
  const navigate = useNavigate();
  const location = useLocation();

  const [berita, setBerita] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState(null);
  const [gambarFile, setGambarFile] = useState(null);
  const [hapusTarget, setHapusTarget] = useState(null); // berita yang menunggu konfirmasi hapus
  const [menghapus, setMenghapus] = useState(false);

  // ── STATE RESPONSIF (pola sama dengan halaman lain) ──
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
    fetchBerita();
  }, []);

  const fetchBerita = async () => {
    try {
      const res = await api.get("/berita");
      setBerita(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Gagal mengambil data berita:", err);
      setBerita([]);
    }
  };

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const filtered = berita.filter((b) =>
    b.judul.toLowerCase().includes(search.toLowerCase())
  );

  const openTambah = () => {
    setEditId(null);
    setForm(emptyForm);
    setGambarFile(null);
    setShowForm(true);
  };

  const openEdit = (b) => {
    setEditId(b.id);
    setForm({ ...emptyForm, ...b });
    setGambarFile(null);
    setShowForm(true);
    setDetail(null);
  };

  const handleSimpan = async () => {
    if (!form.judul.trim()) return;
    try {
      const payload = { ...form };
      let beritaId = editId;

      if (editId) {
        await api.put(`/berita/${editId}`, payload);
      } else {
        const res = await api.post("/berita", payload);
        beritaId = res.data.id;
      }

      if (gambarFile) {
        const formData = new FormData();
        formData.append("file", gambarFile);
        await api.post(`/berita/${beritaId}/gambar`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }

      await fetchBerita();
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
      setGambarFile(null);
    } catch (err) {
      console.error("Gagal menyimpan berita:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan berita.");
    }
  };

  // Tombol Hapus hanya membuka kotak konfirmasi; penghapusan dilakukan di konfirmasiHapus
  const handleHapus = (id) => {
    const b = berita.find((x) => x.id === id);
    if (b) setHapusTarget(b);
  };

  const konfirmasiHapus = async () => {
    if (!hapusTarget) return;
    setMenghapus(true);
    try {
      await api.delete(`/berita/${hapusTarget.id}`);
      await fetchBerita();
      setDetail(null);
      setHapusTarget(null);
    } catch (err) {
      console.error("Gagal menghapus berita:", err);
      alert(err.response?.data?.detail || "Gagal menghapus berita.");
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

  const ringkas = (teks, panjang = 90) =>
    teks && teks.length > panjang ? teks.slice(0, panjang) + "…" : teks;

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
              <div style={isMobile ? styles.pageTitleMobile : styles.pageTitle}>Berita</div>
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
              placeholder="Cari judul berita..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={isMobile ? styles.searchInputMobile : styles.searchInput}
            />
            <button style={isMobile ? styles.addBtnMobile : styles.addBtn} onClick={openTambah}>
              + Tambah Berita
            </button>
          </div>

          {filtered.length === 0 ? (
            <div style={styles.emptyState}>Tidak ada berita ditemukan.</div>
          ) : (
            <div style={isMobile ? styles.cardsGridMobile : styles.cardsGrid}>
              {filtered.map((b) => (
                <div key={b.id} style={styles.card}>
                  <div style={b.gambar ? styles.cardBannerAuto : styles.cardBanner} onClick={() => setDetail(b)}>
                    {b.gambar ? (
                      <img
                        src={`${api.defaults.baseURL}${b.gambar}`}
                        alt={b.judul}
                        /* FIX: tinggi kotak mengikuti bentuk asli gambar (height: auto)
                           supaya poster tampil utuh dan proporsional, tidak dipotong
                           dan tidak dipaksa kecil di dalam kotak berukuran tetap. */
                        style={styles.cardBannerImg}
                      />
                    ) : (
                      <span style={styles.cardBannerIcon}>📰</span>
                    )}
                  </div>
                  <div style={styles.cardBody} onClick={() => setDetail(b)}>
                    <div style={styles.cardTitle}>{b.judul}</div>
                    <div style={styles.cardRow}>
                      <span style={styles.cardIcon}>📅</span> {formatTanggal(b.tanggal)}
                    </div>
                    {b.penulis && (
                      <div style={styles.cardRow}>
                        <span style={styles.cardIcon}>✍️</span> {b.penulis}
                      </div>
                    )}
                    <div style={styles.cardExcerpt}>{ringkas(b.isi)}</div>
                  </div>
                  <div style={styles.cardFooter}>
                    <div style={styles.cardActions}>
                      <button style={styles.editBtn} onClick={() => openEdit(b)}>Edit</button>
                      <button style={styles.delBtn} onClick={() => handleHapus(b.id)}>Hapus</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* ── MODAL DETAIL ── */}
      {detail && (
        <div style={styles.modalOverlay} onClick={() => setDetail(null)}>
          <div style={isMobile ? styles.modalBoxMobile : styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={
              detail.gambar
                ? (isMobile ? styles.modalBannerAutoMobile : styles.modalBannerAuto)
                : (isMobile ? styles.modalBannerMobile : styles.modalBanner)
            }>
              {detail.gambar ? (
                <img
                  src={`${api.defaults.baseURL}${detail.gambar}`}
                  alt={detail.judul}
                  /* FIX: sama seperti di atas — tinggi menyesuaikan gambar asli */
                  style={styles.cardBannerImg}
                />
              ) : (
                <span style={styles.cardBannerIcon}>📰</span>
              )}
            </div>
            <div style={{ padding: isMobile ? 18 : 24 }}>
              <div style={styles.modalTitle}>{detail.judul}</div>
              <div style={styles.detailRow}><span style={styles.detailLabel}>Tanggal</span><span>{formatTanggal(detail.tanggal)}</span></div>
              {detail.penulis && (
                <div style={styles.detailRow}><span style={styles.detailLabel}>Penulis</span><span>{detail.penulis}</span></div>
              )}
              {detail.link && (
                <div style={styles.detailRow}>
                  <span style={styles.detailLabel}>Sumber</span>
                  <a href={detail.link} target="_blank" rel="noopener noreferrer" style={styles.sumberLink}>
                    🔗 Buka link asli
                  </a>
                </div>
              )}
              <div style={{ marginTop: 14, fontSize: 12, color: "#999", marginBottom: 6 }}>Isi Berita</div>
              <div style={styles.isiBerita}>{detail.isi}</div>

              <KomentarBerita beritaId={detail.id} peran="admin" />

              <div style={styles.modalActions}>
                <button style={styles.cancelBtn} onClick={() => setDetail(null)}>Tutup</button>
                <button style={styles.saveBtn} onClick={() => openEdit(detail)}>Edit</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL KONFIRMASI HAPUS ── */}
      {hapusTarget && (
        <div style={styles.confirmOverlay} onClick={() => !menghapus && setHapusTarget(null)}>
          <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.confirmIcon}>🗑️</div>
            <div style={styles.confirmTitle}>Hapus berita ini?</div>
            <div style={styles.confirmName}>{hapusTarget.judul}</div>
            <div style={styles.confirmText}>
              Semua komentar dan statistik pembaca berita ini ikut terhapus dan tidak bisa dikembalikan.
            </div>
            <div style={styles.confirmActions}>
              <button style={{ ...styles.cancelBtn, flex: 1 }} onClick={() => setHapusTarget(null)} disabled={menghapus}>Batal</button>
              <button style={{ ...styles.confirmDelBtn, opacity: menghapus ? 0.6 : 1 }} onClick={konfirmasiHapus} disabled={menghapus}>
                {menghapus ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL TAMBAH/EDIT ── */}
      {showForm && (
        <div style={styles.modalOverlay} onClick={() => setShowForm(false)}>
          <div style={isMobile ? styles.modalBoxMobile : styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: isMobile ? 18 : 24 }}>
              <div style={styles.modalTitle}>{editId ? "Edit Berita" : "Tambah Berita"}</div>

              <label style={styles.label}>Judul Berita</label>
              <input style={styles.input} value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })} />

              <label style={styles.label}>Tanggal</label>
              <input type="date" style={styles.input} value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />

              <label style={styles.label}>Penulis</label>
              <input style={styles.input} value={form.penulis} onChange={(e) => setForm({ ...form, penulis: e.target.value })} />

              <label style={styles.label}>Isi Berita</label>
              <textarea
                style={{ ...styles.input, minHeight: 100, resize: "vertical" }}
                placeholder="Tulis isi berita di sini..."
                value={form.isi}
                onChange={(e) => setForm({ ...form, isi: e.target.value })}
              />

              <label style={styles.label}>Link Sumber Berita (opsional)</label>
              <input
                type="url"
                placeholder="https://..."
                style={styles.input}
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
              />

              <label style={styles.label}>Gambar Berita</label>
              <input
                type="file"
                accept="image/*"
                style={styles.input}
                onChange={(e) => setGambarFile(e.target.files[0])}
              />
              {form.gambar && !gambarFile && (
                <img
                  src={`${api.defaults.baseURL}${form.gambar}`}
                  alt="Gambar saat ini"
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
  pageTitleMobile: { fontSize: 16, fontWeight: 600, color: "#1a1a1a" },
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
  cardBanner: { height: 160, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "#f0f0f0" },
  cardBannerAuto: { position: "relative", display: "flex", cursor: "pointer", background: "#f0f0f0" },
  cardBannerImg: { width: "100%", height: "auto", display: "block" },
  cardBannerIcon: { fontSize: 34, opacity: 0.9 },
  cardBody: { padding: "14px 16px 6px", cursor: "pointer" },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 8 },
  cardRow: { fontSize: 12.5, color: "#666", marginBottom: 5, display: "flex", alignItems: "center", gap: 6 },
  cardIcon: { fontSize: 13 },
  cardExcerpt: { fontSize: 12.5, color: "#888", marginTop: 6, lineHeight: 1.5 },
  cardFooter: { padding: "10px 16px 16px", display: "flex", alignItems: "center", justifyContent: "flex-end", borderTop: "0.5px solid #f5f5f5", marginTop: 8, paddingTop: 12 },
  cardActions: { display: "flex", gap: 6 },
  editBtn: { background: "#EDE9FE", color: "#7C3AED", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer" },
  delBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer" },

  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16, boxSizing: "border-box" },
  modalBox: { background: "#fff", borderRadius: 14, width: 380, maxHeight: "85vh", overflowY: "auto" },
  modalBoxMobile: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 420, maxHeight: "88vh", overflowY: "auto", boxSizing: "border-box" },
  modalBanner: { height: 220, display: "flex", alignItems: "center", justifyContent: "center", background: "#f0f0f0" },
  modalBannerMobile: { height: 160, display: "flex", alignItems: "center", justifyContent: "center", background: "#f0f0f0" },
  modalBannerAuto: { display: "flex", background: "#f0f0f0", maxHeight: "60vh", overflow: "hidden" },
  modalBannerAutoMobile: { display: "flex", background: "#f0f0f0", maxHeight: "50vh", overflow: "hidden" },
  modalTitle: { fontSize: 17, fontWeight: 700, marginBottom: 14, color: "#1a1a1a" },
  label: { display: "block", fontSize: 12, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
  modalActions: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 },
  cancelBtn: { padding: "8px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
  saveBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#F5A623", color: "#1a1a1a", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  detailRow: { display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "0.5px solid #f0f0f0", fontSize: 13 },
  detailLabel: { color: "#999" },
  isiBerita: { fontSize: 13, color: "#333", lineHeight: 1.6, whiteSpace: "pre-wrap" },
  confirmOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16, boxSizing: "border-box" },
  confirmBox: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 340, padding: "24px 22px 20px", textAlign: "center", boxSizing: "border-box" },
  confirmIcon: { width: 48, height: 48, borderRadius: "50%", background: "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, margin: "0 auto 12px" },
  confirmTitle: { fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginBottom: 6 },
  confirmName: { fontSize: 13, fontWeight: 600, color: "#444", marginBottom: 8, wordBreak: "break-word" },
  confirmText: { fontSize: 12.5, color: "#888", lineHeight: 1.5 },
  confirmActions: { display: "flex", gap: 8, marginTop: 20 },
  confirmDelBtn: { flex: 1, padding: "9px 16px", borderRadius: 7, border: "none", background: "#DC2626", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  sumberLink: { color: "#7C3AED", fontWeight: 600, textDecoration: "none" },
};