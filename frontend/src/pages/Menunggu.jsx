import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import logoPerkemi from "../assets/logo-perkemi.png";
import PembayaranPendaftaran from "../components/PembayaranPendaftaran";

const POLLING_MS = 6000; // cek status setiap 6 detik

export default function Menunggu() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // ← BARU: status hasil polling — dipakai untuk mendeteksi admin sudah
  // mengonfirmasi pendaftar ini (role di database berubah jadi "kenshi")
  const [terkonfirmasi, setTerkonfirmasi] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    const cekStatus = async () => {
      try {
        const res = await api.get("/auth/me");
        // Role di DB sudah berubah dari "calon" → berarti admin sudah konfirmasi
        if (res.data?.role && res.data.role !== "calon") {
          setTerkonfirmasi(true);
          clearInterval(intervalRef.current);
        }
      } catch (err) {
        // Token invalid/kedaluwarsa → paksa balik ke login
        if (err.response?.status === 401) {
          clearInterval(intervalRef.current);
          logout();
          navigate("/login");
        }
        // Error lain (network, dsb) diabaikan, coba lagi di polling berikutnya
      }
    };

    cekStatus(); // cek langsung saat halaman dibuka
    intervalRef.current = setInterval(cekStatus, POLLING_MS);
    return () => clearInterval(intervalRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!terkonfirmasi) return;
    // Beri jeda singkat supaya pengguna sempat membaca pesannya,
    // lalu logout otomatis dan arahkan ke login (supaya dapat token baru
    // dengan role "kenshi" yang benar).
    const timer = setTimeout(() => {
      logout();
      navigate("/login");
    }, 2500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terkonfirmasi]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const statusLabel = user?.status_pendaftaran || "Menunggu Konfirmasi";

  // ── Tampilan setelah terdeteksi dikonfirmasi ──
  if (terkonfirmasi) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <img src={logoPerkemi} alt="Logo Perkemi" style={styles.logo} />
          <h1 style={styles.title}>Selamat, Kamu Sudah Jadi Anggota! 🎉</h1>
          <p style={styles.text}>
            Pendaftaran kamu telah disetujui oleh admin dojo. Kamu akan
            diarahkan ke halaman login untuk masuk dengan akun kenshi kamu.
          </p>
          <div style={{ ...styles.statusBox, background: "#DCFCE7", borderColor: "#BBF7D0", color: "#16A34A" }}>
            <span style={{ ...styles.statusDot, background: "#16A34A" }} />
            <span>Mengalihkan ke halaman login...</span>
          </div>
          <button onClick={handleLogout} style={styles.btnLogout}>Login Sekarang</button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <img src={logoPerkemi} alt="Logo Perkemi" style={styles.logo} />
        <h1 style={styles.title}>Pendaftaran Sedang Diproses</h1>
        <p style={styles.text}>
          Halo {user?.nama || "calon anggota"}, terima kasih sudah mendaftar di
          Sistem Informasi Perkemi Dojo KONI NTT.
        </p>
        <div style={styles.statusBox}>
          <span style={styles.statusDot} />
          <span>Status: {statusLabel}</span>
        </div>
        <p style={styles.textSmall}>
          Data kamu sedang ditinjau oleh admin dojo. Halaman ini akan
          memperbarui diri secara otomatis begitu pendaftaran kamu disetujui —
          tidak perlu memuat ulang halaman.
        </p>

        <div style={{ marginBottom: 24 }}>
          <PembayaranPendaftaran />
        </div>

        <button onClick={handleLogout} style={styles.btnLogout}>Keluar</button>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f7f7f5",
    fontFamily: "'Inter','Segoe UI',sans-serif",
    padding: 20,
  },
  card: {
    background: "#fff",
    borderRadius: 16,
    padding: "40px 36px",
    maxWidth: 440,
    width: "100%",
    textAlign: "center",
    border: "0.5px solid #eee",
    boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
  },
  logo: { width: 64, height: 64, objectFit: "contain", marginBottom: 16 },
  title: { fontSize: 20, fontWeight: 600, color: "#1a1a1a", margin: "0 0 12px" },
  text: { fontSize: 14, color: "#555", lineHeight: 1.6, margin: "0 0 16px" },
  statusBox: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    background: "#FEF3CD",
    border: "1px solid #FDE68A",
    borderRadius: 20,
    padding: "8px 16px",
    fontSize: 13,
    fontWeight: 600,
    color: "#92660A",
    marginBottom: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#F5A623",
    display: "inline-block",
  },
  textSmall: { fontSize: 13, color: "#888", lineHeight: 1.6, marginBottom: 24 },
  btnLogout: {
    background: "#1a1a1a",
    color: "#F5A623",
    border: "none",
    borderRadius: 8,
    padding: "11px 24px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
  },
};