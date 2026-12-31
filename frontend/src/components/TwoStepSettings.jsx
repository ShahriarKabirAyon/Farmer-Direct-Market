import React, { useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

// Two-step login is always on. This part is for moving it to a new phone.
const TwoStepSettings = () => {
  const { setUser } = useAuth();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      await API.post("/users/me/change-phone", { password, code });
      setUser(null); // the page then goes to login by itself
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong.");
      setPassword("");
      setCode("");
      setSaving(false);
    }
  };

  return (
    <div className="page-card" style={{ marginTop: "20px" }}>
      <h2 className="card-title">Two-Step Login: On</h2>
      <p>Every login asks for your password and a code from your phone.</p>

      {error && <div className="error-box">{error}</div>}

      <form className="form-grid" onSubmit={handleSubmit}>
        <h3>New phone?</h3>
        <div className="form-group">
          <label className="form-label" htmlFor="two-step-password">Current password</label>
          <input
            id="two-step-password"
            className="form-input"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="two-step-code">6-digit code from the old phone</label>
          <input
            id="two-step-code"
            className="form-input"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            required
          />
        </div>
        <button type="submit" className="secondary-btn" disabled={saving}>
          Set Up a New Phone
        </button>
      </form>
    </div>
  );
};

export default TwoStepSettings;
