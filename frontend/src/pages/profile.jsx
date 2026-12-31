import React, { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import TwoStepSettings from "../components/TwoStepSettings";

const Profile = () => {
  const { refreshUser, setUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  const showProfile = (data) => {
    setProfile(data);
    setForm({
      name: data.name,
      email: data.email,
      phone: data.phone || "",
      currentPassword: "",
      newPassword: "",
    });
  };

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await API.get("/users/me");
        showProfile(res.data);
      } catch (error) {
        setIsError(true);
        setMessage("Failed to load profile.");
      }
    };

    loadProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await API.put("/users/me", form);
      showProfile(res.data.user);
      setIsError(false);
      setMessage(res.data.message);
      refreshUser();
    } catch (error) {
      setIsError(true);
      setMessage(error.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoutEverywhere = async () => {
    try {
      await API.post("/auth/logout-everywhere");
      setUser(null); // the page then goes to login by itself
    } catch (error) {
      setIsError(true);
      setMessage(error.response?.data?.message || "Failed to log out.");
    }
  };

  const field = (label, name, type = "text", required = false) => (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <input
        className="form-input"
        type={type}
        name={name}
        value={form[name]}
        onChange={handleChange}
        required={required}
        autoComplete={type === "password" ? "new-password" : "off"}
      />
    </div>
  );

  return (
    <div className="page-container" style={{ maxWidth: "620px" }}>
      <div className="page-header">
        <h1 className="page-title">My Profile</h1>
        <p className="page-subtitle">
          Your information is stored encrypted in the database.
        </p>
      </div>

      {message && <div className={isError ? "error-box" : "success-box"}>{message}</div>}

      {profile && form && (
        <form className="page-card" onSubmit={handleSubmit}>
          <p>
            <strong>Account type:</strong> {profile.role}
          </p>
          <p>
            <strong>Your referral code:</strong> {profile.referralCode}
          </p>

          <div className="form-grid">
            {field("Full Name", "name", "text", true)}
            {field("Email Address", "email", "email", true)}
            {field("Phone Number", "phone", "tel")}
            {field("New Password (leave empty to keep the old one)", "newPassword", "password")}
            {field("Current Password (needed to change email or password)", "currentPassword", "password")}

            <button type="submit" className="primary-btn" disabled={saving}>
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      )}

      {profile && <TwoStepSettings />}

      {profile && (
        <div className="page-card" style={{ marginTop: "20px" }}>
          <h2 className="card-title">Logged-in Devices</h2>
          <p>Ends your login on every phone and computer, also on this one.</p>
          <button type="button" className="danger-btn" onClick={handleLogoutEverywhere}>
            Log Out Everywhere
          </button>
        </div>
      )}
    </div>
  );
};

export default Profile;
