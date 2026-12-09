"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  GitBranch,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import { applicationForm, siteConfig } from "@/data/site";
import { phpApiEndpoint } from "@/lib/phpApi";
import {
  ApiError,
  apiErrorFromResponse,
  friendlyErrorMessage,
  readApiJson,
} from "@/lib/apiErrors";
import { cn } from "@/lib/cn";
import AdminSeoPanel from "@/components/admin/AdminSeoPanel";
import {
  AdminAiSettingsSection,
  AdminApplicationsSection,
  AdminBrandsSection,
  AdminMailAndSupportSection,
  AdminOverviewSection,
  AdminUsersSection,
} from "@/components/admin/AdminPlatformTabs";

type EnquiryStatus = "new" | "contacted" | "qualified" | "converted" | "archived";

type Enquiry = {
  id: number;
  reference_code: string;
  full_name: string;
  email: string;
  phone: string;
  city_state: string;
  profile: string;
  plan: string;
  message: string | null;
  status: EnquiryStatus;
  admin_notes: string | null;
  mail_status: "pending" | "sent" | "failed";
  mail_error: string | null;
  created_at: string;
};

type MailLog = {
  id: number;
  enquiry_id: number | null;
  reference_code: string | null;
  full_name: string | null;
  to_email: string;
  cc_email: string | null;
  subject: string;
  status: "sent" | "failed";
  transport: string;
  error_message: string | null;
  sent_at: string;
};

type Stats = {
  total: number;
  new: number;
  contacted: number;
  qualified: number;
  mailSent: number;
  mailFailed: number;
};

type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;
};

type AdminTab =
  | "overview"
  | "enquiries"
  | "applications"
  | "brands"
  | "users"
  | "seo"
  | "mail"
  | "ai";

const TOKEN_STORAGE_KEY = "sbs_admin_token";
const TOKEN_EVENT = "sbs:admin-token-change";

function subscribeToken(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(TOKEN_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(TOKEN_EVENT, callback);
  };
}

function getTokenSnapshot(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

function getServerTokenSnapshot(): string | null {
  return null;
}

function persistAdminToken(value: string | null) {
  if (value === null) {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, value);
  }
  window.dispatchEvent(new Event(TOKEN_EVENT));
}

const STATUS_BADGE: Record<EnquiryStatus, string> = {
  new: "bg-royal-100 text-royal-700 border-royal-200",
  contacted: "bg-amber-100 text-amber-800 border-amber-200",
  qualified: "bg-indigo-100 text-indigo-800 border-indigo-200",
  converted: "bg-emerald-100 text-emerald-800 border-emerald-200",
  archived: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function AdminDashboard() {
  const token = useSyncExternalStore(
    subscribeToken,
    getTokenSnapshot,
    getServerTokenSnapshot
  );
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [mailLogs, setMailLogs] = useState<MailLog[]>([]);
  const [stats, setStats] = useState<Stats>({
    total: 0,
    new: 0,
    contacted: 0,
    qualified: 0,
    mailSent: 0,
    mailFailed: 0,
  });

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");

  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [editStatus, setEditStatus] = useState<EnquiryStatus>("new");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleStatusMsg = useCallback((m: string) => {
    setActionMsg(m);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchEnquiriesPayload = useCallback(
    async (authToken: string) => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (statusFilter) params.set("status", statusFilter);
      if (planFilter) params.set("plan", planFilter);

      const res = await fetch(
        `${phpApiEndpoint("/api/admin-enquiries.php")}?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );

      if (res.status === 401) {
        persistAdminToken(null);
        return null;
      }

      const data = await readApiJson<{
        success?: boolean;
        stats?: Stats;
        enquiries?: Enquiry[];
        mailLogs?: MailLog[];
        message?: string;
      }>(res, phpApiEndpoint("/api/admin-enquiries.php"));

      if (!res.ok || !data.success) {
        throw apiErrorFromResponse(res.status, data, {
          exposeServerMessage: true,
          fallback: "Failed to load enquiries.",
        });
      }

      return {
        stats: data.stats ?? {
          total: 0,
          new: 0,
          contacted: 0,
          qualified: 0,
          mailSent: 0,
          mailFailed: 0,
        },
        enquiries: data.enquiries ?? [],
        mailLogs: data.mailLogs ?? [],
      };
    },
    [debouncedSearch, statusFilter, planFilter]
  );

  const fetchDashboard = useCallback(
    async (authToken: string) => {
      setLoading(true);
      try {
        const result = await fetchEnquiriesPayload(authToken);
        if (result) {
          setStats(result.stats);
          setEnquiries(result.enquiries);
          setMailLogs(result.mailLogs);
        }
      } catch (err) {
        setActionMsg(
          friendlyErrorMessage(
            err,
            phpApiEndpoint("/api/admin-enquiries.php"),
            "Could not load dashboard data."
          )
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchEnquiriesPayload]
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(phpApiEndpoint("/api/admin-me.php"), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (res.status === 401) {
          persistAdminToken(null);
          return null;
        }
        const data = await readApiJson<{ success?: boolean; user?: AdminUser }>(
          res,
          phpApiEndpoint("/api/admin-me.php")
        );
        return data.success ? (data.user ?? null) : null;
      })
      .then((user) => {
        if (!cancelled && user) {
          setAdminUser(user);
        }
      })
      .catch(() => {
        // Handled by dashboard data fetch
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchEnquiriesPayload(token)
      .then((result) => {
        if (!cancelled && result) {
          setStats(result.stats);
          setEnquiries(result.enquiries);
          setMailLogs(result.mailLogs);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setActionMsg(
            friendlyErrorMessage(
              err,
              phpApiEndpoint("/api/admin-enquiries.php"),
              "Could not load dashboard data."
            )
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, fetchEnquiriesPayload]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);

    try {
      const res = await fetch(phpApiEndpoint("/api/admin-login.php"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
        }),
      });

      const data = await readApiJson<{
        success?: boolean;
        token?: string;
        user?: AdminUser;
        message?: string;
      }>(res, phpApiEndpoint("/api/admin-login.php"));

      if (!res.ok || !data.success || !data.token) {
        throw apiErrorFromResponse(res.status, data, {
          exposeServerMessage: true,
          fallback: "Invalid credentials.",
        });
      }

      persistAdminToken(data.token);
      setAdminUser(data.user ?? null);
    } catch (err) {
      setLoginError(
        friendlyErrorMessage(
          err,
          phpApiEndpoint("/api/admin-login.php"),
          "Unable to sign in."
        )
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch(phpApiEndpoint("/api/admin-logout.php"), {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Proceed with local session clear even if server is unreachable
      }
    }
    persistAdminToken(null);
    setAdminUser(null);
    setSelected(null);
  };

  const openDetail = (item: Enquiry) => {
    setSelected(item);
    setEditStatus(item.status);
    setEditNotes(item.admin_notes ?? "");
  };

  const handleSaveEnquiry = async () => {
    if (!token || !selected) return;
    setSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(phpApiEndpoint("/api/admin-enquiries.php"), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: selected.id,
          status: editStatus,
          admin_notes: editNotes,
        }),
      });
      const data = await readApiJson<{
        success?: boolean;
        enquiry?: Enquiry;
        message?: string;
      }>(res, phpApiEndpoint("/api/admin-enquiries.php"));
      if (!res.ok || !data.success) {
        throw apiErrorFromResponse(res.status, data, {
          exposeServerMessage: true,
          fallback: "Failed to update enquiry.",
        });
      }
      if (data.enquiry) {
        setSelected(data.enquiry);
      }
      setActionMsg("Enquiry updated.");
      await fetchDashboard(token);
    } catch (err) {
      setActionMsg(
        friendlyErrorMessage(
          err,
          phpApiEndpoint("/api/admin-enquiries.php"),
          "Update failed."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResendMail = async (id: number) => {
    if (!token) return;
    setSaving(true);
    setActionMsg(null);
    try {
      const res = await fetch(phpApiEndpoint("/api/admin-enquiries.php"), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id,
          resendMail: true,
        }),
      });
      const data = await readApiJson<{ success?: boolean; message?: string }>(
        res,
        phpApiEndpoint("/api/admin-enquiries.php")
      );
      if (!res.ok || !data.success) {
        throw apiErrorFromResponse(res.status, data, {
          exposeServerMessage: true,
          fallback: "Mail resend failed.",
        });
      }
      setActionMsg(data.message || "Mail action completed.");
      await fetchDashboard(token);
    } catch (err) {
      setActionMsg(
        friendlyErrorMessage(
          err,
          phpApiEndpoint("/api/admin-enquiries.php"),
          "Mail resend failed."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    if (!window.confirm("Delete this franchise enquiry permanently?")) return;

    try {
      const res = await fetch(
        `${phpApiEndpoint("/api/admin-enquiries.php")}?id=${id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await readApiJson<{ success?: boolean; message?: string }>(
        res,
        phpApiEndpoint("/api/admin-enquiries.php")
      );
      if (!res.ok || !data.success) {
        throw apiErrorFromResponse(res.status, data, {
          exposeServerMessage: true,
          fallback: "Delete failed.",
        });
      }
      setSelected(null);
      setActionMsg("Enquiry deleted.");
      await fetchDashboard(token);
    } catch (err) {
      setActionMsg(
        friendlyErrorMessage(
          err,
          phpApiEndpoint("/api/admin-enquiries.php"),
          "Delete failed."
        )
      );
    }
  };

  const handleExportCsv = async () => {
    if (!token) return;
    try {
      const res = await fetch(phpApiEndpoint("/api/admin-export.php"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        throw new ApiError(
          res.status === 401 ? "client" : "server",
          res.status === 401
            ? "Your session has expired. Please sign in again."
            : `CSV export failed (HTTP ${res.status}).`,
          res.status
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sbs-franchise-enquiries.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionMsg(
        friendlyErrorMessage(
          err,
          phpApiEndpoint("/api/admin-export.php"),
          "CSV export failed."
        )
      );
    }
  };

  if (!token) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-brand-gradient px-4 py-12">
        <div className="w-full max-w-md rounded-card border border-white/15 bg-white p-6 shadow-card-hover sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <Logo tone="dark" />
            <span className="inline-flex items-center gap-1 rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold text-royal-700 ring-1 ring-royal-200">
              <ShieldCheck className="size-3.5" />
              Admin
            </span>
          </div>

          <h1 className="mt-6 text-2xl font-bold text-navy-900">
            Franchise Admin Panel
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Sign in to manage franchise applications, brands, branches, users,
            AI SEO, and email delivery logs.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="adminEmail"
                className="block text-sm font-semibold text-navy-900"
              >
                Admin Email
              </label>
              <input
                id="adminEmail"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@sbstechnologies.in"
                className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-navy-900 outline-none focus:border-royal-600 focus:bg-white sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="adminPassword"
                className="block text-sm font-semibold text-navy-900"
              >
                Password
              </label>
              <input
                id="adminPassword"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-navy-900 outline-none focus:border-royal-600 focus:bg-white sm:text-sm"
              />
            </div>

            {loginError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {loginError}
              </div>
            )}

            <Button type="submit" fullWidth size="lg" loading={loggingIn}>
              Sign In to Admin Panel
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-xs text-muted">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-semibold text-royal-600 hover:underline"
            >
              <ArrowLeft className="size-3.5" />
              Back to Website
            </Link>
            <span>PHP + MySQL Backend</span>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950 text-white">
        <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden rounded-full border border-gold-400/30 bg-gold-400/15 px-3 py-1 text-xs font-semibold text-gold-300 sm:inline-flex">
              Admin Portal
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {adminUser && (
              <span className="hidden text-xs text-royal-200 md:inline">
                {adminUser.email}
              </span>
            )}
            <Link
              href="/branches"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              <GitBranch className="size-3.5" />
              Branches
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              <ExternalLink className="size-3.5" />
              Website
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-gold-300 transition hover:bg-white/20"
            >
              <LogOut className="size-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="container-page py-6 sm:py-8">
        <div className="flex flex-col justify-between gap-3 rounded-card border border-royal-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-royal-50 text-royal-600">
              <Mail className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-navy-900">
                Active Franchise Mail Delivery Routing
              </p>
              <p className="mt-0.5 text-xs text-muted sm:text-sm">
                TO: <strong>{siteConfig.mailRouting.to}</strong> • CC:{" "}
                <strong>{siteConfig.mailRouting.cc}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void fetchDashboard(token)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-royal-300"
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-royal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-royal-700"
            >
              <Download className="size-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {actionMsg && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-royal-200 bg-royal-50 px-4 py-3 text-sm font-medium text-navy-900">
            <span>{actionMsg}</span>
            <button type="button" onClick={() => setActionMsg(null)}>
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
          {(
            [
              { id: "overview", label: "Overview & Analytics" },
              { id: "enquiries", label: `Enquiries (${enquiries.length})` },
              { id: "applications", label: "Applications & Docs" },
              { id: "brands", label: "Brands & Packages" },
              { id: "users", label: "Users & Permissions" },
              { id: "seo", label: "AI SEO Optimization" },
              { id: "mail", label: `Email & Support (${mailLogs.length})` },
              { id: "ai", label: "AI Settings & Logs" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm",
                activeTab === t.id
                  ? "bg-navy-900 text-gold-300"
                  : "bg-white text-muted hover:text-navy-900"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <AdminOverviewSection token={token} onMsg={handleStatusMsg} />
        )}

        {activeTab === "applications" && (
          <AdminApplicationsSection token={token} onMsg={handleStatusMsg} />
        )}

        {activeTab === "brands" && (
          <AdminBrandsSection token={token} onMsg={handleStatusMsg} />
        )}

        {activeTab === "users" && (
          <AdminUsersSection token={token} onMsg={handleStatusMsg} />
        )}

        {activeTab === "seo" && (
          <AdminSeoPanel token={token} onStatusMsg={handleStatusMsg} />
        )}

        {activeTab === "ai" && (
          <AdminAiSettingsSection token={token} onMsg={handleStatusMsg} />
        )}

        {activeTab === "enquiries" && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
              {[
                { label: "Total Enquiries", value: stats.total },
                { label: "New Leads", value: stats.new },
                { label: "Contacted", value: stats.contacted },
                { label: "Qualified / Won", value: stats.qualified },
                { label: "Mail Sent / Failed", value: `${stats.mailSent} / ${stats.mailFailed}` },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-card border border-line bg-white p-4 shadow-sm"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {kpi.label}
                  </p>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-navy-900">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, ref, phone, city..."
                  className="w-full rounded-xl border border-line bg-white py-2.5 pl-10 pr-4 text-sm text-navy-900 outline-none focus:border-royal-600"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
              >
                <option value="">All Statuses</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="converted">Converted</option>
                <option value="archived">Archived</option>
              </select>

              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
              >
                <option value="">All Franchise Plans</option>
                {applicationForm.planOptions.map((plan) => (
                  <option key={plan} value={plan}>
                    {plan}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 space-y-3 lg:hidden">
              {enquiries.length === 0 ? (
                <div className="rounded-card border border-line bg-white p-6 text-center text-sm text-muted">
                  No franchise enquiries found.
                </div>
              ) : (
                enquiries.map((item) => (
                  <article
                    key={item.id}
                    onClick={() => openDetail(item)}
                    className="cursor-pointer rounded-card border border-line bg-white p-4 shadow-sm transition hover:border-royal-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-royal-600">
                          {item.reference_code}
                        </span>
                        <h3 className="text-base font-bold text-navy-900">
                          {item.full_name}
                        </h3>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase",
                          STATUS_BADGE[item.status]
                        )}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-navy-900">
                      {item.plan}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {item.city_state} • {item.phone}
                    </p>
                  </article>
                ))
              )}
            </div>

            <div className="mt-5 hidden overflow-hidden rounded-card border border-line bg-white shadow-sm lg:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-surface text-xs font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-4 py-3.5">Ref</th>
                      <th className="px-4 py-3.5">Applicant</th>
                      <th className="px-4 py-3.5">Location</th>
                      <th className="px-4 py-3.5">Plan</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Mail</th>
                      <th className="px-4 py-3.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {enquiries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-muted">
                          No franchise enquiries found.
                        </td>
                      </tr>
                    ) : (
                      enquiries.map((item) => (
                        <tr
                          key={item.id}
                          onClick={() => openDetail(item)}
                          className="cursor-pointer transition hover:bg-royal-50/50"
                        >
                          <td className="px-4 py-3.5 font-mono text-xs font-semibold text-royal-700">
                            {item.reference_code}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-navy-900">
                              {item.full_name}
                            </p>
                            <p className="text-xs text-muted">
                              {item.email} • {item.phone}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-muted">
                            {item.city_state}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold text-navy-900">
                            {item.plan}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                "inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase",
                                STATUS_BADGE[item.status]
                              )}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {item.mail_status === "sent" ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="size-3.5" />
                                Sent
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                                <XCircle className="size-3.5" />
                                {item.mail_status}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-muted">
                            {item.created_at}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === "mail" && (
          <div className="space-y-6">
            <AdminMailAndSupportSection token={token} onMsg={handleStatusMsg} />
            <div className="space-y-3">
              <h3 className="text-base font-bold text-navy-900">Mail Delivery Logs ({mailLogs.length})</h3>
              {mailLogs.length === 0 ? (
                <div className="rounded-card border border-line bg-white p-6 text-center text-sm text-muted">
                  No mail logs recorded yet.
                </div>
              ) : (
                mailLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-card border border-line bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-navy-900">
                        {log.subject}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase",
                          log.status === "sent"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        )}
                      >
                        {log.status} ({log.transport})
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      TO: <strong>{log.to_email}</strong> • CC:{" "}
                      <strong>{log.cc_email}</strong> • {log.sent_at}
                    </p>
                    {log.error_message && (
                      <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">
                        {log.error_message}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-card bg-white p-5 shadow-card-hover sm:rounded-card sm:p-7">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <span className="text-xs font-bold text-royal-600">
                  {selected.reference_code}
                </span>
                <h2 className="text-xl font-bold text-navy-900">
                  {selected.full_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-muted hover:bg-surface"
                aria-label="Close detail"
              >
                <X className="size-5" />
              </button>
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-muted">Email</dt>
                <dd className="break-all font-medium text-navy-900">
                  {selected.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Phone</dt>
                <dd className="font-medium text-navy-900">{selected.phone}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">City &amp; State</dt>
                <dd className="font-medium text-navy-900">
                  {selected.city_state}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-muted">Profile</dt>
                <dd className="font-medium text-navy-900">{selected.profile}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold text-muted">
                  Selected Plan
                </dt>
                <dd className="font-bold text-royal-700">{selected.plan}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold text-muted">Message</dt>
                <dd className="mt-1 rounded-xl bg-surface p-3 text-navy-900">
                  {selected.message || "No additional message provided."}
                </dd>
              </div>
            </dl>

            <div className="mt-5 space-y-4 border-t border-line pt-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
                  Lead Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(e.target.value as EnquiryStatus)
                  }
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="qualified">Qualified</option>
                  <option value="converted">Converted</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
                  Admin Notes
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Internal discussion notes..."
                  className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
                />
              </div>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap">
                <Button
                  onClick={() => void handleSaveEnquiry()}
                  loading={saving}
                  className="w-full sm:w-auto"
                >
                  Save Changes
                </Button>
                <Button
                  variant="secondary"
                  loading={saving}
                  onClick={() => void handleResendMail(selected.id)}
                  className="w-full sm:w-auto"
                >
                  <Send className="size-4" />
                  Resend Mail
                </Button>
                <button
                  type="button"
                  onClick={() => void handleDelete(selected.id)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-red-200 px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 sm:ml-auto sm:w-auto"
                >
                  <Trash2 className="size-4" />
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
