import { useState } from "react";
import { REKENING_DOJO, TEMPAT_TUNAI } from "../config/rekening";

const formatRupiah = (angka) => "Rp " + Number(angka).toLocaleString("id-ID");

// Dipakai di semua halaman pembayaran (iuran, pendaftaran, turnamen, dll.)
// metode: "Transfer" -> tampil data rekening | "Tunai" -> tampil lokasi bayar tunai
export default function RekeningInfo({ metode = "Transfer", nominal }) {
  const [tersalin, setTersalin] = useState(false);

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(REKENING_DOJO.noRekening);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 2000);
    } catch {
      alert("Gagal menyalin. Silakan salin nomor rekening secara manual.");
    }
  };

  if (metode === "Tunai") {
    return (
      <div style={styles.box}>
        <div style={styles.label}>Serahkan uang tunai ke admin di</div>
        <div style={styles.bank}>{TEMPAT_TUNAI}</div>
        {nominal != null && <div style={styles.nominal}>Nominal: {formatRupiah(nominal)}</div>}
      </div>
    );
  }

  return (
    <div style={styles.box}>
      <div style={styles.label}>Transfer ke rekening berikut</div>
      <div style={styles.bank}>{REKENING_DOJO.bank}</div>
      <div style={styles.noRow}>
        <span style={styles.no}>{REKENING_DOJO.noRekening}</span>
        <button type="button" style={styles.copyBtn} onClick={salin}>
          {tersalin ? "✓ Tersalin" : "Salin"}
        </button>
      </div>
      <div style={styles.an}>a.n. {REKENING_DOJO.atasNama}</div>
      {nominal != null && <div style={styles.nominal}>Nominal: {formatRupiah(nominal)}</div>}
    </div>
  );
}

const styles = {
  box: { background: "#FFF6E8", border: "1px solid #F5D9A8", borderRadius: 10, padding: "12px 14px", marginBottom: 14, textAlign: "left" },
  label: { fontSize: 11.5, color: "#B7791F", fontWeight: 600, marginBottom: 6 },
  bank: { fontSize: 13, fontWeight: 700, color: "#1a1a1a" },
  noRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 4 },
  no: { fontSize: 18, fontWeight: 700, letterSpacing: 1, color: "#1a1a1a" },
  copyBtn: { background: "#1a1a1a", color: "#F5A623", border: "none", borderRadius: 6, padding: "5px 12px", fontSize: 11.5, fontWeight: 600, cursor: "pointer" },
  an: { fontSize: 12.5, color: "#555", marginTop: 4 },
  nominal: { fontSize: 12, color: "#888", marginTop: 6, paddingTop: 6, borderTop: "0.5px dashed #E8CFA0" },
};