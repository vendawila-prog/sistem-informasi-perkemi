import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import bgDojo from "../assets/background-dojo.jpg"; // taruh file gambar di src/assets/ dengan nama ini (atau sesuaikan path-nya)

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

/**
 * Layout bersama untuk semua halaman (Dashboard, Anggota, Jadwal, dst).
 * pageTitle: judul yang tampil di topbar
 * children: isi konten halaman
 */
export default function Layout({ pageTitle, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <div style={styles.page} className="lyt-page">
      {sidebarOpen && <div className="lyt-overlay" onClick={() => setSidebarOpen(false)} />}

      {/* ── SIDEBAR ── */}
      <aside style={styles.sidebar} className={`lyt-sidebar ${sidebarOpen ? "lyt-sidebar-open" : ""}`}>
        <div style={styles.sbLogo}>
          <img src="/logo-perkemi.webp" alt="Logo PERKEMI" style={styles.sbLogoImg} />
          <div>
            <div style={styles.sbLogoTitle}><span style={styles.accent}>Perkemi</span></div>
            <div style={styles.sbLogoSub}>Dojo KONI NTT</div>
          </div>
          <button className="lyt-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Tutup menu" style={styles.sidebarCloseBtn}>
            ✕
          </button>
        </div>

        <nav style={styles.sbMenu}>
          <div style={styles.sbMenuLabel}>MENU UTAMA</div>
          {menuItems.slice(0, 5).map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <div key={item.label} style={isActive ? styles.sbItemActive : styles.sbItem} onClick={() => navigate(item.path)}>
                <span style={styles.sbIcon}>{item.icon}</span>
                <span style={isActive ? styles.sbLabelActive : styles.sbLabel}>{item.label}</span>
              </div>
            );
          })}
          <div style={{ ...styles.sbMenuLabel, marginTop: 16 }}>LAINNYA</div>
          {menuItems.slice(5).map((item) => {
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
      <main style={styles.main} className="lyt-main">
        <div style={styles.topbar}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="lyt-hamburger" onClick={() => setSidebarOpen(true)} aria-label="Buka menu" style={styles.hamburgerBtn}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
            <div>
              <div style={styles.pageTitle}>{pageTitle}</div>
              <div style={styles.pageDate} className="lyt-date">{today}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <NotificationBell />
            <div style={styles.adminBadge}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              <span>Admin</span>
            </div>
          </div>
        </div>

        {/* Wrapper background gambar — gambar + overlay putih transparan supaya card tetap jelas */}
        <div
          className="lyt-content-bg"
          style={{
            ...styles.contentBg,
            backgroundImage: `linear-gradient(rgba(247,247,245,0.90), rgba(247,247,245,0.90)), url(${bgDojo})`,
          }}
        >
          <div style={styles.content} className="lyt-content">
            {children}
          </div>
        </div>
      </main>

      <style>{`
        button:hover { opacity: 0.85; }
        .lyt-hamburger { display: none; }
        .lyt-sidebar-close { display: none; }
        .lyt-overlay { display: none; }

        @media (max-width: 900px) {
          .lyt-page { display: block !important; }
          .lyt-sidebar {
            position: fixed !important;
            top: 0; left: 0; height: 100vh;
            z-index: 101;
            transform: translateX(-100%);
            transition: transform 0.22s ease;
            width: 240px !important;
          }
          .lyt-sidebar-open { transform: translateX(0); }
          .lyt-sidebar-close { display: flex !important; margin-left: auto; }
          .lyt-overlay {
            display: block;
            position: fixed; inset: 0;
            background: rgba(0,0,0,0.45);
            z-index: 100;
          }
          .lyt-hamburger { display: flex !important; }
          .lyt-main { width: 100%; }
          .lyt-date { display: none; }
          .lyt-content table { display: block; overflow-x: auto; white-space: nowrap; }
        }
      `}</style>
    </div>
  );
}

const styles = {
  page: { display: "flex", minHeight: "100vh", fontFamily: "'Inter','Segoe UI',sans-serif", background: "#f7f7f5" },
  sidebar: { width: 220, background: "#1a1a1a", display: "flex", flexDirection: "column", minHeight: "100vh" },
  sbLogo: { padding: "20px 16px", borderBottom: "1px solid #2a2a2a", display: "flex", alignItems: "center", gap: 10 },
  sbLogoIcon: { width: 36, height: 36, background: "#F5A623", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  sbLogoImg: { width: 40, height: 40, objectFit: "contain", flexShrink: 0 },
  sbLogoTitle: { fontSize: 14, fontWeight: 600, color: "#fff" },
  sbLogoSub: { fontSize: 11, color: "#666", marginTop: 1 },
  accent: { color: "#F5A623" },
  sidebarCloseBtn: { marginLeft: "auto", background: "transparent", border: "none", color: "#888", fontSize: 16, cursor: "pointer" },
  sbMenu: { padding: "12px 8px", flex: 1 },
  sbMenuLabel: { fontSize: 10, color: "#444", padding: "6px 10px 4px", letterSpacing: 1 },
  sbItem: { display: "flex", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 2 },
  sbItemActive: { display: "flex", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 2, background: "#F5A623" },
  sbIcon: { fontSize: 15 },
  sbLabel: { fontSize: 13, color: "#777" },
  sbLabelActive: { fontSize: 13, color: "#1a1a1a", fontWeight: 600 },
  sbBottom: { padding: "12px 10px", borderTop: "1px solid #2a2a2a" },
  logoutBtn: { width: "100%", background: "#2a2a2a", border: "none", borderRadius: 7, padding: "9px 12px", color: "#F5A623", fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 },
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  hamburgerBtn: { background: "transparent", border: "none", padding: 4, cursor: "pointer", display: "flex", alignItems: "center" },
  topbar: { background: "#fff", padding: "14px 24px", borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between" },
  pageTitle: { fontSize: 18, fontWeight: 600, color: "#1a1a1a" },
  pageDate: { fontSize: 12, color: "#aaa", marginTop: 2 },
  adminBadge: { display: "flex", alignItems: "center", gap: 6, background: "#1a1a1a", borderRadius: 20, padding: "6px 14px", fontSize: 12, color: "#F5A623" },

  // Wrapper background gambar untuk area konten
  contentBg: {
    flex: 1,
    overflowY: "auto",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  },

  content: { padding: 20 },
};