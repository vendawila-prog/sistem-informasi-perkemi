import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

// Halaman publik — BARU
import Beranda from "./pages/Beranda";
import JadwalPublik from "./pages/JadwalPublik";
import BeritaPublik from "./pages/BeritaPublik";
import TurnamenPublik from "./pages/TurnamenPublik";
import StrukturOrganisasi from "./pages/StrukturOrganisasi";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Jadwal from "./pages/Jadwal";
import Anggota from "./pages/Anggota";
import Turnamen from "./pages/Turnamen";
import Keuangan from "./pages/Keuangan";
import Sertifikat from "./pages/Sertifikat";
import Daftar from "./pages/Daftar";
import Pendaftaran from "./pages/Pendaftaran";
import Menunggu from "./pages/Menunggu";
import DashboardKenshi from "./pages/DashboardKenshi";
import UjianKenaikanTingkat from "./pages/UjianKenaikanTingkat";
import Berita from "./pages/Berita";
import ProfilAtlet from "./pages/ProfilAtlet";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Publik — tidak butuh login (Pengunjung/calon anggota) */}
          <Route path="/" element={<Beranda />} />
          <Route path="/jadwal-publik" element={<JadwalPublik />} />
          <Route path="/turnamen-publik" element={<TurnamenPublik />} />
          <Route path="/berita-publik" element={<BeritaPublik />} />
          <Route path="/login" element={<Login />} />
          <Route path="/daftar" element={<Daftar />} />
          <Route path="/struktur" element={<StrukturOrganisasi />} />
          {/* Khusus admin */}
          <Route path="/dashboard" element={
            <ProtectedRoute roles={["admin"]}><Dashboard /></ProtectedRoute>
          } />
          <Route path="/anggota" element={
            <ProtectedRoute roles={["admin"]}><Anggota /></ProtectedRoute>
          } />
          <Route path="/jadwal" element={
            <ProtectedRoute roles={["admin"]}><Jadwal /></ProtectedRoute>
          } />
          <Route path="/turnamen" element={
            <ProtectedRoute roles={["admin"]}><Turnamen /></ProtectedRoute>
          } />
          <Route path="/keuangan" element={
            <ProtectedRoute roles={["admin"]}><Keuangan /></ProtectedRoute>
          } />
          <Route path="/Sertifikat" element={
            <ProtectedRoute roles={["admin"]}><Sertifikat /></ProtectedRoute>
          } />
          <Route path="/pendaftaran" element={
            <ProtectedRoute roles={["admin"]}><Pendaftaran /></ProtectedRoute>
          } />

          {/* Khusus kenshi (anggota resmi) */}
          <Route path="/dashboard-kenshi" element={
            <ProtectedRoute roles={["kenshi"]}><DashboardKenshi /></ProtectedRoute>
          } />

          {/* Khusus calon anggota — menunggu di-approve admin */}
          <Route path="/menunggu" element={
            <ProtectedRoute roles={["calon"]}><Menunggu /></ProtectedRoute>
          } />

          {/* Ujian kenaikan tingkat */}
          <Route path="/ujian-kenaikan-tingkat" element={
            <ProtectedRoute roles={["admin"]}><UjianKenaikanTingkat /></ProtectedRoute>
          } />
          <Route path="/berita" element={
            <ProtectedRoute roles={["admin"]}><Berita /></ProtectedRoute>
          } />

          {/* Profil Atlet & Portofolio Prestasi */}
          <Route path="/profil-atlet" element={
            <ProtectedRoute roles={["admin"]}><ProfilAtlet /></ProtectedRoute>
          } />
          <Route path="/profil-atlet/:id" element={
            <ProtectedRoute roles={["admin"]}><ProfilAtlet /></ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;