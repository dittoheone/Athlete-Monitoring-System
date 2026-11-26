import { useAuth } from "../../context/AuthContexts";
import { LogOut, User, Settings, Menu } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import NotificationBell from "./NotificationBell";
import OfflineBadge from "./OfflineBadge";
import { useSidebar } from "../../context/SidebarContext";

export default function Navbar() {
  const { user, logout, activeTeamId, setActiveTeamId } = useAuth();
  const { toggleMobileSidebar } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  // Helper to format breadcrumb parts intelligently
  const formatBreadcrumbPart = (part) => {
    // Check if it's a hybrid ID-Slug (e.g., "1-yoga-pratama" or "3-vs-persija")
    if (/^\d+-/.test(part)) {
      // Extract the slug (everything after the first hyphen)
      const slug = part.substring(part.indexOf('-') + 1);
      // Replace hyphens with spaces and Title Case each word
      return slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    }
    // If it's purely a number (fallback), we could return "ID X" or just the number
    if (/^\d+$/.test(part)) return `ID ${part}`;

    // Otherwise, just Title Case the path segment
    return part.charAt(0).toUpperCase() + part.slice(1);
  };

  // Generate breadcrumbs from path
  const pathParts = location.pathname.split("/").filter(Boolean);
  const breadcrumb = pathParts.map(formatBreadcrumbPart).join(" > ");

  return (
    <>
      <nav className="bg-white dark:bg-slate-800 border-b border-gray-100 dark:border-slate-700 h-16 flex-shrink-0 flex items-center justify-between px-3 sm:px-6">
        {/* Mobile Hamburger & Breadcrumbs */}
        <div className="flex items-center min-w-0 mr-2">
          <button
            onClick={toggleMobileSidebar}
            className="lg:hidden p-2 -ml-1 mr-1 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-xl transition-colors shrink-0"
            aria-label="Buka Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-300 max-w-[90px] xs:max-w-[140px] sm:max-w-xs truncate">
            {breadcrumb || "Dashboard"}
          </span>
        </div>

        {/* User Info & Actions */}
        <div className="flex items-center space-x-1.5 sm:space-x-4 shrink-0">
          {user?.teams && user.teams.length > 0 && (
            <select
              value={activeTeamId || ""}
              onChange={(e) => {
                setActiveTeamId(e.target.value);
                window.location.reload();
              }}
              className="bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-600 text-gray-900 dark:text-white text-xs sm:text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block max-w-[85px] xs:max-w-[110px] sm:max-w-xs p-1 sm:p-2 truncate font-medium"
            >
              {user.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5 sm:gap-3">
            <OfflineBadge />
            <NotificationBell />
            <div className="text-right hidden md:block">
              <p className="text-sm font-bold text-gray-900 dark:text-white leading-tight">
                {user?.name || "Dr. Fina"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-200 capitalize leading-tight mt-0.5">
                {user?.role || "Medis"}
              </p>
            </div>
            <div className="relative group">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border-2 border-gray-200 dark:border-slate-600 cursor-pointer flex items-center justify-center bg-gray-100 dark:bg-slate-700 shrink-0">
                {user?.photo_url ? (
                  <img src={user.photo_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-5 h-5 text-gray-400" />
                )}
              </div>
              {/* Dropdown Menu */}
              <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 shadow-lg rounded-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                <div className="py-2">
                  <button
                    onClick={() => navigate(`/${user?.role === 'admin' ? 'admin/preferences' : user?.role === 'pelatih' ? 'coach/preferences' : 'medis/preferences'}`)}
                    className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:bg-slate-900 flex items-center gap-2 font-medium"
                  >
                    <Settings className="w-4 h-4 text-blue-500" />
                    Pengaturan Akun
                  </button>
                  <div className="border-t border-gray-100 dark:border-slate-700 my-1"></div>
                  <button
                    onClick={() => setIsLogoutModalOpen(true)}
                    className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 w-screen h-screen z-[100] flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 mb-4 mx-auto">
              <LogOut className="w-6 h-6 text-red-600 dark:text-red-400 ml-1" />
            </div>
            
            <div className="text-center mb-6">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Konfirmasi Logout</h3>
              <p className="text-sm text-gray-500 dark:text-gray-200">
                Apakah Anda yakin ingin keluar dari sesi ini?
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setIsLogoutModalOpen(false)}
                className="flex-1 py-2.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 hover:bg-gray-50 dark:bg-slate-900 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setIsLogoutModalOpen(false);
                  logout();
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm shadow-red-200"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
