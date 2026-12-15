// ganti-logo.cjs — mengganti ikon perisai oranye dengan logo PERKEMI di semua halaman.
// Cara pakai (dari folder "frontend"):   node ganti-logo.cjs
// Prasyarat: logo-perkemi.webp dan favicon.png sudah ada di frontend/public/.

const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const PUBLIC = path.join(ROOT, "public");
const BACKUP = path.join(ROOT, "_backup_logo");

if (!fs.existsSync(SRC)) {
  console.error('Folder "src" tidak ditemukan. Jalankan script ini dari dalam folder frontend.');
  process.exit(1);
}

// 1) Pastikan logo-perkemi.webp ada di public/
if (!fs.existsSync(path.join(PUBLIC, "logo-perkemi.webp"))) {
  console.error("public/logo-perkemi.webp tidak ditemukan. Letakkan file itu di folder public lalu jalankan ulang.");
  process.exit(1);
}

// 2) Cadangan + tulis ulang file
function backup(file) {
  const rel = path.relative(ROOT, file);
  const dest = path.join(BACKUP, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest)) fs.copyFileSync(file, dest);
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (name === "node_modules") continue;
      walk(full, out);
    } else if (/\.(jsx|js|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

const IMG = '<img src="/logo-perkemi.webp" alt="Logo PERKEMI" style={styles.sbLogoImg} />';
const STYLE = 'sbLogoImg: { width: 40, height: 40, objectFit: "contain", flexShrink: 0 },';
const SHIELD_PATH = "M12 2L3 7v5c0 5.25";

const changed = [];
const needManual = [];

for (const file of walk(SRC)) {
  let text = fs.readFileSync(file, "utf8");
  const rel = path.relative(ROOT, file);
  let next = text;

  // a) ganti blok <div style={styles.sbLogoIcon}> ... </svg> </div>
  const blockRe = /<div style=\{styles\.sbLogoIcon\}>[\s\S]*?<\/svg>\s*<\/div>/g;
  const hadBlock = blockRe.test(next);
  blockRe.lastIndex = 0;
  if (hadBlock) {
    next = next.replace(blockRe, IMG);

    // b) tambahkan style sbLogoImg tepat setelah sbLogoIcon (jika belum ada)
    if (!/sbLogoImg\s*:/.test(next)) {
      const styleRe = /(sbLogoIcon\s*:\s*\{[^}]*\}\s*,?)/;
      if (styleRe.test(next)) {
        next = next.replace(styleRe, (m) => (m.trim().endsWith(",") ? m : m + ",") + "\n  " + STYLE);
      } else {
        needManual.push(rel + "  → tambahkan manual di objek styles:  " + STYLE);
      }
    }
  }

  if (next !== text) {
    backup(file);
    fs.writeFileSync(file, next, "utf8");
    changed.push(rel);
  } else if (text.includes(SHIELD_PATH)) {
    needManual.push(rel + "  → ada ikon perisai tapi bentuk kodenya berbeda, ganti manual");
  }
}

// 3) Favicon di index.html
const indexFile = path.join(ROOT, "index.html");
if (fs.existsSync(indexFile)) {
  let html = fs.readFileSync(indexFile, "utf8");
  if (!html.includes("/favicon.png")) {
    const linkRe = /<link[^>]*rel=["']icon["'][^>]*>/i;
    const newLinks = '<link rel="icon" type="image/png" href="/favicon.png" />\n    <link rel="shortcut icon" href="/favicon.ico" />';
    if (linkRe.test(html)) {
      backup(indexFile);
      fs.writeFileSync(indexFile, html.replace(linkRe, newLinks), "utf8");
      changed.push("index.html (favicon)");
    } else {
      needManual.push("index.html  → tag <link rel=\"icon\"> tidak ditemukan, tambahkan manual");
    }
  }
}

console.log("\nFile yang diubah (" + changed.length + "):");
changed.forEach((f) => console.log("  ✔ " + f));
if (needManual.length) {
  console.log("\nPerlu dicek manual:");
  needManual.forEach((f) => console.log("  ⚠ " + f));
}
console.log("\nCadangan file asli ada di folder _backup_logo (hapus kalau sudah yakin).");
