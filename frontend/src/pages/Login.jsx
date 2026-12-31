import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  email: "",
  password: "",
};

const Login = () => {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState(""); // filled when a code is needed
  const [code, setCode] = useState("");
  const [setupKey, setSetupKey] = useState(""); // only until the phone is set up

  const { loginUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setForm(initialForm);
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = ticket
        ? await API.post("/auth/login/code", { ticket, code }, { skipLoginPage: true })
        : await API.post("/auth/login", { ...form }, { skipLoginPage: true });

      setForm(initialForm);

      if (res.data.ticket) {
        setTicket(res.data.ticket);
        setSetupKey(res.data.setupKey || "");
        return;
      }

      loginUser(res.data.user);

      if (res.data.user.role === "admin") {
        navigate("/admin/seller-approval", { replace: true });
      } else if (res.data.user.role === "seller") {
        const alertRes = await API.get("/products/seller/spoilage-alerts");

        if (alertRes.data.hasSpoilageAlert) {
          alert("You have stock spoilage alerts. Redirecting now.");
          navigate("/seller/spoilage-alerts", { replace: true });
        } else {
          navigate("/seller/add-product", { replace: true });
        }
      } else {
        navigate("/", { replace: true });
      }
    } catch (error) {
      setForm((prev) => ({ ...prev, password: "" }));
      setCode("");
      if (error.response?.data?.startAgain) setTicket("");
      setError(error.response?.data?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  if (ticket) {
    return (
      <div className="page-container" style={{ maxWidth: "520px" }}>
        <div className="page-header">
          <h1 className="page-title">Two-Step Login</h1>
          <p className="page-subtitle">
            {setupKey
              ? "Every account needs a phone for login. Set it up once."
              : "Enter the 6-digit code from your authenticator app."}
          </p>
        </div>

        {error && <div className="error-box">{error}</div>}

        <form className="page-card form-grid" onSubmit={handleSubmit}>
          {setupKey && (
            <div>
              <ol style={{ paddingLeft: "20px", lineHeight: 1.7 }}>
                <li>Install Google Authenticator on your phone.</li>
                <li>
                  Press <strong>+</strong>, then <strong>Enter a setup key</strong>.
                </li>
                <li>Write your email as the account name, and type this key:</li>
              </ol>
              <p
                data-testid="setup-key"
                style={{ fontFamily: "monospace", fontSize: "18px", overflowWrap: "anywhere" }}
              >
                {setupKey.match(/.{4}/g).join(" ")}
              </p>
              <p>
                Choose <strong>Time based</strong>, then write the 6-digit code here. Do not show
                the key to anyone.
              </p>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="login-code">Code</label>
            <input
              id="login-code"
              className="form-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
              required
            />
          </div>

          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? "Checking..." : "Continue"}
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setTicket("");
              setSetupKey("");
              setCode("");
              setError("");
            }}
          >
            Back
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="page-container" style={{ maxWidth: "520px" }}>
      <div className="page-header">
        <h1 className="page-title">Welcome Back</h1>
        <p className="page-subtitle">
          Login to continue shopping fresh farm products.
        </p>
      </div>

      {error && <div className="error-box">{error}</div>}

      <form className="page-card" onSubmit={handleSubmit} autoComplete="off">
        <h2 className="card-title">Login</h2>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              className="form-input"
              type="email"
              name="email"
              placeholder="Enter email"
              value={form.email}
              onChange={handleChange}
              autoComplete="off"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              name="password"
              placeholder="Enter password"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              required
            />
          </div>

          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
        </div>

        <p style={{ marginTop: "18px", color: "#607064" }}>
          Don&apos;t have an account?{" "}
          <Link
            to="/register"
            style={{ color: "#2e7d32", fontWeight: "800" }}
          >
            Register here
          </Link>
        </p>
      </form>
    </div>
  );
};

export default Login;