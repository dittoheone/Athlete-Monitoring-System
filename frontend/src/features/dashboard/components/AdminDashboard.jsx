import { Link } from "react-router-dom";
import { adminAPI, supportAPI } from "../../../services/api";
import { useQuery } from "@tanstack/react-query";
import { Users, Server, UserPlus, Database, Activity, ShieldCheck, ShieldAlert, Inbox, ArrowRight, AlertCircle } from "lucide-react";

export default function AdminDashboard() {
  const { data: statsData, isLoading: loadingStats } = useQuery({
    queryKey: ['adminStats'],
    queryFn: () => adminAPI.getStats()
  });

  const { data: logsData, isLoading: loadingLogs } = useQuery({
    queryKey: ['adminActivityLogs'],
    queryFn: () => adminAPI.getActivityLogs()
  });

  const { data: supportTicketsData = [] } = useQuery({
    queryKey: ['adminSupportTickets'],
    queryFn: () => supportAPI.getAll().then(res => res.data),
    refetchInterval: 30000
  });

  const stats = statsData?.data || {
    totalTeams: 0,
    activeAccounts: 0,
    totalAthletes: 0,
    serverStatus: "Normal"
  };

  const activityLogs = logsData?.data?.slice(0, 5) || [];
  const pendingTickets = (Array.isArray(supportTicketsData) ? supportTicketsData : []).filter(t => t.status === 'pending');

  if (loadingStats || loadingLogs) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="bg-white dark:bg-slate-800 h-24 rounded-2xl animate-pulse"></div>)}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6">
      <div className="mb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard Administrator</h1>
          <p className="text-sm text-gray-500 dark:text-gray-200 mt-1">Ringkasan sistem dan log aktivitas terbaru.</p>
        </div>
      </div>

      {/* Pending Support Tickets Notification Banner */}
      {pendingTickets.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-300 dark:border-amber-700/80 p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in duration-300 shadow-sm">
          <div className="flex items-start sm:items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/25">
              <Inbox className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-gray-900 dark:text-white text-base">
                  Tiket Dukungan Masuk
                </h3>
                <span className="px-2.5 py-0.5 text-xs font-black bg-amber-500 text-white rounded-full">
                  {pendingTickets.length} Menunggu Tindakan
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-1">
                Terdapat {pendingTickets.length} permohonan pengguna ({pendingTickets.filter(t => t.ticket_type === 'password_reset').length} reset kata sandi, {pendingTickets.filter(t => t.ticket_type === 'account_creation').length} pembuatan akun) yang membutuhkan penanganan.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/support"
            className="shrink-0 w-full sm:w-auto px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95"
          >
            <span>Buka Inbox Tiket</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Total Pengguna</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.activeAccounts}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Total Tim Aktif</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.totalTeams}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Database className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-600 dark:text-indigo-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Total Atlet</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.totalAthletes}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Status Server</p>
            <p className="text-lg sm:text-xl font-bold text-green-600 dark:text-green-400 mt-1">{stats.serverStatus}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-50 dark:bg-green-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Server className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 dark:text-green-400" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Aktivitas Sistem Terkini */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex flex-col h-[400px]">
          <div className="p-6 border-b border-gray-100 dark:border-slate-700 flex justify-between items-center">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center">
              <Activity className="w-4 h-4 mr-2 text-indigo-600 dark:text-indigo-400" />
              Aktivitas Sistem Terkini
            </h3>
            <Link to="/dashboard/logs" className="text-indigo-600 dark:text-indigo-400 text-xs font-bold hover:text-indigo-700 dark:text-indigo-400">Lihat Semua Log</Link>
          </div>
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {activityLogs.map((log) => {
              const logType = log.status === "Berhasil" ? "success" : log.status === "Gagal" ? "error" : "info";
              return (
              <div key={log.id} className="flex items-start space-x-4">
                <div className="mt-1">
                  {logType === "success" && <ShieldCheck className="w-5 h-5 text-green-500 dark:text-green-400" />}
                  {logType === "info" && <Activity className="w-5 h-5 text-blue-500" />}
                  {logType === "error" && <ShieldAlert className="w-5 h-5 text-red-500 dark:text-red-400" />}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-gray-900 dark:text-white">{log.action}</p>
                  <div className="flex items-center text-xs text-gray-500 dark:text-gray-200 mt-1">
                    <span className="font-semibold text-gray-700 dark:text-gray-200 mr-2">{log.user_name || "Sistem"} ({log.user_role || "-"})</span>
                    <span>• {new Date(log.created_at).toLocaleString('id-ID')}</span>
                  </div>
                </div>
              </div>
            )})}
          </div>
        </div>

        {/* Manajemen Cepat */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex flex-col">
          <div className="p-6 border-b border-gray-100 dark:border-slate-700">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Manajemen Pengguna Cepat</h3>
          </div>
          <div className="p-6 space-y-4">
            <Link 
              to="/dashboard/support" 
              className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-900 rounded-xl hover:bg-gray-100 dark:bg-slate-700 transition-colors border border-gray-100 dark:border-slate-700"
            >
              <div className="flex items-center">
                <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center mr-3 relative">
                  <Inbox className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  {pendingTickets.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full animate-ping"></span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-gray-900 dark:text-white text-sm">Inbox Dukungan</h4>
                    {pendingTickets.length > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-black bg-amber-500 text-white rounded-full">
                        {pendingTickets.length}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-200">
                    {pendingTickets.length > 0 ? `${pendingTickets.length} tiket menunggu tindakan` : "Tidak ada tiket tertunda"}
                  </p>
                </div>
              </div>
            </Link>

            <Link 
              to="/dashboard/users" 
              className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-900 rounded-xl hover:bg-gray-100 dark:bg-slate-700 transition-colors border border-gray-100 dark:border-slate-700"
            >
              <div className="flex items-center">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center mr-3">
                  <UserPlus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm">Tambah Pengguna</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-200">Buat akun staf baru</p>
                </div>
              </div>
            </Link>

            <Link 
              to="/dashboard/teams" 
              className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-900 rounded-xl hover:bg-gray-100 dark:bg-slate-700 transition-colors border border-gray-100 dark:border-slate-700"
            >
              <div className="flex items-center">
                <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center mr-3">
                  <Database className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm">Kelola Tim</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-200">Tambah atau kelola tim</p>
                </div>
              </div>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
