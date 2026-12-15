import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import Layout from "../components/Layout"; // sesuaikan path sesuai lokasi file kamu

const emptyForm = { nama: "", sabuk: "Putih", hp: "", alamat: "", gabung: "", usia: "" };

// Field yang WAJIB diisi sebelum data bisa disimpan.
// Tambah/hapus key di sini kalau mau ubah field mana yang wajib.
const requiredFields = {
  nama: "Nama",
  hp: "No. HP",
  alamat: "Alamat",
  usia: "Usia",
};

export default function Anggota() {
  const navigate = useNavigate();

  const [anggota, setAnggota] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detail, setDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // ── State baru untuk validasi ──
  const [missingFields, setMissingFields] = useState([]);
  const [showWarning, setShowWarning] = useState(false);

  // ── State baru untuk pembuatan akun anggota lama ──
  const [creatingAccountId, setCreatingAccountId] = useState(null); // id yang lagi diproses (buat loading state tombol)
  const [newCredential, setNewCredential] = useState(null); // { nama, username, password }

  // ── State baru untuk lihat akun & reset password ──
  const [akunDetail, setAkunDetail] = useState(null); // anggota yang lagi dibuka detail akunnya
  const [resettingPassword, setResettingPassword] = useState(false);

  useEffect(() => {
    fetchAnggota();
  }, []);

  const fetchAnggota = async () => {
    try {
      setLoading(true);
      const res = await api.get("/anggota");
      const data = Array.isArray(res.data) ? res.data : [];
      setAnggota(data);
    } catch (err) {
      console.error("Gagal mengambil data anggota:", err);
      setAnggota([]);
    } finally {
      setLoading(false);
    }
  };

  const filtered = anggota.filter((a) =>
    a.nama.toLowerCase().includes(search.toLowerCase())
  );

  const openTambah = () => {
    setEditId(null);
    setForm(emptyForm);
    setMissingFields([]);
    setShowForm(true);
  };

  const openEdit = (a) => {
    setEditId(a.id);
    setForm(a);
    setMissingFields([]);
    setShowForm(true);
    setDetail(null);
  };

  // Cek field wajib mana saja yang masih kosong
  const validateForm = () => {
    const missing = [];
    for (const key in requiredFields) {
      const value = form[key];
      if (value === undefined || value === null || String(value).trim() === "") {
        missing.push(key);
      }
    }
    return missing;
  };

  const handleSimpan = async () => {
    const missing = validateForm();

    if (missing.length > 0) {
      setMissingFields(missing);
      setShowWarning(true);
      return; // stop, jangan lanjut simpan ke backend
    }

    try {
      if (editId) {
        await api.put(`/anggota/${editId}`, form);
      } else {
        await api.post("/anggota", form);
      }
      await fetchAnggota();
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
      setMissingFields([]);
    } catch (err) {
      console.error("Gagal menyimpan data:", err);
      alert(err.response?.data?.detail || "Gagal menyimpan data anggota.");
    }
  };

  const handleHapus = async (id) => {
    try {
      await api.delete(`/anggota/${id}`);
      await fetchAnggota();
      setDetail(null);
      setConfirmDelete(null);
    } catch (err) {
      console.error("Gagal menghapus data:", err);
      alert(err.response?.data?.detail || "Gagal menghapus data anggota.");
      setConfirmDelete(null);
    }
  };

  // Buat akun login untuk anggota lama yang belum punya akun.
  // Endpoint ini yang perlu dibuat di FastAPI: POST /anggota/{id}/buat-akun
  const handleBuatAkun = async (a) => {
    try {
      setCreatingAccountId(a.id);
      const res = await api.post(`/anggota/${a.id}/buat-akun`);
      // Backend diharapkan balikin: { username, password }
      setNewCredential({
        nama: a.nama,
        username: res.data.username,
        password: res.data.password,
      });
      await fetchAnggota(); // refresh supaya status "punya_akun" ter-update
    } catch (err) {
      console.error("Gagal membuat akun:", err);
      alert(err.response?.data?.detail || "Gagal membuat akun untuk anggota ini.");
    } finally {
      setCreatingAccountId(null);
    }
  };

  // Reset password anggota yang lupa password lamanya.
  // Password lama tidak bisa dilihat lagi (disimpan dalam bentuk hash), jadi generate yang baru.
  const handleResetPassword = async (a) => {
    try {
      setResettingPassword(true);
      const res = await api.post(`/anggota/${a.id}/reset-password`);
      setAkunDetail(null);
      setNewCredential({
        nama: a.nama,
        username: res.data.username,
        password: res.data.password,
        mode: "reset",
      });
      await fetchAnggota(); // refresh supaya username terbaru ikut tampil
    } catch (err) {
      console.error("Gagal reset password:", err);
      alert(err.response?.data?.detail || "Gagal reset password anggota ini.");
    } finally {
      setResettingPassword(false);
    }
  };

  // GANTI "/anggota/export" DI BAWAH INI SESUAI PATH ENDPOINT BACKEND KAMU
  // (misalnya "/anggota/download" atau "/anggota/rekap-excel")
  const handleDownloadExcel = async () => {
    try {
      setDownloading(true);
      const res = await api.get("/anggota/export", {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;

      const today = new Date().toISOString().slice(0, 10);
      link.setAttribute("download", `rekap-anggota-${today}.xlsx`);

      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Gagal mengunduh file rekapan:", err);
      alert("Gagal mengunduh file rekapan anggota.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Layout pageTitle="Anggota">
      <div style={styles.toolbar}>
        <input
          type="text"
          placeholder="Cari nama anggota..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.searchInput}
        />
        <button
          style={styles.exportBtn}
          onClick={handleDownloadExcel}
          disabled={downloading}
        >
          {downloading ? "Mengunduh..." : "⬇ Download Excel"}
        </button>
        <button style={styles.addBtn} onClick={openTambah}>+ Tambah Anggota</button>
      </div>

      <div style={styles.tableCard}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Nama</th>
              <th style={styles.th}>Sabuk</th>
              <th style={styles.th}>No. HP</th>
              <th style={styles.th}>Alamat</th>
              <th style={styles.th}>Tanggal Gabung</th>
              <th style={styles.th}>Usia</th>
              <th style={styles.th}>Akun</th>
              <th style={styles.th}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={8} style={{ ...styles.td, textAlign: "center", color: "#aaa" }}>Tidak ada anggota ditemukan.</td></tr>
            ) : (
              filtered.map((a) => (
                <tr key={a.id}>
                  <td style={{ ...styles.td, cursor: "pointer", color: "#1a1a1a", fontWeight: 500 }} onClick={() => setDetail(a)}>
                    {a.nama}
                  </td>
                  <td style={styles.td}>{a.sabuk}</td>
                  <td style={styles.td}>{a.hp}</td>
                  <td style={styles.td}>{a.alamat}</td>
                  <td style={styles.td}>{a.gabung}</td>
                  <td style={styles.td}>{a.usia}</td>
                  <td style={styles.td}>
                    {a.punya_akun ? (
                      <button style={styles.badgeSudahBtn} onClick={() => setAkunDetail(a)}>
                        ✅ Sudah
                      </button>
                    ) : (
                      <button
                        style={styles.akunBtn}
                        onClick={() => handleBuatAkun(a)}
                        disabled={creatingAccountId === a.id}
                      >
                        {creatingAccountId === a.id ? "Membuat..." : "Buat Akun"}
                      </button>
                    )}
                  </td>
                  <td style={styles.td}>
                    <button style={styles.editBtn} onClick={() => openEdit(a)}>Edit</button>
                    <button style={styles.delBtn} onClick={() => setConfirmDelete(a)}>Hapus</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── MODAL DETAIL ── */}
      {detail && (
        <div style={styles.modalOverlay} onClick={() => setDetail(null)}>
          <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>Detail Anggota</div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Nama</span><span>{detail.nama}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Sabuk</span><span>{detail.sabuk}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>No. HP</span><span>{detail.hp}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Alamat</span><span>{detail.alamat}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Tanggal Gabung</span><span>{detail.gabung}</span></div>
            <div style={styles.detailRow}><span style={styles.detailLabel}>Usia</span><span>{detail.usia} tahun</span></div>
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setDetail(null)}>Tutup</button>
              <button style={styles.profilBtn} onClick={() => navigate(`/profil-atlet/${detail.id}`)}>Profil Atlet</button>
              <button style={styles.saveBtn} onClick={() => openEdit(detail)}>Edit</button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL KONFIRMASI HAPUS ── */}
      {confirmDelete && (
        <div style={styles.modalOverlay} onClick={() => setConfirmDelete(null)}>
          <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.confirmIcon}>!</div>
            <div style={styles.modalTitle}>Hapus anggota ini?</div>
            <p style={styles.confirmText}>
              Data <strong>{confirmDelete.nama}</strong> akan dihapus secara permanen dan tidak bisa dikembalikan.
            </p>
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setConfirmDelete(null)}>Batal</button>
              <button style={styles.confirmDelBtn} onClick={() => handleHapus(confirmDelete.id)}>Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL TAMBAH/EDIT ── */}
      {showForm && (
        <div style={styles.modalOverlay} onClick={() => setShowForm(false)}>
          <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>{editId ? "Edit Anggota" : "Tambah Anggota"}</div>

            <label style={styles.label}>
              Nama {requiredFields.nama && <span style={styles.requiredMark}>*</span>}
            </label>
            <input
              style={{
                ...styles.input,
                ...(missingFields.includes("nama") ? styles.inputError : {}),
              }}
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
            />

            <label style={styles.label}>Sabuk</label>
            <select style={styles.input} value={form.sabuk} onChange={(e) => setForm({ ...form, sabuk: e.target.value })}>
              <option>Putih</option><option>Kuning</option><option>Hijau</option><option>Biru</option><option>Coklat</option><option>Hitam</option>
            </select>

            <label style={styles.label}>
              No. HP {requiredFields.hp && <span style={styles.requiredMark}>*</span>}
            </label>
            <input
              style={{
                ...styles.input,
                ...(missingFields.includes("hp") ? styles.inputError : {}),
              }}
              value={form.hp}
              onChange={(e) => setForm({ ...form, hp: e.target.value })}
            />

            <label style={styles.label}>Alamat</label>
            <input style={styles.input} value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} />

            <label style={styles.label}>Tanggal Gabung</label>
            <input
              type="date"
              style={styles.input}
              value={form.gabung}
              onChange={(e) => setForm({ ...form, gabung: e.target.value })}
            />

            <label style={styles.label}>Usia</label>
            <input type="number" style={styles.input} value={form.usia} onChange={(e) => setForm({ ...form, usia: e.target.value })} />

            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setShowForm(false)}>Batal</button>
              <button style={styles.saveBtn} onClick={handleSimpan}>Simpan</button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL PERINGATAN DATA BELUM LENGKAP ── */}
      {showWarning && (
        <div style={styles.modalOverlay} onClick={() => setShowWarning(false)}>
          <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.warningIcon}>!</div>
            <div style={styles.modalTitle}>Data Belum Lengkap</div>
            <p style={styles.confirmText}>
              Mohon lengkapi field berikut sebelum menyimpan:
            </p>
            <ul style={styles.missingList}>
              {missingFields.map((key) => (
                <li key={key}>{requiredFields[key]}</li>
              ))}
            </ul>
            <div style={styles.modalActions}>
              <button
                style={{ ...styles.saveBtn, width: "100%" }}
                onClick={() => setShowWarning(false)}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── MODAL DETAIL AKUN (lihat username + reset password) ── */}
      {akunDetail && (
        <div style={styles.modalOverlay} onClick={() => setAkunDetail(null)}>
          <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalTitle}>Akun {akunDetail.nama}</div>
            <div style={styles.credentialBox}>
              <div style={styles.credentialRow}>
                <span style={styles.detailLabel}>Username</span>
                <strong>{akunDetail.username}</strong>
              </div>
            </div>
            <p style={styles.confirmText}>
              Password tidak bisa ditampilkan lagi karena disimpan dengan aman.
              Kalau anggota lupa password, buat password baru di bawah ini.
            </p>
            <div style={styles.modalActions}>
              <button style={styles.cancelBtn} onClick={() => setAkunDetail(null)}>
                Tutup
              </button>
              <button
                style={styles.resetBtn}
                onClick={() => handleResetPassword(akunDetail)}
                disabled={resettingPassword}
              >
                {resettingPassword ? "Memproses..." : "Reset Password"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL KREDENSIAL AKUN BARU ── */}
      {newCredential && (
        <div style={styles.modalOverlay} onClick={() => setNewCredential(null)}>
          <div style={styles.confirmBox} onClick={(e) => e.stopPropagation()}>
            <div style={styles.successIcon}>✓</div>
            <div style={styles.modalTitle}>
              {newCredential.mode === "reset" ? "Password Berhasil Direset" : "Akun Berhasil Dibuat"}
            </div>
            <p style={styles.confirmText}>
              Catat atau berikan langsung ke <strong>{newCredential.nama}</strong>.
              Password ini <strong>hanya ditampilkan sekali</strong>.
            </p>
            <div style={styles.credentialBox}>
              <div style={styles.credentialRow}>
                <span style={styles.detailLabel}>Username</span>
                <strong>{newCredential.username}</strong>
              </div>
              <div style={styles.credentialRow}>
                <span style={styles.detailLabel}>Password</span>
                <strong>{newCredential.password}</strong>
              </div>
            </div>
            <div style={styles.modalActions}>
              <button
                style={{ ...styles.saveBtn, width: "100%" }}
                onClick={() => setNewCredential(null)}
              >
                Sudah Dicatat
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

const styles = {
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 },
  searchInput: { flex: 1, maxWidth: 320, padding: "9px 14px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, outline: "none" },
  addBtn: { background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  exportBtn: { background: "#fff", color: "#1a1a1a", border: "1px solid #ddd", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  tableCard: { background: "#fff", borderRadius: 12, padding: 16, border: "0.5px solid #eee" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { color: "#aaa", fontWeight: 500, padding: "6px 4px", textAlign: "left", borderBottom: "0.5px solid #eee" },
  td: { padding: "10px 4px", color: "#333", borderBottom: "0.5px solid #f5f5f5" },
  editBtn: { background: "#EDE9FE", color: "#7C3AED", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer", marginRight: 6 },
  delBtn: { background: "#FEE2E2", color: "#DC2626", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer" },
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 },
  modalBox: { background: "#fff", borderRadius: 12, padding: 24, width: 360, maxHeight: "85vh", overflowY: "auto" },
  modalTitle: { fontSize: 16, fontWeight: 600, marginBottom: 14, color: "#1a1a1a" },
  label: { display: "block", fontSize: 12, color: "#666", marginBottom: 4, marginTop: 10 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, outline: "none", boxSizing: "border-box" },
  inputError: { border: "1px solid #DC2626", background: "#FEF2F2" },
  requiredMark: { color: "#DC2626" },
  modalActions: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20, flexWrap: "wrap" },
  cancelBtn: { padding: "8px 16px", borderRadius: 7, border: "1px solid #ddd", background: "#fff", fontSize: 13, cursor: "pointer" },
  saveBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#F5A623", color: "#1a1a1a", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  profilBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#EDE9FE", color: "#7C3AED", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  detailRow: { display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "0.5px solid #f0f0f0", fontSize: 13 },
  detailLabel: { color: "#999" },
  confirmBox: { background: "#fff", borderRadius: 12, padding: 24, width: 340, textAlign: "center" },
  confirmIcon: { width: 44, height: 44, borderRadius: "50%", background: "#FEE2E2", color: "#DC2626", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  warningIcon: { width: 44, height: 44, borderRadius: "50%", background: "#FEF3C7", color: "#D97706", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  confirmText: { fontSize: 13, color: "#666", lineHeight: 1.5, margin: "0 0 4px" },
  missingList: { textAlign: "left", fontSize: 13, color: "#333", margin: "0 0 4px", paddingLeft: 20 },
  confirmDelBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#DC2626", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  akunBtn: { background: "#DBEAFE", color: "#2563EB", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap" },
  badgeSudah: { background: "#DCFCE7", color: "#16A34A", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, whiteSpace: "nowrap" },
  badgeSudahBtn: { background: "#DCFCE7", color: "#16A34A", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap" },
  resetBtn: { padding: "8px 16px", borderRadius: 7, border: "none", background: "#2563EB", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  successIcon: { width: 44, height: 44, borderRadius: "50%", background: "#DCFCE7", color: "#16A34A", fontSize: 20, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" },
  credentialBox: { background: "#F9FAFB", border: "1px solid #eee", borderRadius: 8, padding: "10px 14px", margin: "12px 0" },
  credentialRow: { display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 13 },
};