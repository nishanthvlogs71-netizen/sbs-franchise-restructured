"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Download,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { apiFetchJson, downloadProtectedFile } from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";
import { cn } from "@/lib/cn";
import type { FranchiseBrand } from "@/components/portal/OpportunitiesCatalog";

type AdminOverview = {
  kpis: {
    totalUsers: number;
    totalFranchisors: number;
    totalFranchisees: number;
    totalBranchManagers: number;
    totalBrands: number;
    publishedBrands: number;
    totalApplications: number;
    pendingApplications: number;
    approvedApplications: number;
    rejectedApplications: number;
    totalBranches: number;
    activeBranches: number;
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    totalCustomers: number;
    totalEnquiries: number;
    pendingDocuments: number;
    openTickets: number;
  };
  monthlyRevenue: { period_month: string; revenue: string; expenses: string }[];
  auditLogs: { id: number; actor_type: string; action: string; entity: string | null; details: string | null; created_at: string }[];
};

type AdminApplication = {
  id: number;
  reference_code: string;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  state: string | null;
  brand_name: string | null;
  package_name: string | null;
  budget_range: string | null;
  proposed_location: string | null;
  message: string | null;
  status: string;
  rejection_reason: string | null;
  admin_notes: string | null;
  evaluation_score: string | null;
  submitted_at: string;
  documents: {
    id: number;
    original_name: string;
    doc_type_label: string | null;
    verification_status: string;
    rejection_reason: string | null;
  }[];
  latest_evaluation: { overall_score: string; recommendation: string; summary: string } | null;
};

type PortalUserRow = {
  id: number;
  role_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: number;
  role_name: string;
  company_name: string | null;
  franchisor_status: string | null;
  created_at: string;
};

type RoleRow = { id: number; name: string; description: string | null; permission_ids: number[] };
type PermRow = { id: number; name: string; description: string | null };

export function AdminOverviewSection({ token, onMsg }: { token: string; onMsg: (m: string) => void }) {
  const [data, setData] = useState<AdminOverview | null>(null);

  useEffect(() => {
    apiFetchJson<{ success: boolean } & AdminOverview>("/api/admin-overview.php", { token })
      .then((res) => setData(res))
      .catch((err) => onMsg(friendlyErrorMessage(err, "/api/admin-overview.php", "Unable to load overview.")));
  }, [token, onMsg]);

  if (!data) return <div className="mt-6 rounded-card border border-line bg-white p-8 text-center text-muted">Loading overview metrics from MySQL...</div>;

  const k = data.kpis;
  const cards = [
    { label: "Total Users", value: k.totalUsers },
    { label: "Franchisors", value: k.totalFranchisors },
    { label: "Franchisees", value: k.totalFranchisees },
    { label: "Franchise Brands", value: `${k.publishedBrands}/${k.totalBrands}` },
    { label: "Total Applications", value: k.totalApplications },
    { label: "Pending Apps", value: k.pendingApplications },
    { label: "Approved Apps", value: k.approvedApplications },
    { label: "Rejected Apps", value: k.rejectedApplications },
    { label: "Branches (Active)", value: `${k.activeBranches}/${k.totalBranches}` },
    { label: "Branch Revenue", value: `₹${k.totalRevenue.toLocaleString("en-IN")}` },
    { label: "Pending Docs", value: k.pendingDocuments },
    { label: "Open Support", value: k.openTickets },
  ];

  return (
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className="rounded-card border border-line bg-white p-4 shadow-sm">
            <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-muted">{c.label}</p>
            <p className="mt-1.5 font-display text-xl font-extrabold text-navy-900">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-navy-900">Branch Revenue vs Expenses (MySQL)</h3>
          {data.monthlyRevenue.length === 0 ? (
            <p className="mt-3 text-xs text-muted">No branch monthly performance records logged yet.</p>
          ) : (
            <div className="mt-3 space-y-2 text-xs">
              {data.monthlyRevenue.map((m) => (
                <div key={m.period_month} className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2">
                  <span className="font-bold text-navy-900">{m.period_month}</span>
                  <span>Rev: ₹{Number(m.revenue).toLocaleString("en-IN")}</span>
                  <span className="text-muted">Exp: ₹{Number(m.expenses).toLocaleString("en-IN")}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-navy-900">Recent Audit Logs</h3>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
            {data.auditLogs.length === 0 ? (
              <p className="text-muted">No audit events yet.</p>
            ) : (
              data.auditLogs.slice(0, 20).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2">
                  <div>
                    <span className="font-bold text-royal-700">[{a.actor_type}]</span>{" "}
                    <span className="font-semibold text-navy-900">{a.action}</span>
                    {a.details && <span className="ml-1 text-muted">({a.details})</span>}
                  </div>
                  <span className="shrink-0 text-[0.68rem] text-muted">{a.created_at}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminApplicationsSection({ token, onMsg }: { token: string; onMsg: (m: string) => void }) {
  const [apps, setApps] = useState<AdminApplication[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [rejReason, setRejReason] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});

  const fetchApps = useCallback(async () => {
    const q = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
    return apiFetchJson<{ success: boolean; applications: AdminApplication[] }>(`/api/applications.php${q}`, { token });
  }, [token, statusFilter]);

  const loadApps = useCallback(async () => {
    try {
      const res = await fetchApps();
      setApps(res.applications || []);
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/applications.php", "Unable to load applications."));
    }
  }, [fetchApps, onMsg]);

  useEffect(() => {
    let cancelled = false;
    fetchApps()
      .then((res) => {
        if (!cancelled) setApps(res.applications || []);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onMsg(friendlyErrorMessage(err, "/api/applications.php", "Unable to load applications."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchApps, onMsg]);

  const updateAppStatus = async (app: AdminApplication, nextStatus: string) => {
    try {
      const res = await apiFetchJson<{ success: boolean; message: string }>("/api/applications.php", {
        method: "PATCH",
        token,
        body: {
          id: app.id,
          status: nextStatus,
          rejectionReason: rejReason[app.id] ?? app.rejection_reason ?? "",
          adminNotes: notes[app.id] ?? app.admin_notes ?? "",
          note: notes[app.id] || "",
          isInternal: false,
        },
      });
      onMsg(res.message);
      await loadApps();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/applications.php", "Application update failed."));
    }
  };

  const evaluateApp = async (appId: number) => {
    try {
      const res = await apiFetchJson<{ success: boolean; evaluation: { summary: string } }>("/api/ai-evaluate.php", {
        method: "POST",
        token,
        body: { applicationId: appId },
      });
      onMsg(res.evaluation.summary);
      await loadApps();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/ai-evaluate.php", "Evaluation failed."));
    }
  };

  const verifyDoc = async (docId: number, verificationStatus: "verified" | "rejected") => {
    const rejectionReason = verificationStatus === "rejected" ? window.prompt("Enter document rejection reason:") || "" : "";
    if (verificationStatus === "rejected" && rejectionReason.trim().length < 3) return;
    try {
      await apiFetchJson("/api/documents.php", {
        method: "PATCH",
        token,
        body: { id: docId, verificationStatus, rejectionReason },
      });
      onMsg(`Document marked ${verificationStatus}.`);
      await loadApps();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/documents.php", "Document verification failed."));
    }
  };

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-line bg-white px-3.5 py-2 text-sm">
          <option value="">All Application Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="documents_requested">Documents Requested</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <Button size="sm" variant="outlineDark" onClick={() => void loadApps()}>Refresh</Button>
      </div>

      {apps.length === 0 ? (
        <div className="rounded-card border border-line bg-white p-8 text-center text-muted">No franchise applications found.</div>
      ) : (
        apps.map((app) => (
          <article key={app.id} className="rounded-card border border-line bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
              <div>
                <span className="font-mono text-xs font-bold text-royal-600">{app.reference_code}</span>
                <h3 className="text-lg font-bold text-navy-900">
                  {app.full_name} — {app.brand_name || "SBS Franchise"}
                </h3>
                <p className="text-xs text-muted">
                  {app.email} • {app.phone} • {app.city}{app.state ? `, ${app.state}` : ""} • Package: {app.package_name || "N/A"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {app.evaluation_score && (
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
                    AI Advisory: {app.evaluation_score}/100
                  </span>
                )}
                <span className="rounded-full bg-royal-50 px-3 py-1 text-xs font-bold uppercase text-royal-800">
                  {app.status.replace("_", " ")}
                </span>
              </div>
            </div>

            {app.latest_evaluation && (
              <p className="mt-2 rounded-xl bg-indigo-50/60 p-3 text-xs text-indigo-950">
                {app.latest_evaluation.summary}
              </p>
            )}

            {/* Documents */}
            <div className="mt-3">
              <p className="text-xs font-bold uppercase text-muted">Documents ({app.documents.length})</p>
              {app.documents.length === 0 ? (
                <p className="text-xs text-muted">No documents uploaded.</p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {app.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-navy-900">{doc.original_name}</p>
                        <p className="text-[0.7rem] text-muted">{doc.doc_type_label || "Doc"} • <strong>{doc.verification_status}</strong></p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button type="button" onClick={() => void downloadProtectedFile(`/api/file.php?type=document&id=${doc.id}`, token, doc.original_name)} className="rounded-lg border border-line bg-white p-1.5 text-royal-600" title="View">
                          <Download className="size-3.5" />
                        </button>
                        <button type="button" onClick={() => void verifyDoc(doc.id, "verified")} className="rounded-lg bg-emerald-100 p-1.5 text-emerald-700" title="Verify">
                          <CheckCircle2 className="size-3.5" />
                        </button>
                        <button type="button" onClick={() => void verifyDoc(doc.id, "rejected")} className="rounded-lg bg-red-100 p-1.5 text-red-700" title="Reject">
                          <XCircle className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
              <input
                type="text"
                value={notes[app.id] ?? app.admin_notes ?? ""}
                onChange={(e) => setNotes((p) => ({ ...p, [app.id]: e.target.value }))}
                placeholder="Admin review notes..."
                className="rounded-xl border border-line bg-surface px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={rejReason[app.id] ?? app.rejection_reason ?? ""}
                onChange={(e) => setRejReason((p) => ({ ...p, [app.id]: e.target.value }))}
                placeholder="Rejection reason (required if rejecting)"
                className="rounded-xl border border-line bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => void evaluateApp(app.id)}>
                <Sparkles className="size-3.5" /> Run AI Evaluation
              </Button>
              <Button size="sm" onClick={() => void updateAppStatus(app, "approved")}>
                Approve
              </Button>
              <button
                type="button"
                onClick={() => void updateAppStatus(app, "under_review")}
                className="rounded-full border border-line px-4 py-1.5 text-xs font-semibold text-navy-900 hover:bg-surface"
              >
                Under Review
              </button>
              <button
                type="button"
                onClick={() => void updateAppStatus(app, "rejected")}
                className="rounded-full border border-red-200 px-4 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Reject
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}

export function AdminUsersSection({ token, onMsg }: { token: string; onMsg: (m: string) => void }) {
  const [users, setUsers] = useState<PortalUserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [perms, setPerms] = useState<PermRow[]>([]);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPass, setNewPass] = useState("");
  const [newRole, setNewRole] = useState("branch_manager");
  const [creating, setCreating] = useState(false);

  const fetchUsers = useCallback(async () => {
    return apiFetchJson<{
      success: boolean;
      users: PortalUserRow[];
      roles: RoleRow[];
      permissions: PermRow[];
    }>("/api/admin-users.php", { token });
  }, [token]);

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetchUsers();
      setUsers(res.users || []);
      setRoles(res.roles || []);
      setPerms(res.permissions || []);
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/admin-users.php", "Unable to load users."));
    }
  }, [fetchUsers, onMsg]);

  useEffect(() => {
    let cancelled = false;
    fetchUsers()
      .then((res) => {
        if (!cancelled) {
          setUsers(res.users || []);
          setRoles(res.roles || []);
          setPerms(res.permissions || []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onMsg(friendlyErrorMessage(err, "/api/admin-users.php", "Unable to load users."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchUsers, onMsg]);

  const toggleActive = async (u: PortalUserRow) => {
    try {
      await apiFetchJson("/api/admin-users.php", {
        method: "PATCH",
        token,
        body: { action: "toggle_user", userId: u.id, isActive: u.is_active ? 0 : 1 },
      });
      onMsg(`User ${u.email} ${u.is_active ? "deactivated" : "activated"}.`);
      await loadUsers();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/admin-users.php", "Failed to update user status."));
    }
  };

  const togglePerm = async (role: RoleRow, permId: number) => {
    const has = role.permission_ids.includes(permId);
    const next = has ? role.permission_ids.filter((id) => id !== permId) : [...role.permission_ids, permId];
    try {
      await apiFetchJson("/api/admin-users.php", {
        method: "PATCH",
        token,
        body: { action: "set_role_permissions", roleId: role.id, permissionIds: next },
      });
      onMsg(`Permissions updated for ${role.name}.`);
      await loadUsers();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/admin-users.php", "Failed to update role permissions."));
    }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetchJson("/api/admin-users.php", {
        method: "POST",
        token,
        body: { fullName: newName, email: newEmail, phone: newPhone, password: newPass, role: newRole },
      });
      setNewName("");
      setNewEmail("");
      setNewPhone("");
      setNewPass("");
      onMsg("Portal user created.");
      await loadUsers();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/admin-users.php", "User creation failed."));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={createUser} className="grid gap-3 rounded-card border border-line bg-white p-5 shadow-sm sm:grid-cols-6">
        <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full Name" className="rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
        <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" className="rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
        <input type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Phone" className="rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
        <input type="password" required minLength={8} value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Password (8+)" className="rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
        <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2 text-xs">
          <option value="branch_manager">Branch Manager</option>
          <option value="franchisee">Franchisee</option>
          <option value="franchisor">Franchisor</option>
        </select>
        <Button type="submit" size="sm" loading={creating}>Create User</Button>
      </form>

      <div className="overflow-hidden rounded-card border border-line bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-surface uppercase text-muted">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Org / Info</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-bold text-navy-900">{u.full_name}</p>
                  <p className="text-muted">{u.email} • {u.phone || "N/A"}</p>
                </td>
                <td className="px-4 py-3 font-semibold uppercase text-royal-700">{u.role_name}</td>
                <td className="px-4 py-3 text-muted">{u.company_name || "—"}</td>
                <td className="px-4 py-3">
                  <span className={cn("rounded-full px-2.5 py-0.5 font-bold uppercase", u.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700")}>
                    {u.is_active ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => void toggleActive(u)} className="rounded-full border border-line px-3 py-1 font-semibold hover:bg-surface">
                    {u.is_active ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-card border border-line bg-white p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
          <ShieldCheck className="size-4 text-royal-600" /> Role &amp; Permission Matrix
        </h3>
        <div className="mt-4 space-y-4">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl border border-line bg-surface p-3.5">
              <p className="font-bold uppercase text-navy-900">{r.name}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {perms.map((p) => {
                  const active = r.permission_ids.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void togglePerm(r, p.id)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold transition",
                        active ? "border-royal-600 bg-royal-600 text-white" : "border-line bg-white text-muted"
                      )}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminBrandsSection({ token, onMsg }: { token: string; onMsg: (m: string) => void }) {
  const [brands, setBrands] = useState<FranchiseBrand[]>([]);

  const fetchBrands = useCallback(async () => {
    return apiFetchJson<{ success: boolean; brands: FranchiseBrand[] }>("/api/brands.php?scope=admin", { token });
  }, [token]);

  const loadBrands = useCallback(async () => {
    try {
      const res = await fetchBrands();
      setBrands(res.brands || []);
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/brands.php", "Unable to load brands."));
    }
  }, [fetchBrands, onMsg]);

  useEffect(() => {
    let cancelled = false;
    fetchBrands()
      .then((res) => {
        if (!cancelled) setBrands(res.brands || []);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onMsg(friendlyErrorMessage(err, "/api/brands.php", "Unable to load brands."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchBrands, onMsg]);

  const togglePub = async (b: FranchiseBrand & { is_published?: number }) => {
    try {
      await apiFetchJson("/api/brands.php", {
        method: "PATCH",
        token,
        body: { id: b.id, isPublished: !b.is_published },
      });
      onMsg("Brand visibility updated.");
      await loadBrands();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/brands.php", "Failed to update brand visibility."));
    }
  };

  return (
    <div className="mt-6 space-y-3">
      {brands.map((b) => {
        const pub = Boolean((b as FranchiseBrand & { is_published?: number }).is_published);
        return (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-white p-5 shadow-sm">
            <div>
              <span className="text-xs font-bold uppercase text-royal-600">{b.category_name}</span>
              <h3 className="text-lg font-bold text-navy-900">{b.name}</h3>
              <p className="text-xs text-muted">Packages: {b.packages.length} • Assets: {b.assets.length}</p>
            </div>
            <button
              type="button"
              onClick={() => void togglePub(b)}
              className={cn("rounded-full px-4 py-1.5 text-xs font-bold uppercase", pub ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}
            >
              {pub ? "Published" : "Draft (Click to Publish)"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function AdminMailAndSupportSection({ token, onMsg }: { token: string; onMsg: (m: string) => void }) {
  const [smtp, setSmtp] = useState<{ configured: boolean; smtp_host: string; smtp_port: number; reason: string | null } | null>(null);
  const [recipients, setRecipients] = useState({ to: "", cc: "" });
  const [templates, setTemplates] = useState<{ id: number; event_key: string; subject: string; body_html: string | null; is_active: number }[]>([]);
  const [tickets, setTickets] = useState<{ id: number; full_name: string; email: string; subject: string; message: string; status: string; admin_reply: string | null }[]>([]);
  const [testing, setTesting] = useState(false);

  const fetchAll = useCallback(async () => {
    return Promise.all([
      apiFetchJson<{ success: boolean; smtp: typeof smtp; recipients: typeof recipients; templates: typeof templates }>("/api/admin-mail.php", { token }),
      apiFetchJson<{ success: boolean; tickets: typeof tickets }>("/api/support-inquiries.php", { token }),
    ]);
  }, [token]);

  const loadAll = useCallback(async () => {
    try {
      const [mRes, tRes] = await fetchAll();
      setSmtp(mRes.smtp);
      setRecipients(mRes.recipients);
      setTemplates(mRes.templates || []);
      setTickets(tRes.tickets || []);
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/admin-mail.php", "Unable to load mail config."));
    }
  }, [fetchAll, onMsg]);

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then(([mRes, tRes]) => {
        if (!cancelled) {
          setSmtp(mRes.smtp);
          setRecipients(mRes.recipients);
          setTemplates(mRes.templates || []);
          setTickets(tRes.tickets || []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onMsg(friendlyErrorMessage(err, "/api/admin-mail.php", "Unable to load mail config."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAll, onMsg]);

  const sendTestMail = async () => {
    setTesting(true);
    try {
      const res = await apiFetchJson<{ success: boolean; message: string }>("/api/admin-mail.php", {
        method: "POST",
        token,
        body: { action: "test_email" },
      });
      onMsg(res.message);
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/admin-mail.php", "Test email failed."));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-white p-5 shadow-sm">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
            <Mail className="size-4 text-royal-600" />
            SMTP Configuration Status: {smtp?.configured ? "CONFIGURED" : "AWAITING CREDENTIALS"}
          </p>
          <p className="mt-1 text-xs text-muted">
            TO: <strong>{recipients.to}</strong> • CC: <strong>{recipients.cc}</strong>
            {smtp?.reason && ` • ${smtp.reason}`}
          </p>
        </div>
        <Button size="sm" loading={testing} onClick={() => void sendTestMail()}>
          <Send className="size-3.5" /> Send Test Email
        </Button>
      </div>

      <div className="rounded-card border border-line bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-navy-900">Email Templates ({templates.length})</h3>
        <div className="mt-3 space-y-2.5">
          {templates.map((tpl) => (
            <div key={tpl.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3 text-xs">
              <span className="w-40 font-mono font-bold text-royal-700">{tpl.event_key}</span>
              <input
                type="text"
                defaultValue={tpl.subject}
                onBlur={(e) => {
                  if (e.target.value !== tpl.subject) {
                    void apiFetchJson("/api/admin-mail.php", {
                      method: "PATCH",
                      token,
                      body: { id: tpl.id, subject: e.target.value, bodyHtml: tpl.body_html || "", isActive: true },
                    })
                      .then(() => onMsg(`Updated template ${tpl.event_key}`))
                      .catch((err) => onMsg(friendlyErrorMessage(err, "/api/admin-mail.php", "Failed to update email template.")));
                  }
                }}
                className="flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-card border border-line bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-navy-900">Partner Support Tickets ({tickets.length})</h3>
        <div className="mt-3 space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="rounded-xl border border-line bg-surface p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-bold text-navy-900">#{t.id} {t.subject} ({t.full_name} • {t.email})</p>
                <span className="font-bold uppercase text-royal-700">{t.status}</span>
              </div>
              <p className="mt-1 text-navy-900">{t.message}</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const reply = window.prompt("Reply to partner:", t.admin_reply || "");
                    if (reply === null) return;
                    void apiFetchJson("/api/support-inquiries.php", {
                      method: "PATCH",
                      token,
                      body: { id: t.id, status: "resolved", adminReply: reply },
                    })
                      .then(() => {
                        onMsg(`Support ticket #${t.id} updated.`);
                        return loadAll();
                      })
                      .catch((err) => onMsg(friendlyErrorMessage(err, "/api/support-inquiries.php", "Failed to update support ticket.")));
                  }}
                  className="rounded-full bg-royal-600 px-3 py-1 font-semibold text-white"
                >
                  Reply &amp; Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminAiSettingsSection({ token, onMsg }: { token: string; onMsg: (m: string) => void }) {
  const [provider, setProvider] = useState("demo");
  const [modeLabel, setModeLabel] = useState("DEMO MODE");
  const [logs, setLogs] = useState<{ id: number; module: string; provider: string; is_demo: number; status: string; created_at: string }[]>([]);

  const fetchAi = useCallback(async () => {
    return apiFetchJson<{
      success: boolean;
      aiStatus: { provider: string; mode_label: string; settings: Record<string, string> };
      usageLogs: typeof logs;
    }>("/api/ai-settings.php", { token });
  }, [token]);

  const loadAi = useCallback(async () => {
    try {
      const res = await fetchAi();
      setProvider(res.aiStatus.settings?.ai_provider || "demo");
      setModeLabel(res.aiStatus.mode_label);
      setLogs(res.usageLogs || []);
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/ai-settings.php", "Unable to load AI settings."));
    }
  }, [fetchAi, onMsg]);

  useEffect(() => {
    let cancelled = false;
    fetchAi()
      .then((res) => {
        if (!cancelled) {
          setProvider(res.aiStatus.settings?.ai_provider || "demo");
          setModeLabel(res.aiStatus.mode_label);
          setLogs(res.usageLogs || []);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onMsg(friendlyErrorMessage(err, "/api/ai-settings.php", "Unable to load AI settings."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAi, onMsg]);

  const [savingProvider, setSavingProvider] = useState(false);

  const saveProvider = async (next: string) => {
    setSavingProvider(true);
    try {
      await apiFetchJson("/api/ai-settings.php", {
        method: "PATCH",
        token,
        body: { ai_provider: next },
      });
      setProvider(next);
      onMsg(`AI provider mode set to ${next}.`);
      await loadAi();
    } catch (err) {
      onMsg(friendlyErrorMessage(err, "/api/ai-settings.php", "Failed to update AI provider."));
    } finally {
      setSavingProvider(false);
    }
  };

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-white p-5 shadow-sm">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
            <Bot className="size-4 text-royal-600" /> {modeLabel}
          </p>
          <p className="mt-1 text-xs text-muted">
            Select active AI mode. Without GEMINI_API_KEY or OPENAI_API_KEY in php-backend/.env, the system cleanly runs in DEMO MODE.
          </p>
        </div>
        <select value={provider} disabled={savingProvider} onChange={(e) => void saveProvider(e.target.value)} className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold disabled:opacity-60">
          <option value="demo">DEMO MODE (Rule-Based)</option>
          <option value="auto">AUTO (Use Key if Configured)</option>
          <option value="gemini">Google Gemini</option>
          <option value="openai">OpenAI</option>
        </select>
      </div>

      <div className="rounded-card border border-line bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-navy-900">Recent AI Usage Logs ({logs.length})</h3>
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto text-xs">
          {logs.map((l) => (
            <div key={l.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-2">
              <span className="font-bold uppercase text-royal-700">{l.module}</span>
              <span>{l.provider} ({l.is_demo ? "DEMO" : "LIVE"})</span>
              <span className="text-muted">{l.created_at}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
