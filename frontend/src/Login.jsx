import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

export default function Login({ setAuth }) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const navigate = useNavigate();

  const handleLogin = (e) => {
    e.preventDefault();
    if (user === "admin" && pass === "admin123") {
      localStorage.setItem("isAdmin", "true");
      setAuth(true);
      navigate("/admin");
    } else {
      alert("❌ Username ama Password khaldan! (Tijaabo: admin / admin123)");
    }
  };

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh", background: "#0b1120" }}>
      <form onSubmit={handleLogin} className="panel" style={{ width: "100%", maxWidth: "350px" }}>
        <h2 style={{ textAlign: "center", color: "#20e58b", marginBottom: "20px" }}>🔐 Admin Login</h2>
        <input 
          placeholder="Username" 
          value={user} 
          onChange={e => setUser(e.target.value)} 
          required
        />
        <input 
          type="password" 
          placeholder="Password" 
          value={pass} 
          onChange={e => setPass(e.target.value)} 
          required
        />
        <button className="green" style={{ width: "100%", marginTop: "10px" }}>GAL (Login)</button>
        <div style={{ textAlign: "center", marginTop: "15px" }}>
          <Link to="/" style={{ color: "#8e9cb1", fontSize: "13px", textDecoration: "none" }}>← Ku noqo bogga dadweynaha</Link>
        </div>
      </form>
    </div>
  );
}
