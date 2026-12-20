import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Button from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import StatusBadge from "../components/ui/StatusBadge";

/**
 * Shown when an authenticated user attempts to open a route reserved for another role.
 */
export default function UnauthorizedPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const attemptedPath = location.state?.attemptedPath || "this page";
  const requiredRoles = location.state?.requiredRoles || [];

  return (
    <div className="mx-auto max-w-xl py-12">
      <Card>
        <CardContent className="space-y-5 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-7 w-7" />
          </div>

          <div>
            <StatusBadge tone="danger">403 • Access Denied</StatusBadge>
            <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
              Unauthorized Workspace
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Your account (<strong>{user?.primaryRole?.name || "User"}</strong>) does
              not have permission to access <code>{attemptedPath}</code>.
            </p>
          </div>

          {requiredRoles.length > 0 && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              Allowed roles: {requiredRoles.join(", ")}
            </div>
          )}

          <div className="flex justify-center gap-3">
            <Button variant="primary" icon={ArrowLeft} onClick={() => navigate("/")}>
              Return to My Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
