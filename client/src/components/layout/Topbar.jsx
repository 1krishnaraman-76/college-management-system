import { useEffect, useMemo, useRef, useState } from "react";
import { Menu, Moon, Search, Sun, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { ERP_MODULES, getNavGroupsForRoles } from "../../config/navigation";
import NotificationMenu from "./NotificationMenu";
import ProfileMenu from "./ProfileMenu";

/**
 * Top navigation bar with live quick-search across routes and ERP modules,
 * theme switcher, notifications, and profile menu.
 */
export default function Topbar({
  onOpenMobileMenu,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) {
  const { darkMode, toggleDarkMode } = useTheme();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleOutside(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];

    const navMatches = getNavGroupsForRoles(user?.roles || [])
      .flatMap((g) => g.items)
      .filter(
        (item) =>
          item.label.toLowerCase().includes(trimmed) ||
          item.description.toLowerCase().includes(trimmed)
      )
      .map((item) => ({
        key: `nav-${item.to}`,
        title: item.label,
        subtitle: item.description,
        badge: "Page",
        to: item.to,
      }));

    const moduleMatches = ERP_MODULES.filter(
      (mod) =>
        mod.name.toLowerCase().includes(trimmed) ||
        mod.category.toLowerCase().includes(trimmed) ||
        mod.phase.toLowerCase().includes(trimmed)
    )
      .slice(0, 5)
      .map((mod) => ({
        key: `mod-${mod.id}`,
        title: mod.name,
        subtitle: `${mod.category} • College ERP Module`,
        badge: mod.category,
        to: `/modules?q=${encodeURIComponent(mod.name)}`,
      }));

    return [...navMatches, ...moduleMatches];
  }, [query, user?.roles]);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile drawer trigger + Search */}
        <div className="flex flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div ref={searchRef} className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search pages, UI components, or ERP modules..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 transition focus:border-blue-950 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {searchFocused && query.trim().length > 0 && (
              <div className="animate-fade-in absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                    No matching pages or modules for "{query}".
                  </div>
                ) : (
                  <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {searchResults.map((item) => (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => {
                            navigate(item.to);
                            setSearchFocused(false);
                            setQuery("");
                          }}
                          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/80"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.badge}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle color theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <NotificationMenu
            notifications={notifications}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllNotificationsRead}
          />

          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
