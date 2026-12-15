import { useState, useEffect } from "react";
import api from "../api";
import Layout from "../components/Layout"; // sesuaikan path sesuai lokasi file kamu
import logoLatihan from "../assets/logo-latihan.png"; // sesuaikan nama file logo kamu

const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const emptyForm = { hari: "Senin", waktu_mulai: "", waktu_selesai: "", tempat: "", pelatih: "", status: "Aktif" };

const badgeStyle = (status) =>
  status === "Aktif" ? styles.badgeGreen : status === "Pending" ? styles.badgeYellow : styles.badgeRed;

const hariDariTanggal = (date) => HARI[(date.getDay() + 6) % 7];

export default function Jadwal() {
  const [jadwalList, setJadwalList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [hapusId, setHapusId] = useState(null);

  const [viewMode, setViewMode] = useState("minggu");
  const [bulanAktif, setBulanAktif] = useState(new Date());
  const [tanggalDipilih, setTanggalDipilih] = useState(null);

  useEffect(() => {
    fetchJadwal();
  }, []);

  const fetchJadwal = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/jadwal");
      const data = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setJadwalList(data);
    } catch (err) {
      console.error("Gagal mengambil data jadwal:", err);
      setError(
        err.response?.status === 403
          ? "Kamu tidak punya akses untuk melihat jadwal ini."
          : "Gagal memuat data jadwal. Coba muat ulang halaman."
      );
    } finally {
      setLoading(false);
    }
  };

  const openTambah = () => { setForm(emptyForm); setEditItem(null); setShowModal(true); };
  const openEdit = (item) => { setForm({ ...item }); setEditItem(item.id); setShowModal(true); };
  const closeModal = () => { setShowModal(false); setEditItem(null); setForm(emptyForm); };

  const handleSave = async () => {
    if (!form.hari || !form.waktu_mulai || !form.waktu_selesai || !form.tempat || !form.pelatih) {
      alert("Semua field wajib diisi!"); return;
    }
    try {
      if (editItem) {
        await api.put(`/jadwal/${editItem}`, form);
      } else {
        await api.post("/jadwal", form);
      }
      await fetchJadwal();
      closeModal();
    } catch (err) {
      console.error("Gagal menyimpan jadwal:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan jadwal.");
    }
  };

  const handleHapus = async (id) => {
    try {
      await api.delete(`/jadwal/${id}`);
      await fetchJadwal();
      setHapusId(null);
    } catch (err) {
      console.error("Gagal menghapus jadwal:", err);
      alert(err.response?.data?.detail || "Gagal menghapus jadwal.");
    }
  };

  const sorted = [...jadwalList].sort((a, b) => HARI.indexOf(a.hari) - HARI.indexOf(b.hari));
  const perHari = HARI.map((h) => ({ hari: h, jadwal: sorted.filter((j) => j.hari === h) }));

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
    return sorted.filter((j) => j.hari === h);
  };

  return (
    <Layout pageTitle="Jadwal Latihan">
      <div style={styles.topbarRight} className="jw-toolbar">
        <div style={styles.viewToggle}>
          <button onClick={() => setViewMode("minggu")} style={viewMode === "minggu" ? styles.toggleBtnActive : styles.toggleBtn}>
            Tampilan Minggu
          </button>
          <button onClick={() => setViewMode("kalender")} style={viewMode === "kalender" ? styles.toggleBtnActive : styles.toggleBtn}>
            Tampilan Kalender
          </button>
        </div>
        <button onClick={openTambah} style={styles.btnTambah}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Tambah Jadwal
        </button>
      </div>

      {error && (
        <div style={styles.errorBox}>
          <span>{error}</span>
          <button onClick={fetchJadwal} style={styles.btnRetry}>Coba Lagi</button>
        </div>
      )}

      {loading ? (
        <div style={styles.loadingBox}>Memuat data jadwal...</div>
      ) : (
        <>
          <div style={styles.statsRow} className="jw-stats-row">
            {[
              { label: "Total Sesi", value: jadwalList.length, color: "#FEF3CD", tc: "#CA8A04" },
              { label: "Aktif", value: jadwalList.filter(j => j.status === "Aktif").length, color: "#DCFCE7", tc: "#16A34A" },
              { label: "Pending", value: jadwalList.filter(j => j.status === "Pending").length, color: "#FEF9C3", tc: "#CA8A04" },
              { label: "Nonaktif", value: jadwalList.filter(j => j.status === "Nonaktif").length, color: "#FEE2E2", tc: "#DC2626" },
            ].map((s) => (
              <div key={s.label} style={{ ...styles.statCard, background: s.color }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: s.tc }}>{s.value}</div>
                <div style={{ fontSize: 12, color: s.tc, marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {viewMode === "minggu" ? (
            <div style={styles.weekGrid} className="jw-week-grid">
              {perHari.map(({ hari, jadwal }) => (
                <div key={hari} style={styles.dayCol}>
                  <div style={jadwal.length > 0 ? styles.dayHeaderActive : styles.dayHeader}>{hari}</div>
                  {jadwal.length === 0 ? (
                    <div style={styles.emptyDay}>Tidak ada sesi</div>
                  ) : (
                    jadwal.map((j) => (
                      <div key={j.id} style={styles.jadwalCard}>
                        <div style={styles.jadwalTime}>🕐 {j.waktu_mulai} – {j.waktu_selesai}</div>
                        <div style={styles.jadwalTempat}>📍 {j.tempat}</div>
                        <div style={styles.jadwalPelatih}>👤 {j.pelatih}</div>
                        <div style={styles.jadwalFooter}>
                          <span style={badgeStyle(j.status)}>{j.status}</span>
                          <div style={styles.actionBtns}>
                            <button onClick={() => openEdit(j)} style={styles.btnEdit}>Edit</button>
                            <button onClick={() => setHapusId(j.id)} style={styles.btnHapus}>Hapus</button>
                          </div>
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
                            <span style={badgeStyle(j.status)}>{j.status}</span>
                            <div style={styles.actionBtns}>
                              <button onClick={() => openEdit(j)} style={styles.btnEdit}>Edit</button>
                              <button onClick={() => setHapusId(j.id)} style={styles.btnHapus}>Hapus</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div style={styles.tableCard}>
            <div style={styles.tableTitle}>Daftar Semua Jadwal</div>
            <div className="jw-table-scroll">
              <table style={styles.table}>
                <thead>
                  <tr>
                    {["No", "Hari", "Waktu", "Tempat", "Pelatih", "Status", "Aksi"].map((h) => (
                      <th key={h} style={styles.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((j, i) => (
                    <tr key={j.id} style={i % 2 === 0 ? {} : { background: "#fafafa" }}>
                      <td style={styles.td}>{i + 1}</td>
                      <td style={styles.td}>{j.hari}</td>
                      <td style={styles.td}>{j.waktu_mulai} – {j.waktu_selesai}</td>
                      <td style={styles.td}>{j.tempat}</td>
                      <td style={styles.td}>{j.pelatih}</td>
                      <td style={styles.td}><span style={badgeStyle(j.status)}>{j.status}</span></td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button onClick={() => openEdit(j)} style={styles.btnEdit}>Edit</button>
                          <button onClick={() => setHapusId(j.id)} style={styles.btnHapus}>Hapus</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {sorted.length === 0 && !error && (
                    <tr><td colSpan={7} style={{ ...styles.td, textAlign: "center", color: "#aaa" }}>Belum ada jadwal.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── MODAL TAMBAH / EDIT ── */}
      {showModal && (
        <div style={styles.overlay}>
          <div style={styles.modal} className="jw-modal">
            <div style={styles.modalHeader}>
              <span style={styles.modalTitle}>{editItem ? "Edit Jadwal" : "Tambah Jadwal"}</span>
              <button onClick={closeModal} style={styles.closeBtn}>✕</button>
            </div>
            <div style={styles.modalBody}>
              {[
                { label: "Hari", field: "hari", type: "select", options: HARI },
                { label: "Waktu Mulai", field: "waktu_mulai", type: "time" },
                { label: "Waktu Selesai", field: "waktu_selesai", type: "time" },
                { label: "Tempat Latihan", field: "tempat", type: "text", placeholder: "cth: Dojo KONI NTT" },
                { label: "Nama Pelatih", field: "pelatih", type: "text", placeholder: "cth: Sensei Agus" },
                { label: "Status", field: "status", type: "select", options: ["Aktif", "Pending", "Nonaktif"] },
              ].map((f) => (
                <div key={f.field} style={styles.formField}>
                  <label style={styles.formLabel}>{f.label}</label>
                  {f.type === "select" ? (
                    <select value={form[f.field]} onChange={(e) => setForm({ ...form, [f.field]: e.target.value })} style={styles.formInput}>
                      {f.options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input type={f.type} value={form[f.field]} placeholder={f.placeholder || ""}
                      onChange={(e) => setForm({ ...form, [f.field]: e.target.value })} style={styles.formInput} />
                  )}
                </div>
              ))}
            </div>
            <div style={styles.modalFooter}>
              <button onClick={closeModal} style={styles.btnCancel}>Batal</button>
              <button onClick={handleSave} style={styles.btnSave}>
                {editItem ? "Simpan Perubahan" : "Tambah Jadwal"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── KONFIRMASI HAPUS ── */}
      {hapusId && (
        <div style={styles.overlay}>
          <div style={{ ...styles.modal, maxWidth: 360 }} className="jw-modal">
            <div style={styles.modalHeader}>
              <span style={styles.modalTitle}>Konfirmasi Hapus</span>
              <button onClick={() => setHapusId(null)} style={styles.closeBtn}>✕</button>
            </div>
            <div style={{ padding: "20px 24px", fontSize: 14, color: "#555" }}>
              Yakin ingin menghapus jadwal ini? Tindakan ini tidak dapat dibatalkan.
            </div>
            <div style={styles.modalFooter}>
              <button onClick={() => setHapusId(null)} style={styles.btnCancel}>Batal</button>
              <button onClick={() => handleHapus(hapusId)} style={{ ...styles.btnSave, background: "#DC2626" }}>Hapus</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        button:hover { opacity: 0.85; }
        @media (max-width: 900px) {
          .jw-stats-row { grid-template-columns: repeat(2, 1fr) !important; }
          .jw-week-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .jw-table-scroll { overflow-x: auto; }
          .jw-modal { width: 92vw !important; max-width: 92vw !important; }
        }
        @media (max-width: 480px) {
          .jw-week-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </Layout>
  );
}

const styles = {
  topbarRight: { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 16 },
  viewToggle: { display: "flex", background: "#f0f0f0", borderRadius: 8, padding: 3, gap: 2 },
  toggleBtn: { background: "transparent", border: "none", borderRadius: 6, padding: "7px 12px", fontSize: 12.5, fontWeight: 500, color: "#777", cursor: "pointer" },
  toggleBtnActive: { background: "#1a1a1a", border: "none", borderRadius: 6, padding: "7px 12px", fontSize: 12.5, fontWeight: 600, color: "#F5A623", cursor: "pointer" },
  btnTambah: { background: "#F5A623", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, color: "#1a1a1a", cursor: "pointer", display: "flex", alignItems: "center", gap: 7 },
  errorBox: { background: "#FEE2E2", color: "#DC2626", border: "1px solid #FCA5A5", borderRadius: 8, padding: "10px 14px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 },
  btnRetry: { background: "#DC2626", color: "#fff", border: "none", borderRadius: 6, padding: "5px 12px", fontSize: 12, cursor: "pointer" },
  loadingBox: { textAlign: "center", padding: "60px 0", color: "#aaa", fontSize: 13 },
  statsRow: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 },
  statCard: { borderRadius: 10, padding: "14px 16px", textAlign: "center" },
  weekGrid: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 10, marginBottom: 20 },
  dayCol: { display: "flex", flexDirection: "column", gap: 8 },
  dayHeader: { background: "#eee", borderRadius: 7, padding: "8px 0", textAlign: "center", fontSize: 12, fontWeight: 600, color: "#999" },
  dayHeaderActive: { background: "#1a1a1a", borderRadius: 7, padding: "8px 0", textAlign: "center", fontSize: 12, fontWeight: 600, color: "#F5A623" },
  emptyDay: { background: "#fafafa", border: "1px dashed #e0e0e0", borderRadius: 8, padding: "20px 8px", textAlign: "center", fontSize: 11, color: "#ccc" },
  jadwalCard: { background: "#fff", border: "0.5px solid #eee", borderRadius: 8, padding: "10px 10px 8px" },
  jadwalTime: { fontSize: 12, fontWeight: 600, color: "#1a1a1a", marginBottom: 4 },
  jadwalTempat: { fontSize: 11, color: "#888", marginBottom: 2 },
  jadwalPelatih: { fontSize: 11, color: "#888", marginBottom: 8 },
  jadwalFooter: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 4 },
  actionBtns: { display: "flex", gap: 4 },
  calendarCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee", marginBottom: 20 },
  calendarHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 14 },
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
  tableCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  tableTitle: { fontSize: 13, fontWeight: 600, color: "#1a1a1a", marginBottom: 12 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { color: "#aaa", fontWeight: 500, padding: "6px 8px", textAlign: "left", borderBottom: "0.5px solid #eee", whiteSpace: "nowrap" },
  td: { padding: "10px 8px", color: "#333", borderBottom: "0.5px solid #f5f5f5", verticalAlign: "middle" },
  btnEdit: { background: "#FEF3CD", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 600, color: "#CA8A04", cursor: "pointer" },
  btnHapus: { background: "#FEE2E2", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 600, color: "#DC2626", cursor: "pointer" },
  badgeGreen: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#DCFCE7", color: "#16A34A" },
  badgeYellow: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEF9C3", color: "#CA8A04" },
  badgeRed: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEE2E2", color: "#DC2626" },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 },
  modal: { background: "#fff", borderRadius: 14, width: "100%", maxWidth: 480, boxShadow: "0 8px 32px rgba(0,0,0,0.18)" },
  modalHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 24px", borderBottom: "0.5px solid #eee" },
  modalTitle: { fontSize: 15, fontWeight: 600, color: "#1a1a1a" },
  closeBtn: { background: "none", border: "none", fontSize: 16, cursor: "pointer", color: "#aaa" },
  modalBody: { padding: "16px 24px", display: "flex", flexDirection: "column", gap: 12 },
  formField: { display: "flex", flexDirection: "column", gap: 5 },
  formLabel: { fontSize: 12, fontWeight: 500, color: "#555" },
  formInput: { padding: "9px 12px", border: "1px solid #e0e0e0", borderRadius: 8, fontSize: 13, color: "#1a1a1a", background: "#fafafa", outline: "none" },
  modalFooter: { display: "flex", justifyContent: "flex-end", gap: 10, padding: "14px 24px", borderTop: "0.5px solid #eee" },
  btnCancel: { background: "#f5f5f5", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, color: "#555", cursor: "pointer" },
  btnSave: { background: "#F5A623", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600, color: "#1a1a1a", cursor: "pointer" },
};