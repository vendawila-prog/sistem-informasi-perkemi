import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Bungkus route yang butuh login.
 * Pakai prop `roles` untuk membatasi role tertentu, contoh:
 *   <ProtectedRoute roles={["admin"]}><Anggota /></ProtectedRoute>
 *   <ProtectedRoute roles={["admin", "kenshi"]}><Jadwal /></ProtectedRoute>
 * Kalau `roles` tidak diisi, cukup butuh login (role apa saja).
 */
export default function ProtectedRoute({ roles, children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    // Sudah login tapi role-nya tidak sesuai -> lempar ke halaman yang memang untuk role-nya
    if (user.role === "calon") return <Navigate to="/menunggu" replace />;
    if (user.role === "kenshi") return <Navigate to="/dashboard-kenshi" replace />;
    if (user.role === "admin") return <Navigate to="/dashboard" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}
