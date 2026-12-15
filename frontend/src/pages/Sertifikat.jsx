import React, { useState, useMemo, useEffect } from "react";
import {
  ShieldCheck,
  Home,
  Users,
  Calendar,
  Trophy,
  Wallet,
  Award,
  BarChart3,
  Plus,
  User,
  Pencil,
  Trash2,
  BadgeCheck,
  X,
  UploadCloud,
  FileText,
  Eye,
} from "lucide-react";

const LEVELS = ["Semua", "Kyu 5", "Kyu 4", "Kyu 3", "Kyu 2", "Kyu 1", "Dan"];
const FORM_LEVELS = ["Kyu 5", "Kyu 4", "Kyu 3", "Kyu 2", "Kyu 1", "Dan"];

const INITIAL_CERTS = [
  { id: "SK-2025-0011", name: "Kadek Bimo Santoso", level: "Kyu 5", date: "2025-01-20", status: "Aktif", file: null, fileName: null },
  { id: "SK-2024-0340", name: "Gede Surya Pradana", level: "Kyu 4", date: "2024-07-01", status: "Aktif", file: null, fileName: null },
  { id: "SK-2023-0231", name: "Ni Made Ratih", level: "Kyu 1", date: "2024-09-08", status: "Aktif", file: null, fileName: null },
  { id: "SK-2022-0175", name: "Komang Yudi Prasetya", level: "Kyu 2", date: "2022-04-30", status: "Pending", file: null, fileName: null },
  { id: "SK-2021-0087", name: "Aditya Nugraha", level: "Dan", date: "2021-06-19", status: "Aktif", file: null, fileName: null },
  { id: "SK-2018-0052", name: "I Wayan Ardika", level: "Dan", date: "2018-08-25", status: "Aktif", file: null, fileName: null },
];

const STAT_STYLES = {
  yellow: { bg: "#fdf3c4", text: "#8a6d1f" },
  green: { bg: "#d3f3de", text: "#1f8a4d" },
  pink: { bg: "#fbdcdc", text: "#c23c3c" },
};

const NAV_MAIN = [
  { label: "Dashboard", icon: Home },
  { label: "Anggota", icon: Users },
  { label: "Jadwal", icon: Calendar },
  { label: "Turnamen", icon: Trophy },
  { label: "Keuangan", icon: Wallet },
];
const NAV_OTHER = [
  { label: "Sertifikat", icon: Award, active: true },
  { label: "Laporan", icon: BarChart3 },
];

const MAX_FILE_MB = 5;
const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];

function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function StatCard({ value, label, tone }) {
  const s = STAT_STYLES[tone];
  return (
    <div style={{ background: s.bg, borderRadius: 12, padding: "22px 18px", textAlign: "center" }}>
      <div style={{ fontSize: 30, fontWeight: 800, color: s.text }}>{value}</div>
      <div style={{ fontSize: 13, color: "#6b6f76", marginTop: 4 }}>{label}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  const ok = status === "Aktif";
  return (
    <span
      style={{
        display: "inline-block",
        padding: "3px 12px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        background: ok ? "#d3f3de" : "#fdf3c4",
        color: ok ? "#1f8a4d" : "#8a6d1f",
      }}
    >
      {status}
    </span>
  );
}

function ActionBtn({ children, tone, onClick, title }) {
  const tones = {
    edit: { bg: "#fdf3c4", color: "#8a6d1f" },
    hapus: { bg: "#fbdcdc", color: "#c23c3c" },
    lihat: { bg: "#e5ecfb", color: "#2b539c" },
  };
  const t = tones[tone];
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        border: "none",
        borderRadius: 7,
        padding: "6px 12px",
        fontSize: 12.5,
        fontWeight: 600,
        cursor: "pointer",
        background: t.bg,
        color: t.color,
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
      }}
    >
      {children}
    </button>
  );
}

/* ---------- Upload / Edit modal ---------- */
function CertFormModal({ initial, onClose, onSave }) {
  const isEdit = !!initial;
  const [name, setName] = useState(initial?.name || "");
  const [level, setLevel] = useState(initial?.level || FORM_LEVELS[0]);
  const [date, setDate] = useState(initial?.date || "");
  const [certId, setCertId] = useState(initial?.id || "");
  const [status, setStatus] = useState(initial?.status || "Pending");
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState(initial?.fileName || null);
  const [previewUrl, setPreviewUrl] = useState(initial?.file || null);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      // only revoke urls we created in this modal session
      if (file && previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  function handleFileChange(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!ACCEPTED_TYPES.includes(f.type)) {
      setError("Format file harus PDF, JPG, atau PNG.");
      return;
    }
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`Ukuran file maksimal ${MAX_FILE_MB} MB.`);
      return;
    }
    setError("");
    setFile(f);
    setFileName(f.name);
    setPreviewUrl(URL.createObjectURL(f));
  }

  function handleDrop(e) {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    handleFileChange({ target: { files: [f] } });
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !date || !certId.trim()) {
      setError("Nama, tanggal, dan nomor sertifikat wajib diisi.");
      return;
    }
    if (!isEdit && !file) {
      setError("Silakan unggah file sertifikat (PDF atau gambar).");
      return;
    }
    onSave({
      id: certId.trim(),
      name: name.trim(),
      level,
      date,
      status,
      file: previewUrl,
      fileName,
    });
  }

  const isPdf = fileName?.toLowerCase().endsWith(".pdf");

  return (
    <div
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,15,20,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
        padding: 16,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          background: "#fff",
          borderRadius: 14,
          width: "100%",
          maxWidth: 480,
          maxHeight: "90vh",
          overflowY: "auto",
          fontFamily: "'Poppins', 'Inter', sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 22px", borderBottom: "1px solid #eef0f3" }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#1c1c1e" }}>
            {isEdit ? "Edit Sertifikat" : "Terbitkan Sertifikat"}
          </div>
          <button type="button" onClick={onClose} style={{ border: "none", background: "transparent", cursor: "pointer", color: "#8b8d98" }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={labelStyle}>Nama Anggota</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Ni Made Ratih" style={inputStyle} />
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Tingkat</label>
              <select value={level} onChange={(e) => setLevel(e.target.value)} style={inputStyle}>
                {FORM_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Tanggal</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>No. Sertifikat</label>
              <input value={certId} onChange={(e) => setCertId(e.target.value)} placeholder="SK-2026-0001" style={inputStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
                <option value="Aktif">Aktif</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>

          <div>
            <label style={labelStyle}>File Sertifikat (PDF / JPG / PNG)</label>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                border: "1.5px dashed #d7d9e0",
                borderRadius: 10,
                padding: "20px 14px",
                cursor: "pointer",
                background: "#fafafc",
                textAlign: "center",
              }}
            >
              <input type="file" accept={ACCEPTED_TYPES.join(",")} onChange={handleFileChange} style={{ display: "none" }} />
              <UploadCloud size={22} color="#8b8d98" />
              <div style={{ fontSize: 12.5, color: "#5c5e6a" }}>
                {fileName ? "Klik atau seret file baru untuk mengganti" : "Klik atau seret file ke sini"}
              </div>
              <div style={{ fontSize: 11, color: "#a5a7b0" }}>Maks. {MAX_FILE_MB}MB — PDF, JPG, atau PNG</div>
            </label>

            {fileName && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, padding: "8px 10px", background: "#f4f5f8", borderRadius: 8 }}>
                {isPdf ? (
                  <FileText size={20} color="#c23c3c" style={{ flexShrink: 0 }} />
                ) : (
                  <img src={previewUrl} alt="preview" style={{ width: 34, height: 34, objectFit: "cover", borderRadius: 6, flexShrink: 0 }} />
                )}
                <div style={{ fontSize: 12.5, color: "#3a3a3c", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                  {fileName}
                </div>
                {previewUrl && (
                  <a href={previewUrl} target="_blank" rel="noreferrer" style={{ fontSize: 11.5, color: "#2b539c", fontWeight: 600, flexShrink: 0 }}>
                    Lihat
                  </a>
                )}
              </div>
            )}
          </div>

          {error && <div style={{ color: "#c23c3c", fontSize: 12.5 }}>{error}</div>}
        </div>

        <div style={{ display: "flex", gap: 10, padding: "16px 22px", borderTop: "1px solid #eef0f3" }}>
          <button
            type="button"
            onClick={onClose}
            style={{ flex: 1, padding: "11px 0", borderRadius: 9, border: "1px solid #e2e3e8", background: "#fff", color: "#5c5e6a", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}
          >
            Batal
          </button>
          <button
            type="submit"
            style={{ flex: 1, padding: "11px 0", borderRadius: 9, border: "none", background: "#f5a623", color: "#1a1a1a", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
          >
            {isEdit ? "Simpan Perubahan" : "Terbitkan"}
          </button>
        </div>
      </form>
    </div>
  );
}

const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "#5c5e6a", marginBottom: 6 };
const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #e2e3e8",
  fontSize: 13.5,
  color: "#1c1c1e",
  outline: "none",
  boxSizing: "border-box",
  fontFamily: "inherit",
};

/* ---------- Main page ---------- */
export default function SertifikatPage() {
  const [certs, setCerts] = useState(INITIAL_CERTS);
  const [filter, setFilter] = useState("Semua");
  const [modalState, setModalState] = useState(null); // null | "new" | cert object being edited

  const filtered = useMemo(
    () => (filter === "Semua" ? certs : certs.filter((c) => c.level === filter)),
    [filter, certs]
  );

  const total = certs.length;
  const kyuCount = certs.filter((c) => c.level.startsWith("Kyu")).length;
  const danCount = certs.filter((c) => c.level === "Dan").length;
  const pendingCount = certs.filter((c) => c.status === "Pending").length;

  const featured = filtered.slice(0, 3);

  function handleSave(data) {
    setCerts((prev) => {
      const exists = prev.some((c) => c.id === data.id && (!modalState || modalState === "new" || data.id === modalState.id));
      const isEditingSame = modalState && modalState !== "new";
      if (isEditingSame) {
        return prev.map((c) => (c.id === modalState.id ? data : c));
      }
      return [data, ...prev];
    });
    setModalState(null);
  }

  function handleDelete(id) {
    setCerts((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div style={{ display: "flex", minHeight: "100%", background: "#f4f5f8", fontFamily: "'Poppins', 'Inter', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');`}</style>


      {/* Main content */}
      <main style={{ flex: 1, padding: "32px 40px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 26 }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, color: "#1c1c1e", margin: 0 }}>Sertifikat</h1>
            <div style={{ color: "#8b8d98", fontSize: 13.5, marginTop: 4 }}>Kamis, 6 Agustus 2026</div>
          </div>
          <button
            onClick={() => setModalState("new")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "#f5a623",
              color: "#1a1a1a",
              border: "none",
              borderRadius: 9,
              padding: "11px 18px",
              fontSize: 13.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Plus size={16} /> Terbitkan Sertifikat
          </button>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 18, marginBottom: 26 }}>
          <StatCard value={total} label="Total Sertifikat" tone="yellow" />
          <StatCard value={kyuCount} label="Tingkat Kyu" tone="green" />
          <StatCard value={danCount} label="Tingkat Dan" tone="yellow" />
          <StatCard value={pendingCount} label="Menunggu Verifikasi" tone="pink" />
        </div>

        {/* Level tabs */}
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${LEVELS.length}, 1fr)`, gap: 10, marginBottom: 18 }}>
          {LEVELS.map((lvl) => {
            const isActive = filter === lvl;
            return (
              <button
                key={lvl}
                onClick={() => setFilter(lvl)}
                style={{
                  border: "none",
                  borderRadius: 9,
                  padding: "11px 8px",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  background: isActive ? "#1a1a1a" : "#eceef2",
                  color: isActive ? "#f5a623" : "#8b8d98",
                }}
              >
                {lvl}
              </button>
            );
          })}
        </div>

        {/* Featured cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 18, marginBottom: 30 }}>
          {featured.length > 0 ? (
            featured.map((c) => (
              <div key={c.id} style={{ background: "#fff", borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#1c1c1e", fontSize: 13.5, fontWeight: 600 }}>
                  <BadgeCheck size={16} color="#f5a623" /> {c.level}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#3a3a3c", fontSize: 14, marginTop: 10 }}>
                  <User size={14} /> {c.name}
                </div>
                <div style={{ color: "#8b8d98", fontSize: 12.5, marginTop: 4 }}>{formatDate(c.date)} · {c.id}</div>
                {c.fileName && (
                  <div style={{ display: "flex", alignItems: "center", gap: 5, color: "#2b539c", fontSize: 12, marginTop: 6 }}>
                    <FileText size={12} /> {c.fileName}
                  </div>
                )}
                <div style={{ marginTop: 12, marginBottom: 12 }}>
                  <StatusBadge status={c.status} />
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {c.file && (
                    <ActionBtn tone="lihat" onClick={() => window.open(c.file, "_blank")}>
                      <Eye size={12} /> Lihat
                    </ActionBtn>
                  )}
                  <ActionBtn tone="edit" onClick={() => setModalState(c)}>Edit</ActionBtn>
                  <ActionBtn tone="hapus" onClick={() => handleDelete(c.id)}>Hapus</ActionBtn>
                </div>
              </div>
            ))
          ) : (
            <div style={{ gridColumn: "1 / -1", color: "#8b8d98", fontSize: 13.5, textAlign: "center", padding: "30px 0" }}>
              Tidak ada sertifikat untuk tingkat ini.
            </div>
          )}
        </div>

        {/* Table */}
        <div style={{ background: "#fff", borderRadius: 12, padding: "22px 24px", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
          <div style={{ fontSize: 15.5, fontWeight: 700, color: "#1c1c1e", marginBottom: 16 }}>Daftar Semua Sertifikat</div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ color: "#8b8d98", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                <th style={thStyle}>No</th>
                <th style={thStyle}>Nama</th>
                <th style={thStyle}>Tingkat</th>
                <th style={thStyle}>Tanggal</th>
                <th style={thStyle}>No. Sertifikat</th>
                <th style={thStyle}>File</th>
                <th style={thStyle}>Status</th>
                <th style={thStyle}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {certs.map((c, i) => (
                <tr key={c.id} style={{ borderTop: "1px solid #eef0f3", fontSize: 13.5, color: "#3a3a3c" }}>
                  <td style={tdStyle}>{i + 1}</td>
                  <td style={tdStyle}>{c.name}</td>
                  <td style={tdStyle}>{c.level}</td>
                  <td style={tdStyle}>{formatDate(c.date)}</td>
                  <td style={{ ...tdStyle, fontVariantNumeric: "tabular-nums" }}>{c.id}</td>
                  <td style={tdStyle}>
                    {c.file ? (
                      <a href={c.file} target="_blank" rel="noreferrer" style={{ color: "#2b539c", fontWeight: 600, fontSize: 12.5 }}>
                        Lihat file
                      </a>
                    ) : (
                      <span style={{ color: "#c2c4cf", fontSize: 12.5 }}>Belum ada</span>
                    )}
                  </td>
                  <td style={tdStyle}>
                    <StatusBadge status={c.status} />
                  </td>
                  <td style={tdStyle}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <ActionBtn tone="edit" onClick={() => setModalState(c)}><Pencil size={12} /></ActionBtn>
                      <ActionBtn tone="hapus" onClick={() => handleDelete(c.id)}><Trash2 size={12} /></ActionBtn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {modalState && (
        <CertFormModal
          initial={modalState === "new" ? null : modalState}
          onClose={() => setModalState(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

const thStyle = { textAlign: "left", padding: "8px 10px", fontWeight: 600 };
const tdStyle = { padding: "12px 10px" };