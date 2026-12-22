import { useCallback, useEffect, useState } from "react";
import { apiRequest, setUnauthorizedHandler } from "../../shared/services/api";

const AUTH_STORAGE_KEY = "gestura_staff_auth";

function isTokenExpired(token) {
  try {
    const [, payloadB64] = String(token).split(".");
    if (!payloadB64) return true;
    const base64 = payloadB64.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    return typeof payload.exp === "number" && payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function loadSavedAuth() {
  const saved = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!saved) return null;
  try {
    const parsed = JSON.parse(saved);
    if (!parsed?.token || isTokenExpired(parsed.token)) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function useStaffAuth() {
  const [auth, setAuth] = useState(loadSavedAuth);
  const [loginError, setLoginError] = useState("");

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuth(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async ({ username, password }) => {
    setLoginError("");
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { username, password },
      });
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data));
      setAuth(data);
      return data;
    } catch (err) {
      setLoginError(err.message);
      return null;
    }
  }, []);

  return {
    auth,
    token: auth?.token || null,
    user: auth?.user || null,
    loginError,
    login,
    logout,
  };
}
