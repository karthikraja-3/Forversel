import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import client, { setAuthToken } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ParticlesBackground from "../components/ParticlesBackground.jsx";

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const onChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const { data } = await client.post("/auth/login", form);
      login(data);
      setAuthToken(data.token);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    }
  };

  return (
    <div className="auth-glow-container">
      <ParticlesBackground className="auth-particles-canvas" preset="auth" />
      <div className="auth-glow-card">
        <span className="glow"></span>
        <div>
          <div className="auth-form-content">
            <h2>Login</h2>
            <form onSubmit={onSubmit} className="form-grid">
              <input name="email" type="email" placeholder="Email" value={form.email} onChange={onChange} required />
              <input name="password" type="password" placeholder="Password" value={form.password} onChange={onChange} required />
              {error && <p className="error">{error}</p>}
              <button type="submit">Login</button>
            </form>
            <p>
              New user? <Link to="/register">Register</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
