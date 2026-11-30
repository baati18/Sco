import axios from "axios";
const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const api = axios.create({ baseURL, timeout: 10000 });

// Writes need the admin token. It is asked once and kept in this browser only.
api.interceptors.request.use((config) => {
  const t = localStorage.getItem("adminToken");
  if (t) config.headers["x-admin-token"] = t;
  return config;
});
api.interceptors.response.use(undefined, async (err) => {
  const cfg = err.config;
  if (err.response?.status === 401 && cfg && !cfg._retried) {
    const t = window.prompt("Admin token:");
    if (t) {
      localStorage.setItem("adminToken", t);
      cfg._retried = true;
      return api(cfg);
    }
  }
  return Promise.reject(err);
});
export default api;
