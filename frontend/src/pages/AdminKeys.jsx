import React, { useEffect, useState } from "react";
import API from "../services/api";

const JOBS = {
  user: "Name, email and phone of users",
  content: "Posts, chats, reviews, addresses and gift cards",
  mac: "Seals that show if data was changed",
  lookup: "Finding a user by email at login",
};

const AdminKeys = () => {
  const [keys, setKeys] = useState([]);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [rotating, setRotating] = useState("");

  const showError = (error, fallback) => {
    setIsError(true);
    setMessage(error.response?.data?.message || fallback);
  };

  const loadKeys = async () => {
    try {
      const res = await API.get("/keys");
      setKeys(res.data);
    } catch (error) {
      showError(error, "Failed to load keys.");
    }
  };

  useEffect(() => {
    loadKeys();
  }, []);

  const handleRotate = async (purpose) => {
    if (!window.confirm(`Make a new "${purpose}" key and encrypt the data again?`)) return;

    setRotating(purpose);
    setMessage("");
    try {
      const res = await API.post(`/keys/rotate/${purpose}`);
      setIsError(false);
      setMessage(res.data.message);
      await loadKeys();
    } catch (error) {
      showError(error, "Rotation failed.");
    } finally {
      setRotating("");
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Encryption Keys</h1>
        <p className="page-subtitle">
          Rotating a key makes a new one and encrypts the saved data again.
        </p>
      </div>

      {message && <div className={isError ? "error-box" : "success-box"}>{message}</div>}

      <div className="page-card table-wrapper">
        <table className="pretty-table">
          <thead>
            <tr>
              <th>Key</th>
              <th>Used for</th>
              <th>Algorithm</th>
              <th>Version</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((key) => (
              <tr key={key.purpose}>
                <td>{key.purpose}</td>
                <td>{JOBS[key.purpose]}</td>
                <td>{key.algorithm}</td>
                <td>{key.version}</td>
                <td>
                  {key.canRotate ? (
                    <button
                      type="button"
                      className="primary-btn"
                      disabled={rotating !== ""}
                      onClick={() => handleRotate(key.purpose)}
                    >
                      {rotating === key.purpose ? "Rotating..." : "Rotate"}
                    </button>
                  ) : (
                    "Fixed"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminKeys;
