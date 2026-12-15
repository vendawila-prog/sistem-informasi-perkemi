import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api";
import NotificationBell from "../components/NotificationBell";
 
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
 
const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
 
// daftar kategori untuk dropdown filter
const DAFTAR_KATEGORI = ["Iuran Bulanan", "Uang Pendaftaran", "Registrasi Turnamen"];
 
// BARU: daftar metode & status untuk filter
const DAFTAR_METODE = ["Transfer", "Tunai"];
const METODE_KOSONG = "__kosong__"; // nilai khusus untuk transaksi yang metodenya belum dipilih ("-")
const DAFTAR_STATUS = ["Lunas", "Menunggu Verifikasi", "Belum Bayar", "Ditolak"];
 
// BARU: pilihan dropdown "Urutkan" di atas tabel (format "kolom:arah")
const OPSI_URUT = [
  { value: "", label: "Urutan bawaan" },
  { value: "nama:asc", label: "Nama A-Z" },
  { value: "nama:desc", label: "Nama Z-A" },
  { value: "kategori:asc", label: "Kategori A-Z" },
  { value: "kategori:desc", label: "Kategori Z-A" },
  { value: "metode_bayar:asc", label: "Metode A-Z" },
  { value: "metode_bayar:desc", label: "Metode Z-A" },
  { value: "tanggal:desc", label: "Tanggal terbaru" },
  { value: "tanggal:asc", label: "Tanggal terlama" },
  { value: "jumlah:desc", label: "Jumlah terbesar" },
  { value: "jumlah:asc", label: "Jumlah terkecil" },
];
 
// DIUBAH: "nama" tidak lagi diinput manual -- ganti jadi "anggota_id" (dipilih dari dropdown)
const emptyForm = { anggota_id: "", kategori: "Iuran Bulanan", jumlah: "", tanggal: "", keterangan: "", status: "Menunggu Verifikasi", bukti: null, metode_bayar: "" };
 
const formatRupiah = (angka) => "Rp " + Number(angka).toLocaleString("id-ID");
 
const badgeKategori = (kategori) => {
  if (kategori === "Iuran Bulanan") return styles.badgeGreen;
  if (kategori === "Uang Pendaftaran") return styles.badgeOrange;
  return styles.badgePurple;
};
 
const badgeStatus = (status) => {
  if (status === "Lunas") return styles.badgeBlue;
  if (status === "Ditolak") return styles.badgeRed;
  return styles.badgeYellow; // Menunggu Verifikasi / Belum Bayar
};
 
const badgeMetode = (metode) => {
  if (metode === "Transfer") return styles.badgeTransfer;
  if (metode === "Tunai") return styles.badgeTunai;
  return null;
};
 
// helper untuk membangun URL gambar bukti transfer yang tersimpan di server.
// - Kalau string sudah berupa URL lengkap (http...) atau blob preview (dari file yang baru dipilih di form),
//   pakai apa adanya.
// - Kalau berupa path relatif dari server (mis. "/uploads/bukti_iuran/xxx.jpg"), gabungkan dengan baseURL backend.
const buktiUrl = (bukti) => {
  if (!bukti) return null;
  if (bukti.startsWith("http") || bukti.startsWith("blob:")) return bukti;
  return `${api.defaults.baseURL}${bukti}`;
};
 
// breakpoint mobile
const MOBILE_BREAKPOINT = 768;
 
export default function Keuangan() {
  const navigate = useNavigate();
  const location = useLocation();
 
  const [transaksi, setTransaksi] = useState([]);
  const [daftarAnggota, setDaftarAnggota] = useState([]); // untuk dropdown pilih anggota di form
  const [search, setSearch] = useState("");
  const [filterKategori, setFilterKategori] = useState(""); // "" = semua kategori
  const [filterMetode, setFilterMetode] = useState(""); // BARU: "" = semua metode
  const [filterStatus, setFilterStatus] = useState(""); // BARU: "" = semua status
  const [sortBy, setSortBy] = useState(null); // "nama" | "kategori" | "metode_bayar" | "tanggal" | "jumlah" | null
  const [sortDir, setSortDir] = useState("asc"); // "asc" | "desc"
  const [openMenu, setOpenMenu] = useState(null); // BARU: kolom yang popup-nya sedang terbuka ("nama" | "kategori" | "metode_bayar" | null)
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 }); // BARU: posisi popup (position: fixed)
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState(null);
  const [hapusTarget, setHapusTarget] = useState(null); // transaksi yang menunggu konfirmasi hapus
  const [menghapus, setMenghapus] = useState(false);
  const [confirmTolak, setConfirmTolak] = useState(null); // konfirmasi sebelum menolak bukti
  const [alasanTolak, setAlasanTolak] = useState(""); // alasan penolakan (wajib, min. 3 karakter)
  const [menolak, setMenolak] = useState(false);
 
  // ── STATE UNDUH LAPORAN EXCEL ──
  const [exportBulan, setExportBulan] = useState("");
  const [exportTahun, setExportTahun] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
 
  // ── STATE RESPONSIF ──
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth <= MOBILE_BREAKPOINT : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
 
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false); // reset saat kembali ke desktop
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
 
  // tutup sidebar mobile setiap pindah halaman
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);
 
  // BARU: tutup popup header kalau halaman di-scroll atau ukuran jendela berubah
  // (popup memakai position: fixed, jadi tidak ikut bergeser saat scroll)
  useEffect(() => {
    if (!openMenu) return;
    const tutup = () => setOpenMenu(null);
    window.addEventListener("scroll", tutup, true);
    window.addEventListener("resize", tutup);
    return () => {
      window.removeEventListener("scroll", tutup, true);
      window.removeEventListener("resize", tutup);
    };
  }, [openMenu]);
 
  useEffect(() => {
    fetchTransaksi();
    fetchDaftarAnggota();
  }, []);
 
  const fetchTransaksi = async () => {
    try {
      const res = await api.get("/keuangan");
      const data = Array.isArray(res.data) ? res.data : [];
      setTransaksi(data);
    } catch (err) {
      console.error("Gagal mengambil data keuangan:", err);
      setTransaksi([]);
    }
  };
 
  // daftar anggota untuk dropdown "Anggota" di form Tambah/Edit Transaksi
  const fetchDaftarAnggota = async () => {
    try {
      const res = await api.get("/anggota");
      setDaftarAnggota(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Gagal mengambil daftar anggota:", err);
      setDaftarAnggota([]);
    }
  };
 
  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
 
  // DIUBAH: filter berdasarkan nama, kategori, metode, DAN status sekaligus
  const filtered = transaksi.filter((t) => {
    const cocokNama = t.nama.toLowerCase().includes(search.toLowerCase());
    const cocokKategori = !filterKategori || t.kategori === filterKategori;
    const cocokMetode =
      !filterMetode ||
      (filterMetode === METODE_KOSONG ? !t.metode_bayar : t.metode_bayar === filterMetode);
    const cocokStatus = !filterStatus || t.status === filterStatus;
    return cocokNama && cocokKategori && cocokMetode && cocokStatus;
  });
 
  // DIUBAH: klik label header untuk urutkan.
  // Klik pertama = A-Z, klik kedua = Z-A, klik ketiga = kembali ke urutan bawaan.
  const handleSort = (field) => {
    if (sortBy === field) {
      if (sortDir === "asc") {
        setSortDir("desc");
      } else {
        setSortBy(null);
        setSortDir("asc");
      }
    } else {
      setSortBy(field);
      setSortDir("asc");
    }
  };
 
  // BARU: dipakai dropdown "Urutkan" di atas tabel
  const urutValue = sortBy ? `${sortBy}:${sortDir}` : "";
  const handleUrutDropdown = (value) => {
    if (!value) {
      setSortBy(null);
      setSortDir("asc");
      return;
    }
    const [field, dir] = value.split(":");
    setSortBy(field);
    setSortDir(dir);
  };
 
  const sorted = !sortBy
    ? filtered
    : [...filtered].sort((a, b) => {
        // jumlah diurutkan sebagai angka
        if (sortBy === "jumlah") {
          const selisih = Number(a.jumlah) - Number(b.jumlah);
          return sortDir === "asc" ? selisih : -selisih;
        }
        // kolom teks (nama, kategori, metode_bayar) dan tanggal (format YYYY-MM-DD, aman diurutkan sebagai teks).
        // metode_bayar bisa kosong (null) -- taruh di akhir urutan, bukan di atas
        const va = (a[sortBy] || "").toString().toLowerCase();
        const vb = (b[sortBy] || "").toString().toLowerCase();
        if (!va && vb) return 1;
        if (va && !vb) return -1;
        if (va < vb) return sortDir === "asc" ? -1 : 1;
        if (va > vb) return sortDir === "asc" ? 1 : -1;
        return 0;
      });
 
  // ikon panah kecil di header kolom yang sedang diurutkan
  const ikonSort = (field) => {
    if (sortBy !== field) return null; // tidak diurutkan: tidak ada panah, hanya tombol ▾
    return <span style={{ marginLeft: 4, color: "#F5A623" }}>{sortDir === "asc" ? "↑" : "↓"}</span>;
  };
 
  // BARU: apakah kolom tertentu sedang punya filter aktif (untuk mewarnai ikon ▾)
  const filterAktifDiKolom = (field) => {
    if (field === "nama") return search !== "";
    if (field === "kategori") return filterKategori !== "";
    if (field === "metode_bayar") return filterMetode !== "";
    return false;
  };
 
  // BARU: ada filter / urutan yang sedang aktif? (untuk menampilkan tombol Reset)
  const adaPengaturanAktif = search || filterKategori || filterMetode || filterStatus || sortBy;
  const resetSemua = () => {
    setSearch("");
    setFilterKategori("");
    setFilterMetode("");
    setFilterStatus("");
    setSortBy(null);
    setSortDir("asc");
    setOpenMenu(null);
  };
 
  // BARU: buka/tutup popup di header kolom
  const bukaMenuKolom = (e, field) => {
    e.stopPropagation();
    if (openMenu === field) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const lebarPopup = 220;
    setMenuPos({
      top: rect.bottom + 6,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - lebarPopup - 8)),
    });
    setOpenMenu(field);
  };
 
  const pilihUrut = (field, dir) => {
    setSortBy(field);
    setSortDir(dir);
    setOpenMenu(null);
  };
 
  // BARU: satu baris pilihan di dalam popup (ada tanda ✓ kalau sedang aktif)
  const itemMenu = (aktif, label, onPilih) => (
    <div
      key={label}
      style={aktif ? styles.menuItemActive : styles.menuItem}
      onClick={() => {
        onPilih();
        setOpenMenu(null);
      }}
    >
      <span style={styles.menuCheck}>{aktif ? "✓" : ""}</span>
      {label}
    </div>
  );
 
  // BARU: header kolom = label (klik untuk urut) + tombol ▾ (klik untuk buka popup urut & filter)
  const renderTh = (field, label) => (
    <th style={styles.thSortable}>
      <span style={styles.thInner}>
        <span style={styles.thLabel} onClick={() => handleSort(field)}>
          {label}
          {ikonSort(field)}
        </span>
        <button
          type="button"
          title="Urutkan & filter"
          style={filterAktifDiKolom(field) ? styles.thMenuBtnActive : styles.thMenuBtn}
          onClick={(e) => bukaMenuKolom(e, field)}
        >
          ▾
        </button>
      </span>
    </th>
  );
 
  const totalLunas = transaksi
    .filter((t) => t.status === "Lunas")
    .reduce((sum, t) => sum + Number(t.jumlah), 0);
  const totalMenunggu = transaksi
    .filter((t) => t.status === "Menunggu Verifikasi")
    .reduce((sum, t) => sum + Number(t.jumlah), 0);
  const jumlahMenunggu = transaksi.filter((t) => t.status === "Menunggu Verifikasi").length;
 
  // daftar tahun untuk dropdown laporan, diambil dari data transaksi yang ada
  const daftarTahun = [...new Set(transaksi.map((t) => (t.tanggal || "").slice(0, 4)).filter(Boolean))]
    .sort()
    .reverse();
 
  const openTambah = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowForm(true);
  };
 
  const openEdit = (t) => {
    // Transaksi arsip (anggota_id kosong, karena anggotanya sudah dihapus) tidak bisa
    // diedit -- cuma bisa dilihat atau dihapus, karena tidak ada lagi anggota untuk dipilih ulang.
    if (!t.anggota_id) {
      alert("Transaksi ini adalah riwayat anggota yang sudah dihapus dan tidak bisa diedit lagi.");
      return;
    }
    setEditId(t.id);
    setForm(t);
    setShowForm(true);
    setDetail(null);
  };
 
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setForm({ ...form, bukti: url });
  };
 
  const handleSimpan = async () => {
    if (!form.anggota_id || !form.jumlah) return;
    try {
      const payload = { ...form, anggota_id: Number(form.anggota_id), jumlah: Number(form.jumlah) };
 
      if (editId) {
        await api.put(`/keuangan/${editId}`, payload);
      } else {
        await api.post("/keuangan", payload);
      }
      await fetchTransaksi();
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
    } catch (err) {
      console.error("Gagal menyimpan transaksi:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan transaksi.");
    }
  };
 
  // Tombol Hapus hanya membuka kotak konfirmasi; penghapusan dilakukan di konfirmasiHapus
  const handleHapus = (t) => setHapusTarget(t);

  const konfirmasiHapus = async () => {
    if (!hapusTarget || menghapus) return;
    setMenghapus(true);
    try {
      await api.delete(`/keuangan/${hapusTarget.id}`);
      await fetchTransaksi();
      setDetail(null);
      setHapusTarget(null);
    } catch (err) {
      console.error("Gagal menghapus transaksi:", err);
      alert(err.response?.data?.detail || "Gagal menghapus transaksi.");
      setHapusTarget(null);
    } finally {
      setMenghapus(false);
    }
  };
 
  // Konfirmasi bukti transfer valid → tagihan jadi Lunas
  const handleKonfirmasi = async (id) => {
    try {
      await api.put(`/keuangan/${id}/verifikasi`, { status: "Lunas" });
      await fetchTransaksi();
      setDetail(null);
    } catch (err) {
      console.error("Gagal mengonfirmasi transaksi:", err);
      alert(err.response?.data?.detail || "Gagal mengonfirmasi transaksi.");
    }
  };
 
  // tolak bukti transfer (mis. bukan bukti TF yang valid / nominal tidak sesuai).
  // Backend otomatis menghapus bukti lama, statusnya balik jadi bisa diupload ulang oleh kenshi.
  // Alasan penolakan wajib diisi; dikirim ke backend dan ditampilkan ke kenshi di halaman Iuran Saya.
  const bukaTolak = (t) => {
    setAlasanTolak("");
    setConfirmTolak(t);
  };

  const handleTolak = async (id) => {
    const alasan = alasanTolak.trim();
    if (alasan.length < 3 || menolak) return;
    setMenolak(true);
    try {
      await api.put(`/keuangan/${id}/verifikasi`, { status: "Ditolak", alasan });
      await fetchTransaksi();
      setDetail(null);
      setConfirmTolak(null);
      setAlasanTolak("");
    } catch (err) {
      console.error("Gagal menolak transaksi:", err);
      alert(err.response?.data?.detail || "Gagal menolak transaksi.");
      setConfirmTolak(null);
    } finally {
      setMenolak(false);
    }
  };
 
  // Unduh laporan keuangan dalam format Excel (.xlsx)
  const handleExport = async () => {
    setExporting(true);
    try {
      const params = {};
      if (exportTahun) params.tahun = exportTahun;
      if (exportBulan) params.bulan = exportBulan;
 
      const res = await api.get("/keuangan/export", { params, responseType: "blob" });
 
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      const periode = [exportTahun, exportBulan && String(exportBulan).padStart(2, "0")]
        .filter(Boolean)
        .join("-");
      a.download = `laporan-keuangan${periode ? "-" + periode : ""}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Gagal mengunduh laporan:", err);
      alert("Gagal mengunduh laporan keuangan.");
    } finally {
      setExporting(false);
    }
  };
 
  // Unduh laporan keuangan dalam format PDF (arsip final, tidak mudah diubah)
  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const params = {};
      if (exportTahun) params.tahun = exportTahun;
      if (exportBulan) params.bulan = exportBulan;
 
      const res = await api.get("/keuangan/export-pdf", { params, responseType: "blob" });
 
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      const periode = [exportTahun, exportBulan && String(exportBulan).padStart(2, "0")]
        .filter(Boolean)
        .join("-");
      a.download = `laporan-keuangan${periode ? "-" + periode : ""}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Gagal mengunduh laporan PDF:", err);
      alert("Gagal mengunduh laporan keuangan PDF.");
    } finally {
      setExportingPdf(false);
    }
  };
 
  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };
 
  return (
    <div style={styles.page}>
      {/* ── OVERLAY GELAP SAAT SIDEBAR MOBILE TERBUKA ── */}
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
              <div style={isMobile ? styles.pageTitleMobile : styles.pageTitle}>Keuangan</div>
              {!isMobile && <div style={styles.pageDate}>{today}</div>}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <NotificationBell />
            <div style={styles.adminBadge}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              {!isMobile && <span>Admin</span>}
            </div>
          </div>
        </div>
 
        <div style={isMobile ? styles.contentMobile : styles.content}>
          {/* ── RINGKASAN ── */}
          <div style={isMobile ? styles.statsGridMobile : styles.statsGrid}>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Total Lunas</div>
              <div style={styles.statValue}>{formatRupiah(totalLunas)}</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Menunggu Verifikasi</div>
              <div style={styles.statValue}>{formatRupiah(totalMenunggu)}</div>
              <div style={styles.statSub}>{jumlahMenunggu} transaksi</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Total Keseluruhan</div>
              <div style={styles.statValue}>{formatRupiah(totalLunas + totalMenunggu)}</div>
            </div>
          </div>
 
          {/* ── UNDUH LAPORAN EXCEL ── */}
          <div style={styles.exportBar}>
            <div style={styles.exportTitle}>📊 Laporan Excel</div>
            <div style={styles.exportControls}>
              <select style={styles.exportSelect} value={exportBulan} onChange={(e) => setExportBulan(e.target.value)}>
                <option value="">Semua Bulan</option>
                {NAMA_BULAN.map((b, i) => (
                  <option key={b} value={i + 1}>{b}</option>
                ))}
              </select>
              <select style={styles.exportSelect} value={exportTahun} onChange={(e) => setExportTahun(e.target.value)}>
                <option value="">Semua Tahun</option>
                {daftarTahun.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
              <button style={styles.exportBtn} onClick={handleExport} disabled={exporting}>
                {exporting ? "Menyiapkan..." : "⬇ Unduh Excel"}
              </button>
              <button style={styles.exportPdfBtn} onClick={handleExportPdf} disabled={exportingPdf}>
                {exportingPdf ? "Menyiapkan..." : "⬇ Unduh PDF"}
              </button>
            </div>
          </div>
 
          <div style={isMobile ? styles.toolbarMobile : styles.toolbar}>
            <div style={isMobile ? styles.toolbarFiltersMobile : styles.toolbarFilters}>
              <input
                type="text"
                placeholder="Cari nama..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={isMobile ? styles.searchInputMobile : styles.searchInput}
              />
              {/* filter kategori */}
              <select
                style={isMobile ? styles.filterSelectMobile : styles.filterSelect}
                value={filterKategori}
                onChange={(e) => setFilterKategori(e.target.value)}
              >
                <option value="">Semua Kategori</option>
                {DAFTAR_KATEGORI.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              {/* BARU: filter metode */}
              <select
                style={isMobile ? styles.filterSelectMobile : styles.filterSelect}
                value={filterMetode}
                onChange={(e) => setFilterMetode(e.target.value)}
              >
                <option value="">Semua Metode</option>
                {DAFTAR_METODE.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
                <option value={METODE_KOSONG}>Belum dipilih</option>
              </select>
              {/* BARU: filter status */}
              <select
                style={isMobile ? styles.filterSelectMobile : styles.filterSelect}
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="">Semua Status</option>
                {DAFTAR_STATUS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {/* BARU: urutkan */}
              <select
                style={isMobile ? styles.filterSelectMobile : styles.filterSelect}
                value={urutValue}
                onChange={(e) => handleUrutDropdown(e.target.value)}
              >
                {OPSI_URUT.map((o) => (
                  <option key={o.value} value={o.value}>{o.value ? `Urutkan: ${o.label}` : "Urutkan: bawaan"}</option>
                ))}
              </select>
              {/* BARU: tombol reset semua filter & urutan */}
              {adaPengaturanAktif && (
                <button type="button" style={isMobile ? styles.resetBtnMobile : styles.resetBtn} onClick={resetSemua}>
                  ✕ Reset
                </button>
              )}
            </div>
            <button style={isMobile ? styles.addBtnMobile : styles.addBtn} onClick={openTambah}>
              + Tambah Transaksi
            </button>
          </div>
 
          {/* ── TABEL: dibungkus div scroll-x supaya tidak pecah layout di HP ── */}
          <div style={styles.tableCard}>
            <div style={styles.countText}>
              Menampilkan {sorted.length} dari {transaksi.length} transaksi
            </div>
            <div style={styles.tableScroll}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    {renderTh("nama", "Nama")}
                    {renderTh("kategori", "Kategori")}
                    {renderTh("metode_bayar", "Metode")}
                    <th style={styles.th}>Jumlah</th>
                    <th style={styles.th}>Tanggal</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.length === 0 ? (
                    <tr><td colSpan={7} style={{ ...styles.td, textAlign: "center", color: "#aaa" }}>Tidak ada transaksi ditemukan.</td></tr>
                  ) : (
                    sorted.map((t) => (
                      <tr key={t.id}>
                        <td style={{ ...styles.td, cursor: "pointer", color: "#1a1a1a", fontWeight: 500, whiteSpace: "nowrap" }} onClick={() => setDetail(t)}>
                          {t.nama}
                        </td>
                        <td style={{ ...styles.td, whiteSpace: "nowrap" }}><span style={badgeKategori(t.kategori)}>{t.kategori}</span></td>
                        <td style={{ ...styles.td, whiteSpace: "nowrap" }}>
                          {t.metode_bayar ? <span style={badgeMetode(t.metode_bayar)}>{t.metode_bayar}</span> : <span style={{ color: "#ccc" }}>-</span>}
                        </td>
                        <td style={{ ...styles.td, whiteSpace: "nowrap" }}>{formatRupiah(t.jumlah)}</td>
                        <td style={{ ...styles.td, whiteSpace: "nowrap" }}>{t.tanggal}</td>
                        <td style={{ ...styles.td, whiteSpace: "nowrap" }}><span style={badgeStatus(t.status)}>{t.status}</span></td>
                        <td style={{ ...styles.td, whiteSpace: "nowrap" }}>
                          {t.anggota_id ? (
                            <button style={styles.editBtn} onClick={() => openEdit(t)}>Edit</button>
                          ) : (
                            <span style={{ ...styles.editBtn, background: "#f0f0f0", color: "#aaa", cursor: "default" }} title="Anggota sudah dihapus, transaksi ini jadi riwayat">Arsip</span>
                          )}
                          <button style={styles.delBtn} onClick={() => handleHapus(t)}>Hapus</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {isMobile && filtered.length > 0 && (
              <div style={styles.scrollHint}>← geser tabel untuk lihat semua kolom →</div>
            )}
          </div>
        </div>
      </main>
 
      {/* ── BARU: POPUP URUT & FILTER DI HEADER KOLOM (position: fixed supaya tidak terpotong tabel) ── */}
      {openMenu && (
        <>
          <div style={styles.menuBackdrop} onClick={() => setOpenMenu(null)} />
          <div
            style={{ ...styles.menuPopup, top: menuPos.top, left: menuPos.left }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.menuSection}>Urutkan</div>
            {itemMenu(sortBy === openMenu && sortDir === "asc", "A → Z", () => pilihUrut(openMenu, "asc"))}
            {itemMenu(sortBy === openMenu && sortDir === "desc", "Z → A", () => pilihUrut(openMenu, "desc"))}
 
            <div style={styles.menuDivider} />
            <div style={styles.menuSection}>Filter</div>
 
            {openMenu === "nama" && (
              <div style={{ padding: "4px 10px 8px" }}>
                <input
                  type="text"
                  placeholder="Cari nama..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoFocus={!isMobile}
                  style={styles.menuSearch}
                />
                {search && (
                  <div style={styles.menuClear} onClick={() => setSearch("")}>Hapus pencarian</div>
                )}
              </div>
            )}
 
            {openMenu === "kategori" && (
              <>
                {itemMenu(filterKategori === "", "Semua Kategori", () => setFilterKategori(""))}
                {DAFTAR_KATEGORI.map((k) => itemMenu(filterKategori === k, k, () => setFilterKategori(k)))}
              </>
            )}
 
            {openMenu === "metode_bayar" && (
              <>
                {itemMenu(filterMetode === "", "Semua Metode", () => setFilterMetode(""))}
                {DAFTAR_METODE.map((m) => itemMenu(filterMetode === m, m, () => setFilterMetode(m)))}
                {itemMenu(filterMetode === METODE_KOSONG, "Belum dipilih", () => setFilterMetode(METODE_KOSONG))}
              </>
            )}
          </div>
        </>
      )}
 
      {/* ── MODAL DETAIL ── */}
      {detail && (
        <div style={styles.modalOverlay} onClick={() => setDetail(null)}>
          <div style={isMobile ? styles.modalBoxMobile : styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>Detail Transaksi</div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Nama</span><span>{detail.nama}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Kategori</span><span><span style={badgeKategori(detail.kategori)}>{detail.kategori}</span></span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Metode Bayar</span><span>{detail.metode_bayar ? <span style={badgeMetode(detail.metode_bayar)}>{detail.metode_bayar}</span> : "-"}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Jumlah</span><span>{formatRupiah(detail.jumlah)}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Tanggal</span><span>{detail.tanggal}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Keterangan</span><span>{detail.keterangan}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Status</span><span><span style={badgeStatus(detail.status)}>{detail.status}</span></span></div>
 
            <div style={{ marginTop: 14, fontSize: 12, color: "#999", marginBottom: 6 }}>Bukti Pembayaran</div>
            {detail.bukti ? (
              <a href={buktiUrl(detail.bukti)} target="_blank" rel="noopener noreferrer">
                <img
                  src={buktiUrl(detail.bukti)}
                  alt="Bukti transfer"
                  style={styles.buktiImg}
                  onError={(e) => { e.target.style.display = "none"; e.target.nextSibling.style.display = "block"; }}
                />
              </a>
            ) : (
              <div style={styles.noBukti}>Tidak ada bukti diupload</div>
            )}
            {/* Fallback kalau gambar tetap gagal dimuat (mis. file rusak/bukan gambar) */}
            {detail.bukti && (
              <div style={{ display: "none", fontSize: 12, color: "#DC2626", padding: "8px 0" }}>
                Gagal memuat pratinjau. <a href={buktiUrl(detail.bukti)} target="_blank" rel="noopener noreferrer" style={{ color: "#F5A623", fontWeight: 600 }}>Buka file di tab baru</a> untuk memeriksa manual.
              </div>
            )}
 
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setDetail(null)}>Tutup</button>
              {detail.status === "Menunggu Verifikasi" && (
                <>
                  <button style={styles.rejectBtn} onClick={() => bukaTolak(detail)}>Tolak</button>
                  <button style={styles.confirmBtn} onClick={() => handleKonfirmasi(detail.id)}>Konfirmasi Lunas</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
 
      {/* ── MODAL KONFIRMASI TOLAK BUKTI ── */}
      {confirmTolak && (
        <div style={styles.modalOverlay} onClick={() => setConfirmTolak(null)}>
          <div style={isMobile ? { ...styles.modalBoxMobile, textAlign: "center" } : { ...styles.modalBox, width: 340, textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <div style={styles.confirmIconYellow}>!</div>
            <div style={styles.modalTitle}>Tolak bukti pembayaran ini?</div>
            <p style={styles.confirmText}>
              Bukti transfer <strong>{confirmTolak.nama}</strong> akan ditolak dan dihapus. Alasan di bawah akan dilihat anggota agar bisa mengupload ulang bukti yang benar.
            </p>
            <label style={{ ...styles.label, textAlign: "left" }}>Alasan penolakan</label>
            <textarea
              style={styles.alasanInput}
              placeholder="mis. Nominal tidak sesuai / bukan bukti transfer yang valid"
              maxLength={200}
              value={alasanTolak}
              onChange={(e) => setAlasanTolak(e.target.value)}
              autoFocus={!isMobile}
            />
            <div style={{ fontSize: 11, color: "#bbb", textAlign: "right" }}>{alasanTolak.length}/200</div>
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setConfirmTolak(null)}>Batal</button>
              <button
                style={{ ...styles.rejectConfirmBtn, opacity: alasanTolak.trim().length < 3 || menolak ? 0.5 : 1, cursor: alasanTolak.trim().length < 3 || menolak ? "not-allowed" : "pointer" }}
                onClick={() => handleTolak(confirmTolak.id)}
                disabled={alasanTolak.trim().length < 3 || menolak}
              >
                {menolak ? "Menolak..." : "Ya, Tolak"}
              </button>
            </div>
          </div>
        </div>
      )}
 
      {/* ── MODAL KONFIRMASI HAPUS ── */}
      {hapusTarget && (
        <div style={styles.confirmOverlay} onClick={() => !menghapus && setHapusTarget(null)}>
          <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.confirmIconTrash}>🗑️</div>
            <div style={styles.confirmTitle}>Hapus transaksi ini?</div>
            <div style={styles.confirmName}>
              {hapusTarget.nama} · {formatRupiah(hapusTarget.jumlah)}
            </div>
            <div style={styles.confirmTextHapus}>
              Transaksi akan dihapus secara permanen dan tidak bisa dikembalikan.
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
            <div style={styles.modalTitle}>{editId ? "Edit Transaksi" : "Tambah Transaksi"}</div>
 
            <label style={styles.label}>Anggota</label>
            <select style={styles.input} value={form.anggota_id} onChange={(e) => setForm({ ...form, anggota_id: e.target.value })}>
              <option value="">- Pilih anggota -</option>
              {daftarAnggota.map((a) => (
                <option key={a.id} value={a.id}>{a.nama}{a.hp ? ` (${a.hp})` : ""}</option>
              ))}
            </select>
            <div style={{ fontSize: 11, color: "#bbb", marginTop: 4 }}>
              Nama tidak diketik manual lagi -- dipilih dari daftar anggota terdaftar, supaya tidak ada transaksi yang tidak terhubung ke anggota manapun.
            </div>
 
            <label style={styles.label}>Kategori</label>
            <select style={styles.input} value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value })}>
              <option>Iuran Bulanan</option>
              <option>Uang Pendaftaran</option>
              <option>Registrasi Turnamen</option>
            </select>
 
            <label style={styles.label}>Jumlah (Rp)</label>
            <input type="number" style={styles.input} value={form.jumlah} onChange={(e) => setForm({ ...form, jumlah: e.target.value })} />
 
            <label style={styles.label}>Tanggal</label>
            <input type="date" style={styles.input} value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} />
 
            <label style={styles.label}>Keterangan</label>
            <input style={styles.input} placeholder="mis. Iuran Agustus / nama turnamen" value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} />
 
            <label style={styles.label}>Status</label>
            <select style={styles.input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option>Belum Bayar</option>
              <option>Menunggu Verifikasi</option>
              <option>Lunas</option>
              <option>Ditolak</option>
            </select>
 
            <label style={styles.label}>Metode Bayar</label>
            <select style={styles.input} value={form.metode_bayar || ""} onChange={(e) => setForm({ ...form, metode_bayar: e.target.value })}>
              <option value="">- Belum dipilih -</option>
              <option>Transfer</option>
              <option>Tunai</option>
            </select>
 
            <label style={styles.label}>Bukti Transfer</label>
            <input type="file" accept="image/*" style={styles.input} onChange={handleFileChange} />
            {form.bukti && (
              <img src={buktiUrl(form.bukti)} alt="Preview" style={styles.buktiPreview} />
            )}
            <div style={{ fontSize: 11, color: "#bbb", marginTop: 4 }}>
              Catatan: file yang dipilih di sini hanya untuk pratinjau lokal dan belum tersimpan ke server.
              Bukti transfer resmi diupload oleh anggota sendiri lewat halaman "Iuran Saya".
            </div>
 
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setShowForm(false)}>Batal</button>
              <button style={styles.saveBtn} onClick={handleSimpan}>Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
 
const styles = {
  page: { display: "flex", minHeight: "100vh", fontFamily: "'Inter','Segoe UI',sans-serif", background: "#f7f7f5" },
 
  // ── SIDEBAR (desktop default, override untuk mobile) ──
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
  logoutBtn: { width: "100%", background: "#2a2a2a", border: "none", borderRadius: 7, padding: "9px 12px", color: "#F5A623", fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 },
 
  // ── MAIN ──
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
 
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 },
  statsGridMobile: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 },
  statCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  statLabel: { fontSize: 12, color: "#aaa", marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: 700, color: "#1a1a1a" },
  statSub: { fontSize: 11, color: "#CA8A04", marginTop: 4 },
 
  // ── UNDUH LAPORAN EXCEL ──
  exportBar: { background: "#fff", borderRadius: 12, padding: "12px 16px", border: "0.5px solid #eee", marginBottom: 14, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 },
  exportTitle: { fontSize: 13, fontWeight: 600, color: "#1a1a1a" },
  exportControls: { display: "flex", flexWrap: "wrap", gap: 8 },
  exportSelect: { padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, background: "#fff" },
  exportBtn: { background: "#16A34A", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  exportPdfBtn: { background: "#DC2626", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
 
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 },
  toolbarMobile: { display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 },
  // wrapper untuk mengelompokkan kotak cari + semua dropdown filter berdampingan
  toolbarFilters: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  toolbarFiltersMobile: { display: "flex", flexDirection: "column", gap: 8 },
  searchInput: { flex: 1, maxWidth: 280, padding: "9px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none" },
  searchInputMobile: { width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none", boxSizing: "border-box" },
  // style dropdown filter, senada dengan searchInput
  filterSelect: { padding: "9px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none", background: "#fff", minWidth: 150 },
  filterSelectMobile: { width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none", background: "#fff", boxSizing: "border-box" },
  // BARU: tombol reset filter
  resetBtn: { padding: "9px 12px", borderRadius: 8, border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", fontSize: 13, fontWeight: 500, cursor: "pointer" },
  resetBtnMobile: { width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", fontSize: 14, fontWeight: 500, cursor: "pointer", boxSizing: "border-box" },
  addBtn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  addBtnMobile: { width: "100%", background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "12px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
 
  tableCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  countText: { fontSize: 12, color: "#aaa", marginBottom: 8 },
  tableScroll: { overflowX: "auto", WebkitOverflowScrolling: "touch" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 640 },
  th: { color: "#aaa", fontWeight: 500, padding: "6px 4px", textAlign: "left", borderBottom: "0.5px solid #eee" },
  // header kolom Nama/Kategori/Metode: label bisa diklik untuk urut, tombol ▾ membuka popup urut & filter
  thSortable: { color: "#aaa", fontWeight: 500, padding: "6px 4px", textAlign: "left", borderBottom: "0.5px solid #eee", userSelect: "none", whiteSpace: "nowrap" },
  thInner: { display: "inline-flex", alignItems: "center", gap: 4 },
  thLabel: { cursor: "pointer" },
  thMenuBtn: { background: "none", border: "none", padding: "2px 5px", borderRadius: 5, fontSize: 12, color: "#aaa", cursor: "pointer", lineHeight: 1 },
  thMenuBtnActive: { background: "#FFF4DC", border: "none", padding: "2px 5px", borderRadius: 5, fontSize: 12, color: "#F5A623", cursor: "pointer", lineHeight: 1, fontWeight: 700 },
  td: { padding: "10px 4px", color: "#333", borderBottom: "0.5px solid #f5f5f5" },
  scrollHint: { textAlign: "center", fontSize: 11, color: "#bbb", marginTop: 8 },
 
  // ── POPUP URUT & FILTER DI HEADER ──
  menuBackdrop: { position: "fixed", inset: 0, zIndex: 40, background: "transparent" },
  menuPopup: { position: "fixed", zIndex: 41, width: 220, background: "#fff", borderRadius: 10, border: "1px solid #eee", boxShadow: "0 8px 24px rgba(0,0,0,0.14)", padding: "6px 0", fontSize: 13, color: "#333" },
  menuSection: { fontSize: 10, color: "#aaa", letterSpacing: 1, textTransform: "uppercase", padding: "6px 12px 4px" },
  menuDivider: { height: 1, background: "#f0f0f0", margin: "6px 0" },
  menuItem: { display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", cursor: "pointer", color: "#333" },
  menuItemActive: { display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", cursor: "pointer", background: "#FFF4DC", color: "#1a1a1a", fontWeight: 600 },
  menuCheck: { width: 14, color: "#F5A623", fontWeight: 700 },
  menuSearch: { width: "100%", padding: "7px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box" },
  menuClear: { fontSize: 11, color: "#DC2626", cursor: "pointer", marginTop: 6 },
 
  editBtn: { background: "#EDE9FE", color: "#7C3AED", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer", marginRight: 6 },
  delBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer" },
 
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16, boxSizing: "border-box" },
  modalBox: { background: "#fff", borderRadius: 12, padding: 24, width: 380, maxHeight: "85vh", overflowY: "auto" },
  modalBoxMobile: { background: "#fff", borderRadius: 12, padding: 18, width: "100%", maxWidth: 420, maxHeight: "88vh", overflowY: "auto", boxSizing: "border-box" },
  modalTitle: { fontSize: 16, fontWeight: 600, marginBottom: 14, color: "#1a1a1a" },
  label: { display: "block", fontSize: 12, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box" },
  modalActions: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20, flexWrap: "wrap" },
  cancelBtn: { padding: "8px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
  saveBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#F5A623", color: "#1a1a1a", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  confirmBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#16A34A", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  rejectBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#FEE2E2", color: "#DC2626", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  rejectConfirmBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#DC2626", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  detailRow: { display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "0.5px solid #f0f0f0", fontSize: 13 },
  detailLabel: { color: "#999" },
  buktiImg: { width: "100%", borderRadius: 8, border: "1px solid #eee", cursor: "pointer" },
  buktiPreview: { width: "100%", marginTop: 8, borderRadius: 8, border: "1px solid #eee" },
  noBukti: { fontSize: 12, color: "#bbb", fontStyle: "italic", padding: "12px 0" },
  badgeGreen: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#DCFCE7", color: "#16A34A" },
  badgePurple: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#EDE9FE", color: "#7C3AED" },
  badgeOrange: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FFEDD5", color: "#EA580C" },
  badgeBlue: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#DBEAFE", color: "#2563EB" },
  badgeYellow: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEF9C3", color: "#CA8A04" },
  badgeRed: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEE2E2", color: "#DC2626" },
  badgeTransfer: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#E0F2FE", color: "#0369A1" },
  badgeTunai: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FCE7F3", color: "#BE185D" },
  confirmIcon: { width: 44, height: 44, borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  confirmIconYellow: { width: 44, height: 44, borderRadius: "50%", background: "#FEF9C3", color: "#CA8A04", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  alasanInput: { width: "100%", minHeight: 70, padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box", resize: "vertical", fontFamily: "inherit" },
  confirmText: { fontSize: 13, color: "#666", lineHeight: 1.5, margin: "0 0 4px" },
  confirmOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16, boxSizing: "border-box" },
  confirmBox: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 340, padding: "24px 22px 20px", textAlign: "center", boxSizing: "border-box" },
  confirmIconTrash: { width: 48, height: 48, borderRadius: "50%", background: "#FEE2E2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, margin: "0 auto 12px" },
  confirmTitle: { fontSize: 16, fontWeight: 700, color: "#1a1a1a", marginBottom: 6 },
  confirmName: { fontSize: 13, fontWeight: 600, color: "#444", marginBottom: 8, wordBreak: "break-word" },
  confirmTextHapus: { fontSize: 12.5, color: "#888", lineHeight: 1.5 },
  confirmActions: { display: "flex", gap: 8, marginTop: 20 },
  confirmDelBtn: { flex: 1, padding: "9px 16px", borderRadius: 7, border: "none", background: "#DC2626", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
};