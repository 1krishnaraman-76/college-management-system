import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { Card, CardContent, CardHeader } from "./Card";

/**
 * Reusable Recharts container styled for both light and dark modes.
 * Supports "bar" and "area" chart variants.
 */
export default function ChartCard({
  title,
  subtitle,
  icon,
  action,
  data = [],
  dataKey,
  xKey = "name",
  variant = "bar",
  height = 240,
  valueLabel = "Count",
}) {
  const { darkMode } = useTheme();

  const gridStroke = darkMode ? "#1e293b" : "#e2e8f0";
  const tickColor = darkMode ? "#94a3b8" : "#64748b";
  const accentColor = darkMode ? "#3b82f6" : "#172554";
  const tooltipStyle = {
    backgroundColor: darkMode ? "#0f172a" : "#ffffff",
    borderColor: darkMode ? "#334155" : "#e2e8f0",
    borderRadius: "12px",
    fontSize: "12px",
    color: darkMode ? "#f8fafc" : "#0f172a",
  };

  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} icon={icon} action={action} />
      <CardContent>
        <div style={{ width: "100%", height }}>
          <ResponsiveContainer width="100%" height="100%">
            {variant === "area" ? (
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="cmsChartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accentColor} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={accentColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey={dataKey}
                  name={valueLabel}
                  stroke={accentColor}
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#cmsChartFill)"
                />
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: darkMode ? "#1e293b" : "#f1f5f9" }} />
                <Bar
                  dataKey={dataKey}
                  name={valueLabel}
                  fill={accentColor}
                  radius={[8, 8, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
