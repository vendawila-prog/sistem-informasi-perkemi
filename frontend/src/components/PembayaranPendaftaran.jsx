import { useEffect, useRef, useState } from "react";
import api from "../api";
import RekeningInfo from "../components/RekeningInfo";
import { TEMPAT_TUNAI } from "../config/rekening";

const formatRupiah = (angka) => "Rp " + Number(angka).toLocaleString("id-ID");

const buktiUrl = (bukti) => (bukti ? `${api.defaults.baseURL}${bukti}` : null);

export default function PembayaranPendaftaran() {
  const [data, setData] = useState(null);
  const [gagalMuat, setGagalMuat] = useState(false);
  const [metode, setMetode] = useState("Transfer");
  const [file, setFile] = useState(null);
  const [ubah, setUbah] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // pengaman klik ganda: langsung aktif saat klik pertama, sebelum React sempat render ulang
  const sedangKirim = useRef(false);

  const muat = async () => {
    try {
      const res = await api.get("/pendaftaran/saya");
      setData(res.data);
      setGagalMuat(false);
    } catch (err) {
      console.error("Gagal mengambil data pembayaran:", err);
      setGagalMuat(true);
    }
  };

  useEffect(() => {
    muat();
  }, []);

  const kirimTransfer = async () => {
    if (sedangKirim.current) return;
    if (!file) {
      setError("Pilih foto bukti transfer terlebih dahulu.");
      return;
    }
    sedangKirim.current = true;
    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      await api.post("/pendaftaran/saya/bayar-transfer", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setFile(null);
      setUbah(false);
      await muat();
    } catch (err) {
      setError(err.response?.data?.detail || "Gagal mengirim bukti transfer.");
    } finally {
      setLoading(false);
      sedangKirim.current = false;
    }
  };

  const pilihTunai = async () => {
    if (sedangKirim.current) return;
    sedangKirim.current = true;
    setLoading(true);
    setError("");
    try {
      await api.post("/pendaftaran/saya/bayar-tunai");
      setUbah(false);
      await muat();
    } catch (err) {
      setError(err.response?.data?.detail || "Gagal menyimpan pilihan pembayaran.");
    } finally {
      setLoading(false);
      sedangKirim.current = false;
    }
  };

  if (gagalMuat) {
    return (
      <div style={styles.box}>
        <div style={styles.title}>Uang Pendaftaran</div>
        <p style={styles.text}>Informasi pembayaran belum bisa dimuat. Coba muat ulang halaman.</p>
      </div>
    );
  }

  if (!data) return null;

  const status = data.status_bayar || "Belum Bayar";
  const menunggu = status === "Menunggu Verifikasi";
  const tampilPilihan = status === "Belum Bayar" || status === "Ditolak" || ubah;

  return (
    <div style={styles.box}>
      <div style={styles.title}>Uang Pendaftaran</div>
      <div style={styles.amount}>{formatRupiah(data.biaya)}</div>

      {status === "Lunas" && (
        <div style={styles.okBox}>
          ✓ Pembayaran sudah lunas. Tinggal menunggu konfirmasi keanggotaan dari admin.
        </div>
      )}

      {status === "Ditolak" && (
        <div style={styles.errBox}>
          Pembayaran sebelumnya ditolak admin. Silakan ulangi pembayaran di bawah ini.
        </div>
      )}

      {menunggu && !ubah && (
        <div style={styles.waitBox}>
          {data.metode_bayar === "Tunai" ? (
            <>
              Kamu memilih <strong>bayar tunai</strong>. Bawa uang {formatRupiah(data.biaya)} ke:
              <div style={{ marginTop: 6, fontWeight: 600 }}>{TEMPAT_TUNAI}</div>
              <div style={{ marginTop: 6 }}>Admin akan menandai lunas setelah uang diterima.</div>
            </>
          ) : (
            <>
              Bukti transfer sudah terkirim dan sedang diperiksa admin.
              {data.bukti_bayar && (
                <a href={buktiUrl(data.bukti_bayar)} target="_blank" rel="noopener noreferrer">
                  <img src={buktiUrl(data.bukti_bayar)} alt="Bukti transfer" style={styles.buktiImg} />
                </a>
              )}
            </>
          )}
          <button type="button" style={styles.linkBtn} onClick={() => setUbah(true)}>
            Ubah metode pembayaran
          </button>
        </div>
      )}

      {tampilPilihan && status !== "Lunas" && (
        <>
          <div style={styles.tabRow}>
            <button
              type="button"
              style={metode === "Transfer" ? styles.tabActive : styles.tab}
              onClick={() => { setMetode("Transfer"); setError(""); }}
            >
              Transfer
            </button>
            <button
              type="button"
              style={metode === "Tunai" ? styles.tabActive : styles.tab}
              onClick={() => { setMetode("Tunai"); setError(""); }}
            >
              Tunai di dojo
            </button>
          </div>

          {metode === "Transfer" ? (
            <div style={styles.panel}>
              <RekeningInfo metode="Transfer" nominal={data.biaya} />
              <label style={styles.label}>Foto bukti transfer</label>
              <input
                type="file"
                accept="image/*"
                style={styles.input}
                onChange={(e) => setFile(e.target.files[0] || null)}
              />
              <button
                type="button"
                style={loading ? { ...styles.btn, opacity: 0.6, cursor: "not-allowed" } : styles.btn}
                onClick={kirimTransfer}
                disabled={loading}
              >
                {loading ? "Mengirim..." : "Kirim Bukti Transfer"}
              </button>
            </div>
          ) : (
            <div style={styles.panel}>
              <RekeningInfo metode="Tunai" nominal={data.biaya} />
              <button
                type="button"
                style={loading ? { ...styles.btn, opacity: 0.6, cursor: "not-allowed" } : styles.btn}
                onClick={pilihTunai}
                disabled={loading}
              >
                {loading ? "Menyimpan..." : "Saya akan bayar tunai"}
              </button>
            </div>
          )}

          {error && <div style={styles.errBox}>{error}</div>}

          {ubah && (
            <button type="button" style={styles.linkBtn} onClick={() => { setUbah(false); setError(""); }}>
              Batal
            </button>
          )}
        </>
      )}
    </div>
  );
}

const styles = {
  box: { marginTop: 22, padding: "18px 20px", background: "#fff", border: "1px solid #eee", borderRadius: 12, textAlign: "left" },
  title: { fontSize: 14, fontWeight: 700, color: "#1a1a1a" },
  amount: { fontSize: 24, fontWeight: 800, color: "#1a1a1a", margin: "4px 0 12px" },
  text: { fontSize: 13, color: "#666", lineHeight: 1.6 },
  okBox: { background: "#DCFCE7", color: "#16A34A", borderRadius: 8, padding: "10px 12px", fontSize: 13, fontWeight: 500 },
  waitBox: { background: "#FEF9C3", color: "#854D0E", borderRadius: 8, padding: "10px 12px", fontSize: 13, lineHeight: 1.6 },
  errBox: { background: "#FEE2E2", color: "#DC2626", borderRadius: 8, padding: "10px 12px", fontSize: 13, margin: "10px 0" },
  tabRow: { display: "flex", background: "#eee", borderRadius: 10, padding: 4, gap: 4, marginBottom: 12 },
  tab: { flex: 1, padding: "8px 10px", border: "none", background: "transparent", borderRadius: 7, fontSize: 13, fontWeight: 600, color: "#888", cursor: "pointer" },
  tabActive: { flex: 1, padding: "8px 10px", border: "none", background: "#1a1a1a", borderRadius: 7, fontSize: 13, fontWeight: 600, color: "#F5A623", cursor: "pointer" },
  panel: { display: "flex", flexDirection: "column", gap: 8 },
  label: { fontSize: 12, color: "#666", marginTop: 4 },
  input: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #ddd", fontSize: 13, boxSizing: "border-box" },
  btn: { marginTop: 6, padding: "11px", background: "#F5A623", color: "#1a1a1a", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 13.5, cursor: "pointer" },
  linkBtn: { display: "block", marginTop: 10, background: "none", border: "none", color: "#7C3AED", fontSize: 12, cursor: "pointer", padding: 0 },
  buktiImg: { width: "100%", maxHeight: 220, objectFit: "contain", marginTop: 8, borderRadius: 8, border: "1px solid #eee", background: "#fff" },
};