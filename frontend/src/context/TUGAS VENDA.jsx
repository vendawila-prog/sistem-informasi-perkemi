import { createContext, useContext, useState } from "react";
import api from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    const nama = localStorage.getItem("nama");
    const status_pendaftaran = localStorage.getItem("status_pendaftaran");
    if (token && role) {
      return { token, role, nama, status_pendaftaran };
    }
    return null;
  });

  // Dipanggil dari halaman Login. Mengembalikan { role, status_pendaftaran }
  // supaya Login.jsx tahu mau redirect ke mana.
  const login = async (username, password) => {
    const res = await api.post("/auth/login", { username, password });
    const { access_token, role, nama, status_pendaftaran } = res.data;

    localStorage.setItem("token", access_token);
    localStorage.setItem("role", role);
    if (nama) localStorage.setItem("nama", nama);
    if (status_pendaftaran) localStorage.setItem("status_pendaftaran", status_pendaftaran);

    setUser({ token: access_token, role, nama, status_pendaftaran });
    return { role, status_pendaftaran };
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("nama");
    localStorage.removeItem("status_pendaftaran");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  }
  return ctx;
}
