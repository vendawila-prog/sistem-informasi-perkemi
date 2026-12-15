import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import NotificationBell from "../components/NotificationBell";
import RekeningInfo from "../components/RekeningInfo";
import logoLatihan from "../assets/logo-latihan.png"; // pastikan path ini sama dengan yang dipakai di Jadwal.jsx admin
import KomentarBerita from "./komentarberita";

const TAB_KEYS = ["dashboard", "jadwal", "turnamen", "iuran", "ujian", "berita", "prestasi"];

const menuItems = [
  { icon: "🏠", label: "Dashboard", path: "/dashboard-kenshi" },
  { icon: "📅", label: "Jadwal Latihan", path: "/dashboard-kenshi/jadwal" },
  { icon: "🏆", label: "Pertandingan", path: "/dashboard-kenshi/turnamen" },
  { icon: "💰", label: "Iuran Saya", path: "/dashboard-kenshi/iuran" },
  { icon: "🎖️", label: "Ujian Kenaikan Tingkat", path: "/dashboard-kenshi/ujian" },
  { icon: "📰", label: "Berita", path: "/dashboard-kenshi/berita" },
  { icon: "🏅", label: "Prestasi Saya", path: "/dashboard-kenshi/prestasi" },
];

// ambil alasan penolakan dari keterangan, format: "<catatan> [Ditolak: <alasan>]"
const ambilAlasanTolak = (ket) => {
  const m = /\[Ditolak: (.*)\]\s*$/s.exec(ket || "");
  return m ? m[1] : null;
};

const initials = (name) =>
  (name || "K").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

// ── Konstanta & helper untuk tampilan Jadwal (sama seperti halaman admin) ──
const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const badgeStyle = (status) =>
  status === "Aktif" ? styles.badgeGreen : status === "Pending" ? styles.badgeYellow : styles.badgeRed;

const prestasiBadgeStyle = (status) =>
  status === "Terverifikasi" ? styles.badgeGreen : status === "Ditolak" ? styles.badgeRed : styles.badgeYellow;

// badge status untuk tabel Iuran Saya (Belum Bayar / Menunggu Verifikasi / Lunas / Ditolak)
const badgeIuranStatus = (status) => {
  if (status === "Lunas") return styles.iuranBadgeLunas;
  if (status === "Menunggu Verifikasi") return styles.iuranBadgeMenunggu;
  if (status === "Ditolak") return styles.iuranBadgeDitolak;
  return styles.iuranBadgeBelumBayar; // default: "Belum Bayar"
};

const hariDariTanggal = (date) => HARI[(date.getDay() + 6) % 7];

// ── Konfigurasi warna banner kartu Turnamen (sama seperti halaman admin) ──
const statusConfig = {
  "Akan Datang": { bg: "linear-gradient(135deg, #FDB022, #F5A623)" },
  "Berlangsung": { bg: "linear-gradient(135deg, #4ADE80, #16A34A)" },
  "Selesai": { bg: "linear-gradient(135deg, #9CA3AF, #6B7280)" },
};

const emptyFormPrestasi = {
  nama_kejuaraan: "",
  tanggal: "",
  tingkat: "Kota/Kabupaten",
  kategori: "",
  hasil: "",
  catatan: "",
};

export default function DashboardKenshi() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  // Tab awal diambil dari link, misalnya /dashboard-kenshi?tab=jadwal (dipakai notifikasi)
  const tabAwal = new URLSearchParams(location.search).get("tab");
  const [tab, setTab] = useState(TAB_KEYS.includes(tabAwal) ? tabAwal : "dashboard");
  const [jadwal, setJadwal] = useState([]);
  const [turnamen, setTurnamen] = useState([]);
  const [iuran, setIuran] = useState([]);
  const [ujian, setUjian] = useState([]);
  const [berita, setBerita] = useState([]);
  const [prestasiSaya, setPrestasiSaya] = useState([]);
  const [beritaDetail, setBeritaDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  // ── State untuk sidebar mobile (drawer) ──
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ── State khusus tampilan Jadwal Latihan ──
  const [viewMode, setViewMode] = useState("minggu");
  const [bulanAktif, setBulanAktif] = useState(new Date());
  const [tanggalDipilih, setTanggalDipilih] = useState(null);

  // State khusus upload bukti pembayaran iuran
  const [uploadTarget, setUploadTarget] = useState(null); // tagihan (row iuran) yang sedang diupload buktinya
  const [buktiFile, setBuktiFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [metodeBayar, setMetodeBayar] = useState("Transfer"); // "Transfer" atau "Tunai"

  // ── State khusus form Tambah Prestasi ──
  const [showFormPrestasi, setShowFormPrestasi] = useState(false);
  const [formPrestasi, setFormPrestasi] = useState(emptyFormPrestasi);
  const [savingPrestasi, setSavingPrestasi] = useState(false);

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  useEffect(() => {
    fetchAll();
  }, []);

  // Buka tab yang sesuai kalau link berubah (misalnya klik notifikasi saat sudah di dashboard)
  useEffect(() => {
    const t = new URLSearchParams(location.search).get("tab");
    if (TAB_KEYS.includes(t)) {
      setTab(t);
      fetchAll(); // muat ulang data supaya isi terbaru langsung terlihat
    }
  }, [location.search]);

  // Tutup drawer sidebar otomatis saat pindah tab (di mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [tab]);

  const fetchAll = async () => {
    setLoading(true);
    const [jRes, tRes, kRes, uRes, bRes, pRes] = await Promise.allSettled([
      api.get("/jadwal"),
      api.get("/turnamen"),
      api.get("/keuangan/saya"),
      api.get("/ujian-kenaikan-tingkat"), // endpoint yang sama dengan halaman admin
      api.get("/berita"),
      api.get("/prestasi/saya"),
    ]);

    if (jRes.status === "fulfilled") {
      setJadwal(jRes.value.data);
    } else {
      console.error("Gagal mengambil data jadwal:", jRes.reason);
    }

    if (tRes.status === "fulfilled") {
      setTurnamen(tRes.value.data);
    } else {
      console.error("Gagal mengambil data turnamen:", tRes.reason);
    }

    if (kRes.status === "fulfilled") {
      setIuran(kRes.value.data);
    } else {
      console.error("Gagal mengambil data keuangan:", kRes.reason);
    }

    if (uRes.status === "fulfilled") {
      setUjian(Array.isArray(uRes.value.data) ? uRes.value.data : []);
    } else {
      console.error("Gagal mengambil data ujian:", uRes.reason);
    }

    if (bRes.status === "fulfilled") {
      setBerita(bRes.value.data);
    } else {
      console.error("Gagal mengambil data berita:", bRes.reason);
    }

    if (pRes.status === "fulfilled") {
      setPrestasiSaya(Array.isArray(pRes.value.data) ? pRes.value.data : []);
    } else {
      console.error("Gagal mengambil data prestasi:", pRes.reason);
    }

    setLoading(false);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const openTambahPrestasi = () => {
    setFormPrestasi(emptyFormPrestasi);
    setShowFormPrestasi(true);
  };

  const handleSimpanPrestasi = async () => {
    if (!formPrestasi.nama_kejuaraan.trim() || !formPrestasi.tanggal || !formPrestasi.hasil.trim()) {
      alert("Nama kejuaraan, tanggal, dan hasil wajib diisi.");
      return;
    }
    try {
      setSavingPrestasi(true);
      await api.post("/prestasi", formPrestasi);
      await fetchAll();
      setShowFormPrestasi(false);
      setFormPrestasi(emptyFormPrestasi);
      alert("Prestasi berhasil ditambahkan. Menunggu verifikasi admin sebelum tampil resmi.");
    } catch (err) {
      console.error("Gagal menyimpan prestasi:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan prestasi.");
    } finally {
      setSavingPrestasi(false);
    }
  };

  const handleHapusPrestasi = async (id) => {
    try {
      await api.delete(`/prestasi/${id}`);
      await fetchAll();
    } catch (err) {
      console.error("Gagal menghapus prestasi:", err);
      alert(err.response?.data?.detail || "Gagal menghapus prestasi. Prestasi yang sudah diverifikasi hanya bisa dihapus oleh admin.");
    }
  };

  // kenshi upload bukti pembayaran (transfer / tunai) untuk satu tagihan iuran
  const handleUploadBukti = async () => {
    if (!buktiFile || !uploadTarget) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", buktiFile);
      formData.append("metode_bayar", metodeBayar);
      await api.post(`/keuangan/${uploadTarget.id}/bayar`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const res = await api.get("/keuangan/saya");
      setIuran(res.data);
      setUploadTarget(null);
      setBuktiFile(null);
    } catch (err) {
      console.error("Gagal upload bukti bayar:", err);
      alert(err.response?.data?.detail || "Gagal mengupload bukti pembayaran.");
    } finally {
      setUploading(false);
    }
  };

  // ── Data turunan untuk ringkasan dashboard ──
  const jadwalAktif = jadwal.filter((j) => j.status === "Aktif" || !j.status);
  const ujianMendatang = ujian.filter((u) => u.status === "Akan Datang");
  const turnamenMendatang = turnamen.filter((t) => t.status === "Akan Datang");
  const iuranTerbaru = [...iuran].sort(
    (a, b) => new Date(b.tanggal) - new Date(a.tanggal)
  )[0];
  const iuranLunas = iuranTerbaru?.status?.toLowerCase() === "lunas";

  const statCards = [
    {
      icon: "📅",
      bg: "#E9F0FF",
      label: "Jadwal Latihan",
      value: jadwalAktif.length,
      sub: "sesi aktif",
    },
    {
      icon: "🎖️",
      bg: "#F3E9FF",
      label: "Ujian Mendatang",
      value: ujianMendatang.length,
      sub: ujianMendatang.length > 0 ? "akan datang" : "belum ada jadwal",
    },
    {
      icon: "🏆",
      bg: "#E6F9EE",
      label: "Turnamen",
      value: turnamenMendatang.length,
      sub: "akan diikuti",
    },
    {
      icon: "💰",
      bg: "#FFF1E6",
      label: "Iuran",
      value: iuranTerbaru ? iuranTerbaru.status : "-",
      sub: iuranTerbaru ? formatTanggal(iuranTerbaru.tanggal) : "belum ada catatan",
      valueColor: iuranTerbaru ? (iuranLunas ? "#16A34A" : "#DC2626") : "#1a1a1a",
    },
  ];

  // ── Data turunan untuk tampilan Jadwal (minggu & kalender) ──
  const sortedJadwal = [...jadwal].sort((a, b) => HARI.indexOf(a.hari) - HARI.indexOf(b.hari));
  const perHari = HARI.map((h) => ({ hari: h, jadwal: sortedJadwal.filter((j) => j.hari === h) }));

  const tahun = bulanAktif.getFullYear();
  const bulan = bulanAktif.getMonth();
  const jumlahHariBulan = new Date(tahun, bulan + 1, 0).getDate();
  const tanggal1 = new Date(tahun, bulan, 1);
  const offsetAwal = (tanggal1.getDay() + 6) % 7;

  const selKalender = [];
  for (let i = 0; i < offsetAwal; i++) selKalender.push(null);
  for (let d = 1; d <= jumlahHariBulan; d++) selKalender.push(new Date(tahun, bulan, d));

  const gantiBulan = (delta) => {
    setBulanAktif(new Date(tahun, bulan + delta, 1));
    setTanggalDipilih(null);
  };

  const keBulanIni = () => {
    setBulanAktif(new Date());
    setTanggalDipilih(null);
  };

  const isHariIni = (date) => {
    const now = new Date();
    return date && date.toDateString() === now.toDateString();
  };

  const jadwalUntukTanggal = (date) => {
    if (!date) return [];
    const h = hariDariTanggal(date);
    return sortedJadwal.filter((j) => j.hari === h);
  };

  return (
    <div style={styles.page}>
      {/* Overlay gelap saat sidebar dibuka di mobile */}
      {sidebarOpen && (
        <div className="kn-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        style={styles.sidebar}
        className={`kn-sidebar${sidebarOpen ? " kn-sidebar-open" : ""}`}
      >
        <div style={styles.sbLogo}>
          <div style={styles.sbLogoIcon}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L3 7v5c0 5.25 3.75 10.15 9 11.25C17.25 22.15 21 17.25 21 12V7L12 2z"/>
              <path d="M9 12l2 2 4-4"/>
            </svg>
          </div>
          <div>
            <div style={styles.sbLogoTitle}><span style={styles.accent}>Perkemi</span></div>
            <div style={styles.sbLogoSub}>Dojo KONI NTT</div>
          </div>
          <button
            className="kn-sidebar-close"
            style={styles.sidebarCloseBtn}
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          >
            ✕
          </button>
        </div>
        <nav style={styles.sbMenu}>
          <div style={styles.sbMenuLabel}>MENU</div>
          {menuItems.map((item, i) => {
            const key = TAB_KEYS[i];
            const isActive = tab === key;
            return (
              <div key={item.label} style={isActive ? styles.sbItemActive : styles.sbItem} onClick={() => setTab(key)}>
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

      <main style={styles.main} className="kn-main">
        <div style={styles.topbar} className="kn-topbar">
          <div style={styles.topbarLeft}>
            <button
              className="kn-hamburger"
              style={styles.hamburgerBtn}
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu"
            >
              ☰
            </button>
            <div>
              <div style={styles.pageTitle}>Halo, {user?.nama || "Kenshi"} 👋</div>
              <div style={styles.pageDate}>{today}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <NotificationBell />
            <div style={styles.kenshiBadge}>Kenshi</div>
          </div>
        </div>

        <div style={styles.content} className="kn-content">
          {loading ? (
            <div style={styles.empty}>Memuat data...</div>
          ) : (
            <>
              {tab === "dashboard" && (
                <>
                  {/* ── HERO ── */}
                  <div style={styles.hero} className="kn-hero">
                    <div style={styles.heroAvatar}>{initials(user?.nama)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={styles.heroName}>{user?.nama || "Kenshi"}</div>
                      <div style={styles.heroSub}>
                        {user?.tingkat ? `Tingkat saat ini: ${user.tingkat}` : "Selamat berlatih dan tetap semangat 🥋"}
                      </div>
                    </div>
                    {ujianMendatang.length > 0 && (
                      <div style={styles.heroPill}>
                        🎖️ Ujian berikutnya: {formatTanggal(ujianMendatang[0].tanggal)}
                      </div>
                    )}
                  </div>

                  {/* ── STAT CARDS ── */}
                  <div style={styles.statsGrid} className="kn-stats-grid">
                    {statCards.map((s) => (
                      <div key={s.label} style={styles.statCard}>
                        <div style={{ ...styles.statIcon, background: s.bg }}>{s.icon}</div>
                        <div style={styles.statLabel}>{s.label}</div>
                        <div style={{ ...styles.statValue, color: s.valueColor || "#1a1a1a" }}>{s.value}</div>
                        <div style={styles.statSub}>{s.sub}</div>
                      </div>
                    ))}
                  </div>

                  {/* ── DUA KOLOM: JADWAL & UJIAN ── */}
                  <div style={styles.twoCol} className="kn-two-col">
                    <div style={styles.tableCard}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.sectionTitle}>Jadwal Latihan Terdekat</div>
                        <span style={styles.linkBtn} onClick={() => setTab("jadwal")}>Lihat semua</span>
                      </div>
                      {jadwal.length === 0 ? (
                        <div style={styles.emptySmall}>Belum ada jadwal latihan.</div>
                      ) : (
                        <div style={styles.listStack}>
                          {jadwal.slice(0, 3).map((j) => (
                            <div key={j.id} style={styles.listRow}>
                              <div style={styles.listIconBox}>📅</div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={styles.listRowTitle}>{j.hari}</div>
                                <div style={styles.listRowSub}>{j.waktu_mulai} - {j.waktu_selesai} · {j.tempat}</div>
                              </div>
                              <span style={styles.statusPill}>{j.status || "Aktif"}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={styles.tableCard}>
                      <div style={styles.sectionHeader}>
                        <div style={styles.sectionTitle}>Ujian Kenaikan Tingkat</div>
                        <span style={styles.linkBtn} onClick={() => setTab("ujian")}>Lihat semua</span>
                      </div>
                      {ujian.length === 0 ? (
                        <div style={styles.emptySmall}>Belum ada jadwal ujian.</div>
                      ) : (
                        <div style={styles.listStack}>
                          {ujian.slice(0, 3).map((u) => (
                            <div key={u.id} style={styles.listRow}>
                              <div style={{ ...styles.listIconBox, background: "#F3E9FF" }}>🎖️</div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={styles.listRowTitle}>{u.nama}</div>
                                <div style={styles.listRowSub}>{formatTanggal(u.tanggal)} · {u.lokasi || "-"}</div>
                              </div>
                              <span style={styles.statusPill}>{u.status}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ── BERITA TERBARU ── */}
                  <div style={{ ...styles.tableCard, marginTop: 16 }}>
                    <div style={styles.sectionHeader}>
                      <div style={styles.sectionTitle}>Berita Terbaru</div>
                      <span style={styles.linkBtn} onClick={() => setTab("berita")}>Lihat semua</span>
                    </div>
                    {berita.length === 0 ? (
                      <div style={styles.emptySmall}>Belum ada berita.</div>
                    ) : (
                      <div style={styles.listStack}>
                        {[...berita]
                          .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                          .slice(0, 3)
                          .map((b) => (
                            <div
                              key={b.id}
                              style={{ ...styles.listRow, cursor: "pointer" }}
                              onClick={() => setBeritaDetail(b)}
                            >
                              <div style={{ ...styles.listIconBox, background: "#FFF1E6", overflow: "hidden" }}>
                                {b.gambar ? (
                                  <img
                                    src={`${api.defaults.baseURL}${b.gambar}`}
                                    alt={b.judul}
                                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                  />
                                ) : (
                                  "📰"
                                )}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={styles.listRowTitle}>{b.judul}</div>
                                <div style={styles.listRowSub}>
                                  {formatTanggal(b.tanggal)}{b.penulis ? ` · ${b.penulis}` : ""}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {tab === "jadwal" && (
                <>
                  {/* ── TOGGLE TAMPILAN ── */}
                  <div style={styles.jwTopbar} className="jw-toolbar">
                    <div style={styles.viewToggle}>
                      <button onClick={() => setViewMode("minggu")} style={viewMode === "minggu" ? styles.toggleBtnActive : styles.toggleBtn}>
                        Tampilan Minggu
                      </button>
                      <button onClick={() => setViewMode("kalender")} style={viewMode === "kalender" ? styles.toggleBtnActive : styles.toggleBtn}>
                        Tampilan Kalender
                      </button>
                    </div>
                  </div>

                  {jadwal.length === 0 ? (
                    <div style={styles.tableCard}>
                      <div style={styles.sectionTitle}>Jadwal Latihan</div>
                      <div style={styles.emptySmall}>Belum ada jadwal latihan.</div>
                    </div>
                  ) : viewMode === "minggu" ? (
                    <div style={styles.weekGrid} className="jw-week-grid">
                      {perHari.map(({ hari, jadwal: jadwalHari }) => (
                        <div key={hari} style={styles.dayCol}>
                          <div style={jadwalHari.length > 0 ? styles.dayHeaderActive : styles.dayHeader}>{hari}</div>
                          {jadwalHari.length === 0 ? (
                            <div style={styles.emptyDay}>Tidak ada sesi</div>
                          ) : (
                            jadwalHari.map((j) => (
                              <div key={j.id} style={styles.jadwalCard}>
                                <div style={styles.jadwalTime}>🕐 {j.waktu_mulai} – {j.waktu_selesai}</div>
                                <div style={styles.jadwalTempat}>📍 {j.tempat}</div>
                                <div style={styles.jadwalPelatih}>👤 {j.pelatih}</div>
                                <div style={styles.jadwalFooter}>
                                  <span style={badgeStyle(j.status)}>{j.status || "Aktif"}</span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={styles.calendarCard}>
                      <div style={styles.calendarHeader}>
                        <button onClick={() => gantiBulan(-1)} style={styles.calendarNavBtn}>‹</button>
                        <div style={styles.calendarMonthLabel}>{BULAN[bulan]} {tahun}</div>
                        <button onClick={() => gantiBulan(1)} style={styles.calendarNavBtn}>›</button>
                        <button onClick={keBulanIni} style={styles.calendarTodayBtn}>Hari Ini</button>
                      </div>

                      <div style={styles.calendarWeekdays}>
                        {HARI.map((h) => (
                          <div key={h} style={styles.calendarWeekdayCell}>{h.slice(0, 3)}</div>
                        ))}
                      </div>

                      <div style={styles.calendarGrid}>
                        {selKalender.map((date, idx) => {
                          if (!date) return <div key={idx} style={styles.calendarCellEmpty} />;
                          const jadwalHari = jadwalUntukTanggal(date);
                          const adaJadwal = jadwalHari.length > 0;
                          const dipilih = tanggalDipilih && date.toDateString() === tanggalDipilih.toDateString();
                          return (
                            <div
                              key={idx}
                              onClick={() => setTanggalDipilih(date)}
                              style={{
                                ...styles.calendarCell,
                                ...(isHariIni(date) ? styles.calendarCellToday : {}),
                                ...(dipilih ? styles.calendarCellSelected : {}),
                              }}
                            >
                              <span style={styles.calendarCellDate}>{date.getDate()}</span>
                              {adaJadwal && (
                                <img src={logoLatihan} alt="Ada latihan" title={`${jadwalHari.length} sesi latihan`} style={styles.calendarBadge} />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {tanggalDipilih && (
                        <div style={styles.calendarDetail}>
                          <div style={styles.calendarDetailTitle}>
                            {tanggalDipilih.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                          </div>
                          {jadwalUntukTanggal(tanggalDipilih).length === 0 ? (
                            <div style={{ fontSize: 12.5, color: "#aaa", padding: "10px 0" }}>Tidak ada sesi latihan pada tanggal ini.</div>
                          ) : (
                            <div style={styles.calendarDetailList}>
                              {jadwalUntukTanggal(tanggalDipilih).map((j) => (
                                <div key={j.id} style={styles.jadwalCard}>
                                  <div style={styles.jadwalTime}>🕐 {j.waktu_mulai} – {j.waktu_selesai}</div>
                                  <div style={styles.jadwalTempat}>📍 {j.tempat}</div>
                                  <div style={styles.jadwalPelatih}>👤 {j.pelatih}</div>
                                  <div style={styles.jadwalFooter}>
                                    <span style={badgeStyle(j.status)}>{j.status || "Aktif"}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── TABEL DAFTAR SEMUA JADWAL ── */}
                  {jadwal.length > 0 && (
                    <div style={{ ...styles.tableCard, marginTop: 16 }}>
                      <div style={styles.sectionTitle}>Daftar Semua Jadwal</div>
                      <div style={styles.tableScroll}>
                        <table style={styles.table}>
                          <thead>
                            <tr>
                              <th style={styles.th}>Hari</th>
                              <th style={styles.th}>Waktu</th>
                              <th style={styles.th}>Tempat</th>
                              <th style={styles.th}>Pelatih</th>
                              <th style={styles.th}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedJadwal.map((j) => (
                              <tr key={j.id}>
                                <td style={styles.td}>{j.hari}</td>
                                <td style={styles.td}>{j.waktu_mulai} - {j.waktu_selesai}</td>
                                <td style={styles.td}>{j.tempat}</td>
                                <td style={styles.td}>{j.pelatih}</td>
                                <td style={styles.td}><span style={badgeStyle(j.status)}>{j.status || "Aktif"}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === "turnamen" && (
                <>
                  <div style={styles.sectionTitle}>Pertandingan / Turnamen</div>
                  {turnamen.length === 0 ? (
                    <div style={styles.tableCard}>
                      <div style={styles.emptySmall}>Belum ada pertandingan.</div>
                    </div>
                  ) : (
                    <div style={styles.cardsGrid}>
                      {turnamen.map((t) => {
                        const cfg = statusConfig[t.status] || statusConfig["Selesai"];
                        return (
                          <div key={t.id} style={styles.tnCard}>
                            <div style={{ ...styles.tnCardBanner, background: cfg.bg }}>
                              {t.brosur ? (
                                <img
                                  src={`${api.defaults.baseURL}${t.brosur}`}
                                  alt={t.nama}
                                  style={styles.tnCardImg}
                                />
                              ) : (
                                <span style={styles.tnCardBannerIcon}>🏆</span>
                              )}
                              <span style={styles.tnCardStatusPill}>{t.status}</span>
                            </div>
                            <div style={styles.tnCardBody}>
                              <div style={styles.tnCardTitle}>{t.nama}</div>
                              <div style={styles.tnCardRow}><span>📅</span> {formatTanggal(t.tanggal)}</div>
                              <div style={styles.tnCardRow}><span>📍</span> {t.lokasi}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {tab === "iuran" && (
                <div style={styles.tableCard}>
                  <div style={styles.sectionTitle}>Iuran Bulanan Saya</div>
                  {iuran.length === 0 ? (
                    <div style={styles.emptySmall}>Belum ada catatan iuran.</div>
                  ) : (
                    <div style={styles.tableScroll}>
                      <table style={styles.table}>
                        <thead>
                          <tr>
                            <th style={styles.th}>Kategori</th>
                            <th style={styles.th}>Jumlah</th>
                            <th style={styles.th}>Tanggal</th>
                            <th style={styles.th}>Status</th>
                            <th style={styles.th}>Metode</th>
                            <th style={styles.th}>Bukti</th>
                            <th style={styles.th}>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {iuran.map((k) => (
                            <tr key={k.id}>
                              <td style={styles.td}>{k.kategori}</td>
                              <td style={styles.td}>Rp {k.jumlah.toLocaleString("id-ID")}</td>
                              <td style={styles.td}>{k.tanggal}</td>
                              <td style={styles.td}>
                                <span style={badgeIuranStatus(k.status)}>{k.status}</span>
                                {k.status === "Ditolak" && ambilAlasanTolak(k.keterangan) && (
                                  <div style={{ fontSize: 11, color: "#DC2626", marginTop: 4, maxWidth: 220, whiteSpace: "normal" }}>
                                    Alasan: {ambilAlasanTolak(k.keterangan)}
                                  </div>
                                )}
                              </td>
                              <td style={styles.td}>{k.metode_bayar || <span style={{ color: "#ccc" }}>-</span>}</td>
                              <td style={styles.td}>
                                {k.bukti ? (
                                  <a
                                    href={`${api.defaults.baseURL}${k.bukti}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={styles.linkBtn}
                                  >
                                    Lihat bukti
                                  </a>
                                ) : (
                                  <span style={{ color: "#ccc" }}>-</span>
                                )}
                              </td>
                              <td style={styles.td}>
                                {(k.status === "Belum Bayar" || k.status === "Ditolak") ? (
                                  <button
                                    style={styles.uploadBuktiBtn}
                                    onClick={() => { setUploadTarget(k); setBuktiFile(null); setMetodeBayar("Transfer"); }}
                                  >
                                    Upload Bukti
                                  </button>
                                ) : (
                                  <span style={{ color: "#ccc", fontSize: 12 }}>-</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === "ujian" && (
                <div style={styles.tableCard}>
                  <div style={styles.sectionTitle}>Ujian Kenaikan Tingkat</div>
                  {ujian.length === 0 ? (
                    <div style={styles.emptySmall}>Belum ada jadwal ujian.</div>
                  ) : (
                    <div style={styles.tableScroll}>
                      <table style={styles.table}>
                        <thead>
                          <tr>
                            <th style={styles.th}>Nama Ujian</th>
                            <th style={styles.th}>Tingkat Diujikan</th>
                            <th style={styles.th}>Tanggal</th>
                            <th style={styles.th}>Lokasi</th>
                            <th style={styles.th}>Penguji</th>
                            <th style={styles.th}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ujian.map((u) => (
                            <tr key={u.id}>
                              <td style={styles.td}>{u.nama}</td>
                              <td style={styles.td}>{u.tingkatUjian || "-"}</td>
                              <td style={styles.td}>{formatTanggal(u.tanggal)}</td>
                              <td style={styles.td}>{u.lokasi || "-"}</td>
                              <td style={styles.td}>{u.penguji || "-"}</td>
                              <td style={styles.td}>{u.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === "prestasi" && (
                <>
                  <div style={styles.jwTopbar}>
                    <div style={styles.sectionTitle}>Prestasi Saya</div>
                    <button style={styles.addBtn} onClick={openTambahPrestasi}>+ Tambah Prestasi</button>
                  </div>

                  {prestasiSaya.length === 0 ? (
                    <div style={styles.tableCard}>
                      <div style={styles.emptySmall}>Belum ada prestasi yang tercatat. Tambahkan prestasimu di atas.</div>
                    </div>
                  ) : (
                    <div style={styles.cardsGrid}>
                      {[...prestasiSaya]
                        .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                        .map((p) => (
                          <div key={p.id} style={styles.tableCard}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                              <div style={styles.tnCardTitle}>{p.nama_kejuaraan}</div>
                              <span style={prestasiBadgeStyle(p.status)}>{p.status}</span>
                            </div>
                            <div style={styles.tnCardRow}><span>📅</span> {formatTanggal(p.tanggal)}</div>
                            <div style={styles.tnCardRow}><span>🏅</span> {p.hasil}{p.tingkat ? ` · ${p.tingkat}` : ""}</div>
                            {p.kategori && <div style={styles.tnCardRow}><span>🥋</span> {p.kategori}</div>}
                            {p.catatan && <div style={{ ...styles.tnCardRow, color: "#999" }}>{p.catatan}</div>}
                            {p.status === "Menunggu Verifikasi" && (
                              <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}>
                                <button
                                  style={{ ...styles.delBtnOutline }}
                                  onClick={() => handleHapusPrestasi(p.id)}
                                >
                                  Hapus
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                </>
              )}

              {tab === "berita" && (
                <div style={styles.tableCard}>
                  <div style={styles.sectionTitle}>Berita Terkini</div>
                  {berita.length === 0 ? (
                    <div style={styles.emptySmall}>Belum ada berita.</div>
                  ) : (
                    <div style={styles.cardsGrid}>
                      {[...berita]
                        .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                        .map((b) => (
                          <div
                            key={b.id}
                            style={{ ...styles.tnCard, cursor: "pointer" }}
                            onClick={() => setBeritaDetail(b)}
                          >
                            <div style={{ ...styles.tnCardBanner, background: "#f0f0f0" }}>
                              {b.gambar ? (
                                <img src={`${api.defaults.baseURL}${b.gambar}`} alt={b.judul} style={styles.tnCardImg} />
                              ) : (
                                <span style={styles.tnCardBannerIcon}>📰</span>
                              )}
                            </div>
                            <div style={styles.tnCardBody}>
                              <div style={styles.tnCardTitle}>{b.judul}</div>
                              <div style={styles.tnCardRow}><span>📅</span> {formatTanggal(b.tanggal)}</div>
                              {b.penulis && <div style={styles.tnCardRow}><span>✍️</span> {b.penulis}</div>}
                              <div
                                style={{
                                  fontSize: 12.5, color: "#888", marginTop: 8, lineHeight: 1.6,
                                  display: "-webkit-box",
                                  WebkitLineClamp: 4,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                }}
                              >
                                {b.isi}
                              </div>
                              {b.link && (
                                <a
                                  href={b.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  style={styles.sumberLink}
                                >
                                  🔗 Lihat sumber asli
                                </a>
                              )}
                              <div style={{ fontSize: 12, color: "#F5A623", fontWeight: 600, marginTop: 8 }}>
                                Baca selengkapnya →
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* ── MODAL DETAIL BERITA ── */}
      {beritaDetail && (
        <div style={styles.beritaModalOverlay} onClick={() => setBeritaDetail(null)}>
          <div style={styles.beritaModalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.beritaModalBanner}>
              {beritaDetail.gambar ? (
                <img
                  src={`${api.defaults.baseURL}${beritaDetail.gambar}`}
                  alt={beritaDetail.judul}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <span style={{ fontSize: 40 }}>📰</span>
              )}
            </div>
            <div style={{ padding: 24 }}>
              <div style={styles.beritaModalTitle}>{beritaDetail.judul}</div>
              <div style={styles.tnCardRow}><span>📅</span> {formatTanggal(beritaDetail.tanggal)}</div>
              {beritaDetail.penulis && (
                <div style={styles.tnCardRow}><span>✍️</span> {beritaDetail.penulis}</div>
              )}
              {beritaDetail.link && (
                <a
                  href={beritaDetail.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={styles.sumberLinkModal}
                >
                  🔗 Lihat sumber berita asli
                </a>
              )}
              <div style={styles.beritaModalIsi}>
                {beritaDetail.isi
                  .split(/\n+/)
                  .filter((p) => p.trim() !== "")
                  .map((paragraf, idx) => (
                    <p key={idx} style={{ margin: "0 0 14px 0" }}>
                      {paragraf}
                    </p>
                  ))}
              </div>
              <KomentarBerita beritaId={beritaDetail.id} peran="kenshi" />
              <button style={styles.beritaModalCloseBtn} onClick={() => setBeritaDetail(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL TAMBAH PRESTASI ── */}
      {showFormPrestasi && (
        <div style={styles.beritaModalOverlay} onClick={() => setShowFormPrestasi(false)}>
          <div style={{ ...styles.beritaModalBox, maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: 24 }}>
              <div style={styles.beritaModalTitle}>Tambah Prestasi</div>
              <div style={{ fontSize: 12, color: "#999", marginBottom: 14 }}>
                Prestasi yang kamu tambahkan akan menunggu verifikasi admin dulu sebelum tampil resmi.
              </div>

              <label style={styles.label}>Nama Kejuaraan</label>
              <input
                style={styles.input}
                placeholder="cth: Kejurda Shorinji Kempo NTT 2026"
                value={formPrestasi.nama_kejuaraan}
                onChange={(e) => setFormPrestasi({ ...formPrestasi, nama_kejuaraan: e.target.value })}
              />

              <label style={styles.label}>Tanggal</label>
              <input
                type="date"
                style={styles.input}
                value={formPrestasi.tanggal}
                onChange={(e) => setFormPrestasi({ ...formPrestasi, tanggal: e.target.value })}
              />

              <label style={styles.label}>Tingkat</label>
              <select
                style={styles.input}
                value={formPrestasi.tingkat}
                onChange={(e) => setFormPrestasi({ ...formPrestasi, tingkat: e.target.value })}
              >
                <option>Kota/Kabupaten</option>
                <option>Provinsi</option>
                <option>Nasional</option>
                <option>Internasional</option>
              </select>

              <label style={styles.label}>Kategori (opsional)</label>
              <input
                style={styles.input}
                placeholder="cth: Kumite -60kg, Kata Perorangan"
                value={formPrestasi.kategori}
                onChange={(e) => setFormPrestasi({ ...formPrestasi, kategori: e.target.value })}
              />

              <label style={styles.label}>Hasil</label>
              <input
                style={styles.input}
                placeholder="cth: Juara 1, Medali Emas, Partisipasi"
                value={formPrestasi.hasil}
                onChange={(e) => setFormPrestasi({ ...formPrestasi, hasil: e.target.value })}
              />

              <label style={styles.label}>Catatan (opsional)</label>
              <textarea
                style={{ ...styles.input, minHeight: 60, resize: "vertical" }}
                value={formPrestasi.catatan}
                onChange={(e) => setFormPrestasi({ ...formPrestasi, catatan: e.target.value })}
              />

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
                <button style={styles.cancelBtn} onClick={() => setShowFormPrestasi(false)}>Batal</button>
                <button style={styles.addBtn} onClick={handleSimpanPrestasi} disabled={savingPrestasi}>
                  {savingPrestasi ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL UPLOAD BUKTI PEMBAYARAN IURAN ── */}
      {uploadTarget && (
        <div style={styles.beritaModalOverlay} onClick={() => !uploading && setUploadTarget(null)}>
          <div style={{ ...styles.beritaModalBox, maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: 24 }}>
              <div style={styles.beritaModalTitle}>Upload Bukti Pembayaran</div>
              <div style={{ fontSize: 13, color: "#666", marginBottom: 4 }}>
                {uploadTarget.kategori} · Rp {uploadTarget.jumlah.toLocaleString("id-ID")}
              </div>
              <div style={{ fontSize: 12, color: "#aaa", marginBottom: 16 }}>{uploadTarget.tanggal}</div>

              <div style={{ fontSize: 12, color: "#666", marginBottom: 6, fontWeight: 600 }}>Metode Pembayaran</div>
              <div style={styles.metodeRow}>
                {["Transfer", "Tunai"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    style={metodeBayar === m ? styles.metodeBtnActive : styles.metodeBtn}
                    onClick={() => setMetodeBayar(m)}
                  >
                    {m === "Transfer" ? "🏦 Transfer" : "💵 Tunai"}
                  </button>
                ))}
              </div>

              {/* Data rekening (Transfer) / lokasi bayar (Tunai), diambil dari config/rekening.js */}
              <RekeningInfo metode={metodeBayar} nominal={uploadTarget.jumlah} />

              <div style={styles.metodeHint}>
                {metodeBayar === "Transfer"
                  ? "Upload foto atau screenshot bukti transfer."
                  : "Upload foto kwitansi atau nota dari pengurus yang menerima uang tunai kamu."}
              </div>

              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setBuktiFile(e.target.files[0] || null)}
                style={{ width: "100%", fontSize: 13 }}
              />

              {buktiFile && buktiFile.type.startsWith("image/") && (
                <img
                  src={URL.createObjectURL(buktiFile)}
                  alt="Preview bukti"
                  style={{ width: "100%", marginTop: 12, borderRadius: 8, border: "1px solid #eee" }}
                />
              )}

              <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
                <button
                  style={styles.beritaModalCloseBtn}
                  onClick={() => setUploadTarget(null)}
                  disabled={uploading}
                >
                  Batal
                </button>
                <button
                  style={{
                    ...styles.beritaModalCloseBtn,
                    background: "#F5A623",
                    color: "#1a1a1a",
                    border: "none",
                    fontWeight: 600,
                    opacity: !buktiFile || uploading ? 0.6 : 1,
                    cursor: !buktiFile || uploading ? "not-allowed" : "pointer",
                  }}
                  onClick={handleUploadBukti}
                  disabled={!buktiFile || uploading}
                >
                  {uploading ? "Mengupload..." : "Kirim Bukti"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        button:hover { opacity: 0.85; }

        /* ── Hamburger & overlay disembunyikan di desktop ── */
        .kn-hamburger { display: none; }
        .kn-sidebar-close { display: none; }
        .kn-overlay { display: none; }

        @media (max-width: 900px) {
          .jw-week-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 480px) {
          .jw-week-grid { grid-template-columns: 1fr !important; }
        }

        /* ── Layout mobile: sidebar jadi drawer ── */
        @media (max-width: 860px) {
          .kn-sidebar {
            position: fixed !important;
            top: 0; left: 0; bottom: 0;
            width: 250px !important;
            max-width: 80vw;
            z-index: 1001;
            transform: translateX(-100%);
            transition: transform 0.25s ease;
            box-shadow: 4px 0 20px rgba(0,0,0,0.25);
          }
          .kn-sidebar-open {
            transform: translateX(0);
          }
          .kn-sidebar-close {
            display: flex !important;
            margin-left: auto;
          }
          .kn-hamburger {
            display: flex !important;
          }
          .kn-overlay {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.45);
            z-index: 1000;
          }
          .kn-main {
            width: 100%;
          }
          .kn-topbar {
            padding: 12px 16px !important;
          }
          .kn-content {
            padding: 14px !important;
          }
          .kn-hero {
            padding: 16px !important;
            flex-direction: column;
            align-items: flex-start !important;
          }
          .kn-two-col {
            grid-template-columns: 1fr !important;
          }
          .kn-stats-grid {
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 10px !important;
          }
        }

        @media (max-width: 420px) {
          .kn-stats-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

function formatTanggal(tgl) {
  if (!tgl) return "-";
  try {
    return new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return tgl;
  }
}

const styles = {
  page: { display: "flex", minHeight: "100vh", fontFamily: "'Inter','Segoe UI',sans-serif", background: "#f7f7f5" },
  sidebar: { width: 220, background: "#1a1a1a", display: "flex", flexDirection: "column", minHeight: "100vh" },
  sbLogo: { padding: "20px 16px", borderBottom: "1px solid #2a2a2a", display: "flex", alignItems: "center", gap: 10 },
  sbLogoIcon: { width: 36, height: 36, background: "#F5A623", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  sbLogoTitle: { fontSize: 14, fontWeight: 600, color: "#fff" },
  sbLogoSub: { fontSize: 11, color: "#666", marginTop: 1 },
  accent: { color: "#F5A623" },
  sidebarCloseBtn: { background: "transparent", border: "none", color: "#888", fontSize: 16, cursor: "pointer", padding: 4 },
  sbMenu: { padding: "12px 8px", flex: 1 },
  sbMenuLabel: { fontSize: 10, color: "#444", padding: "6px 10px 4px", letterSpacing: 1 },
  sbItem: { display: "flex", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 2 },
  sbItemActive: { display: "flex", alignItems: "center", gap: 9, padding: "9px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 2, background: "#F5A623" },
  sbIcon: { fontSize: 15 },
  sbLabel: { fontSize: 13, color: "#777" },
  sbLabelActive: { fontSize: 13, color: "#1a1a1a", fontWeight: 600 },
  sbBottom: { padding: "12px 10px", borderTop: "1px solid #2a2a2a" },
  logoutBtn: { width: "100%", background: "#2a2a2a", border: "none", borderRadius: 7, padding: "9px 12px", color: "#F5A623", fontSize: 13, cursor: "pointer" },
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 },
  topbar: { background: "#fff", padding: "14px 24px", borderBottom: "1px solid #eee", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  topbarLeft: { display: "flex", alignItems: "center", gap: 12, minWidth: 0 },
  hamburgerBtn: { background: "#1a1a1a", border: "none", borderRadius: 8, width: 36, height: 36, color: "#F5A623", fontSize: 17, cursor: "pointer", flexShrink: 0, alignItems: "center", justifyContent: "center" },
  pageTitle: { fontSize: 18, fontWeight: 600, color: "#1a1a1a" },
  pageDate: { fontSize: 12, color: "#aaa", marginTop: 2 },
  kenshiBadge: { background: "#1a1a1a", borderRadius: 20, padding: "6px 14px", fontSize: 12, color: "#F5A623", flexShrink: 0 },
  content: { padding: 20, flex: 1, overflowY: "auto" },
  empty: { textAlign: "center", color: "#aaa", padding: 60, background: "#fff", borderRadius: 12, border: "0.5px solid #eee" },
  emptySmall: { textAlign: "center", color: "#aaa", padding: 30, fontSize: 13 },

  // Hero
  hero: {
    display: "flex", alignItems: "center", gap: 16,
    background: "linear-gradient(135deg, #1a1a1a, #2a2a2a)",
    borderRadius: 16, padding: "20px 24px", marginBottom: 20, flexWrap: "wrap",
  },
  heroAvatar: {
    width: 52, height: 52, borderRadius: "50%", background: "#F5A623",
    color: "#1a1a1a", fontWeight: 700, fontSize: 18,
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  heroName: { color: "#fff", fontSize: 16, fontWeight: 700 },
  heroSub: { color: "#aaa", fontSize: 12.5, marginTop: 3 },
  heroPill: {
    background: "rgba(245,166,35,0.15)", color: "#F5A623", fontSize: 12,
    fontWeight: 600, padding: "8px 14px", borderRadius: 20, whiteSpace: "nowrap",
  },

  // Stat cards
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 20 },
  statCard: { background: "#fff", borderRadius: 14, padding: 18, border: "0.5px solid #eee" },
  statIcon: { width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, marginBottom: 12 },
  statLabel: { fontSize: 12.5, color: "#999", marginBottom: 6 },
  statValue: { fontSize: 24, fontWeight: 700, marginBottom: 4 },
  statSub: { fontSize: 11.5, color: "#bbb" },

  // Two column
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
  tableCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  sectionHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: 600, color: "#1a1a1a", marginBottom: 12 },
  linkBtn: { fontSize: 12, color: "#F5A623", fontWeight: 600, cursor: "pointer" },

  listStack: { display: "flex", flexDirection: "column", gap: 10 },
  listRow: { display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "0.5px solid #f5f5f5" },
  listIconBox: { width: 34, height: 34, borderRadius: 9, background: "#E9F0FF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, flexShrink: 0 },
  listRowTitle: { fontSize: 13, fontWeight: 600, color: "#1a1a1a" },
  listRowSub: { fontSize: 11.5, color: "#999", marginTop: 2 },
  statusPill: { fontSize: 10.5, fontWeight: 600, color: "#F5A623", background: "#FFF6E8", padding: "4px 10px", borderRadius: 20, whiteSpace: "nowrap" },

  tableScroll: { width: "100%", overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 480 },
  th: { color: "#aaa", fontWeight: 500, padding: "6px 8px", textAlign: "left", borderBottom: "0.5px solid #eee", whiteSpace: "nowrap" },
  td: { padding: "10px 8px", color: "#333", borderBottom: "0.5px solid #f5f5f5", whiteSpace: "nowrap" },

  // ── Jadwal: toggle & minggu ──
  jwTopbar: { display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", marginBottom: 16 },
  viewToggle: { display: "flex", background: "#eee", borderRadius: 8, padding: 3, gap: 2 },
  toggleBtn: { background: "transparent", border: "none", borderRadius: 6, padding: "7px 12px", fontSize: 12.5, fontWeight: 500, color: "#777", cursor: "pointer" },
  toggleBtnActive: { background: "#1a1a1a", border: "none", borderRadius: 6, padding: "7px 12px", fontSize: 12.5, fontWeight: 600, color: "#F5A623", cursor: "pointer" },
  weekGrid: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 10, marginBottom: 20 },
  dayCol: { display: "flex", flexDirection: "column", gap: 8 },
  dayHeader: { background: "#eee", borderRadius: 7, padding: "8px 0", textAlign: "center", fontSize: 12, fontWeight: 600, color: "#999" },
  dayHeaderActive: { background: "#1a1a1a", borderRadius: 7, padding: "8px 0", textAlign: "center", fontSize: 12, fontWeight: 600, color: "#F5A623" },
  emptyDay: { background: "#fafafa", border: "1px dashed #e0e0e0", borderRadius: 8, padding: "20px 8px", textAlign: "center", fontSize: 11, color: "#ccc" },
  jadwalCard: { background: "#fff", border: "0.5px solid #eee", borderRadius: 8, padding: "10px 10px 8px" },
  jadwalTime: { fontSize: 12, fontWeight: 600, color: "#1a1a1a", marginBottom: 4 },
  jadwalTempat: { fontSize: 11, color: "#888", marginBottom: 2 },
  jadwalPelatih: { fontSize: 11, color: "#888", marginBottom: 8 },
  jadwalFooter: { display: "flex", alignItems: "center", justifyContent: "flex-start" },

  // ── Jadwal: kalender ──
  calendarCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee", marginBottom: 20 },
  calendarHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" },
  calendarNavBtn: { background: "#f5f5f5", border: "none", borderRadius: 6, width: 30, height: 30, fontSize: 16, cursor: "pointer", color: "#555" },
  calendarMonthLabel: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", flex: 1, textAlign: "center" },
  calendarTodayBtn: { background: "#FEF3CD", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, color: "#CA8A04", cursor: "pointer" },
  calendarWeekdays: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", marginBottom: 6 },
  calendarWeekdayCell: { textAlign: "center", fontSize: 11, fontWeight: 600, color: "#aaa", padding: "6px 0" },
  calendarGrid: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 },
  calendarCell: { minHeight: 64, borderRadius: 8, border: "0.5px solid #f0f0f0", padding: 6, cursor: "pointer", position: "relative" },
  calendarCellEmpty: { minHeight: 64 },
  calendarCellToday: { border: "1.5px solid #F5A623" },
  calendarCellSelected: { background: "#FEF3CD" },
  calendarCellDate: { fontSize: 12, fontWeight: 600, color: "#333" },
  calendarBadge: { position: "absolute", top: 6, right: 6, width: 20, height: 20, borderRadius: 6, objectFit: "contain" },
  calendarDetail: { marginTop: 16, paddingTop: 16, borderTop: "0.5px solid #eee" },
  calendarDetailTitle: { fontSize: 13, fontWeight: 600, color: "#1a1a1a", marginBottom: 10 },
  calendarDetailList: { display: "flex", flexDirection: "column", gap: 8 },

  badgeGreen: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#DCFCE7", color: "#16A34A" },
  badgeYellow: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEF9C3", color: "#CA8A04" },
  badgeRed: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEE2E2", color: "#DC2626" },

  // badge status khusus tabel Iuran Saya
  iuranBadgeLunas: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#DCFCE7", color: "#16A34A" },
  iuranBadgeMenunggu: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEF9C3", color: "#CA8A04" },
  iuranBadgeDitolak: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEE2E2", color: "#DC2626" },
  iuranBadgeBelumBayar: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FFE8CC", color: "#C2410C" },
  uploadBuktiBtn: { background: "#1a1a1a", color: "#F5A623", border: "none", borderRadius: 6, padding: "5px 12px", fontSize: 11.5, fontWeight: 600, cursor: "pointer" },

  // pilihan metode pembayaran di modal upload bukti
  metodeRow: { display: "flex", gap: 8, marginBottom: 12 },
  metodeBtn: { flex: 1, padding: "9px 0", borderRadius: 8, border: "1px solid #ddd", background: "#fff", fontSize: 13, fontWeight: 500, color: "#555", cursor: "pointer" },
  metodeBtnActive: { flex: 1, padding: "9px 0", borderRadius: 8, border: "1.5px solid #F5A623", background: "#FFF6E8", fontSize: 13, fontWeight: 600, color: "#1a1a1a", cursor: "pointer" },
  metodeHint: { fontSize: 11.5, color: "#999", marginBottom: 12, lineHeight: 1.5 },

  // ── Kartu Turnamen (read-only, dengan gambar brosur) ──
  cardsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 },
  tnCard: { background: "#fff", borderRadius: 14, overflow: "hidden", border: "0.5px solid #eee", display: "flex", flexDirection: "column" },
  tnCardBanner: { height: 320, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: "#f0f0f0" },
  tnCardImg: { width: "100%", height: "100%", objectFit: "contain" },
  tnCardBannerIcon: { fontSize: 34, opacity: 0.9 },
  tnCardStatusPill: { position: "absolute", top: 10, right: 10, fontSize: 10, fontWeight: 700, padding: "4px 12px", borderRadius: 20, color: "#1a1a1a", background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.25)" },
  tnCardBody: { padding: "14px 16px 16px" },
  tnCardTitle: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 8 },
  tnCardRow: { fontSize: 12.5, color: "#666", marginBottom: 5, display: "flex", alignItems: "center", gap: 6 },

  // ── Prestasi ──
  addBtn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  delBtnOutline: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "5px 12px", fontSize: 11.5, fontWeight: 500, cursor: "pointer" },
  cancelBtn: { padding: "8px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
  label: { display: "block", fontSize: 12, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },

  // ── Modal detail Berita / Upload Bukti (dibagi pakai style yang sama) ──
  beritaModalOverlay: {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)",
    display: "flex", alignItems: "center", justifyContent: "center",
    zIndex: 2000, padding: 16, boxSizing: "border-box",
  },
  beritaModalBox: {
    background: "#fff", borderRadius: 16, width: "100%", maxWidth: 520,
    maxHeight: "85vh", overflowY: "auto",
  },
  beritaModalBanner: {
    height: 220, background: "#f0f0f0", display: "flex",
    alignItems: "center", justifyContent: "center", overflow: "hidden",
  },
  beritaModalTitle: { fontSize: 18, fontWeight: 700, color: "#1a1a1a", marginBottom: 10, lineHeight: 1.4 },
  beritaModalIsi: {
    fontSize: 14, color: "#333", lineHeight: 1.8, whiteSpace: "pre-wrap",
    marginTop: 16, paddingTop: 16, borderTop: "0.5px solid #eee",
  },
  beritaModalCloseBtn: {
    marginTop: 20, width: "100%", padding: "10px 0", borderRadius: 8,
    border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer",
  },

  // ── Link sumber berita ──
  sumberLink: {
    display: "inline-block", fontSize: 12, fontWeight: 600, color: "#F5A623",
    marginTop: 10, textDecoration: "none",
  },
  sumberLinkModal: {
    display: "inline-block", fontSize: 13, fontWeight: 600, color: "#F5A623",
    marginTop: 8, marginBottom: 4, textDecoration: "none",
  },
};