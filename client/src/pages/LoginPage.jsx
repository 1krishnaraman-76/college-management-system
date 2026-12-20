import { useState } from "react";
import {
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogIn,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { DEMO_ROLE_DIRECTORY } from "../config/navigation";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import { FormInput } from "../components/ui/FormField";

/**
 * SaaS sign-in page backed by POST /api/v1/auth/login (HTTP-only JWT cookie).
 */
export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    const destination = location.state?.from?.pathname || "/";
    return <Navigate to={destination} replace />;
  }

  const validateForm = () => {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid college email address.";
    }
    if (!password) {
      nextErrors.password = "Password is required.";
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      const destination = location.state?.from?.pathname || "/";
      navigate(destination, { replace: true });
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (Array.isArray(serverErrors) && serverErrors.length > 0) {
        const mapped = {};
        for (const item of serverErrors) {
          mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      setApiError(
        err.response?.data?.message ||
          err.message ||
          "Unable to sign in. Verify Express and MySQL are running."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-950 text-white shadow-sm dark:bg-blue-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                {import.meta.env.VITE_APP_NAME || "CampusCore ERP"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Single-College Management Platform
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle color theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        {/* Main grid */}
        <main className="my-8 grid items-start gap-8 lg:grid-cols-12">
          {/* Login Form */}
          <Card className="lg:col-span-5">
            <CardContent className="p-6 sm:p-8">
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-950/10 px-3 py-1 text-[11px] font-semibold text-blue-950 dark:bg-blue-500/15 dark:text-blue-300">
                  <Lock className="h-3 w-3" />
                  HTTP-Only Cookie JWT Auth
                </span>
                <h1 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
                  Sign in to your portal
                </h1>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Access is scoped automatically to your assigned college role and permissions.
                </p>
              </div>

              {apiError && (
                <div className="mb-4">
                  <Alert tone="error" title="Sign-in Failed">
                    {apiError}
                  </Alert>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <FormInput
                  id="login-email"
                  type="email"
                  label="College Email"
                  required
                  autoComplete="email"
                  placeholder="admin@campuscore.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldErrors.email}
                />

                <div className="relative">
                  <FormInput
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    label="Password"
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={fieldErrors.password}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-[30px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  icon={LogIn}
                  loading={submitting}
                  className="w-full"
                >
                  Sign In
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Role Directory / Dev Demo Picker */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <UserCheck className="h-4 w-4 text-blue-950 dark:text-blue-400" />
                      10 Role-Based Portals (Demo Directory)
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Run <code>npm.cmd run db:seed:demo</code> in <code>server/</code> to
                      create these accounts in MySQL. Click any role below to fill its email,
                      then enter the seeded password from your terminal.
                    </p>
                  </div>
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {DEMO_ROLE_DIRECTORY.map((item) => {
                    const selected = email.trim().toLowerCase() === item.email;
                    return (
                      <button
                        key={item.slug}
                        type="button"
                        onClick={() => {
                          setEmail(item.email);
                          setFieldErrors((prev) => ({ ...prev, email: undefined }));
                        }}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-blue-950 bg-blue-950/5 dark:border-blue-500 dark:bg-blue-500/10"
                            : "border-slate-200 bg-slate-50/70 hover:border-blue-950/40 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-blue-500/40 dark:hover:bg-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {item.label}
                          </span>
                          <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            {item.slug}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-mono text-[11px] text-blue-900 dark:text-blue-300">
                          {item.email}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.scope}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </main>

        <footer className="text-center text-xs text-slate-400 dark:text-slate-500">
          CampusCore ERP • Protected by bcryptjs, Zod validation &amp; HTTP-only JWT cookies
        </footer>
      </div>
    </div>
  );
}
