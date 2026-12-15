import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import NotificationBell from "../components/NotificationBell"; // ← BARU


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

const MOBILE_BREAKPOINT = 768;

// ── Badge status pembayaran ──
const badgeBayar = (status) => {
  switch (status) {
    case "Lunas":
      return styles.badgeHijau;
    case "Menunggu Verifikasi":
      return styles.badgeKuning;
    case "Ditolak":
      return styles.badgeMerah;
    default: // "Belum Bayar"
      return styles.badgeAbu;
  }
};

export default function Pendaftaran() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lihatBukti, setLihatBukti] = useState(null); // url bukti yang sedang dilihat di modal
  const [prosesId, setProsesId] = useState(null); // id yang sedang diproses (loading state tombol)
  const sedangMemproses = useRef(false); // pengaman klik ganda (langsung aktif saat klik pertama)
  const [dialog, setDialog] = useState(null); // { jenis, p } -- kotak konfirmasi yang sedang terbuka

  // ── STATE RESPONSIF (sama pola dengan Keuangan.jsx) ──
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

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.get("/pendaftaran");
      setList(res.data);
    } catch (err) {
      console.error("Gagal mengambil data pendaftaran:", err);
    } finally {
      setLoading(false);
    }
  };

  // Isi teks & warna tiap jenis kotak konfirmasi
  const DIALOG = {
    konfirmasi: {
      ikon: "✅", ikonBg: "#DCFCE7", judul: "Jadikan anggota resmi?",
      teks: "Pendaftar ini akan dicatat sebagai anggota resmi Dojo KONI NTT.",
      tombol: "Konfirmasi", tombolBg: "#16A34A", proses: "Memproses...",
    },
    hapus: {
      ikon: "🗑️", ikonBg: "#FEE2E2", judul: "Hapus pendaftar ini?",
      teks: "Data pendaftar akan dihapus dan tidak bisa dikembalikan.",
      tombol: "Hapus", tombolBg: "#DC2626", proses: "Menghapus...",
    },
    lunas: {
      ikon: "💰", ikonBg: "#DCFCE7", judul: "Tandai uang pendaftaran lunas?",
      teks: "Pastikan bukti pembayaran sudah Anda periksa sebelum menandai lunas.",
      tombol: "Tandai Lunas", tombolBg: "#16A34A", proses: "Memproses...",
    },
    tolakBayar: {
      ikon: "⚠️", ikonBg: "#FEF9C3", judul: "Tolak bukti pembayaran ini?",
      teks: "Pendaftar bisa mengulang pembayaran dan mengunggah bukti yang baru.",
      tombol: "Tolak", tombolBg: "#DC2626", proses: "Memproses...",
    },
  };

  // Tombol di tabel/kartu hanya membuka kotak konfirmasi; aksinya dijalankan di jalankanDialog
  const bukaDialog = (jenis, p) => {
    if (sedangMemproses.current) return;
    setDialog({ jenis, p });
  };

  const jalankanDialog = async () => {
    if (!dialog || sedangMemproses.current) return;
    const { jenis, p } = dialog;
    sedangMemproses.current = true;
    setProsesId(p.id);
    try {
      if (jenis === "konfirmasi") {
        await api.post(`/pendaftaran/${p.id}/konfirmasi`);
      } else if (jenis === "hapus") {
        await api.delete(`/pendaftaran/${p.id}`);
      } else if (jenis === "lunas") {
        await api.put(`/pendaftaran/${p.id}/pembayaran`, { status: "Lunas" });
      } else if (jenis === "tolakBayar") {
        await api.put(`/pendaftaran/${p.id}/pembayaran`, { status: "Ditolak" });
      }
      await fetchData();
      setDialog(null);
      if (jenis === "konfirmasi") alert("Berhasil! Pendaftar sudah menjadi anggota resmi.");
    } catch (err) {
      console.error("Gagal memproses pendaftaran:", err);
      alert(err.response?.data?.detail || "Gagal memproses permintaan.");
      setDialog(null);
      await fetchData();
    } finally {
      setProsesId(null);
      sedangMemproses.current = false;
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const buktiUrl = (bukti) => (bukti ? `${api.defaults.baseURL}${bukti}` : null);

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
                <span style={styles.sbIcon}>{item.icon}</span>
                <span style={isActive ? styles.sbLabelActive : styles.sbLabel}>{item.label}</span>
              </div>
            );
          })}
        </nav>
        <div style={styles.sbBottom}>
          <button onClick={handleLogout} style={styles.logoutBtn}>Keluar</button>
        </div>
      </aside>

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
                {isMobile ? "Pendaftaran" : "Pendaftaran Anggota Baru"}
              </div>
              {!isMobile && <div style={styles.pageDate}>{today}</div>}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <NotificationBell /> {/* ← BARU */}
            <div style={styles.adminBadge}>{!isMobile && "Admin"}{isMobile && "•"}</div>
          </div>
        </div>

        <div style={isMobile ? styles.contentMobile : styles.content}>
          <div style={styles.infoBar}>
            Formulir pendaftaran publik tersedia di:{" "}
            <a href="/daftar" target="_blank" rel="noreferrer" style={styles.link}>
              {window.location.origin}/daftar
            </a>
          </div>

          {loading ? (
            <div style={styles.empty}>Memuat data...</div>
          ) : list.length === 0 ? (
            <div style={styles.empty}>Belum ada pendaftar baru.</div>
          ) : isMobile ? (
            /* ── TAMPILAN KARTU UNTUK MOBILE ── */
            <div style={styles.cardList}>
              {list.map((p) => {
                const statusBayar = p.status_bayar || "Belum Bayar";
                const sudahLunas = statusBayar === "Lunas";
                const menungguVerifikasi = statusBayar === "Menunggu Verifikasi";
                const sedangProses = prosesId === p.id;
                return (
                  <div key={p.id} style={styles.regCard}>
                    <div style={styles.regCardHeader}>
                      {p.foto ? (
                        <img
                          src={`${api.defaults.baseURL}${p.foto}`}
                          alt={p.nama}
                          style={styles.regCardFoto}
                        />
                      ) : (
                        <div style={styles.regCardFotoPlaceholder}>?</div>
                      )}
                      <div style={{ flex: 1 }}>
                        <div style={styles.regCardNama}>{p.nama}</div>
                        <div style={styles.regCardSub}>{p.tanggal_daftar || "-"}</div>
                      </div>
                      <span style={{ ...styles.badgeBase, ...badgeBayar(statusBayar) }}>{statusBayar}</span>
                    </div>
                    <div style={styles.regCardBody}>
                      <div style={styles.regCardRow}><span style={styles.regCardLabel}>Tempat, Tgl Lahir</span><span>{p.tempat_lahir || "-"}{p.tanggal_lahir ? `, ${p.tanggal_lahir}` : ""}</span></div>
                      <div style={styles.regCardRow}><span style={styles.regCardLabel}>Agama</span><span>{p.agama || "-"}</span></div>
                      <div style={styles.regCardRow}><span style={styles.regCardLabel}>No. HP</span><span>{p.hp || "-"}</span></div>
                      <div style={styles.regCardRow}><span style={styles.regCardLabel}>Alamat</span><span style={{ textAlign: "right", maxWidth: "60%" }}>{p.alamat || "-"}</span></div>
                      <div style={styles.regCardRow}><span style={styles.regCardLabel}>Metode Bayar</span><span>{p.metode_bayar || "-"}</span></div>
                      {p.bukti_bayar && (
                        <div style={styles.regCardRow}>
                          <span style={styles.regCardLabel}>Bukti Bayar</span>
                          <button style={styles.btnLihatBukti} onClick={() => setLihatBukti(buktiUrl(p.bukti_bayar))}>
                            Lihat Bukti
                          </button>
                        </div>
                      )}
                    </div>

                    {menungguVerifikasi && (
                      <div style={styles.regCardActions}>
                        <button
                          style={styles.btnKonfirmasiMobile}
                          disabled={sedangProses}
                          onClick={() => bukaDialog("lunas", p)}
                        >
                          Verifikasi Lunas
                        </button>
                        <button
                          style={styles.btnTolakMobile}
                          disabled={sedangProses}
                          onClick={() => bukaDialog("tolakBayar", p)}
                        >
                          Tolak Bayar
                        </button>
                      </div>
                    )}

                    <div style={styles.regCardActions}>
                      <button
                        style={sudahLunas ? styles.btnKonfirmasiMobile : styles.btnDisabledMobile}
                        disabled={!sudahLunas || sedangProses}
                        title={!sudahLunas ? "Uang pendaftaran belum lunas" : ""}
                        onClick={() => bukaDialog("konfirmasi", p)}
                      >
                        Konfirmasi Anggota
                      </button>
                      <button style={styles.btnTolakMobile} disabled={sedangProses} onClick={() => bukaDialog("hapus", p)}>
                        Hapus
                      </button>
                    </div>
                    {!sudahLunas && (
                      <div style={styles.hintBelumLunas}>
                        Uang pendaftaran belum lunas — verifikasi pembayaran dulu sebelum konfirmasi.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* ── TAMPILAN TABEL UNTUK DESKTOP ── */
            <div style={styles.tableCard}>
              <div style={styles.tableScroll}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Foto</th>
                      <th style={styles.th}>Nama</th>
                      <th style={styles.th}>No. HP</th>
                      <th style={styles.th}>Tanggal Daftar</th>
                      <th style={styles.th}>Status Bayar</th>
                      <th style={styles.th}>Bukti</th>
                      <th style={styles.th}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p) => {
                      const statusBayar = p.status_bayar || "Belum Bayar";
                      const sudahLunas = statusBayar === "Lunas";
                      const menungguVerifikasi = statusBayar === "Menunggu Verifikasi";
                      const sedangProses = prosesId === p.id;
                      return (
                        <tr key={p.id}>
                          <td style={styles.td}>
                            {p.foto ? (
                              <img
                                src={`${api.defaults.baseURL}${p.foto}`}
                                alt={p.nama}
                                style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover" }}
                              />
                            ) : (
                              "-"
                            )}
                          </td>
                          <td style={{ ...styles.td, fontWeight: 500, whiteSpace: "nowrap" }}>{p.nama}</td>
                          <td style={{ ...styles.td, whiteSpace: "nowrap" }}>{p.hp || "-"}</td>
                          <td style={{ ...styles.td, whiteSpace: "nowrap" }}>{p.tanggal_daftar || "-"}</td>
                          <td style={styles.td}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                              <span style={{ ...styles.badgeBase, ...badgeBayar(statusBayar) }}>{statusBayar}</span>
                              {p.metode_bayar && <span style={styles.metodeKecil}>{p.metode_bayar}</span>}
                            </div>
                          </td>
                          <td style={styles.td}>
                            {p.bukti_bayar ? (
                              <button style={styles.btnLihatBukti} onClick={() => setLihatBukti(buktiUrl(p.bukti_bayar))}>
                                Lihat
                              </button>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td style={{ ...styles.td, whiteSpace: "nowrap" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                              {menungguVerifikasi && (
                                <div style={{ display: "flex", gap: 6 }}>
                                  <button
                                    style={styles.btnKonfirmasi}
                                    disabled={sedangProses}
                                    onClick={() => bukaDialog("lunas", p)}
                                  >
                                    Verifikasi Lunas
                                  </button>
                                  <button
                                    style={styles.btnTolak}
                                    disabled={sedangProses}
                                    onClick={() => bukaDialog("tolakBayar", p)}
                                  >
                                    Tolak Bayar
                                  </button>
                                </div>
                              )}
                              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                <button
                                  style={sudahLunas ? styles.btnKonfirmasi : styles.btnDisabled}
                                  disabled={!sudahLunas || sedangProses}
                                  title={!sudahLunas ? "Uang pendaftaran belum lunas" : ""}
                                  onClick={() => bukaDialog("konfirmasi", p)}
                                >
                                  Konfirmasi
                                </button>
                                <button style={styles.btnTolak} disabled={sedangProses} onClick={() => bukaDialog("hapus", p)}>
                                  Hapus
                                </button>
                              </div>
                              {!sudahLunas && (
                                <span style={styles.hintKecil}>Menunggu pelunasan pendaftaran</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── MODAL LIHAT BUKTI PEMBAYARAN ── */}
      {lihatBukti && (
        <div style={styles.modalOverlay} onClick={() => setLihatBukti(null)}>
          <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <span style={styles.modalTitle}>Bukti Pembayaran</span>
              <button style={styles.closeX} onClick={() => setLihatBukti(null)}>✕</button>
            </div>
            <img src={lihatBukti} alt="Bukti pembayaran" style={styles.modalImg} />
          </div>
        </div>
      )}

      {/* ── MODAL KONFIRMASI (konfirmasi anggota, hapus, verifikasi/tolak bayar) ── */}
      {dialog && (() => {
        const cfg = DIALOG[dialog.jenis];
        const memproses = prosesId === dialog.p.id;
        return (
          <div style={styles.confirmOverlay} onClick={() => !memproses && setDialog(null)}>
            <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
              <div style={{ ...styles.confirmIcon, background: cfg.ikonBg }}>{cfg.ikon}</div>
              <div style={styles.confirmTitle}>{cfg.judul}</div>
              <div style={styles.confirmName}>{dialog.p.nama}</div>
              <div style={styles.confirmText}>{cfg.teks}</div>
              <div style={styles.confirmActions}>
                <button style={{ ...styles.cancelBtn, flex: 1 }} onClick={() => setDialog(null)} disabled={memproses}>Batal</button>
                <button
                  style={{ ...styles.confirmOkBtn, background: cfg.tombolBg, opacity: memproses ? 0.6 : 1 }}
                  onClick={jalankanDialog}
                  disabled={memproses}
                >
                  {memproses ? cfg.proses : cfg.tombol}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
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
  sbIcon: { fontSize: 15 },
  sbLabel: { fontSize: 13, color: "#777" },
  sbLabelActive: { fontSize: 13, color: "#1a1a1a", fontWeight: 600 },
  sbBottom: { padding: "12px 10px", borderTop: "1px solid #2a2a2a" },
  logoutBtn: { width: "100%", background: "#2a2a2a", border: "none", borderRadius: 7, padding: "9px 12px", color: "#F5A623", fontSize: 13, cursor: "pointer" },

  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  mainMobile: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", width: "100%" },

  topbar: { background: "#fff", padding: "14px 24px", borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between" },
  topbarLeft: { display: "flex", alignItems: "center", gap: 12 },
  hamburgerBtn: { background: "none", border: "none", padding: 4, cursor: "pointer", display: "flex", alignItems: "center" },
  pageTitle: { fontSize: 18, fontWeight: 600, color: "#1a1a1a" },
  pageTitleMobile: { fontSize: 16, fontWeight: 600, color: "#1a1a1a" },
  pageDate: { fontSize: 12, color: "#aaa", marginTop: 2 },
  adminBadge: { background: "#1a1a1a", borderRadius: 20, padding: "6px 14px", fontSize: 12, color: "#F5A623" },

  content: { padding: 20, flex: 1, overflowY: "auto" },
  contentMobile: { padding: "14px 12px", flex: 1, overflowY: "auto" },

  infoBar: { background: "#FEF3CD", border: "1px solid #FDE68A", borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#92660A", marginBottom: 16, wordBreak: "break-word" },
  link: { color: "#1a1a1a", fontWeight: 600 },
  empty: { textAlign: "center", color: "#aaa", padding: 60, background: "#fff", borderRadius: 12, border: "0.5px solid #eee" },

  tableCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  tableScroll: { overflowX: "auto", WebkitOverflowScrolling: "touch" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 760 },
  th: { color: "#aaa", fontWeight: 500, padding: "6px 8px", textAlign: "left", borderBottom: "0.5px solid #eee" },
  td: { padding: "10px 8px", color: "#333", borderBottom: "0.5px solid #f5f5f5", verticalAlign: "top" },

  badgeBase: { display: "inline-block", padding: "3px 9px", borderRadius: 20, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" },
  badgeHijau: { background: "#DCFCE7", color: "#16A34A" },
  badgeKuning: { background: "#FEF9C3", color: "#CA8A04" },
  badgeMerah: { background: "#FEE2E2", color: "#DC2626" },
  badgeAbu: { background: "#F1F1F1", color: "#888" },
  metodeKecil: { fontSize: 10.5, color: "#aaa" },

  btnKonfirmasi: { background: "#DCFCE7", color: "#16A34A", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  btnTolak: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  btnDisabled: { background: "#f0f0f0", color: "#bbb", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "not-allowed" },
  btnLihatBukti: { background: "#EDE9FE", color: "#7C3AED", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  hintKecil: { fontSize: 10.5, color: "#bbb" },

  // ── KARTU MOBILE ──
  cardList: { display: "flex", flexDirection: "column", gap: 10 },
  regCard: { background: "#fff", borderRadius: 12, padding: 14, border: "0.5px solid #eee" },
  regCardHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 10 },
  regCardFoto: { width: 44, height: 44, borderRadius: "50%", objectFit: "cover", flexShrink: 0 },
  regCardFotoPlaceholder: { width: 44, height: 44, borderRadius: "50%", background: "#f0f0f0", color: "#bbb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 },
  regCardNama: { fontSize: 14, fontWeight: 600, color: "#1a1a1a" },
  regCardSub: { fontSize: 11, color: "#aaa", marginTop: 2 },
  regCardBody: { display: "flex", flexDirection: "column", gap: 6, paddingTop: 8, borderTop: "0.5px solid #f5f5f5" },
  regCardRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, color: "#444" },
  regCardLabel: { color: "#aaa" },
  regCardActions: { display: "flex", gap: 8, marginTop: 10 },
  btnKonfirmasiMobile: { flex: 1, background: "#DCFCE7", color: "#16A34A", border: "none", borderRadius: 7, padding: "9px 10px", fontSize: 12.5, fontWeight: 600, cursor: "pointer" },
  btnTolakMobile: { flex: 1, background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 7, padding: "9px 10px", fontSize: 12.5, fontWeight: 600, cursor: "pointer" },
  btnDisabledMobile: { flex: 1, background: "#f0f0f0", color: "#bbb", border: "none", borderRadius: 7, padding: "9px 10px", fontSize: 12.5, fontWeight: 600, cursor: "not-allowed" },
  hintBelumLunas: { fontSize: 11, color: "#aaa", marginTop: 8, textAlign: "center" },

  // ── MODAL BUKTI ──
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 },
  modalBox: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 420, maxHeight: "85vh", overflow: "hidden", display: "flex", flexDirection: "column" },
  modalHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: "0.5px solid #eee" },
  modalTitle: { fontSize: 14, fontWeight: 700, color: "#1a1a1a" },
  closeX: { background: "none", border: "none", fontSize: 16, cursor: "pointer", color: "#aaa" },

  // ── MODAL KONFIRMASI ──
  confirmOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 210, padding: 16, boxSizing: "border-box" },
  confirmBox: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 340, padding: "24px 22px 20px", textAlign: "center", boxSizing: "border-box" },
  confirmIcon: { width: 48, height: 48, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, margin: "0 auto 12px" },
  confirmTitle: { fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginBottom: 6 },
  confirmName: { fontSize: 13, fontWeight: 600, color: "#444", marginBottom: 8, wordBreak: "break-word" },
  confirmText: { fontSize: 12.5, color: "#888", lineHeight: 1.5 },
  confirmActions: { display: "flex", gap: 8, marginTop: 20 },
  cancelBtn: { padding: "9px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
  confirmOkBtn: { flex: 1, padding: "9px 16px", borderRadius: 7, border: "none", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  modalImg: { width: "100%", maxHeight: "70vh", objectFit: "contain", background: "#f0f0f0" },
};