import axios from "axios";

// baseURL otomatis mengikuti alamat yang dipakai membuka halaman frontend.
// - Dibuka dari komputer sebagai http://localhost:5173      -> backend di http://localhost:8000
// - Dibuka dari HP sebagai      http://192.168.1.5:5173     -> backend di http://192.168.1.5:8000
// Jadi tidak perlu ganti-ganti kode setiap pindah jaringan.
const API_HOST = window.location.hostname;
const API_PORT = 8000; // ganti kalau port backend kamu bukan 8000

const api = axios.create({
  baseURL: `http://${window.location.hostname}:8000`,
});

// Setiap request otomatis dilampiri token dari localStorage (kalau ada)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Kalau server bilang token tidak valid/kedaluwarsa (401), otomatis lempar ke halaman login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("nama");
      localStorage.removeItem("status_pendaftaran");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;