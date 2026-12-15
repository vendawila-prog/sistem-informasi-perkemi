import { useCallback, useEffect, useRef, useState } from "react";
import bg from "../assets/bg-dojo.jpg";
// Tambahkan foto lain di src/assets/, lalu import di sini:
import slide2 from "../assets/hero-2.png";
import slide3 from "../assets/hero-3.png";

// Slide 1 otomatis memakai data profil dari API (nama, deskripsi, alamat).
// Slide berikutnya edit di sini. Tambah/hapus objek sesuai jumlah foto.
const slideLain = [
  { img: slide2, badge: "KEJUARAAN TAIKAI", judul: "Atlet Berprestasi", teks: "Atlet Dojo KONI NTT terus mengukir prestasi di tingkat daerah hingga Internasional." },
  { img: slide3, badge: "Mengukir Prestasi", judul: "MAHASISWA UNDANA", teks: "Lebih dari Sekadar Medali: Kisah Perjuangan 5 Mahasiswa Undana di PON Bela Diri II 2025." },
];

const JEDA = 5000; // ms, jeda pindah slide otomatis

export default function HeroSlider({ profil }) {
  const slides = [
    {
      img: bg,
      badge: "Shorinji Kempo · Nusa Tenggara Timur",
      judul: profil?.nama || "Dojo KONI NTT",
      teks: profil?.deskripsi,
      alamat: profil?.alamat,
    },
    ...slideLain,
  ];
  const total = slides.length;

  const [i, setI] = useState(0);
  const [jeda, setJeda] = useState(false);
  const mulaiX = useRef(null);

  const ke = useCallback((n) => setI(((n % total) + total) % total), [total]);

  // Pindah otomatis (berhenti saat kursor di atas banner)
  useEffect(() => {
    if (jeda || total < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % total), JEDA);
    return () => clearInterval(t);
  }, [jeda, total]);

  // Geser (swipe HP / drag mouse)
  const turun = (e) => { mulaiX.current = (e.touches ? e.touches[0] : e).clientX; };
  const naik = (e) => {
    if (mulaiX.current === null) return;
    const x = (e.changedTouches ? e.changedTouches[0] : e).clientX;
    const dx = x - mulaiX.current;
    if (Math.abs(dx) > 50) ke(dx < 0 ? i + 1 : i - 1);
    mulaiX.current = null;
  };

  return (
    <section
      style={s.wrap}
      onMouseEnter={() => setJeda(true)}
      onMouseLeave={() => { setJeda(false); mulaiX.current = null; }}
      onTouchStart={turun}
      onTouchEnd={naik}
      onMouseDown={turun}
      onMouseUp={naik}
    >
      <div style={{ ...s.track, transform: `translateX(-${i * 100}%)` }}>
        {slides.map((sl, n) => (
          <div
            key={n}
            style={{
              ...s.slide,
              backgroundImage: `linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.45)), url(${sl.img})`,
            }}
          >
            <div style={s.badge}>{sl.badge}</div>
            <h1 style={s.title}>{sl.judul}</h1>
            {sl.teks && <p style={s.text}>{sl.teks}</p>}
            {sl.alamat && <p style={s.addr}>📍 {sl.alamat}</p>}
          </div>
        ))}
      </div>

      {total > 1 && (
        <>
          <button type="button" style={{ ...s.arrow, left: 14 }} onClick={() => ke(i - 1)} aria-label="Sebelumnya">‹</button>
          <button type="button" style={{ ...s.arrow, right: 14 }} onClick={() => ke(i + 1)} aria-label="Berikutnya">›</button>
          <div style={s.dots}>
            {slides.map((_, n) => (
              <button
                key={n}
                type="button"
                aria-label={`Slide ${n + 1}`}
                onClick={() => ke(n)}
                style={{ ...s.dot, ...(n === i ? s.dotAktif : null) }}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

const s = {
  wrap: { position: "relative", borderRadius: 16, overflow: "hidden", userSelect: "none" },
  track: { display: "flex", transition: "transform 0.6s ease", touchAction: "pan-y" },
  slide: {
    minWidth: "100%",
    boxSizing: "border-box",
    textAlign: "center",
    padding: "64px 56px 60px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
  },
  badge: { display: "inline-block", background: "#FEF3CD", color: "#CA8A04", fontSize: 12, fontWeight: 600, padding: "5px 14px", borderRadius: 20, marginBottom: 14 },
  title: { fontSize: 30, fontWeight: 800, color: "#fff", margin: "0 0 10px" },
  text: { fontSize: 14.5, color: "#e5e5e5", maxWidth: 620, margin: "0 auto", lineHeight: 1.7 },
  addr: { fontSize: 13, color: "#ccc", marginTop: 12 },

  arrow: { position: "absolute", top: "50%", transform: "translateY(-50%)", width: 40, height: 40, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.45)", color: "#fff", fontSize: 22, cursor: "pointer", lineHeight: 1 },
  dots: { position: "absolute", bottom: 14, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 8 },
  dot: { width: 10, height: 10, padding: 0, borderRadius: 999, border: "none", background: "rgba(255,255,255,0.5)", cursor: "pointer", transition: "all .3s" },
  dotAktif: { width: 26, background: "#F5A623" },
};