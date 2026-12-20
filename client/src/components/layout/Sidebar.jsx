import { ChevronLeft, ChevronRight, GraduationCap, ShieldCheck, X } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getNavGroupsForRoles } from "../../config/navigation";

/**
 * Responsive SaaS sidebar navigation.
 * Filters navigation items by the authenticated user's roles.
 */
export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const appName = import.meta.env.VITE_APP_NAME || "CampusCore ERP";
  const { user } = useAuth();
  const navGroups = getNavGroupsForRoles(user?.roles || []);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-blue-950 text-slate-100 dark:bg-slate-900 dark:border-r dark:border-slate-800">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <NavLink
          to="/"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-3 overflow-hidden"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/15">
            <GraduationCap className="h-5 w-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">
                {appName}
              </p>
              <p className="truncate text-[11px] text-blue-200/80">
                College ERP • RBAC Active
              </p>
            </div>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden rounded-lg p-1.5 text-blue-200 transition hover:bg-white/10 hover:text-white lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-blue-300/70">
                {group.label}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === "/"}
                      onClick={isMobile ? onCloseMobile : undefined}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-white text-blue-950 shadow-sm dark:bg-blue-600 dark:text-white"
                            : "text-blue-100/85 hover:bg-white/10 hover:text-white"
                        } ${collapsed && !isMobile ? "justify-center px-2" : ""}`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer Status */}
      <div className="border-t border-white/10 p-3">
        <div
          className={`flex items-center gap-2.5 rounded-xl bg-white/5 p-2.5 text-xs text-blue-100/90 ${
            collapsed && !isMobile ? "justify-center" : ""
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate font-medium text-white">
                {user?.primaryRole?.name || "Authenticated"}
              </p>
              <p className="truncate text-[11px] text-blue-200/75">
                {user?.permissions?.length || 0} RBAC permissions
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
