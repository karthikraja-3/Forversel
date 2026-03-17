import { createContext, useContext, useMemo, useState } from "react";
import { disconnectSocket } from "../api/socket.js";

const AuthContext = createContext(null);

const STORAGE_KEY = "lms_auth";

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { token: "", user: null };
  });

  const login = (data) => {
    const next = { token: data.token, user: data.user };
    setAuth(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const logout = () => {
    const next = { token: "", user: null };
    setAuth(next);
    localStorage.removeItem(STORAGE_KEY);
    disconnectSocket();
  };

  const value = useMemo(() => ({ auth, login, logout }), [auth]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
