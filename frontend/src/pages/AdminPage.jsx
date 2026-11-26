import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { LayoutDashboard, Users, Settings, Activity, Recycle, Inbox, Shield } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supportAPI } from "../services/api";
import Navbar from "../components/common/Navbar";
import Sidebar from "../components/common/Sidebar";
import AdminDashboard from "../features/dashboard/components/AdminDashboard";
import UserManagement from "../features/users/components/UserManagement";
import SystemSettings from "../features/dashboard/components/SystemSettings";
import ActivityLog from "../features/dashboard/components/ActivityLog";
import RecycleBin from "../features/dashboard/components/RecycleBin";
import SupportInbox from "../features/users/components/SupportInbox";
import TeamManagement from "../features/teams/components/TeamManagement";
import SettingsPage from "./SettingsPage";

export default function AdminPage() {
  const navigate = useNavigate();

  const { data: supportTicketsData = [] } = useQuery({
    queryKey: ['adminSupportTickets'],
    queryFn: () => supportAPI.getAll().then(res => res.data),
    refetchInterval: 30000 // auto-refresh tickets periodically
  });

  const pendingCount = (Array.isArray(supportTicketsData) ? supportTicketsData : []).filter(t => t.status === 'pending').length;

  const sidebarItems = [
    { path: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/admin/support", label: "Inbox Dukungan", icon: Inbox, badge: pendingCount > 0 ? pendingCount : null },
    { path: "/admin/teams", label: "Manajemen Tim", icon: Shield },
    { path: "/admin/users", label: "Manajemen Pengguna", icon: Users },
    { path: "/admin/settings", label: "Pengaturan Sistem", icon: Settings },
    { path: "/admin/logs", label: "Log Aktivitas", icon: Activity },
    { path: "/admin/recycle-bin", label: "Recycle Bin", icon: Recycle },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 flex font-sans">
      <Sidebar items={sidebarItems} />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Navbar />
        <main className="flex-1 p-3 sm:p-6 overflow-y-auto bg-gray-50 dark:bg-slate-900">
          <Routes>
            <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/dashboard" element={<AdminDashboard />} />
            <Route path="/support" element={<SupportInbox onProcessAccountRequest={(data) => {
              navigate('/admin/users', { state: { action: 'create_account', prefillData: data } });
            }} />} />
            <Route path="/teams" element={<TeamManagement />} />
            <Route path="/users" element={<UserManagement />} />
            <Route path="/settings" element={<SystemSettings />} />
            <Route path="/preferences" element={<SettingsPage />} />
            <Route path="/logs" element={<ActivityLog />} />
            <Route path="/recycle-bin" element={<RecycleBin addToast={(msg, type) => console.log(type, msg)} />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
