import StatusBadge from "./StatusBadge";

/**
 * Consistent page header with title, subtitle, optional status pill, and right-aligned actions.
 */
export default function PageHeader({
  title,
  subtitle,
  badge,
  badgeTone = "navy",
  actions,
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
            {title}
          </h1>
          {badge && <StatusBadge tone={badgeTone}>{badge}</StatusBadge>}
        </div>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
