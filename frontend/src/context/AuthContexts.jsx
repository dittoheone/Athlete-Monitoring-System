import { createContext, useContext, useState, useEffect } from "react";
import { authAPI } from "../services/api";
import { useQueryClient } from "@tanstack/react-query";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeTeamId, setActiveTeamId] = useState(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Check for existing token on mount
    const token = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");

    if (token && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);
        let savedTeamId = localStorage.getItem("activeTeamId");
        if (savedTeamId === "undefined" || savedTeamId === "null" || !savedTeamId) {
          savedTeamId = null;
        }

        const validTeam = parsedUser.teams?.find(t => String(t.id) === String(savedTeamId));
        if (validTeam) {
          setActiveTeamId(validTeam.id);
        } else if (parsedUser.teams && parsedUser.teams.length > 0) {
          setActiveTeamId(parsedUser.teams[0].id);
          localStorage.setItem("activeTeamId", parsedUser.teams[0].id);
        }

        // Fetch fresh user profile & teams in background
        authAPI.getMe().then(res => {
          if (res.data?.user) {
            const freshUser = res.data.user;
            setUser(freshUser);
            localStorage.setItem("user", JSON.stringify(freshUser));
            
            const currentSavedId = localStorage.getItem("activeTeamId");
            const hasValidCurrent = freshUser.teams?.some(t => String(t.id) === String(currentSavedId));
            if (!hasValidCurrent && freshUser.teams && freshUser.teams.length > 0) {
              setActiveTeamId(freshUser.teams[0].id);
              localStorage.setItem("activeTeamId", freshUser.teams[0].id);
            }
          }
        }).catch(err => {
          console.warn("Failed to refresh user profile:", err.message);
        });
      } catch (error) {
        console.error("Failed to parse saved user:", error);
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        localStorage.removeItem("activeTeamId");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const response = await authAPI.login(email, password);
      const { token, user: userData } = response.data;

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
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("activeTeamId");
    setUser(null);
    setActiveTeamId(null);
    queryClient.clear();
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
