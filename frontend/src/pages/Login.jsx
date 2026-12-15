import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import bgLogin from "../assets/bg-login.jpeg";
import logoPerkemi from "../assets/logo-perkemi.webp";

const API_URL = "http://127.0.0.1:8000/pendaftaran";

const emptyDaftarForm = { nama: "", hp: "", alamat: "", usia: "", username: "", password: "" };

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  // "login" atau "daftar"
  const [mode, setMode] = useState("login");

  // ── State untuk Login ──
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // ── State untuk Daftar ──
  const [daftarForm, setDaftarForm] = useState(emptyDaftarForm);
  const [daftarError, setDaftarError] = useState("");
  const [daftarLoading, setDaftarLoading] = useState(false);
  const [daftarSukses, setDaftarSukses] = useState(false);
  const [showDaftarPass, setShowDaftarPass] = useState(false);

  const switchMode = (newMode) => {
    setMode(newMode);
    setError("");
    setDaftarError("");
    setDaftarSukses(false);
  };

  // ── Handler Login ──
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.username || !form.password) {
      setError("Username dan password wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const { role, status_pendaftaran } = await login(form.username, form.password);

      if (role === "admin") {
        navigate("/dashboard");
      } else if (role === "kenshi") {
        navigate("/dashboard-kenshi");
      } else if (role === "calon") {
        navigate("/menunggu");
      } else {
        navigate("/login");
      }
    } catch (err) {
      if (err.response && err.response.status === 401) {
        setError("Username atau password salah.");
      } else {
        setError("Terjadi kesalahan. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Handler Daftar ──
  const handleDaftarChange = (e) => {
    setDaftarForm({ ...daftarForm, [e.target.name]: e.target.value });
    setDaftarError("");
  };

  const handleDaftarSubmit = async (e) => {
    e.preventDefault();
    if (!daftarForm.nama.trim()) {
      setDaftarError("Nama wajib diisi.");
      return;
    }
    if (!daftarForm.username.trim() || !daftarForm.password.trim()) {
      setDaftarError("Username dan password wajib diisi untuk membuat akun login.");
      return;
    }
    setDaftarLoading(true);
    setDaftarError("");
    try {
      const payload = {
        ...daftarForm,
        usia: daftarForm.usia ? Number(daftarForm.usia) : null,
        tanggal_daftar: new Date().toISOString().split("T")[0],
      };
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        let pesan = `Gagal mengirim formulir (status ${res.status}).`;
        try {
          const errData = await res.json();
          if (errData?.detail) {
            pesan = Array.isArray(errData.detail)
              ? errData.detail.map((d) => `${d.loc?.[1] || ""}: ${d.msg}`).join(", ")
              : errData.detail;
          }
        } catch {
          // biarkan pesan default kalau body bukan JSON
        }
        throw new Error(pesan);
      }

      setDaftarSukses(true);
      setDaftarForm(emptyDaftarForm);
    } catch (err) {
      console.error("Gagal mengirim pendaftaran:", err);
      setDaftarError(err.message || "Gagal mengirim formulir. Coba lagi.");
    } finally {
      setDaftarLoading(false);
    }
  };

  return (
    <div style={styles.page} className="auth-page">
      {/* Panel Kiri — otomatis disembunyikan di layar mobile lewat CSS .auth-left */}
      <div style={styles.left} className="auth-left">
        <div style={styles.logoCircle}>
          <img
            src={logoPerkemi}
            alt="Logo Perkemi"
            style={{ width: "96px", height: "96px", objectFit: "contain" }}
          />
        </div>

        <div style={styles.leftContent}>
          <h1 style={styles.leftTitle}>
            Sistem Informasi<br />
            <span style={styles.highlight}>Perkemi</span>
          </h1>
          <p style={styles.leftSub}>Dojo KONI NTT</p>
        </div>

        <div style={styles.dividerBar} />

        <p style={styles.leftDesc}>
          Platform digital untuk pengelolaan anggota, membership, jadwal latihan, turnamen, dan laporan dojo.
        </p>

        <div style={styles.badge}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          <span>{mode === "login" ? "Admin & Anggota" : "Pendaftaran Anggota Baru"}</span>
        </div>
      </div>

      {/* Panel Kanan */}
      <div style={styles.right} className="auth-right">
        <div style={styles.orangeBar} />

        {/* Logo kecil khusus mobile, muncul karena panel kiri disembunyikan */}
        <div className="auth-mobile-logo">
          <img
            src={logoPerkemi}
            alt="Logo Perkemi"
            style={{ width: "48px", height: "48px", objectFit: "contain" }}
          />
          <span>Sistem Informasi Perkemi — Dojo KONI NTT</span>
        </div>

        <div style={styles.formWrap} className="auth-form-wrap">
                    {/* ── TOMBOL KEMBALI KE BERANDA ── */}
          <button type="button" onClick={() => navigate("/")} style={styles.backHomeBtn}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Kembali ke Beranda
          </button>
          {/* ── TOGGLE TAB ── */}
          <div style={styles.tabRow}>
            <button
              type="button"
              onClick={() => switchMode("login")}
              style={mode === "login" ? styles.tabActive : styles.tab}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => navigate("/daftar")}
              style={styles.tab}
            >
              Daftar Anggota Baru
            </button>
          </div>

          {mode === "login" ? (
            <>
              <h2 style={styles.greeting} className="auth-greeting">Selamat datang 👋</h2>
              <p style={styles.greetingSub}>Masuk ke Sistem Informasi Perkemi Dojo KONI NTT</p>

              <form onSubmit={handleSubmit} style={styles.form}>
                {/* Username */}
                <div style={styles.field}>
                  <label style={styles.label}>Username</label>
                  <div style={styles.inputWrap}>
                    <span style={styles.inputIcon}>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                        <circle cx="12" cy="7" r="4"/>
                      </svg>
                    </span>
                    <input
                      type="text"
                      name="username"
                      placeholder="Masukkan username"
                      value={form.username}
                      onChange={handleChange}
                      style={styles.input}
                      autoComplete="username"
                    />
                  </div>
                </div>

                {/* Password */}
                <div style={styles.field}>
                  <label style={styles.label}>Password</label>
                  <div style={styles.inputWrap}>
                    <span style={styles.inputIcon}>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                    </span>
                    <input
                      type={showPass ? "text" : "password"}
                      name="password"
                      placeholder="Masukkan password"
                      value={form.password}
                      onChange={handleChange}
                      style={styles.input}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      style={styles.eyeBtn}
                      aria-label={showPass ? "Sembunyikan password" : "Tampilkan password"}
                    >
                      {showPass ? (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                          <line x1="1" y1="1" x2="23" y2="23"/>
                        </svg>
                      ) : (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                          <circle cx="12" cy="12" r="3"/>
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div style={styles.errorBox}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#c0392b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="12" y1="8" x2="12" y2="12"/>
                      <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <span>{error}</span>
                  </div>
                )}

                {/* Tombol Login */}
                <button type="submit" style={styles.btnLogin} disabled={loading}>
                  {loading ? (
                    <span style={styles.spinnerWrap}>
                      <span style={styles.spinner} />
                      Memproses...
                    </span>
                  ) : (
                    <>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                        <polyline points="10 17 15 12 10 7"/>
                        <line x1="15" y1="12" x2="3" y2="12"/>
                      </svg>
                      Masuk
                    </>
                  )}
                </button>
              </form>

              <div style={styles.footerNote}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L3 7v5c0 5.25 3.75 10.15 9 11.25C17.25 22.15 21 17.25 21 12V7L12 2z"/>
                </svg>
                <span>Sistem terlindungi — hanya untuk pengguna terdaftar</span>
              </div>
            </>
          ) : daftarSukses ? (
            <div style={styles.suksesBox}>
              <div style={styles.successIcon}>✓</div>
              <h2 style={{ ...styles.greeting, textAlign: "center" }} className="auth-greeting">Pendaftaran terkirim</h2>
              <p style={{ ...styles.greetingSub, textAlign: "center" }}>
                Terima kasih telah mendaftar. Admin dojo akan menghubungi kamu untuk konfirmasi lebih lanjut.
                Kamu bisa login menggunakan username & password yang tadi dibuat untuk memantau status pendaftaran.
              </p>
              <button
                type="button"
                style={styles.btnLogin}
                onClick={() => switchMode("login")}
              >
                Kembali ke Halaman Masuk
              </button>
            </div>
          ) : (
            <>
              <h2 style={styles.greeting} className="auth-greeting">Daftar Anggota Baru 📝</h2>
              <p style={styles.greetingSub}>Isi formulir untuk bergabung dengan Dojo KONI NTT</p>

              <form onSubmit={handleDaftarSubmit} style={styles.form}>
                <div style={styles.field}>
                  <label style={styles.label}>Nama Lengkap</label>
                  <input
                    type="text"
                    name="nama"
                    placeholder="Masukkan nama lengkap"
                    value={daftarForm.nama}
                    onChange={handleDaftarChange}
                    style={{ ...styles.input, padding: "11px 14px" }}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>No. HP / WhatsApp</label>
                  <input
                    type="text"
                    name="hp"
                    placeholder="08xx-xxxx-xxxx"
                    value={daftarForm.hp}
                    onChange={handleDaftarChange}
                    style={{ ...styles.input, padding: "11px 14px" }}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Alamat</label>
                  <input
                    type="text"
                    name="alamat"
                    placeholder="Alamat tempat tinggal"
                    value={daftarForm.alamat}
                    onChange={handleDaftarChange}
                    style={{ ...styles.input, padding: "11px 14px" }}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Usia</label>
                  <input
                    type="number"
                    name="usia"
                    placeholder="Usia"
                    value={daftarForm.usia}
                    onChange={handleDaftarChange}
                    style={{ ...styles.input, padding: "11px 14px" }}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Username (untuk login)</label>
                  <input
                    type="text"
                    name="username"
                    placeholder="Buat username"
                    value={daftarForm.username}
                    onChange={handleDaftarChange}
                    style={{ ...styles.input, padding: "11px 14px" }}
                    autoComplete="username"
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Password</label>
                  <div style={styles.inputWrap}>
                    <input
                      type={showDaftarPass ? "text" : "password"}
                      name="password"
                      placeholder="Buat password"
                      value={daftarForm.password}
                      onChange={handleDaftarChange}
                      style={{ ...styles.input, padding: "11px 42px 11px 14px" }}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowDaftarPass(!showDaftarPass)}
                      style={styles.eyeBtn}
                      aria-label={showDaftarPass ? "Sembunyikan password" : "Tampilkan password"}
                    >
                      {showDaftarPass ? (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                          <line x1="1" y1="1" x2="23" y2="23"/>
                        </svg>
                      ) : (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                          <circle cx="12" cy="12" r="3"/>
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {daftarError && (
                  <div style={styles.errorBox}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#c0392b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="12" y1="8" x2="12" y2="12"/>
                      <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <span>{daftarError}</span>
                  </div>
                )}

                <button type="submit" style={styles.btnLogin} disabled={daftarLoading}>
                  {daftarLoading ? (
                    <span style={styles.spinnerWrap}>
                      <span style={styles.spinner} />
                      Mengirim...
                    </span>
                  ) : (
                    "Daftar Sekarang"
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Spinner animation + RESPONSIVE styles */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        input:focus {
          outline: none;
          border-color: #F5A623 !important;
          box-shadow: 0 0 0 3px rgba(245,166,35,0.15) !important;
          background: #fff !important;
        }
        button[type="submit"]:hover:not(:disabled) {
          background: #2d2d2d !important;
        }
        button[type="submit"]:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        /* Logo mobile, disembunyikan secara default (hanya tampil di layar kecil) */
        .auth-mobile-logo {
          display: none;
        }

        /* ── TABLET & MOBILE (≤768px) ── */
        @media (max-width: 768px) {
          .auth-page {
            flex-direction: column !important;
          }
          .auth-left {
            display: none !important;
          }
          .auth-right {
            min-height: 100vh;
          }
          .auth-mobile-logo {
            display: flex !important;
            align-items: center;
            gap: 10px;
            padding: 20px 20px 0 20px;
            font-size: 13px;
            font-weight: 600;
            color: #1a1a1a;
          }
          .auth-form-wrap {
            max-width: 100% !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 2rem 1.5rem !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            box-sizing: border-box !important;
          }
        }

        /* ── HP KECIL (≤380px, mis. iPhone SE) ── */
        @media (max-width: 380px) {
          .auth-form-wrap {
            padding: 1.5rem 1rem !important;
          }
          .auth-greeting {
            font-size: 21px !important;
          }
        }
      `}</style>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    fontFamily: "'Inter', 'Segoe UI', sans-serif",
  },
  left: {
    width: "420px",
    minWidth: "320px",
    background: "#1a1a1a",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "3rem 2.5rem",
    gap: "1.5rem",
  },
  logoCircle: {
    width: 96,
    height: 96,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  leftContent: {
    textAlign: "center",
  },
  leftTitle: {
    fontSize: 22,
    fontWeight: 600,
    color: "#fff",
    lineHeight: 1.4,
    margin: 0,
  },
  highlight: {
    color: "#F5A623",
  },
  leftSub: {
    fontSize: 14,
    color: "#888",
    marginTop: 4,
  },
  dividerBar: {
    width: 40,
    height: 3,
    background: "#F5A623",
    borderRadius: 2,
  },
  leftDesc: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
    lineHeight: 1.7,
    maxWidth: 260,
  },
  badge: {
    background: "#2a2a2a",
    border: "0.5px solid #333",
    borderRadius: 20,
    padding: "6px 16px",
    fontSize: 12,
    color: "#F5A623",
    display: "flex",
    alignItems: "center",
    gap: 7,
  },
  right: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    backgroundImage: `linear-gradient(rgba(255,255,255,0.3), rgba(255,255,255,0.4)), url(${bgLogin})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    overflow: "auto",
  },
  orangeBar: {
    height: 4,
    background: "linear-gradient(90deg, #F5A623, #FF6B35)",
  },
  formWrap: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    padding: "3rem 3.5rem",
    maxWidth: 480,
    width: "100%",
    margin: "2rem auto",
    background: "rgba(255,255,255,0.5)",
    backdropFilter: "blur(5px)",
    WebkitBackdropFilter: "blur(5px)",
    borderRadius: 16,
    boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
    border: "1px solid rgba(255,255,255,0.5)",
  },
  tabRow: {
    display: "flex",
    background: "#eee",
    borderRadius: 10,
    padding: 4,
    marginBottom: 24,
    gap: 4,
  },
  tab: {
    flex: 1,
    padding: "9px 12px",
    border: "none",
    background: "transparent",
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    color: "#888",
    cursor: "pointer",
    transition: "all 0.15s",
  },
  tabActive: {
    flex: 1,
    padding: "9px 12px",
    border: "none",
    background: "#1a1a1a",
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    color: "#F5A623",
    cursor: "pointer",
    transition: "all 0.15s",
  },
    backHomeBtn: {
    display: "inline-flex",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    background: "none",
    border: "none",
    padding: 0,
    marginBottom: 16,
    color: "#444",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  greeting: {
    fontSize: 26,
    fontWeight: 600,
    color: "#1a1a1a",
    margin: 0,
  },
  greetingSub: {
    fontSize: 14,
    color: "#888",
    marginTop: 6,
    marginBottom: 32,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 0,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 500,
    color: "#555",
    marginBottom: 7,
  },
  inputWrap: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  inputIcon: {
    position: "absolute",
    left: 12,
    display: "flex",
    alignItems: "center",
    pointerEvents: "none",
  },
  input: {
    width: "100%",
    padding: "11px 42px",
    border: "1px solid #e0e0e0",
    borderRadius: 8,
    fontSize: 14,
    color: "#1a1a1a",
    background: "#fafafa",
    transition: "border 0.2s, box-shadow 0.2s",
    boxSizing: "border-box",
  },
  eyeBtn: {
    position: "absolute",
    right: 12,
    background: "none",
    border: "none",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    padding: 0,
  },
  errorBox: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "#fff5f5",
    border: "1px solid #fcc",
    borderRadius: 8,
    padding: "10px 14px",
    fontSize: 13,
    color: "#c0392b",
    marginBottom: 16,
  },
  btnLogin: {
    width: "100%",
    padding: "13px",
    background: "#1a1a1a",
    color: "#F5A623",
    border: "none",
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 600,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    transition: "background 0.2s",
    marginTop: 4,
  },
  spinnerWrap: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  spinner: {
    display: "inline-block",
    width: 16,
    height: 16,
    border: "2px solid #F5A62344",
    borderTop: "2px solid #F5A623",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
  footerNote: {
    marginTop: 28,
    textAlign: "center",
    fontSize: 12,
    color: "#bbb",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  suksesBox: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
  },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: "50%",
    background: "#DCFCE7",
    color: "#16A34A",
    fontSize: 28,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
};