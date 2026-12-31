import React, { createContext, useContext, useEffect, useState } from "react";
import API from "../services/api";

export const AuthContext = createContext();

// The user is kept only in memory. The login itself is in a cookie that JavaScript cannot read.
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loginUser = (userData) => setUser(userData);

  const logoutUser = async () => {
    try {
      await API.post("/auth/logout");
    } finally {
      setUser(null);
    }
  };

  // Asks the server who is logged in
  const refreshUser = async () => {
    try {
      const res = await API.get("/users/me", { skipLoginPage: true });
      setUser(res.data);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // older versions saved the login here, so remove it
    ["user", "token", "userId"].forEach((name) => localStorage.removeItem(name));
    refreshUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, setUser, loginUser, logoutUser, refreshUser, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
