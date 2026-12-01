import { createContext, useContext, useState, useEffect } from "react";
import { authAPI } from "../services/api";
import { useQueryClient } from "@tanstack/react-query";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeTeamId, setActiveTeamId] = useState(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const clearSessionState = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("activeTeamId");
    setUser(null);
    setActiveTeamId(null);
    queryClient.clear();
    if ("caches" in window) {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    }
  };

  const verifySession = async () => {
    const token = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");

    if (!token || !savedUser) {
      setLoading(false);
      return;
    }

    try {
      JSON.parse(savedUser);
      let savedTeamId = localStorage.getItem("activeTeamId");
      if (savedTeamId === "undefined" || savedTeamId === "null" || !savedTeamId) {
        savedTeamId = null;
      }

      // Verify token against the currently running backend boot session
      const res = await authAPI.getMe();
      if (res.data?.user) {
        const freshUser = res.data.user;
        setUser(freshUser);
        localStorage.setItem("user", JSON.stringify(freshUser));

        const validTeam = freshUser.teams?.find(t => String(t.id) === String(savedTeamId));
        if (validTeam) {
          setActiveTeamId(validTeam.id);
        } else if (freshUser.teams && freshUser.teams.length > 0) {
          setActiveTeamId(freshUser.teams[0].id);
          localStorage.setItem("activeTeamId", freshUser.teams[0].id);
        } else {
          setActiveTeamId(null);
          localStorage.removeItem("activeTeamId");
        }
      } else {
        clearSessionState();
      }
    } catch (error) {
      // Always require live online session verification; clear stale session if server is unreachable or restarted
      clearSessionState();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleTokenExpired = () => {
      clearSessionState();
    };
    window.addEventListener("tokenExpired", handleTokenExpired);

    verifySession();

    const handleFocusOrVisible = () => {
      if (document.visibilityState !== "hidden" && localStorage.getItem("token")) {
        verifySession();
      }
    };

    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    // Periodic heartbeat so open tabs auto-logout shortly after a container/server restart
    const heartbeat = setInterval(() => {
      if (localStorage.getItem("token")) {
        verifySession();
      }
    }, 15000);

    return () => {
      window.removeEventListener("tokenExpired", handleTokenExpired);
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
      clearInterval(heartbeat);
    };
  }, []);

  const login = async (email, password) => {
    try {
      const response = await authAPI.login(email, password);
      const { token, user: userData } = response.data;

      queryClient.clear();
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));
      setUser(userData);
      
      if (userData.teams && userData.teams.length > 0) {
        setActiveTeamId(userData.teams[0].id);
        localStorage.setItem("activeTeamId", userData.teams[0].id);
      } else {
        setActiveTeamId(null);
        localStorage.removeItem("activeTeamId");
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || "Login failed",
      };
    }
  };

  const loginWithSession = (token, userData) => {
    queryClient.clear();
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
    if (userData.teams && userData.teams.length > 0) {
      setActiveTeamId(userData.teams[0].id);
      localStorage.setItem("activeTeamId", userData.teams[0].id);
    } else {
      setActiveTeamId(null);
      localStorage.removeItem("activeTeamId");
    }
  };

  const logout = () => {
    clearSessionState();
  };

  const updateUser = (updates) => {
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem("user", JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithSession, logout, updateUser, activeTeamId, setActiveTeamId: (id) => {
      setActiveTeamId(id);
      localStorage.setItem("activeTeamId", id);
    }}}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
