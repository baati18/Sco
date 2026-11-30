import axios from "axios";

// Haddii aad ku shaqaynayso mobile / device kale:
//   localhost ku beddel IP-ga Termux, tusaale: http://192.168.1.5:5000/api
const api = axios.create({
  baseURL: "http://localhost:5000/api",
  timeout: 10000
});

export default api;
