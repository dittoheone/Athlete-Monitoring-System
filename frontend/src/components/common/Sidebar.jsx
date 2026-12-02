import { NavLink } from "react-router-dom";
import { Activity, X } from "lucide-react";
import { useSidebar } from "../../context/SidebarContext";

export default function Sidebar({ items }) {
  const { isMobileOpen, closeMobileSidebar } = useSidebar();

  const navContent = (
    <>
      <div className="p-6 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-600 p-2 rounded-lg shadow-sm shadow-blue-500/20">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">Athmon</span>
        </div>
        {/* Mobile close button */}
        <button
          onClick={closeMobileSidebar}
          className="lg:hidden p-2 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
          aria-label="Tutup Menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="px-4 space-y-1 flex-1 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/dashboard"}
              onClick={closeMobileSidebar}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-4 py-3 rounded-xl transition-all text-sm ${
                  isActive
                    ? "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 font-bold shadow-sm"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/60 font-medium"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate flex-1">{item.label}</span>
              {item.badge ? (
                <span className="ml-auto px-2 py-0.5 text-[10px] font-black bg-amber-500 text-white rounded-full shrink-0 shadow-sm animate-pulse">
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>
    </>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white dark:bg-slate-800 border-r border-gray-100 dark:border-slate-700 flex-col h-screen overflow-y-auto shrink-0">
        {navContent}
      </aside>

      {/* Mobile Off-Canvas Drawer with reliable CSS transition */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-all duration-300 ${
          isMobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm"
          onClick={closeMobileSidebar}
        />
        {/* Drawer Sidebar */}
        <aside
          className={`relative w-72 max-w-[85vw] bg-white dark:bg-slate-800 border-r border-gray-100 dark:border-slate-700 flex flex-col h-full shadow-2xl z-10 transition-transform duration-300 ease-in-out ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {navContent}
        </aside>
      </div>
    </>
  );
}
