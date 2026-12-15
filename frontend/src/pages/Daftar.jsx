import { useState } from "react";
import api from "../api";

const API_URL = `${api.defaults.baseURL}/pendaftaran`;

const emptyForm = {
  nama: "",
  tempat_lahir: "",
  tanggal_lahir: "",
  agama: "",
  alamat: "",
  hp: "",
  username: "",
  password: "",
};

export default function Daftar() {
  const [form, setForm] = useState(emptyForm);
  const [foto, setFoto] = useState(null);
  const [sukses, setSukses] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama.trim()) {
      setError("Nama wajib diisi.");
      return;
    }
    if (!form.username.trim() || !form.password.trim()) {
      setError("Username dan password wajib diisi untuk membuat akun login.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...form,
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

      const dataPendaftar = await res.json();

      // Kalau ada foto dipilih, upload setelah data pendaftaran berhasil dibuat
      if (foto) {
        const fotoForm = new FormData();
        fotoForm.append("file", foto);
        await fetch(`${API_URL}/${dataPendaftar.id}/foto`, {
          method: "POST",
          body: fotoForm,
        });
      }

      setSukses(true);
      setForm(emptyForm);
      setFoto(null);
    } catch (err) {
      console.error("Gagal mengirim pendaftaran:", err);
      setError(err.message || "Gagal mengirim formulir. Coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  if (sukses) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <div style={styles.successIcon}>✓</div>
          <h2 style={styles.title}>Pendaftaran terkirim</h2>
          <p style={styles.sub}>
            Terima kasih telah mendaftar. Admin dojo akan menghubungi kamu untuk konfirmasi lebih lanjut.
            Kamu bisa login menggunakan username & password yang tadi dibuat untuk memantau status pendaftaran.
          </p>
          <button style={styles.btn} onClick={() => setSukses(false)}>
            Daftar Anggota Lain
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2 style={styles.title}>Formulir Pendaftaran Anggota</h2>
        <p style={styles.sub}>Dojo KONI NTT — Shorinji Kempo</p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>Nama Lengkap</label>
          <input
            style={styles.input}
            value={form.nama}
            onChange={(e) => setForm({ ...form, nama: e.target.value })}
            placeholder="Masukkan nama lengkap"
          />

          <label style={styles.label}>Tempat Lahir</label>
          <input
            style={styles.input}
            value={form.tempat_lahir}
            onChange={(e) => setForm({ ...form, tempat_lahir: e.target.value })}
            placeholder="Kota tempat lahir"
          />

          <label style={styles.label}>Tanggal Lahir</label>
          <input
            type="date"
            style={styles.input}
            value={form.tanggal_lahir}
            onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })}
          />

          <label style={styles.label}>Agama</label>
          <select
            style={styles.input}
            value={form.agama}
            onChange={(e) => setForm({ ...form, agama: e.target.value })}
          >
            <option value="">Pilih agama</option>
            <option value="Islam">Islam</option>
            <option value="Kristen Protestan">Kristen Protestan</option>
            <option value="Katolik">Katolik</option>
            <option value="Hindu">Hindu</option>
            <option value="Buddha">Buddha</option>
            <option value="Konghucu">Konghucu</option>
            <option value="Lainnya">Lainnya</option>
          </select>

          <label style={styles.label}>Alamat</label>
          <input
            style={styles.input}
            value={form.alamat}
            onChange={(e) => setForm({ ...form, alamat: e.target.value })}
            placeholder="Alamat tempat tinggal"
          />

          <label style={styles.label}>No. HP / WhatsApp</label>
          <input
            style={styles.input}
            value={form.hp}
            onChange={(e) => setForm({ ...form, hp: e.target.value })}
            placeholder="08xx-xxxx-xxxx"
          />

          <label style={styles.label}>Foto</label>
          <input
            type="file"
            accept="image/*"
            style={styles.input}
            onChange={(e) => setFoto(e.target.files[0] || null)}
          />

          <label style={styles.label}>Username (untuk login)</label>
          <input
            style={styles.input}
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            placeholder="Buat username"
            autoComplete="username"
          />

          <label style={styles.label}>Password</label>
          <input
            type="password"
            style={styles.input}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Buat password"
            autoComplete="new-password"
          />

          {error && <div style={styles.error}>{error}</div>}

          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? "Mengirim..." : "Daftar Sekarang"}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#1a1a1a", fontFamily: "'Inter','Segoe UI',sans-serif", padding: 20 },
  card: { background: "#fff", borderRadius: 16, padding: "2.5rem", maxWidth: 420, width: "100%", boxShadow: "0 8px 32px rgba(0,0,0,0.2)" },
  title: { fontSize: 22, fontWeight: 700, color: "#1a1a1a", margin: 0, textAlign: "center" },
  sub: { fontSize: 13, color: "#888", textAlign: "center", marginTop: 6, marginBottom: 24 },
  form: { display: "flex", flexDirection: "column", gap: 4 },
  label: { fontSize: 13, fontWeight: 500, color: "#555", marginTop: 12, marginBottom: 6 },
  input: { padding: "10px 12px", border: "1px solid #ddd", borderRadius: 8, fontSize: 14, outline: "none" },
  error: { color: "#c0392b", fontSize: 13, marginTop: 10 },
  btn: { marginTop: 22, padding: "12px", background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 14, cursor: "pointer" },
  successIcon: { width: 56, height: 56, borderRadius: "50%", background: "#DCFCE7", color: "#16A34A", fontSize: 28, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" },
};