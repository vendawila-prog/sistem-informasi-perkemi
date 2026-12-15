import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const navItems = [
  { label: "Beranda", path: "/" },
  { label: "Jadwal Latihan", path: "/jadwal-publik" },
  { label: "Pertandingan", path: "/turnamen-publik" },
  { label: "Berita", path: "/berita-publik" },
  { label: "Struktur", path: "/struktur" },
];

export default function PublicLayout({ children }) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Tutup menu otomatis saat pindah halaman
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div style={styles.page}>
      <header style={styles.navbar} className="pl-navbar">
        <Link to="/" style={styles.brand}>
         <img src="/logo-perkemi.webp" alt="Logo PERKEMI" style={{ width: 44, height: 44, objectFit: "contain", flexShrink: 0 }} />
          <div>
            <div style={styles.brandTitle}>Perkemi</div>
            <div style={styles.brandSub}>Dojo KONI NTT</div>
          </div>
        </Link>

        {/* Menu desktop */}
        <nav style={styles.navLinks} className="pl-nav-links">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              style={location.pathname === item.path ? styles.navLinkActive : styles.navLink}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div style={styles.navActions}>
          <Link to="/login" style={styles.btnMasuk}>Masuk</Link>
          <Link to="/daftar" style={styles.btnDaftar} className="pl-btn-daftar">Daftar Anggota</Link>

          {/* Tombol hamburger (hanya tampil di HP) */}
          <button
            type="button"
            className="pl-burger"
            style={styles.burger}
            aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
              {menuOpen ? (
                <>
                  <path d="M6 6l12 12" />
                  <path d="M18 6L6 18" />
                </>
              ) : (
                <>
                  <path d="M4 7h16" />
                  <path d="M4 12h16" />
                  <path d="M4 17h16" />
                </>
              )}
            </svg>
          </button>
        </div>

        {/* Menu HP (dropdown) */}
        {menuOpen && (
          <nav style={styles.mobileMenu} className="pl-mobile-menu">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                style={location.pathname === item.path ? styles.mobileLinkActive : styles.mobileLink}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/daftar" style={styles.mobileDaftar}>Daftar Anggota</Link>
          </nav>
        )}
      </header>

      <main style={styles.content}>{children}</main>

      <footer style={styles.footer}>
        © {new Date().getFullYear()} Perkemi — Dojo KONI NTT. Shorinji Kempo, Nusa Tenggara Timur.
      </footer>

      <style>{`
        .pl-burger { display: none; }
        .pl-mobile-menu { display: none; }

        @media (max-width: 720px) {
          .pl-navbar { padding: 12px 16px !important; }
          .pl-nav-links { display: none !important; }
          .pl-btn-daftar { display: none !important; }
          .pl-burger { display: flex !important; }
          .pl-mobile-menu { display: flex !important; }
        }
      `}</style>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", display: "flex", flexDirection: "column", background: "#f7f7f5", fontFamily: "'Inter','Segoe UI',sans-serif" },
  navbar: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 28px", background: "#1a1a1a", position: "sticky", top: 0, zIndex: 20, flexWrap: "wrap", gap: 10 },
  brand: { display: "flex", alignItems: "center", gap: 10, textDecoration: "none" },
  logoIcon: { width: 34, height: 34, background: "#F5A623", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  brandTitle: { fontSize: 15, fontWeight: 700, color: "#fff" },
  brandSub: { fontSize: 11, color: "#999" },
  navLinks: { display: "flex", gap: 22 },
  navLink: { color: "#aaa", fontSize: 13.5, fontWeight: 500, textDecoration: "none" },
  navLinkActive: { color: "#F5A623", fontSize: 13.5, fontWeight: 700, textDecoration: "none" },
  navActions: { display: "flex", gap: 10, alignItems: "center" },
  btnMasuk: { color: "#F5A623", border: "1px solid #F5A623", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 600, textDecoration: "none" },
  btnDaftar: { background: "#F5A623", color: "#1a1a1a", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, textDecoration: "none" },
  burger: { alignItems: "center", justifyContent: "center", width: 38, height: 38, background: "transparent", border: "1px solid #444", borderRadius: 8, cursor: "pointer", padding: 0 },
  mobileMenu: { flexBasis: "100%", flexDirection: "column", gap: 4, paddingTop: 8, borderTop: "1px solid #333" },
  mobileLink: { color: "#ccc", fontSize: 14.5, fontWeight: 500, textDecoration: "none", padding: "12px 4px" },
  mobileLinkActive: { color: "#F5A623", fontSize: 14.5, fontWeight: 700, textDecoration: "none", padding: "12px 4px" },
  mobileDaftar: { background: "#F5A623", color: "#1a1a1a", borderRadius: 8, padding: "12px 16px", fontSize: 14, fontWeight: 700, textDecoration: "none", textAlign: "center", marginTop: 6 },
  content: { flex: 1, maxWidth: 1080, margin: "0 auto", padding: "32px 24px", width: "100%", boxSizing: "border-box" },
  footer: { textAlign: "center", padding: "18px 12px", fontSize: 12, color: "#aaa", borderTop: "0.5px solid #eee", background: "#fff" },
};