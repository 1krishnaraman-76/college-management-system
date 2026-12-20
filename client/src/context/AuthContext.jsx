import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
} from "../services/authService";

const AuthContext = createContext(null);

/**
 * Manages the authenticated user session backed by HTTP-only JWT cookies.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchCurrentUser();
      setUser(res?.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (credentials) => {
    const res = await loginRequest(credentials);
    const loggedInUser = res?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
    }
  }, []);

  const hasRole = useCallback(
    (...allowedRoles) => {
      if (!allowedRoles || allowedRoles.length === 0) return true;
      const userRoles = user?.roles || [];
      return allowedRoles.some((role) => userRoles.includes(role));
    },
    [user]
  );

  const hasPermission = useCallback(
    (...requiredPerms) => {
      if (!requiredPerms || requiredPerms.length === 0) return true;
      const userPerms = new Set(user?.permissions || []);
      return requiredPerms.every((perm) => userPerms.has(perm));
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshSession,
      hasRole,
      hasPermission,
    }),
    [user, loading, login, logout, refreshSession, hasRole, hasPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
