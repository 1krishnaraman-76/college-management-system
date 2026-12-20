import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Layers, Shield } from "lucide-react";
import { ERP_MODULES, ERP_ROLES } from "../config/navigation";
import PageHeader from "../components/ui/PageHeader";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import DataTable from "../components/ui/DataTable";
import StatusBadge from "../components/ui/StatusBadge";

/**
 * Displays all 10 planned user roles and 28 ERP modules mapped to build phases.
 */
export default function ModulesRoadmapPage() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") || "All";
  const initialQuery = searchParams.get("q") || "";
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(ERP_MODULES.map((m) => m.category)));
    return ["All", ...unique];
  }, []);

  const filteredModules = useMemo(() => {
    if (selectedCategory === "All") return ERP_MODULES;
    return ERP_MODULES.filter((m) => m.category === selectedCategory);
  }, [selectedCategory]);

  const columns = [
    {
      key: "id",
      label: "#",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-400">
          {String(row.id).padStart(2, "0")}
        </span>
      ),
    },
    {
      key: "name",
      label: "ERP Module",
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-900 dark:text-white">
          {row.name}
        </span>
      ),
    },
    { key: "category", label: "Domain", sortable: true },
    {
      key: "status",
      label: "Status",
      sortable: false,
      render: () => <StatusBadge tone="success">Active</StatusBadge>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="ERP Modules & Roles"
        subtitle="Complete scope of 28 active modules and 10 role-based portals."
        badge="28 Modules"
        badgeTone="navy"
      />

      {/* 10 RBAC Roles */}
      <Card>
        <CardHeader
          title="10 Role-Based Portals"
          subtitle="Every role has strict backend permission checks and a tailored dashboard."
          icon={Shield}
        />
        <CardContent className="flex flex-wrap gap-2">
          {ERP_ROLES.map((role) => (
            <StatusBadge key={role} tone="neutral">
              {role}
            </StatusBadge>
          ))}
        </CardContent>
      </Card>

      {/* Modules Table */}
      <DataTable
        columns={columns}
        data={filteredModules}
        initialSearch={initialQuery}
        pageSize={10}
        searchPlaceholder="Search any of the 28 modules..."
        toolbarActions={
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-slate-400" />
            <select
              aria-label="Filter modules by domain"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-blue-950 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "All" ? "All Domains" : cat}
                </option>
              ))}
            </select>
          </div>
        }
      />
    </div>
  );
}
