import { useEffect, useMemo, useState } from "react";
import PublicLayout from "../components/PublicLayout";
import api from "../api";
import bg from "../assets/bg-dojo.jpg";
import HeroSlider from "../components/Heroslider";

// Daftar fasilitas dojo (edit sesuai kondisi dojo yang sebenarnya)
const fasilitas = [
  { icon: "🤼", judul: "Matras Latihan", desc: "Matras yang aman dan layak pakai untuk latihan teknik, bantingan, dan kuncian." },
  { icon: "🏠", judul: "Tempat Latihan Nyaman", desc: "Ruang latihan yang bersih, luas, dan nyaman untuk berlatih bersama." },
  { icon: "👨‍🏫", judul: "Pelatih Bersertifikat", desc: "Dilatih oleh pelatih berpengalaman dan bersertifikat di bidang Shorinji Kempo." },
  { icon: "🥋", judul: "Latihan Rutin Terjadwal", desc: "Kelas latihan terstruktur untuk setiap tingkatan, dari pemula hingga lanjutan." },
  { icon: "🎖️", judul: "Ujian Kenaikan Tingkat", desc: "Ujian resmi dengan pencatatan kenaikan tingkat anggota secara digital." },
  { icon: "🏆", judul: "Pembinaan Atlet", desc: "Pendampingan atlet menuju kejuaraan tingkat daerah hingga nasional." },
  { icon: "📊", judul: "Profil & Prestasi Atlet", desc: "Portofolio medali dan riwayat pertandingan setiap anggota." },
  { icon: "📝", judul: "Pendaftaran Online", desc: "Calon anggota mendaftar dan memantau statusnya langsung dari website." },
  { icon: "🔔", judul: "Notifikasi & Iuran", desc: "Pengingat jadwal serta pencatatan iuran bulanan yang transparan." },
];

// ===== KONTAK PELATIH & PENGURUS (EDIT DI SINI) =====
// Nomor pakai format internasional tanpa tanda + dan tanpa 0 di depan.
// Contoh: 0812-3456-7890  ->  "6281234567890"
// Tambah/hapus baris sesuai jumlah kontak.
const kontak = [
  { nama: "Agatha Siki", jabatan: "Pengurus 1", hp: "6282236399044" },
  { nama: "Rahel Tede", jabatan: "Pengurus 2", hp: "6282145617958" },
];

// 6281234567890 -> 0812-3456-7890 (hanya untuk tampilan)
const formatHp = (hp) =>
  hp.replace(/^62/, "0").replace(/(\d{4})(\d{4})(\d+)/, "$1-$2-$3");

// Kelompokkan hasil jadi emas / perak / perunggu / lain (kolom "hasil" di tabel prestasi)
const jenisMedali = (hasil = "") => {
  const h = hasil.toLowerCase();
  if (h.includes("emas") || h.includes("juara 1")) return "emas";
  if (h.includes("perak") || h.includes("juara 2")) return "perak";
  if (h.includes("perunggu") || h.includes("juara 3")) return "perunggu";
  return "lain";
};
const IKON = { emas: "🥇", perak: "🥈", perunggu: "🥉", lain: "🏅" };
const inisial = (nama = "") =>
  nama.split(" ").filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("");

// Avatar atlet: foto kalau ada, kalau tidak (atau gagal dimuat) tampil inisial
function AvatarAtlet({ nama, foto, besar = false }) {
  const [gagal, setGagal] = useState(false);
  const ukuran = besar ? 56 : 52;
  if (foto && !gagal) {
    return (
      <img
        src={`${api.defaults.baseURL}${foto}`}
        alt={nama}
        onError={() => setGagal(true)}
        style={{ ...styles.atletFoto, width: ukuran, height: ukuran }}
      />
    );
  }
  return <div style={{ ...styles.atletAvatar, width: ukuran, height: ukuran }}>{inisial(nama)}</div>;
}

// Berapa atlet yang ditampilkan di beranda sebelum tombol "Tampilkan semua"
const JUMLAH_ATLET_AWAL = 6;

const formatTanggal = (t) => {
  const d = new Date(t);
  return isNaN(d) ? t : d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

export default function Beranda() {
  const [profil, setProfil] = useState(null);
  const [prestasi, setPrestasi] = useState([]);
  const [atletDipilih, setAtletDipilih] = useState(null); // atlet yang kartunya diklik (untuk popup)
  const [tampilSemua, setTampilSemua] = useState(false);

  // Gabungkan semua prestasi per atlet -> 1 kartu per atlet
  const daftarAtlet = useMemo(() => {
    const peta = {};
    prestasi.forEach((p) => {
      if (!peta[p.atlet_id]) {
        peta[p.atlet_id] = { id: p.atlet_id, nama: p.nama, sabuk: p.sabuk, foto: p.foto_atlet, profil: p.profil, emas: 0, perak: 0, perunggu: 0, lain: 0, daftar: [] };
      }
      const a = peta[p.atlet_id];
      a[jenisMedali(p.hasil)] += 1;
      a.daftar.push(p);
    });
    return Object.values(peta)
      .map((a) => ({ ...a, total: a.daftar.length, skor: a.emas * 3 + a.perak * 2 + a.perunggu }))
      .sort((x, y) => y.skor - x.skor || y.total - x.total);
  }, [prestasi]);

  // Tutup popup dengan tombol Esc
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setAtletDipilih(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    api.get("/publik/profil")
      .then((res) => setProfil(res.data))
      .catch((err) => console.error("Gagal mengambil profil dojo:", err));

    api.get("/publik/prestasi")
      .then((res) => setPrestasi(res.data))
      .catch((err) => console.error("Gagal mengambil prestasi atlet:", err));
  }, []);

  return (
    <PublicLayout>
      <HeroSlider profil={profil} />

      {/* ===== FASILITAS DOJO ===== */}
      <section style={styles.fasSection}>
        <h2 style={styles.fasTitle}>Fasilitas Dojo</h2>
        <p style={styles.fasSub}>Yang kami tawarkan untuk para kenshi Dojo KONI NTT</p>
        <div style={styles.fasGrid} className="br-fasilitas">
          {fasilitas.map((f) => (
            <div key={f.judul} style={styles.fasCard}>
              <div style={styles.fasIcon}>{f.icon}</div>
              <div style={styles.fasName}>{f.judul}</div>
              <div style={styles.fasDesc}>{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {profil && (
        <section style={styles.grid} className="br-grid">
          <div style={styles.card}>
            <div style={styles.cardTitle}>Visi</div>
            <ul style={styles.list}>
              {profil.visi.map((v, i) => <li key={i}>{v}</li>)}
            </ul>
          </div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>Misi</div>
            <ul style={styles.list}>
              {profil.misi.map((m, i) => <li key={i}>{m}</li>)}
            </ul>
          </div>
        </section>
      )}

      {/* ===== PRESTASI ATLET: 1 kartu per atlet, klik untuk lihat semua prestasinya ===== */}
      {daftarAtlet.length > 0 && (
        <section style={styles.fasSection}>
          <h2 style={styles.fasTitle}>Prestasi Atlet</h2>
          <p style={styles.fasSub}>Klik atlet untuk melihat prestasi yang telah diraih</p>
          <div style={styles.fasGrid} className="br-fasilitas">
            {(tampilSemua ? daftarAtlet : daftarAtlet.slice(0, JUMLAH_ATLET_AWAL)).map((a) => (
              <button key={a.id} type="button" style={styles.atletCard} className="br-atlet" onClick={() => setAtletDipilih(a)}>
                <div style={styles.atletAtas}>
                  <AvatarAtlet nama={a.nama} foto={a.foto} />
                  <div style={{ minWidth: 0 }}>
                    <div style={styles.fasName}>{a.nama}</div>
                    <div style={styles.prestasiSabuk}>Sabuk {a.sabuk}</div>
                  </div>
                </div>
                {a.profil && <div style={styles.atletProfil}>{a.profil}</div>}
                <div style={styles.chipBaris}>
                  {a.emas > 0 && <span style={styles.chip}>🥇 {a.emas}</span>}
                  {a.perak > 0 && <span style={styles.chip}>🥈 {a.perak}</span>}
                  {a.perunggu > 0 && <span style={styles.chip}>🥉 {a.perunggu}</span>}
                  {a.lain > 0 && <span style={styles.chip}>🏅 {a.lain}</span>}
                </div>
                <div style={styles.atletLihat}>{a.total} prestasi · Lihat detail →</div>
              </button>
            ))}
          </div>
          {daftarAtlet.length > JUMLAH_ATLET_AWAL && (
            <div style={{ textAlign: "center", marginTop: 18 }}>
              <button type="button" style={styles.btnSemua} onClick={() => setTampilSemua((v) => !v)}>
                {tampilSemua ? "Tampilkan lebih sedikit" : `Tampilkan semua (${daftarAtlet.length} atlet)`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===== POPUP DETAIL PRESTASI ATLET ===== */}
      {atletDipilih && (
        <div style={styles.overlay} onClick={() => setAtletDipilih(null)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHead}>
              <AvatarAtlet nama={atletDipilih.nama} foto={atletDipilih.foto} besar />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={styles.modalNama}>{atletDipilih.nama}</div>
                <div style={styles.prestasiSabuk}>Sabuk {atletDipilih.sabuk} · {atletDipilih.total} prestasi</div>
              </div>
              <button type="button" style={styles.modalTutup} onClick={() => setAtletDipilih(null)} aria-label="Tutup">✕</button>
            </div>
            {atletDipilih.profil && <div style={styles.modalProfil}>{atletDipilih.profil}</div>}
            <div style={styles.modalList}>
              {[...atletDipilih.daftar]
                .sort((x, y) => (y.tanggal || "").localeCompare(x.tanggal || ""))
                .map((p) => (
                  <div key={p.id} style={styles.modalItem}>
                    <div style={styles.modalTeks}>
                      <div style={styles.medali}>{IKON[jenisMedali(p.hasil)]} {p.hasil}</div>
                      <div style={styles.modalJudul}>{p.nama_kejuaraan}</div>
                      {p.kategori && <div style={styles.fasDesc}>{p.kategori}</div>}
                      <div style={styles.prestasiMeta}>
                        {formatTanggal(p.tanggal)}{p.tingkat && ` · ${p.tingkat}`}
                      </div>
                    </div>
                    {p.foto && (
                      <a href={`${api.defaults.baseURL}${p.foto}`} target="_blank" rel="noreferrer" title="Klik untuk memperbesar">
                        <img
                          src={`${api.defaults.baseURL}${p.foto}`}
                          alt={`Foto ${p.nama_kejuaraan}`}
                          style={styles.modalFoto}
                          loading="lazy"
                        />
                      </a>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ===== CUPLIKAN STRUKTUR ORGANISASI (BARU) ===== */}
      <section style={styles.strukturBox}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={styles.strukturTitle}>Struktur Organisasi</div>
          <div style={styles.strukturText}>
            Kenali pengurus dan jajaran Perkemi Kota Kupang.
          </div>
          <a href="/struktur" style={styles.strukturBtn}>Lihat Struktur</a>
        </div>

        {/* Bagan mini (hiasan). Hapus blok ini kalau tidak mau. */}
        <div style={styles.mini}>
          <div style={styles.miniAtas}>Ketua Pengprov NTT</div>
          <div style={styles.miniGarisTegak} />
          <div style={styles.miniGarisDatar} />
          <div style={styles.miniBaris}>
            <div style={styles.miniKotak} />
            <div style={styles.miniKotak} />
            <div style={styles.miniKotak} />
          </div>
        </div>
      </section>

      {/* ===== KONTAK PELATIH & PENGURUS ===== */}
      <section style={styles.fasSection}>
        <h2 style={styles.fasTitle}>Hubungi Pelatih & Pengurus</h2>
        <p style={styles.fasSub}>
          Ada pertanyaan soal latihan, jadwal, atau pendaftaran? Hubungi kami.
        </p>
        <div style={styles.kontakGrid} className="br-kontak">
          {kontak.map((k) => (
            <div key={k.hp} style={styles.fasCard}>
              <div style={styles.fasName}>{k.nama}</div>
              <div style={styles.kontakJabatan}>{k.jabatan}</div>
              <div style={styles.kontakHp}>📞 {formatHp(k.hp)}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <a
                  href={`https://wa.me/${k.hp}`}
                  target="_blank"
                  rel="noreferrer"
                  style={styles.kontakWa}
                >
                  Chat WhatsApp
                </a>
                <a href={`tel:+${k.hp}`} style={styles.kontakTel}>Telepon</a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section style={styles.ctaBox}>
        <div>
          <div style={styles.ctaTitle}>Ingin bergabung menjadi kenshi?</div>
          <div style={styles.ctaText}>
            Isi formulir pendaftaran secara daring, admin akan meninjau dan
            mengonfirmasi keanggotaan kamu.
          </div>
        </div>
        <a href="/daftar" style={styles.ctaBtn}>Daftar Sekarang</a>
      </section>

      <style>{`
        @media (max-width: 900px) {
          .br-fasilitas { grid-template-columns: repeat(2, 1fr) !important; }
          .br-kontak { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 640px) {
          .br-grid { grid-template-columns: 1fr !important; }
          .br-fasilitas { grid-template-columns: 1fr !important; }
          .br-kontak { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </PublicLayout>
  );
}

const styles = {
  // Background gambar: simpan file di src/assets/bg-dojo.jpg
  hero: {
    textAlign: "center",
    padding: "64px 20px 52px",
    borderRadius: 16,
    backgroundImage: `linear-gradient(rgba(0,0,0,0.6), rgba(0,0,0,0.6)), url(${bg})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  },
  heroBadge: { display: "inline-block", background: "#FEF3CD", color: "#CA8A04", fontSize: 12, fontWeight: 600, padding: "5px 14px", borderRadius: 20, marginBottom: 14 },
  heroTitle: { fontSize: 30, fontWeight: 800, color: "#fff", margin: "0 0 10px" },
  heroText: { fontSize: 14.5, color: "#e5e5e5", maxWidth: 620, margin: "0 auto", lineHeight: 1.7 },
  heroAddr: { fontSize: 13, color: "#ccc", marginTop: 12 },

  // Fasilitas
  fasSection: { marginTop: 36 },
  fasTitle: { fontSize: 22, fontWeight: 800, color: "#1a1a1a", textAlign: "center", margin: 0 },
  fasSub: { fontSize: 13.5, color: "#777", textAlign: "center", margin: "6px 0 22px" },
  fasGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 },
  fasCard: { background: "#fff", borderRadius: 14, padding: "20px 22px", border: "0.5px solid #eee" },
  fasIcon: { width: 44, height: 44, borderRadius: 10, background: "#FEF3CD", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, marginBottom: 12 },
  fasName: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 4 },
  fasDesc: { fontSize: 13, color: "#555", lineHeight: 1.7 },

  grid: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginTop: 24 },
  card: { background: "#fff", borderRadius: 14, padding: "20px 22px", border: "0.5px solid #eee" },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#1a1a1a", marginBottom: 10 },
  list: { margin: 0, paddingLeft: 18, fontSize: 13, color: "#555", lineHeight: 1.8 },

  // Cuplikan struktur
  strukturBox: { marginTop: 32, background: "#fff", border: "0.5px solid #eee", borderRadius: 16, padding: "22px 26px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, flexWrap: "wrap" },
  strukturTitle: { fontSize: 16, fontWeight: 700, color: "#1a1a1a" },
  strukturText: { fontSize: 13, color: "#666", marginTop: 4, marginBottom: 14, maxWidth: 420 },
  strukturBtn: { display: "inline-block", background: "#1a1a1a", color: "#fff", borderRadius: 8, padding: "10px 20px", fontSize: 13.5, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" },

  // Bagan mini
  mini: { display: "flex", flexDirection: "column", alignItems: "center", width: 190 },
  miniAtas: { background: "#2f4470", color: "#fff", fontSize: 11.5, padding: "6px 14px", borderRadius: 6 },
  miniGarisTegak: { width: 2, height: 10, background: "#cbd5e1" },
  miniGarisDatar: { width: 140, borderTop: "2px solid #cbd5e1" },
  miniBaris: { display: "flex", gap: 10 },
  miniKotak: { width: 40, height: 20, background: "#f3f4f6", border: "0.5px solid #e5e7eb", borderRadius: 4, marginTop: 8 },

  // Prestasi atlet
  medali: { display: "inline-block", background: "#FEF3CD", color: "#CA8A04", fontSize: 12, fontWeight: 700, padding: "5px 12px", borderRadius: 8, marginBottom: 12 },
  prestasiSabuk: { fontSize: 12.5, color: "#777", marginBottom: 8 },
  prestasiMeta: { fontSize: 12, color: "#999", marginTop: 8 },

  atletCard: { background: "#fff", borderRadius: 14, padding: "20px 22px", border: "0.5px solid #eee", textAlign: "left", cursor: "pointer", font: "inherit", display: "block", width: "100%" },
  atletFoto: { borderRadius: "50%", objectFit: "cover", flexShrink: 0, border: "2px solid #F5A623", background: "#f3f4f6", display: "block" },
  atletProfil: { fontSize: 13, color: "#555", lineHeight: 1.6, marginBottom: 14, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" },
  modalProfil: { fontSize: 13.5, color: "#444", lineHeight: 1.7, padding: "14px 22px", background: "#FFFBEB", borderBottom: "0.5px solid #eee", whiteSpace: "pre-line" },
  atletAtas: { display: "flex", alignItems: "center", gap: 12, marginBottom: 14 },
  atletAvatar: { width: 44, height: 44, borderRadius: "50%", background: "#F5A623", color: "#1a1a1a", fontWeight: 800, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  chipBaris: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 },
  chip: { background: "#FEF3CD", color: "#92400E", fontSize: 13, fontWeight: 700, padding: "4px 10px", borderRadius: 8 },
  atletLihat: { fontSize: 12.5, color: "#CA8A04", fontWeight: 600 },
  btnSemua: { background: "#1a1a1a", color: "#fff", border: "none", borderRadius: 8, padding: "10px 20px", fontSize: 13.5, fontWeight: 700, cursor: "pointer" },

  // Popup detail prestasi
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 },
  modal: { background: "#fff", borderRadius: 16, width: "100%", maxWidth: 600, maxHeight: "85vh", display: "flex", flexDirection: "column", overflow: "hidden" },
  modalHead: { display: "flex", alignItems: "center", gap: 12, padding: "20px 22px", borderBottom: "0.5px solid #eee" },
  modalNama: { fontSize: 17, fontWeight: 800, color: "#1a1a1a" },
  modalTutup: { background: "#f3f4f6", border: "none", borderRadius: 8, width: 32, height: 32, cursor: "pointer", fontSize: 14 },
  modalList: { overflowY: "auto", padding: "8px 22px 20px" },
  modalItem: { padding: "14px 0", borderBottom: "0.5px solid #f0f0f0", display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" },
  modalTeks: { flex: "1 1 220px", minWidth: 0 },
  modalFoto: { width: 120, height: 120, objectFit: "cover", borderRadius: 10, border: "0.5px solid #eee", display: "block", background: "#f3f4f6" },
  modalJudul: { fontSize: 14.5, fontWeight: 700, color: "#1a1a1a", marginBottom: 2 },

  // Kontak
  kontakGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 },
  kontakJabatan: { fontSize: 12.5, fontWeight: 600, color: "#CA8A04", marginBottom: 10 },
  kontakHp: { fontSize: 14, color: "#333", marginBottom: 14 },
  kontakWa: { background: "#25D366", color: "#fff", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 700, textDecoration: "none" },
  kontakTel: { background: "#f3f4f6", color: "#1a1a1a", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 700, textDecoration: "none" },

  ctaBox: { marginTop: 32, background: "#1a1a1a", borderRadius: 16, padding: "24px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" },
  ctaTitle: { fontSize: 16, fontWeight: 700, color: "#fff" },
  ctaText: { fontSize: 13, color: "#aaa", marginTop: 4, maxWidth: 420 },
  ctaBtn: { background: "#F5A623", color: "#1a1a1a", borderRadius: 8, padding: "11px 22px", fontSize: 13.5, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" },
};