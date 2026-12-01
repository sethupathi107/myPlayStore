import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { AUTH_EVENT, authApi, clearTokens, decodeToken, getAccessToken, getRefreshToken, saveTokens } from "../api";

const AuthContext = createContext(null);
const EVENTS = ["storage", AUTH_EVENT];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => decodeToken(getAccessToken()));
  useEffect(() => {
    const sync = () => setUser(decodeToken(getAccessToken()));
    EVENTS.forEach((name) => window.addEventListener(name, sync));
    return () => EVENTS.forEach((name) => window.removeEventListener(name, sync));
  }, []);
  const actions = useMemo(() => {
    const start = (data) => {
      saveTokens(data);
      setUser(decodeToken(data.accessToken));
      return data;
    };
    const end = () => {
      clearTokens();
      setUser(null);
    };
    return {
      signup: (name, email, password) => authApi.signup(name, email, password).then(start),
      login: (email, password) => authApi.signin(email, password).then(start),
      logout: async () => {
        const refreshToken = getRefreshToken();
        try {
          if (refreshToken) await authApi.logout(refreshToken);
        } catch {
        }
        end();
      },
      logoutAll: () => authApi.logoutAll(getRefreshToken()).then(end),
    };
  }, []);
  const value = useMemo(() => ({ user, isAdmin: user?.role === "admin", ...actions }), [user, actions]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
