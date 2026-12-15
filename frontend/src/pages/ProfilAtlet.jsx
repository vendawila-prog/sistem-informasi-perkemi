import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../api";

const emptyForm = {
  nama_kejuaraan: "",
  tanggal: "",
  tingkat: "Kota/Kabupaten",
  kategori: "",
  hasil: "",
  catatan: "",
};

const hasilColor = (hasil = "") => {
  const h = hasil.toLowerCase();
  if (h.includes("emas") || h.includes("juara 1") || h.includes("juara i "))
    return { bg: "#FEF3CD", color: "#CA8A04" };
  if (h.includes("perak") || h.includes("juara 2"))
    return { bg: "#F1F5F9", color: "#64748B" };
  if (h.includes("perunggu") || h.includes("juara 3"))
    return { bg: "#FFE8D6", color: "#C2541A" };
  return { bg: "#E9F0FF", color: "#2563EB" };
};

const statusBadge = (status) => {
  if (status === "Terverifikasi") return { bg: "#DCFCE7", color: "#16A34A" };
  if (status === "Ditolak") return { bg: "#FEE2E2", color: "#DC2626" };
  return { bg: "#FEF9C3", color: "#CA8A04" };
};

const MAKS_FOTO_MB = 5;
const urlFoto = (path) => (path ? `${api.defaults.baseURL}${path}` : null);

function formatTanggal(tgl) {
  if (!tgl) return "-";
  try {
    return new Date(tgl).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return tgl;
  }
}

export default function ProfilAtlet() {
  const { id } = useParams();
  const navigate = useNavigate();

  // ── Mode daftar (tanpa id) ──
  const [anggotaList, setAnggotaList] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [cari, setCari] = useState("");
  const [prestasiAll, setPrestasiAll] = useState([]);

  // ── Mode detail (dengan id) ──
  const [anggota, setAnggota] = useState(null);
  const [prestasi, setPrestasi] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(true);

  // ── Form tambah / edit prestasi ──
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // ── Foto kejuaraan (di form) ──
  const [fotoLama, setFotoLama] = useState(null);     // foto yang sudah tersimpan (saat edit)
  const [fotoFile, setFotoFile] = useState(null);     // file baru yang dipilih
  const [fotoPreview, setFotoPreview] = useState(null); // pratinjau file baru
  const [hapusFoto, setHapusFoto] = useState(false);  // true = hapus foto lama saat simpan

  // ── Profil publik atlet (foto + catatan singkat, tampil di Beranda) ──
  const [profilPublik, setProfilPublik] = useState({ foto: null, profil_singkat: null });
  const [showProfil, setShowProfil] = useState(false);
  const [catatanForm, setCatatanForm] = useState("");
  const [atletFotoFile, setAtletFotoFile] = useState(null);
  const [atletFotoPreview, setAtletFotoPreview] = useState(null);
  const [atletHapusFoto, setAtletHapusFoto] = useState(false);
  const [savingProfil, setSavingProfil] = useState(false);

  useEffect(() => {
    if (id) {
      fetchDetail(id);
    } else {
      fetchList();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchList = async () => {
    setLoadingList(true);
    try {
      const [aRes, pRes] = await Promise.allSettled([
        api.get("/anggota"),
        api.get("/prestasi"),
      ]);
      setAnggotaList(aRes.status === "fulfilled" ? aRes.value.data : []);
      setPrestasiAll(pRes.status === "fulfilled" ? pRes.value.data : []);
    } finally {
      setLoadingList(false);
    }
  };

  const fetchDetail = async (anggotaId) => {
    setLoadingDetail(true);
    try {
      const [aRes, pRes, prRes] = await Promise.allSettled([
        api.get(`/anggota/${anggotaId}`),
        api.get("/prestasi", { params: { anggota_id: anggotaId } }),
        api.get(`/atlet/${anggotaId}/profil`),
      ]);
      setAnggota(aRes.status === "fulfilled" ? aRes.value.data : null);
      setProfilPublik(
        prRes.status === "fulfilled" ? prRes.value.data : { foto: null, profil_singkat: null }
      );
      let daftarPrestasi = pRes.status === "fulfilled" ? pRes.value.data : [];
      // jaga-jaga kalau backend mengabaikan filter anggota_id, saring ulang di sisi frontend
      if (Array.isArray(daftarPrestasi)) {
        daftarPrestasi = daftarPrestasi.filter(
          (p) => String(p.anggota_id) === String(anggotaId)
        );
      }
      setPrestasi(daftarPrestasi);
    } finally {
      setLoadingDetail(false);
    }
  };

  // ── Jumlah prestasi terverifikasi per anggota (untuk kartu daftar) ──
  const jumlahPrestasiPerAnggota = (anggotaId) =>
    prestasiAll.filter(
      (p) => String(p.anggota_id) === String(anggotaId) && p.status === "Terverifikasi"
    ).length;

  const anggotaTersaring = anggotaList.filter((a) =>
    (a.nama || "").toLowerCase().includes(cari.toLowerCase())
  );

  // ── Form handlers ──
  const resetFoto = (fotoTersimpan = null) => {
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoLama(fotoTersimpan);
    setFotoFile(null);
    setFotoPreview(null);
    setHapusFoto(false);
  };

  const pilihFoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya file yang sama bisa dipilih ulang
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      alert("Foto harus berformat JPG, PNG, atau WEBP.");
      return;
    }
    if (file.size > MAKS_FOTO_MB * 1024 * 1024) {
      alert(`Ukuran foto maksimal ${MAKS_FOTO_MB} MB.`);
      return;
    }
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoFile(file);
    setFotoPreview(URL.createObjectURL(file));
    setHapusFoto(false);
  };

  const bukaTambah = () => {
    setEditId(null);
    setForm(emptyForm);
    resetFoto(null);
    setShowForm(true);
  };

  const bukaEdit = (p) => {
    setEditId(p.id);
    setForm({
      nama_kejuaraan: p.nama_kejuaraan || "",
      tanggal: p.tanggal || "",
      tingkat: p.tingkat || "Kota/Kabupaten",
      kategori: p.kategori || "",
      hasil: p.hasil || "",
      catatan: p.catatan || "",
    });
    resetFoto(p.foto || null);
    setShowForm(true);
  };

  const handleSimpan = async () => {
    if (!form.nama_kejuaraan.trim() || !form.tanggal || !form.hasil.trim()) {
      alert("Nama kejuaraan, tanggal, dan hasil wajib diisi.");
      return;
    }
    try {
      setSaving(true);
      let prestasiId = editId;
      if (editId) {
        await api.put(`/prestasi/${editId}`, form);
      } else {
        const res = await api.post("/prestasi", { ...form, anggota_id: Number(id) });
        prestasiId = res.data.id;
      }

      // ── urus foto (prestasi sudah tersimpan; kalau foto gagal, data tetap aman) ──
      try {
        if (fotoFile) {
          const fd = new FormData();
          fd.append("file", fotoFile);
          await api.post(`/prestasi/${prestasiId}/foto`, fd);
        } else if (hapusFoto && fotoLama) {
          await api.delete(`/prestasi/${prestasiId}/foto`);
        }
      } catch (errFoto) {
        console.error("Gagal mengurus foto prestasi:", errFoto);
        alert(
          "Prestasi tersimpan, tetapi foto gagal diunggah: " +
            (errFoto.response?.data?.detail || "terjadi kesalahan.")
        );
      }

      await fetchDetail(id);
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
      resetFoto(null);
    } catch (err) {
      console.error("Gagal menyimpan prestasi:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan prestasi.");
    } finally {
      setSaving(false);
    }
  };

  const handleHapus = async (prestasiId) => {
    if (!window.confirm("Yakin ingin menghapus prestasi ini?")) return;
    try {
      await api.delete(`/prestasi/${prestasiId}`);
      await fetchDetail(id);
    } catch (err) {
      console.error("Gagal menghapus prestasi:", err);
      alert(err.response?.data?.detail || "Gagal menghapus prestasi.");
    }
  };

  const handleVerifikasi = async (prestasiId, statusBaru) => {
    try {
      await api.put(`/prestasi/${prestasiId}/verifikasi`, { status: statusBaru });
      await fetchDetail(id);
    } catch (err) {
      console.error("Gagal memperbarui status:", err);
      alert(err.response?.data?.detail || "Gagal memperbarui status verifikasi.");
    }
  };

  // ── Profil publik atlet: foto + catatan ──
  const MAKS_CATATAN = 300;

  const resetFotoAtlet = () => {
    if (atletFotoPreview) URL.revokeObjectURL(atletFotoPreview);
    setAtletFotoFile(null);
    setAtletFotoPreview(null);
    setAtletHapusFoto(false);
  };

  const bukaProfil = () => {
    resetFotoAtlet();
    setCatatanForm(profilPublik.profil_singkat || "");
    setShowProfil(true);
  };

  const tutupProfil = () => {
    resetFotoAtlet();
    setShowProfil(false);
  };

  const pilihFotoAtlet = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Foto harus berformat JPG, PNG, atau WEBP.");
      return;
    }
    if (file.size > MAKS_FOTO_MB * 1024 * 1024) {
      alert(`Ukuran foto maksimal ${MAKS_FOTO_MB} MB.`);
      return;
    }
    if (atletFotoPreview) URL.revokeObjectURL(atletFotoPreview);
    setAtletFotoFile(file);
    setAtletFotoPreview(URL.createObjectURL(file));
    setAtletHapusFoto(false);
  };

  const handleSimpanProfil = async () => {
    try {
      setSavingProfil(true);
      await api.put(`/atlet/${id}/profil`, { profil_singkat: catatanForm });
      try {
        if (atletFotoFile) {
          const fd = new FormData();
          fd.append("file", atletFotoFile);
          await api.post(`/atlet/${id}/foto`, fd);
        } else if (atletHapusFoto && profilPublik.foto) {
          await api.delete(`/atlet/${id}/foto`);
        }
      } catch (errFoto) {
        console.error("Gagal mengurus foto atlet:", errFoto);
        alert(
          "Catatan tersimpan, tetapi foto gagal diunggah: " +
            (errFoto.response?.data?.detail || "terjadi kesalahan.")
        );
      }
      await fetchDetail(id);
      tutupProfil();
    } catch (err) {
      console.error("Gagal menyimpan profil atlet:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan profil atlet.");
    } finally {
      setSavingProfil(false);
    }
  };

  // ── Data grafik: jumlah prestasi terverifikasi per tahun ──
  const grafikPerTahun = (() => {
    const map = {};
    prestasi
      .filter((p) => p.status === "Terverifikasi")
      .forEach((p) => {
        const tahun = (p.tanggal || "").slice(0, 4);
        if (!tahun) return;
        map[tahun] = (map[tahun] || 0) + 1;
      });
    const tahunList = Object.keys(map).sort();
    const max = Math.max(1, ...Object.values(map));
    return { tahunList, map, max };
  })();

  // ═════════════════════════ MODE DAFTAR ═════════════════════════
  if (!id) {
    return (
      <Layout pageTitle="Profil Atlet & Portofolio Prestasi">
        <div style={styles.topRow}>
          <input
            style={styles.searchInput}
            placeholder="🔍 Cari nama anggota..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </div>

        {loadingList ? (
          <div style={styles.emptyBox}>Memuat data...</div>
        ) : anggotaTersaring.length === 0 ? (
          <div style={styles.emptyBox}>Tidak ada anggota ditemukan.</div>
        ) : (
          <div style={styles.cardsGrid}>
            {anggotaTersaring.map((a) => (
              <div
                key={a.id}
                style={styles.anggotaCard}
                onClick={() => navigate(`/profil-atlet/${a.id}`)}
              >
                <div style={styles.anggotaAvatar}>
                  {(a.nama || "?").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={styles.anggotaNama}>{a.nama}</div>
                  <div style={styles.anggotaSabuk}>Sabuk {a.sabuk || "-"}</div>
                </div>
                <div style={styles.prestasiCountPill}>
                  🏅 {jumlahPrestasiPerAnggota(a.id)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Layout>
    );
  }

  // ═════════════════════════ MODE DETAIL ═════════════════════════
  return (
    <Layout pageTitle="Profil Atlet & Portofolio Prestasi">
      <div style={styles.backRow}>
        <button style={styles.backBtn} onClick={() => navigate("/profil-atlet")}>
          ← Kembali ke Daftar Atlet
        </button>
      </div>

      {loadingDetail ? (
        <div style={styles.emptyBox}>Memuat data...</div>
      ) : !anggota ? (
        <div style={styles.emptyBox}>Data anggota tidak ditemukan.</div>
      ) : (
        <>
          {/* ── HEADER PROFIL ── */}
          <div style={styles.headerCard}>
            {profilPublik.foto ? (
              <img src={urlFoto(profilPublik.foto)} alt={anggota.nama} style={styles.headerAvatarImg} />
            ) : (
              <div style={styles.headerAvatar}>
                {(anggota.nama || "?").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={styles.headerNama}>{anggota.nama}</div>
              <div style={styles.headerSub}>
                Sabuk {anggota.sabuk || "-"} {anggota.usia ? `· ${anggota.usia} tahun` : ""}
              </div>
              {profilPublik.profil_singkat && (
                <div style={styles.headerProfil}>{profilPublik.profil_singkat}</div>
              )}
              <button type="button" style={styles.editProfilBtn} onClick={bukaProfil}>
                ✎ Edit Foto & Catatan Profil
              </button>
            </div>
            <div style={styles.headerStatBox}>
              <div style={styles.headerStatValue}>
                {prestasi.filter((p) => p.status === "Terverifikasi").length}
              </div>
              <div style={styles.headerStatLabel}>Prestasi Terverifikasi</div>
            </div>
          </div>

          {/* ── GRAFIK PER TAHUN ── */}
          <div style={styles.card}>
            <div style={styles.sectionTitle}>Grafik Perkembangan (Prestasi per Tahun)</div>
            {grafikPerTahun.tahunList.length === 0 ? (
              <div style={styles.emptySmall}>Belum ada prestasi terverifikasi untuk ditampilkan di grafik.</div>
            ) : (
              <div style={styles.chartWrap}>
                {grafikPerTahun.tahunList.map((tahun) => {
                  const nilai = grafikPerTahun.map[tahun];
                  const tinggi = Math.round((nilai / grafikPerTahun.max) * 120) + 20;
                  return (
                    <div key={tahun} style={styles.chartCol}>
                      <div style={styles.chartValueLabel}>{nilai}</div>
                      <div style={{ ...styles.chartBar, height: tinggi }} />
                      <div style={styles.chartYearLabel}>{tahun}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── DAFTAR PRESTASI ── */}
          <div style={styles.card}>
            <div style={styles.sectionHeaderRow}>
              <div style={styles.sectionTitle}>Daftar Prestasi</div>
              <button style={styles.addBtn} onClick={bukaTambah}>+ Tambah Prestasi</button>
            </div>

            {prestasi.length === 0 ? (
              <div style={styles.emptySmall}>Belum ada prestasi tercatat untuk atlet ini.</div>
            ) : (
              <div style={styles.prestasiList}>
                {[...prestasi]
                  .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                  .map((p) => {
                    const hc = hasilColor(p.hasil);
                    const sb = statusBadge(p.status);
                    return (
                      <div key={p.id} style={styles.prestasiRow}>
                        <div style={{ ...styles.hasilBadge, background: hc.bg, color: hc.color }}>
                          🏅 {p.hasil}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={styles.prestasiNama}>{p.nama_kejuaraan}</div>
                          <div style={styles.prestasiSub}>
                            {formatTanggal(p.tanggal)} · {p.tingkat}
                            {p.kategori ? ` · ${p.kategori}` : ""}
                            {p.dibuat_oleh === "kenshi" ? " · diajukan oleh kenshi" : ""}
                          </div>
                          {p.catatan && <div style={styles.prestasiCatatan}>{p.catatan}</div>}
                        </div>
                        {p.foto && (
                          <a href={urlFoto(p.foto)} target="_blank" rel="noreferrer" title="Klik untuk memperbesar">
                            <img src={urlFoto(p.foto)} alt={`Foto ${p.nama_kejuaraan}`} style={styles.thumbFoto} loading="lazy" />
                          </a>
                        )}
                        <div style={styles.prestasiActions}>
                          <span style={{ ...styles.statusPill, background: sb.bg, color: sb.color }}>
                            {p.status}
                          </span>
                          {p.status === "Menunggu Verifikasi" && (
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                style={styles.verifBtn}
                                onClick={() => handleVerifikasi(p.id, "Terverifikasi")}
                              >
                                Verifikasi
                              </button>
                              <button
                                style={styles.tolakBtn}
                                onClick={() => handleVerifikasi(p.id, "Ditolak")}
                              >
                                Tolak
                              </button>
                            </div>
                          )}
                          <div style={{ display: "flex", gap: 6 }}>
                            <button style={styles.editBtn} onClick={() => bukaEdit(p)}>Edit</button>
                            <button style={styles.delBtn} onClick={() => handleHapus(p.id)}>Hapus</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── MODAL TAMBAH / EDIT PRESTASI ── */}
      {showForm && (
        <div style={styles.modalOverlay} onClick={() => { setShowForm(false); resetFoto(null); }}>
          <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>{editId ? "Edit Prestasi" : "Tambah Prestasi"}</div>

            <label style={styles.label}>Nama Kejuaraan</label>
            <input
              style={styles.input}
              placeholder="cth: Kejurda Shorinji Kempo NTT 2026"
              value={form.nama_kejuaraan}
              onChange={(e) => setForm({ ...form, nama_kejuaraan: e.target.value })}
            />

            <label style={styles.label}>Tanggal</label>
            <input
              type="date"
              style={styles.input}
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
            />

            <label style={styles.label}>Tingkat</label>
            <select
              style={styles.input}
              value={form.tingkat}
              onChange={(e) => setForm({ ...form, tingkat: e.target.value })}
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
              value={form.kategori}
              onChange={(e) => setForm({ ...form, kategori: e.target.value })}
            />

            <label style={styles.label}>Hasil</label>
            <input
              style={styles.input}
              placeholder="cth: Juara 1, Medali Emas, Partisipasi"
              value={form.hasil}
              onChange={(e) => setForm({ ...form, hasil: e.target.value })}
            />

            <label style={styles.label}>Catatan (opsional)</label>
            <textarea
              style={{ ...styles.input, minHeight: 60, resize: "vertical" }}
              value={form.catatan}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
            />

            <label style={styles.label}>Foto Kejuaraan (opsional)</label>
            {(() => {
              const tampil = fotoPreview || (!hapusFoto ? urlFoto(fotoLama) : null);
              return tampil ? (
                <div style={styles.fotoBox}>
                  <img src={tampil} alt="Pratinjau foto" style={styles.fotoPreview} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={styles.fotoBtn}>
                      Ganti foto
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pilihFoto} style={{ display: "none" }} />
                    </label>
                    <button
                      type="button"
                      style={styles.fotoHapusBtn}
                      onClick={() => {
                        if (fotoPreview) URL.revokeObjectURL(fotoPreview);
                        setFotoFile(null);
                        setFotoPreview(null);
                        if (fotoLama) setHapusFoto(true);
                      }}
                    >
                      Hapus foto
                    </button>
                  </div>
                </div>
              ) : (
                <label style={styles.fotoDrop}>
                  📷 Pilih foto (JPG / PNG / WEBP, maks {MAKS_FOTO_MB} MB)
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pilihFoto} style={{ display: "none" }} />
                </label>
              );
            })()}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button style={styles.cancelBtn} onClick={() => { setShowForm(false); resetFoto(null); }}>Batal</button>
              <button style={styles.addBtn} onClick={handleSimpan} disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL EDIT PROFIL PUBLIK ATLET ── */}
      {showProfil && (
        <div style={styles.modalOverlay} onClick={tutupProfil}>
          <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>Edit Profil Atlet</div>
            <div style={{ fontSize: 12, color: "#999", marginBottom: 4 }}>
              Foto dan catatan ini tampil di kartu atlet pada Beranda website.
            </div>

            <label style={styles.label}>Foto Atlet</label>
            {(() => {
              const tampil = atletFotoPreview || (!atletHapusFoto ? urlFoto(profilPublik.foto) : null);
              return tampil ? (
                <div style={styles.fotoBox}>
                  <img src={tampil} alt="Pratinjau foto atlet" style={{ ...styles.fotoPreview, borderRadius: "50%" }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label style={styles.fotoBtn}>
                      Ganti foto
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pilihFotoAtlet} style={{ display: "none" }} />
                    </label>
                    <button
                      type="button"
                      style={styles.fotoHapusBtn}
                      onClick={() => {
                        if (atletFotoPreview) URL.revokeObjectURL(atletFotoPreview);
                        setAtletFotoFile(null);
                        setAtletFotoPreview(null);
                        if (profilPublik.foto) setAtletHapusFoto(true);
                      }}
                    >
                      Hapus foto
                    </button>
                  </div>
                </div>
              ) : (
                <label style={styles.fotoDrop}>
                  📷 Pilih foto atlet (JPG / PNG / WEBP, maks {MAKS_FOTO_MB} MB)
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pilihFotoAtlet} style={{ display: "none" }} />
                </label>
              );
            })()}

            <label style={styles.label}>Catatan Profil (opsional)</label>
            <textarea
              style={{ ...styles.input, minHeight: 90, resize: "vertical" }}
              maxLength={MAKS_CATATAN}
              placeholder="cth: Atlet embu Dojo KONI NTT sejak 2018, spesialis embu pasangan. Pernah meraih medali di tingkat nasional."
              value={catatanForm}
              onChange={(e) => setCatatanForm(e.target.value)}
            />
            <div style={styles.hitungKarakter}>{catatanForm.length}/{MAKS_CATATAN}</div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button style={styles.cancelBtn} onClick={tutupProfil}>Batal</button>
              <button style={styles.addBtn} onClick={handleSimpanProfil} disabled={savingProfil}>
                {savingProfil ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

const styles = {
  topRow: { marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap" },
  searchInput: {
    flex: 1, minWidth: 220, padding: "10px 14px", borderRadius: 9,
    border: "1px solid #ddd", fontSize: 13, outline: "none", background: "#fff",
  },
  emptyBox: {
    textAlign: "center", color: "#aaa", padding: 50, background: "#fff",
    borderRadius: 12, border: "0.5px solid #eee",
  },
  emptySmall: { textAlign: "center", color: "#aaa", padding: 24, fontSize: 13 },

  // ── Daftar kartu anggota ──
  cardsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 },
  anggotaCard: {
    background: "#fff", borderRadius: 12, border: "0.5px solid #eee",
    padding: 14, display: "flex", alignItems: "center", gap: 12, cursor: "pointer",
  },
  anggotaAvatar: {
    width: 44, height: 44, borderRadius: "50%", background: "#F5A623",
    color: "#1a1a1a", fontWeight: 700, fontSize: 15,
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  anggotaNama: { fontSize: 14, fontWeight: 600, color: "#1a1a1a" },
  anggotaSabuk: { fontSize: 12, color: "#999", marginTop: 2 },
  prestasiCountPill: {
    fontSize: 12, fontWeight: 700, color: "#CA8A04", background: "#FEF3CD",
    padding: "6px 12px", borderRadius: 20, whiteSpace: "nowrap", flexShrink: 0,
  },

  // ── Detail: back button ──
  backRow: { marginBottom: 14 },
  backBtn: {
    background: "#fff", border: "1px solid #ddd", borderRadius: 8,
    padding: "8px 14px", fontSize: 13, color: "#555", cursor: "pointer",
  },

  // ── Detail: header profil ──
  headerCard: {
    display: "flex", alignItems: "center", gap: 16,
    background: "linear-gradient(135deg, #1a1a1a, #2a2a2a)",
    borderRadius: 16, padding: "20px 24px", marginBottom: 16, flexWrap: "wrap",
  },
  headerAvatar: {
    width: 56, height: 56, borderRadius: "50%", background: "#F5A623",
    color: "#1a1a1a", fontWeight: 700, fontSize: 19,
    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  headerAvatarImg: {
    width: 56, height: 56, borderRadius: "50%", objectFit: "cover", flexShrink: 0,
    border: "2px solid #F5A623", background: "#2a2a2a",
  },
  headerProfil: { color: "#ddd", fontSize: 12.5, marginTop: 8, lineHeight: 1.6, maxWidth: 560 },
  editProfilBtn: {
    marginTop: 10, background: "rgba(255,255,255,0.12)", color: "#fff", border: "none",
    borderRadius: 7, padding: "6px 12px", fontSize: 11.5, fontWeight: 600, cursor: "pointer",
  },
  hitungKarakter: { fontSize: 11, color: "#aaa", textAlign: "right", marginTop: 3 },
  headerNama: { color: "#fff", fontSize: 17, fontWeight: 700 },
  headerSub: { color: "#aaa", fontSize: 12.5, marginTop: 3 },
  headerStatBox: { textAlign: "center" },
  headerStatValue: { color: "#F5A623", fontSize: 22, fontWeight: 700 },
  headerStatLabel: { color: "#999", fontSize: 11, marginTop: 2 },

  // ── Cards generik ──
  card: { background: "#fff", borderRadius: 12, padding: 18, border: "0.5px solid #eee", marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: 600, color: "#1a1a1a", marginBottom: 14 },
  sectionHeaderRow: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 10 },

  // ── Grafik bar sederhana ──
  chartWrap: {
    display: "flex", alignItems: "flex-end", gap: 18, paddingTop: 10,
    minHeight: 160, borderBottom: "1px solid #eee", overflowX: "auto",
  },
  chartCol: { display: "flex", flexDirection: "column", alignItems: "center", minWidth: 40 },
  chartValueLabel: { fontSize: 12, fontWeight: 700, color: "#F5A623", marginBottom: 4 },
  chartBar: { width: 28, background: "linear-gradient(180deg, #F5A623, #FDB022)", borderRadius: "6px 6px 0 0" },
  chartYearLabel: { fontSize: 11.5, color: "#999", marginTop: 6 },

  // ── Daftar prestasi ──
  prestasiList: { display: "flex", flexDirection: "column", gap: 10 },
  prestasiRow: {
    display: "flex", alignItems: "flex-start", gap: 12, padding: "12px 0",
    borderBottom: "0.5px solid #f2f2f2", flexWrap: "wrap",
  },
  hasilBadge: {
    fontSize: 11.5, fontWeight: 700, padding: "6px 12px", borderRadius: 8,
    whiteSpace: "nowrap", flexShrink: 0,
  },
  prestasiNama: { fontSize: 13.5, fontWeight: 600, color: "#1a1a1a" },
  prestasiSub: { fontSize: 11.5, color: "#999", marginTop: 3 },
  prestasiCatatan: { fontSize: 11.5, color: "#bbb", marginTop: 4, fontStyle: "italic" },
  prestasiActions: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, flexShrink: 0 },
  statusPill: { fontSize: 10.5, fontWeight: 700, padding: "4px 10px", borderRadius: 20, whiteSpace: "nowrap" },
  verifBtn: { background: "#DCFCE7", color: "#16A34A", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  tolakBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  editBtn: { background: "#E9F0FF", color: "#2563EB", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },
  delBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" },

  addBtn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  cancelBtn: { padding: "8px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },

  thumbFoto: { width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "0.5px solid #eee", display: "block", background: "#f3f4f6" },

  // ── Foto di form ──
  fotoBox: { display: "flex", gap: 12, alignItems: "center" },
  fotoPreview: { width: 96, height: 96, objectFit: "cover", borderRadius: 10, border: "1px solid #ddd", background: "#f3f4f6" },
  fotoBtn: { display: "inline-block", background: "#E9F0FF", color: "#2563EB", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", textAlign: "center" },
  fotoHapusBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer" },
  fotoDrop: { display: "block", border: "1.5px dashed #ccc", borderRadius: 10, padding: "18px 12px", textAlign: "center", fontSize: 12.5, color: "#666", cursor: "pointer", background: "#fafafa" },

  // ── Modal form ──
  modalOverlay: {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)",
    display: "flex", alignItems: "center", justifyContent: "center",
    zIndex: 2000, padding: 16, boxSizing: "border-box",
  },
  modalBox: {
    background: "#fff", borderRadius: 16, width: "100%", maxWidth: 420,
    maxHeight: "88vh", overflowY: "auto", padding: 24, boxSizing: "border-box",
  },
  modalTitle: { fontSize: 17, fontWeight: 700, color: "#1a1a1a", marginBottom: 6 },
  label: { display: "block", fontSize: 12, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "inherit" },
};