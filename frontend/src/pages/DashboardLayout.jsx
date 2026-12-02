import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  Dumbbell,
  Settings,
  Activity,
  Recycle,
  Inbox,
  Shield,
  TrendingUp,
  Swords,
  Calendar,
  Target,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supportAPI } from "../services/api";
import { useAuth } from "../context/AuthContexts";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";

import AdminDashboard from "../features/dashboard/components/AdminDashboard";
import MedisDashboard from "../features/dashboard/components/MedisDashboard";
import CoachDashboard from "../features/dashboard/components/CoachDashboard";
import MedicalAthleteList from "../features/athletes/components/MedicalAthleteList";
import AthleteManagement from "../features/athletes/components/AthleteManagement";
import AthleteProfile from "../features/athletes/components/AthleteProfile";
import ExerciseLibrary from "../features/assessments/components/ExerciseLibrary";
import InjuryManagement from "../features/injuries/components/InjuryManagement";
import SPKSettings from "../features/assessments/components/SPKSettings";
import RecommendationManager from "../features/assessments/components/RecommendationManager";
import TeamPerformance from "../features/teams/components/TeamPerformance";
import SquadRecommendation from "../features/teams/components/SquadRecommendation";
import MatchStatistics from "../features/matches/components/MatchStatistics";
import MatchDetail from "../features/matches/components/MatchDetail";
import TrainingProgram from "../features/teams/components/TrainingProgram";
import UserManagement from "../features/users/components/UserManagement";
import SystemSettings from "../features/dashboard/components/SystemSettings";
import ActivityLog from "../features/dashboard/components/ActivityLog";
import RecycleBin from "../features/dashboard/components/RecycleBin";
import SupportInbox from "../features/users/components/SupportInbox";
import TeamManagement from "../features/teams/components/TeamManagement";
import SettingsPage from "./SettingsPage";

function RoleRoute({ allowedRoles, children }) {
  const { user } = useAuth();
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function DashboardLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const role = user?.role;

  const { data: supportTicketsData = [] } = useQuery({
    queryKey: ["adminSupportTickets"],
    queryFn: () => supportAPI.getAll().then((res) => res.data),
    enabled: role === "admin",
    refetchInterval: 30000,
  });

  const pendingCount = (Array.isArray(supportTicketsData) ? supportTicketsData : []).filter(
    (t) => t.status === "pending"
  ).length;

  const sidebarItemsByRole = {
    admin: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      {
        path: "/dashboard/support",
        label: "Inbox Dukungan",
        icon: Inbox,
        badge: pendingCount > 0 ? pendingCount : null,
      },
      { path: "/dashboard/teams", label: "Manajemen Tim", icon: Shield },
      { path: "/dashboard/users", label: "Manajemen Pengguna", icon: Users },
      { path: "/dashboard/settings", label: "Pengaturan Sistem", icon: Settings },
      { path: "/dashboard/logs", label: "Log Aktivitas", icon: Activity },
      { path: "/dashboard/recycle-bin", label: "Recycle Bin", icon: Recycle },
    ],
    medis: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/dashboard/athletes", label: "Manajemen Atlet", icon: Users },
      { path: "/dashboard/injuries", label: "Manajemen Cedera", icon: ClipboardList },
      { path: "/dashboard/settings", label: "Pengaturan SPK", icon: Settings },
      { path: "/dashboard/exercises", label: "Perpustakaan Latihan", icon: Dumbbell },
      { path: "/dashboard/training", label: "Jadwal & Penugasan Latihan", icon: Dumbbell },
      { path: "/dashboard/matches", label: "Statistik Pertandingan", icon: ClipboardList },
      { path: "/dashboard/recommendations", label: "Rekomendasi Tambahan", icon: Settings },
    ],
    pelatih: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/dashboard/athletes", label: "Manajemen Atlet", icon: Users },
      { path: "/dashboard/performance", label: "Performa Tim", icon: TrendingUp },
      { path: "/dashboard/recommendations", label: "Rekomendasi Skuad", icon: Target },
      { path: "/dashboard/matches", label: "Statistik Pertandingan", icon: Swords },
      { path: "/dashboard/training", label: "Program Latihan", icon: Calendar },
    ],
  };

  const sidebarItems = sidebarItemsByRole[role] || [];

  const renderRoleDashboard = () => {
    if (role === "admin") return <AdminDashboard />;
    if (role === "medis") return <MedisDashboard />;
    return <CoachDashboard />;
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex font-sans">
      <Sidebar items={sidebarItems} />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 p-3 sm:p-6 overflow-y-auto bg-gray-50 dark:bg-slate-900">
          <Routes>
            <Route index element={renderRoleDashboard()} />
            <Route
              path="athletes"
              element={
                <RoleRoute allowedRoles={["medis", "pelatih"]}>
                  {role === "medis" ? <MedicalAthleteList /> : <AthleteManagement />}
                </RoleRoute>
              }
            />
            <Route
              path="athletes/:id"
              element={
                <RoleRoute allowedRoles={["medis", "pelatih"]}>
                  <AthleteProfile />
                </RoleRoute>
              }
            />
            <Route
              path="injuries"
              element={
                <RoleRoute allowedRoles={["medis"]}>
                  <InjuryManagement />
                </RoleRoute>
              }
            />
            <Route
              path="settings"
              element={
                <RoleRoute allowedRoles={["medis", "admin"]}>
                  {role === "medis" ? <SPKSettings /> : <SystemSettings />}
                </RoleRoute>
              }
            />
            <Route
              path="exercises"
              element={
                <RoleRoute allowedRoles={["medis"]}>
                  <ExerciseLibrary />
                </RoleRoute>
              }
            />
            <Route
              path="training"
              element={
                <RoleRoute allowedRoles={["medis", "pelatih"]}>
                  <TrainingProgram />
                </RoleRoute>
              }
            />
            <Route
              path="matches"
              element={
                <RoleRoute allowedRoles={["medis", "pelatih"]}>
                  <MatchStatistics />
                </RoleRoute>
              }
            />
            <Route
              path="matches/:id"
              element={
                <RoleRoute allowedRoles={["medis", "pelatih"]}>
                  <MatchDetail />
                </RoleRoute>
              }
            />
            <Route
              path="recommendations"
              element={
                <RoleRoute allowedRoles={["medis", "pelatih"]}>
                  {role === "medis" ? <RecommendationManager /> : <SquadRecommendation />}
                </RoleRoute>
              }
            />
            <Route
              path="performance"
              element={
                <RoleRoute allowedRoles={["pelatih"]}>
                  <TeamPerformance />
                </RoleRoute>
              }
            />
            <Route
              path="support"
              element={
                <RoleRoute allowedRoles={["admin"]}>
                  <SupportInbox
                    onProcessAccountRequest={(data) => {
                      navigate("/dashboard/users", {
                        state: { action: "create_account", prefillData: data },
                      });
                    }}
                  />
                </RoleRoute>
              }
            />
            <Route
              path="teams"
              element={
                <RoleRoute allowedRoles={["admin"]}>
                  <TeamManagement />
                </RoleRoute>
              }
            />
            <Route
              path="users"
              element={
                <RoleRoute allowedRoles={["admin"]}>
                  <UserManagement />
                </RoleRoute>
              }
            />
            <Route
              path="logs"
              element={
                <RoleRoute allowedRoles={["admin"]}>
                  <ActivityLog />
                </RoleRoute>
              }
            />
            <Route
              path="recycle-bin"
              element={
                <RoleRoute allowedRoles={["admin"]}>
                  <RecycleBin addToast={(msg, type) => console.log(type, msg)} />
                </RoleRoute>
              }
            />
            <Route path="preferences" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
