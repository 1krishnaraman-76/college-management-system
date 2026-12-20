import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Save, Settings } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchSystemSettings,
  updateSystemSettings,
} from "../../services/adminService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import { FormInput } from "../../components/ui/FormField";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

const CATEGORY_TITLES = {
  general: "Institution Profile",
  academic: "Academic & Grading Rules",
  security: "Security & Operations",
  notifications: "Notifications",
};

/**
 * Institution System Settings page (Phase 6) persisted in MySQL `system_settings`.
 */
export default function SystemSettingsPage() {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission("settings.manage");

  const [settings, setSettings] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchSystemSettings();
      const items = res?.data?.items || [];
      setSettings(items);
      const map = {};
      for (const item of items) {
        map[item.settingKey] = item.settingValue ?? "";
      }
      setDrafts(map);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load system settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setError("");
    setBanner("");

    const minAttendance = Number(drafts.attendance_min_percentage);
    if (
      drafts.attendance_min_percentage !== undefined &&
      (Number.isNaN(minAttendance) || minAttendance < 0 || minAttendance > 100)
    ) {
      setError("Minimum attendance percentage must be between 0 and 100.");
      return;
    }

    setSaving(true);
    try {
      const payload = Object.entries(drafts).map(([key, value]) => ({
        key,
        value: String(value),
      }));
      await updateSystemSettings(payload);
      setBanner("System settings saved to MySQL and recorded in audit logs.");
      await loadSettings();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const grouped = settings.reduce((acc, item) => {
    const cat = item.category || "general";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        subtitle="Configure college identity, attendance eligibility thresholds, and security flags."
        badge={canEdit ? "Read & Write" : "Read Only"}
        badgeTone={canEdit ? "success" : "warning"}
        actions={
          <>
            <Button
              variant="outline"
              icon={RefreshCw}
              loading={loading}
              onClick={loadSettings}
            >
              Reload
            </Button>
            {canEdit && (
              <Button
                variant="primary"
                icon={Save}
                loading={saving}
                onClick={handleSaveAll}
              >
                Save All Settings
              </Button>
            )}
          </>
        }
      />

      {banner && (
        <Alert tone="success" title="Settings Saved">
          {banner}
        </Alert>
      )}
      {error && (
        <Alert tone="error" title="Error">
          {error}
        </Alert>
      )}

      {!loading && settings.length === 0 && (
        <Alert tone="warning" title="No settings seeded yet">
          Run <code>npm.cmd run db:migrate</code> and <code>npm.cmd run db:seed</code>{" "}
          in <code>server/</code> to populate default institution settings.
        </Alert>
      )}

      <form onSubmit={handleSaveAll} className="space-y-6">
        {Object.entries(grouped).map(([category, items]) => (
          <Card key={category}>
            <CardHeader
              title={CATEGORY_TITLES[category] || category}
              subtitle={`${items.length} configuration keys`}
              icon={Settings}
              action={
                <StatusBadge tone="navy" className="capitalize">
                  {category}
                </StatusBadge>
              }
            />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {items.map((item) => (
                <FormInput
                  key={item.settingKey}
                  id={`setting-${item.settingKey}`}
                  label={item.settingKey.replaceAll("_", " ").toUpperCase()}
                  hint={item.description}
                  disabled={!canEdit}
                  value={drafts[item.settingKey] ?? ""}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [item.settingKey]: e.target.value,
                    }))
                  }
                />
              ))}
            </CardContent>
          </Card>
        ))}
      </form>
    </div>
  );
}
