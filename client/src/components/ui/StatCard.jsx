import { Card } from "./Card";
import StatusBadge from "./StatusBadge";

/**
 * Reusable KPI summary card for dashboards across all 10 ERP roles.
 */
export default function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  badgeText,
  badgeTone = "navy",
}) {
  return (
    <Card className="p-5 transition hover:border-slate-300 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950/10 text-blue-950 dark:bg-blue-500/15 dark:text-blue-300">
          {Icon && <Icon className="h-5 w-5" />}
        </div>
        {badgeText && <StatusBadge tone={badgeTone}>{badgeText}</StatusBadge>}
      </div>

      <div className="mt-4">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {value}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>
    </Card>
  );
}
