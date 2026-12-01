import { createContext, useContext, useState, useEffect, useRef } from "react";
import { authAPI } from "../services/api";
import { useQueryClient } from "@tanstack/react-query";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeTeamId, setActiveTeamId] = useState(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const sessionEpochRef = useRef(0);

  const clearSessionState = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("activeTeamId");
    localStorage.removeItem("serverBootId");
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

    const requestEpoch = sessionEpochRef.current;

    try {
      JSON.parse(savedUser);
      let savedTeamId = localStorage.getItem("activeTeamId");
      if (savedTeamId === "undefined" || savedTeamId === "null" || !savedTeamId) {
        savedTeamId = null;
      }

      // Verify token against the currently running backend boot session
      const res = await authAPI.getMe();
      if (requestEpoch !== sessionEpochRef.current) return;

      const knownBootId = localStorage.getItem("serverBootId");
      if (knownBootId && res.data?.bootId && knownBootId !== res.data.bootId) {
        clearSessionState();
        return;
      }

      if (res.data?.user) {
        if (res.data?.bootId) {
          localStorage.setItem("serverBootId", res.data.bootId);
        }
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
      // Ignore stale verification result if a newer login occurred while request was in flight
      if (requestEpoch !== sessionEpochRef.current) return;
      // Always require live online session verification; clear stale session if server is unreachable or restarted
      clearSessionState();
    } finally {
      if (requestEpoch === sessionEpochRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const handleTokenExpired = () => {
      sessionEpochRef.current += 1;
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
      const { token, user: userData, bootId } = response.data;

      sessionEpochRef.current += 1;
      queryClient.clear();
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));
      if (bootId) {
        localStorage.setItem("serverBootId", bootId);
      } else {
        localStorage.removeItem("serverBootId");
      }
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

  const loginWithSession = (token, userData, bootId) => {
    sessionEpochRef.current += 1;
    queryClient.clear();
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    if (bootId) {
      localStorage.setItem("serverBootId", bootId);
    } else {
      localStorage.removeItem("serverBootId");
    }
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
    sessionEpochRef.current += 1;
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
