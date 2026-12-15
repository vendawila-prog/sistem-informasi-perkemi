import { useState, useEffect } from "react";
import api from "../api";
import Layout from "../components/Layout"; // sesuaikan path sesuai lokasi file kamu
import {
  BarChart,
  Bar,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const badgeStyle = (status) => {
  if (status === "Aktif") return styles.badgeGreen;
  if (status === "Pending" || status === "Menunggu Verifikasi" || status === "Akan Datang") return styles.badgeYellow;
  return styles.badgeRed;
};

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function enamBulanTerakhir() {
  const arr = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    arr.push({ key, label: NAMA_BULAN[d.getMonth()] });
  }
  return arr;
}

function keyBulan(tanggalStr) {
  if (!tanggalStr) return null;
  const match = String(tanggalStr).match(/^(\d{4})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}` : null;
}

// BARU: format rupiah penuh, tidak dibulatkan ke "Jt"
function formatRupiah(angka) {
  return `Rp ${Math.round(angka).toLocaleString("id-ID")}`;
}

export default function Dashboard() {
  const [anggota, setAnggota] = useState([]);
  const [keuangan, setKeuangan] = useState([]);
  const [jadwal, setJadwal] = useState([]);
  const [turnamen, setTurnamen] = useState([]);
  const [statBerita, setStatBerita] = useState({ top_berita: [], per_bulan: [], total_pembaca: 0, total_komentar: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resAnggota, resKeuangan, resJadwal, resTurnamen] = await Promise.all([
        api.get("/anggota"),
        api.get("/keuangan"),
        api.get("/jadwal"),
        api.get("/turnamen"),
      ]);
      setAnggota(resAnggota.data);
      setKeuangan(resKeuangan.data);
      setJadwal(resJadwal.data);
      setTurnamen(resTurnamen.data);
      // Statistik berita dimuat terpisah: kalau gagal, dashboard lain tetap tampil
      try {
        const resBerita = await api.get("/statistik/berita");
        setStatBerita(resBerita.data);
      } catch (e) {
        console.error("Gagal mengambil statistik berita:", e);
      }
    } catch (err) {
      console.error("Gagal mengambil data dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  const bulanIni = keyBulan(new Date().toISOString().split("T")[0]);

  const totalAnggota = anggota.length;
  const totalTurnamen = turnamen.length;
  const turnamenAkanDatang = turnamen.filter((t) => t.status === "Akan Datang").length;

  const iuranBulanIni = keuangan
    .filter((k) => keyBulan(k.tanggal) === bulanIni)
    .reduce((sum, k) => sum + (Number(k.jumlah) || 0), 0);

  const jadwalAktif = jadwal.filter((j) => j.status === "Aktif").length;

  const enamBulan = enamBulanTerakhir();

  const dataAnggota = enamBulan.map(({ key, label }) => ({
    bulan: label,
    jumlah: anggota.filter((a) => keyBulan(a.gabung) === key).length,
  }));

  // DIUBAH: tidak lagi dibagi 1_000_000 / dibulatkan — simpan rupiah penuh
  const dataIuran = enamBulan.map(({ key, label }) => ({
    bulan: label,
    jumlah: keuangan
      .filter((k) => keyBulan(k.tanggal) === key)
      .reduce((sum, k) => sum + (Number(k.jumlah) || 0), 0),
  }));

  const anggotaTerbaru = [...anggota].sort((a, b) => b.id - a.id).slice(0, 5);
  const jadwalMingguIni = jadwal.slice(0, 5);

  return (
    <Layout pageTitle="Dashboard">
      {loading ? (
        <div style={{ textAlign: "center", color: "#aaa", padding: 60 }}>Memuat data...</div>
      ) : (
        <>
          {/* ── STAT CARDS ── */}
          <div style={styles.statsGrid} className="dash-stats-grid">
            {[
              { label: "Total Anggota", value: String(totalAnggota), sub: "terdaftar", color: "#FEF3CD", iconColor: "#CA8A04",
                icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#CA8A04" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
              { label: "Total Turnamen", value: String(totalTurnamen), sub: `${turnamenAkanDatang} akan datang`, color: "#DCFCE7", iconColor: "#16A34A",
                icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6"/><path d="M8.21 13.89 7 23l5-3 5 3-1.21-9.12"/></svg> },
              { label: "Iuran Bulan Ini", value: formatRupiah(iuranBulanIni), sub: "total masuk", color: "#FFF3E0", iconColor: "#EA580C",
                icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
              { label: "Jadwal Aktif", value: String(jadwalAktif), sub: "sesi latihan", color: "#EDE9FE", iconColor: "#7C3AED",
                icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
            ].map((card) => (
              <div key={card.label} style={styles.statCard}>
                <div style={{ ...styles.statIcon, background: card.color }}>{card.icon}</div>
                <div style={styles.statLabel}>{card.label}</div>
                <div style={styles.statValue}>{card.value}</div>
                <div style={styles.statSub}>{card.sub}</div>
              </div>
            ))}
          </div>

          {/* ── CHARTS ── */}
          <div style={styles.chartsRow} className="dash-charts-row">
            <div style={styles.chartCard}>
              <div style={styles.chartTitle}>Anggota Baru <span style={styles.chartSub}>per bulan</span></div>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={dataAnggota} barSize={28}>
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: "#aaa" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#aaa" }} axisLine={false} tickLine={false} width={24} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "0.5px solid #eee" }} formatter={(v) => [`${v} orang`, "Anggota"]} />
                  <Bar dataKey="jumlah" fill="#F5A623" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={styles.chartCard}>
              <div style={styles.chartTitle}>Iuran Masuk <span style={styles.chartSub}>per bulan</span></div>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={dataIuran} barSize={28}>
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: "#aaa" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#aaa" }}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(v) => v.toLocaleString("id-ID")}
                  />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8, border: "0.5px solid #eee" }}
                    formatter={(v) => [formatRupiah(v), "Iuran"]}
                  />
                  <Bar dataKey="jumlah" fill="#1a1a1a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── CHARTS BERITA ── */}
          <div style={styles.chartsRow} className="dash-charts-row">
            <div style={styles.chartCard}>
              <div style={styles.chartTitle}>
                Berita Paling Banyak Dibaca <span style={styles.chartSub}>top 5 · total {statBerita.total_pembaca} pembaca</span>
              </div>
              {statBerita.top_berita.length === 0 || statBerita.total_pembaca === 0 ? (
                <div style={styles.emptyChart}>Belum ada data pembaca.</div>
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(160, statBerita.top_berita.length * 36)}>
                  <BarChart data={statBerita.top_berita} layout="vertical" barSize={16} margin={{ left: 0, right: 12 }}>
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#aaa" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="judul_singkat" tick={{ fontSize: 11, fill: "#555" }} axisLine={false} tickLine={false} width={150} />
                    <Tooltip
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: "0.5px solid #eee" }}
                      labelFormatter={(_, p) => (p && p[0] ? p[0].payload.judul : "")}
                      formatter={(v, name) => [`${v}`, name]}
                    />
                    <Bar dataKey="pembaca" name="Pembaca" fill="#F5A623" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div style={styles.chartCard}>
              <div style={styles.chartTitle}>
                Pembaca & Komentar <span style={styles.chartSub}>per bulan · total {statBerita.total_komentar} komentar</span>
              </div>
              <ResponsiveContainer width="100%" height={Math.max(160, statBerita.top_berita.length * 36)}>
                <BarChart data={statBerita.per_bulan} barSize={14}>
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: "#aaa" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#aaa" }} axisLine={false} tickLine={false} width={24} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "0.5px solid #eee" }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="pembaca" name="Pembaca" fill="#F5A623" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="komentar" name="Komentar" fill="#1a1a1a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── BOTTOM TABLES ── */}
          <div style={styles.bottomRow} className="dash-bottom-row">
            <div style={styles.tableCard}>
              <div style={styles.tableTitle}>Anggota Terbaru</div>
              <div className="dash-table-scroll">
                <table style={styles.table}>
                  <thead>
                    <tr><th style={styles.th}>Nama</th><th style={styles.th}>Sabuk</th><th style={styles.th}>No. HP</th></tr>
                  </thead>
                  <tbody>
                    {anggotaTerbaru.length === 0 ? (
                      <tr><td colSpan={3} style={{ ...styles.td, textAlign: "center", color: "#aaa" }}>Belum ada data.</td></tr>
                    ) : (
                      anggotaTerbaru.map((a) => (
                        <tr key={a.id}>
                          <td style={styles.td}>{a.nama}</td>
                          <td style={styles.td}>{a.sabuk}</td>
                          <td style={styles.td}>{a.hp || "-"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={styles.tableCard}>
              <div style={styles.tableTitle}>Jadwal Latihan</div>
              <div className="dash-table-scroll">
                <table style={styles.table}>
                  <thead>
                    <tr><th style={styles.th}>Hari</th><th style={styles.th}>Waktu</th><th style={styles.th}>Status</th></tr>
                  </thead>
                  <tbody>
                    {jadwalMingguIni.length === 0 ? (
                      <tr><td colSpan={3} style={{ ...styles.td, textAlign: "center", color: "#aaa" }}>Belum ada data.</td></tr>
                    ) : (
                      jadwalMingguIni.map((j) => (
                        <tr key={j.id}>
                          <td style={styles.td}>{j.hari}</td>
                          <td style={styles.td}>{j.waktu_mulai} – {j.waktu_selesai}</td>
                          <td style={styles.td}><span style={badgeStyle(j.status)}>{j.status}</span></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      <style>{`
        @media (max-width: 900px) {
          .dash-stats-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .dash-charts-row { grid-template-columns: 1fr !important; }
          .dash-bottom-row { grid-template-columns: 1fr !important; }
          .dash-table-scroll { overflow-x: auto; }
        }
        @media (max-width: 420px) {
          .dash-stats-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </Layout>
  );
}

const styles = {
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 16 },
  statCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  statIcon: { width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  statLabel: { fontSize: 11, color: "#aaa", marginBottom: 4 },
  statValue: { fontSize: 22, fontWeight: 700, color: "#1a1a1a" },
  statSub: { fontSize: 11, color: "#aaa", marginTop: 4 },
  chartsRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 },
  chartCard: { background: "#fff", borderRadius: 12, padding: "16px 16px 8px", border: "0.5px solid #eee" },
  chartTitle: { fontSize: 13, fontWeight: 600, color: "#1a1a1a", marginBottom: 12 },
  chartSub: { fontSize: 11, color: "#aaa", fontWeight: 400, marginLeft: 4 },
  emptyChart: { textAlign: "center", color: "#aaa", fontSize: 12, padding: "48px 0" },
  bottomRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  tableCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  tableTitle: { fontSize: 13, fontWeight: 600, color: "#1a1a1a", marginBottom: 12 },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12 },
  th: { color: "#aaa", fontWeight: 500, padding: "4px 0", textAlign: "left", borderBottom: "0.5px solid #eee" },
  td: { padding: "8px 0", color: "#333", borderBottom: "0.5px solid #f5f5f5" },
  badgeGreen: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#DCFCE7", color: "#16A34A" },
  badgeYellow: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEF9C3", color: "#CA8A04" },
  badgeRed: { display: "inline-block", padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 500, background: "#FEE2E2", color: "#DC2626" },
};