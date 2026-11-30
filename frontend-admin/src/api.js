import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://sco-production-f76e5b81.up.railway.app/api",
  timeout: 10000,
});

export default api;
0
0
