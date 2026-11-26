import { useState, useEffect, useRef } from "react";
import { Bell, CheckCircle, AlertTriangle, Info, ShieldAlert, X, CheckCheck, ExternalLink } from "lucide-react";
import { useAuth } from "../../context/AuthContexts";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export default function NotificationBell() {
  const { user, activeTeamId } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState("all"); // 'all', 'unread', 'critical'
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      if (!token) return;

      const url = activeTeamId 
        ? `/api/notifications?teamId=${activeTeamId}` 
        : `/api/notifications`;

      const res = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, [activeTeamId]);

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markAsRead = async (id, athleteId) => {
    try {
      const token = localStorage.getItem("token");
      await axios.put(`/api/notifications/${id}/read`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      if (athleteId) {
        setIsOpen(false);
        const role = user?.role || "pelatih";
        navigate(`/${role === "medis" ? "medis" : "coach"}/athletes/${athleteId}`);
      }
    } catch (err) {
      console.error("Failed to mark as read:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      const token = localStorage.getItem("token");
      await axios.put(`/api/notifications/read-all`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const getAlertIcon = (type, priority) => {
    if (priority === "Critical" || type === "ACWR_SPIKE") {
      return <ShieldAlert className="w-5 h-5 text-red-500 shrink-0" />;
    }
    if (type === "RTP_UPDATE") {
      return <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />;
    }
    if (priority === "High") {
      return <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />;
    }
    return <Info className="w-5 h-5 text-blue-500 shrink-0" />;
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "unread") return !n.is_read;
    if (filter === "critical") return n.priority === "Critical" || n.priority === "High";
    return true;
  });

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 transition-all focus:outline-none"
        title="Pusat Notifikasi & Peringatan Dini"
      >
        <Bell className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white shadow-sm ring-2 ring-white dark:ring-slate-800 animate-pulse">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Slide-out Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-3xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="p-4 bg-gray-50/80 dark:bg-slate-900/80 border-b border-gray-100 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-900 dark:text-white text-base">Notifikasi & Peringatan</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-bold bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 rounded-full">
                  {unreadCount} baru
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1 transition-colors"
                title="Tandai Semua Dibaca"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Baca Semua</span>
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex border-b border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 gap-1">
            {[
              { id: "all", label: "Semua" },
              { id: "unread", label: "Belum Dibaca" },
              { id: "critical", label: "Risiko Tinggi" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  filter === tab.id
                    ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 shadow-sm"
                    : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 dark:divide-slate-700/60">
            {loading && notifications.length === 0 ? (
              <div className="py-12 text-center text-xs font-bold text-gray-400 dark:text-gray-500 animate-pulse">
                Memuat notifikasi...
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="py-12 text-center text-gray-400 dark:text-gray-500 flex flex-col items-center justify-center">
                <Bell className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-xs font-bold">Tidak ada notifikasi</p>
              </div>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markAsRead(n.id, n.athlete_id)}
                  className={`p-4 hover:bg-gray-50/80 dark:hover:bg-slate-700/50 transition-colors cursor-pointer flex gap-3.5 items-start relative ${
                    !n.is_read ? "bg-indigo-50/30 dark:bg-indigo-900/10" : ""
                  }`}
                >
                  {!n.is_read && (
                    <span className="absolute top-4 left-2 w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400"></span>
                  )}
                  <div className="p-2 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-gray-100 dark:border-slate-700 mt-0.5 shrink-0">
                    {getAlertIcon(n.alert_type, n.priority)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className={`text-xs font-bold truncate ${!n.is_read ? "text-gray-900 dark:text-white" : "text-gray-700 dark:text-gray-300"}`}>
                        {n.title}
                      </h4>
                      <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 shrink-0">
                        {new Date(n.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2 leading-relaxed">
                      {n.message}
                    </p>
                    {n.athlete_name && (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        <span>Lihat Profil {n.athlete_name}</span>
                        <ExternalLink className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-gray-50/80 dark:bg-slate-900/80 border-t border-gray-100 dark:border-slate-700 text-center">
            <span className="text-[11px] text-gray-400 dark:text-gray-500 font-medium">
              Sistem Pemantauan Risiko Otomatis • AMS
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
