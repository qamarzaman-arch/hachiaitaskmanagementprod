import React, { createContext, useContext, useState, useEffect } from "react";
import api from "../utils/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("hachiai_user");
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  // Verify token on mount
  useEffect(() => {
    const token = localStorage.getItem("hachiai_token");
    if (token) {
      api.get("/auth/me")
        .then(({ data }) => setUser(data.user))
        .catch(() => { localStorage.removeItem("hachiai_token"); localStorage.removeItem("hachiai_user"); setUser(null); })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("hachiai_token", data.token);
    localStorage.setItem("hachiai_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem("hachiai_token", data.token);
    localStorage.setItem("hachiai_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("hachiai_token");
    localStorage.removeItem("hachiai_user");
    setUser(null);
  };

  const updateUser = (nextUser) => {
    if (!nextUser) return;
    const normalized = nextUser._id ? nextUser : { ...nextUser, _id: nextUser.id || nextUser._id };
    localStorage.setItem("hachiai_user", JSON.stringify(normalized));
    setUser(normalized);
  };

  const isAdmin = ["manager", "lead"].includes(user?.role);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, register, updateUser, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
