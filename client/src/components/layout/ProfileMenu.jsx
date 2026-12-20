import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ChevronDown,
  Component,
  LayoutDashboard,
  LogOut,
  Moon,
  Shield,
  Sun,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

/**
 * Interactive profile dropdown menu connected to the authenticated session.
 */
export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const { darkMode, toggleDarkMode } = useTheme();
  const { user, logout, hasRole } = useAuth();

  useEffect(() => {
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const goTo = (path) => {
    navigate(path);
    setOpen(false);
  };

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const initials = `${user?.firstName?.[0] || "U"}${user?.lastName?.[0] || ""}`.toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open profile menu"
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 text-left transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-950 text-xs font-semibold text-white dark:bg-blue-600">
          {initials}
        </div>
        <div className="hidden sm:block">
          <p className="text-xs font-semibold leading-none text-slate-900 dark:text-white">
            {user?.fullName || "User"}
          </p>
          <p className="mt-0.5 text-[11px] leading-none text-slate-500 dark:text-slate-400">
            {user?.primaryRole?.name || "Authenticated"}
          </p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="animate-fade-in absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {user?.fullName || "Authenticated User"}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user?.email}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-blue-950 dark:text-blue-400">
              <Shield className="h-3 w-3" />
              {user?.primaryRole?.name || "Active Session"}
            </p>
          </div>

          <div className="p-1.5">
            <button
              type="button"
              onClick={() => goTo("/")}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LayoutDashboard className="h-4 w-4 text-slate-400" />
              My Role Portal
            </button>
            <button
              type="button"
              onClick={() => goTo("/components")}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Component className="h-4 w-4 text-slate-400" />
              UI Component Kit
            </button>
            {hasRole("super_admin", "college_admin", "principal") && (
              <button
                type="button"
                onClick={() => goTo("/system-health")}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Activity className="h-4 w-4 text-slate-400" />
                System Health
              </button>
            )}
          </div>

          <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-400" />
              )}
              {darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
