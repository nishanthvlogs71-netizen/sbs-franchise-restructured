"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Clock,
  Download,
  FileUp,
  HelpCircle,
  PlusCircle,
  Store,
  Upload,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Button from "@/components/ui/Button";
import {
  PORTAL_AUTH_EVENT,
  PORTAL_TOKEN_KEY,
  PORTAL_USER_KEY,
  apiFetchJson,
  downloadProtectedFile,
  type PortalUser,
} from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";
import { cn } from "@/lib/cn";
import type { FranchiseBrand } from "@/components/portal/OpportunitiesCatalog";

type DocType = { id: number; code: string; label: string; is_required: number };
type AppDoc = {
  id: number;
  document_type_id: number | null;
  doc_type_label: string | null;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  verification_status: "pending" | "verified" | "rejected";
  rejection_reason: string | null;
  uploaded_at: string;
};
type StatusHist = {
  id: number;
  old_status: string | null;
  new_status: string;
  note: string | null;
  created_at: string;
};
type AppNote = { id: number; note: string; created_at: string };
type Application = {
  id: number;
  reference_code: string;
  brand_id: number | null;
  brand_name: string | null;
  package_name: string | null;
  city: string;
  state: string | null;
  budget_range: string | null;
  proposed_location: string | null;
  status: string;
  rejection_reason: string | null;
  submitted_at: string;
  documents: AppDoc[];
  history: StatusHist[];
  notes: AppNote[];
};
type NotificationItem = {
  id: number;
  type: string;
  title: string;
  body: string | null;
  is_read: number;
  created_at: string;
};
type SupportTicket = {
  id: number;
  subject: string;
  category: string;
  message: string;
  status: string;
  admin_reply: string | null;
  created_at: string;
};

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PORTAL_AUTH_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PORTAL_AUTH_EVENT, cb);
  };
}
const getToken = () => sessionStorage.getItem(PORTAL_TOKEN_KEY);
const getUserRaw = () => sessionStorage.getItem(PORTAL_USER_KEY);
const getServerNull = () => null;

const STATUS_CLASS: Record<string, string> = {
  submitted: "bg-royal-100 text-royal-800 border-royal-200",
  under_review: "bg-amber-100 text-amber-800 border-amber-200",
  documents_requested: "bg-orange-100 text-orange-800 border-orange-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
  withdrawn: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function FranchiseePortal() {
  const token = useSyncExternalStore(subscribe, getToken, getServerNull);
  const rawUser = useSyncExternalStore(subscribe, getUserRaw, getServerNull);
  let user: PortalUser | null = null;
  if (rawUser) {
    try {
      user = JSON.parse(rawUser) as PortalUser;
    } catch {
      user = null;
    }
  }

  const [tab, setTab] = useState<"applications" | "apply" | "notifications" | "support">("applications");
  const [apps, setApps] = useState<Application[]>([]);
  const [brands, setBrands] = useState<FranchiseBrand[]>([]);
  const [docTypes, setDocTypes] = useState<DocType[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Apply form
  const [brandId, setBrandId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [appPhone, setAppPhone] = useState(() => user?.phone || "");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [budgetRange, setBudgetRange] = useState("");
  const [proposedLocation, setProposedLocation] = useState("");
  const [appMessage, setAppMessage] = useState("");
  const [submittingApp, setSubmittingApp] = useState(false);

  // Upload doc state
  const [uploadAppId, setUploadAppId] = useState<number | null>(null);
  const [uploadDocTypeId, setUploadDocTypeId] = useState<string>("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Support ticket
  const [supSubject, setSupSubject] = useState("");
  const [supCategory, setSupCategory] = useState("Application Help");
  const [supMessage, setSupMessage] = useState("");
  const [submittingSupport, setSubmittingSupport] = useState(false);

  const fetchAllData = useCallback(async (authToken: string) => {
    return Promise.all([
      apiFetchJson<{ success: boolean; applications: Application[] }>("/api/applications.php", { token: authToken }),
      apiFetchJson<{ success: boolean; brands: FranchiseBrand[] }>("/api/brands.php"),
      apiFetchJson<{ success: boolean; documentTypes: DocType[] }>("/api/documents.php"),
      apiFetchJson<{ success: boolean; unreadCount: number; notifications: NotificationItem[] }>("/api/notifications.php", { token: authToken }),
      apiFetchJson<{ success: boolean; tickets: SupportTicket[] }>("/api/support-inquiries.php", { token: authToken }),
    ]);
  }, []);

  const applyFetchedData = useCallback(
    ([appRes, brandRes, docRes, notifRes, supRes]: Awaited<ReturnType<typeof fetchAllData>>) => {
      setApps(appRes.applications || []);
      setBrands(brandRes.brands || []);
      if ((brandRes.brands || []).length > 0 && !brandId) {
        const first = brandRes.brands[0];
        setBrandId(String(first.id));
        if (first.packages[0]) setPackageId(String(first.packages[0].id));
      }
      setDocTypes(docRes.documentTypes || []);
      if ((docRes.documentTypes || []).length > 0 && !uploadDocTypeId) {
        setUploadDocTypeId(String(docRes.documentTypes[0].id));
      }
      setNotifications(notifRes.notifications || []);
      setUnreadCount(notifRes.unreadCount || 0);
      setTickets(supRes.tickets || []);
    },
    [brandId, uploadDocTypeId]
  );

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetchAllData(token);
      applyFetchedData(res);
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/applications.php", "Unable to load portal data."));
    } finally {
      setLoading(false);
    }
  }, [token, fetchAllData, applyFetchedData]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchAllData(token)
      .then((res) => {
        if (!cancelled) {
          applyFetchedData(res);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setMsg(friendlyErrorMessage(err, "/api/applications.php", "Unable to load portal data."));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, fetchAllData, applyFetchedData]);

  const selectedBrand = brands.find((b) => String(b.id) === brandId);

  const handleSubmitApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user || submittingApp) return;
    setMsg(null);
    setSubmittingApp(true);
    try {
      const res = await apiFetchJson<{ success: boolean; referenceCode: string }>("/api/applications.php", {
        method: "POST",
        token,
        body: {
          brandId: brandId || null,
          packageId: packageId || null,
          fullName: user.fullName,
          email: user.email,
          phone: appPhone.trim(),
          city,
          state: stateName,
          budgetRange,
          proposedLocation,
          message: appMessage,
        },
      });
      setMsg(`Application ${res.referenceCode} submitted successfully.`);
      setCity("");
      setProposedLocation("");
      setAppMessage("");
      setTab("applications");
      await loadAll();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/applications.php", "Failed to submit application."));
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleDocUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !uploadAppId || !uploadFile) return;
    setUploading(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("applicationId", String(uploadAppId));
      if (uploadDocTypeId) fd.append("documentTypeId", uploadDocTypeId);
      fd.append("file", uploadFile);
      const res = await apiFetchJson<{ success: boolean; message: string }>("/api/documents.php", {
        method: "POST",
        token,
        formData: fd,
      });
      setMsg(res.message);
      setUploadAppId(null);
      setUploadFile(null);
      await loadAll();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/documents.php", "Document upload failed."));
    } finally {
      setUploading(false);
    }
  };

  const handleWithdraw = async (id: number) => {
    if (!token || !window.confirm("Withdraw this application?")) return;
    try {
      await apiFetchJson("/api/applications.php", {
        method: "PATCH",
        token,
        body: { id, status: "withdrawn" },
      });
      setMsg("Application withdrawn.");
      await loadAll();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/applications.php", "Withdraw failed."));
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    try {
      await apiFetchJson("/api/notifications.php", {
        method: "PATCH",
        token,
        body: { markAll: true },
      });
      await loadAll();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/notifications.php", "Failed to update notifications."));
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user || submittingSupport) return;
    setSubmittingSupport(true);
    try {
      const res = await apiFetchJson<{ success: boolean; message: string }>("/api/support-inquiries.php", {
        method: "POST",
        token,
        body: {
          fullName: user.fullName,
          email: user.email,
          phone: user.phone || "",
          category: supCategory,
          subject: supSubject,
          message: supMessage,
        },
      });
      setMsg(res.message);
      setSupSubject("");
      setSupMessage("");
      await loadAll();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/support-inquiries.php", "Support request failed."));
    } finally {
      setSubmittingSupport(false);
    }
  };

  if (!token || !user) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Navbar />
        <main className="container-page flex flex-1 items-center justify-center py-16">
          <div className="max-w-md rounded-card border border-line bg-white p-8 text-center shadow-card">
            <Store className="mx-auto size-10 text-royal-600" />
            <h1 className="mt-4 text-2xl font-bold text-navy-900">
              Franchisee Portal Access
            </h1>
            <p className="mt-2 text-sm text-muted">
              Sign in with your Franchisee account to submit applications, upload
              documents, and track approval status.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button href="/auth" withArrow>
                Sign In / Register
              </Button>
              <Button href="/opportunities" variant="outlineDark">
                Browse Catalog
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />
      <main className="container-page flex-1 py-8 sm:py-10">
        <div className="flex flex-col justify-between gap-4 rounded-card bg-brand-gradient p-6 text-white sm:flex-row sm:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-300">
              Franchisee Partner Portal
            </span>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Welcome, {user.fullName}
            </h1>
            <p className="mt-1 text-xs text-royal-100/80 sm:text-sm">
              {user.email} • Manage applications, verification documents &amp; partner support
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button href="/opportunities" variant="outline" size="sm">
              Browse Catalog
            </Button>
            <Button href="/branches" variant="primary" size="sm">
              My Branches
            </Button>
          </div>
        </div>

        {/* KPIs */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[
            { label: "Total Applications", value: apps.length },
            { label: "Approved", value: apps.filter((a) => a.status === "approved").length },
            { label: "Documents Uploaded", value: apps.reduce((s, a) => s + a.documents.length, 0) },
            { label: "Unread Alerts", value: unreadCount },
          ].map((k) => (
            <div key={k.label} className="rounded-card border border-line bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-muted">{k.label}</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-navy-900">{k.value}</p>
            </div>
          ))}
        </div>

        {msg && (
          <div className="mt-4 rounded-xl border border-royal-200 bg-royal-50 px-4 py-3 text-sm font-medium text-navy-900">
            {msg}
          </div>
        )}

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
          {[
            { id: "applications", label: `My Applications (${apps.length})`, icon: Clock },
            { id: "apply", label: "New Application", icon: PlusCircle },
            { id: "notifications", label: `Notifications (${unreadCount})`, icon: Bell },
            { id: "support", label: `Partner Support (${tickets.length})`, icon: HelpCircle },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm",
                  tab === t.id ? "bg-navy-900 text-gold-300" : "bg-white text-muted hover:text-navy-900"
                )}
              >
                <Icon className="size-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "applications" && (
          <div className="mt-6 space-y-5">
            {loading ? (
              <div className="rounded-card border border-line bg-white p-8 text-center text-muted">
                Loading applications...
              </div>
            ) : apps.length === 0 ? (
              <div className="rounded-card border border-line bg-white p-8 text-center">
                <p className="text-muted">You have not submitted any franchise applications yet.</p>
                <div className="mt-4">
                  <Button onClick={() => setTab("apply")} size="sm" withArrow>
                    Submit Your First Application
                  </Button>
                </div>
              </div>
            ) : (
              apps.map((app) => (
                <article key={app.id} className="rounded-card border border-line bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <span className="font-mono text-xs font-bold text-royal-600">{app.reference_code}</span>
                      <h2 className="mt-0.5 text-lg font-bold text-navy-900">
                        {app.brand_name || "SBS Franchise"} {app.package_name ? `– ${app.package_name}` : ""}
                      </h2>
                      <p className="text-xs text-muted">
                        Target: {app.city}{app.state ? `, ${app.state}` : ""} • Submitted {app.submitted_at}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-full border px-3 py-1 text-xs font-bold uppercase", STATUS_CLASS[app.status] || "bg-slate-100")}>
                        {app.status.replace("_", " ")}
                      </span>
                      {!["approved", "rejected", "withdrawn"].includes(app.status) && (
                        <button
                          type="button"
                          onClick={() => void handleWithdraw(app.id)}
                          className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted hover:text-red-600"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </div>

                  {app.rejection_reason && (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <strong>Rejection Reason:</strong> {app.rejection_reason}
                    </div>
                  )}

                  {/* Documents */}
                  <div className="mt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Supporting Documents ({app.documents.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setUploadAppId(uploadAppId === app.id ? null : app.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold text-royal-700 hover:bg-royal-100"
                      >
                        <FileUp className="size-3.5" />
                        Upload Document
                      </button>
                    </div>

                    {uploadAppId === app.id && (
                      <form onSubmit={handleDocUpload} className="mt-3 grid gap-3 rounded-xl border border-royal-200 bg-royal-50/50 p-4 sm:grid-cols-3">
                        <select
                          value={uploadDocTypeId}
                          onChange={(e) => setUploadDocTypeId(e.target.value)}
                          className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-navy-900"
                        >
                          {docTypes.map((dt) => (
                            <option key={dt.id} value={dt.id}>
                              {dt.label} {dt.is_required ? "*" : ""}
                            </option>
                          ))}
                        </select>
                        <input
                          type="file"
                          required
                          accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                          onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                          className="text-xs text-navy-900 file:mr-2 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                        />
                        <Button type="submit" size="sm" loading={uploading}>
                          <Upload className="size-3.5" />
                          Upload File
                        </Button>
                      </form>
                    )}

                    {app.documents.length > 0 && (
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        {app.documents.map((doc) => (
                          <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-navy-900">{doc.original_name}</p>
                              <p className="text-[0.7rem] text-muted">
                                {doc.doc_type_label || "Document"} •{" "}
                                <span className={cn(
                                  "font-bold uppercase",
                                  doc.verification_status === "verified" ? "text-emerald-700" : doc.verification_status === "rejected" ? "text-red-600" : "text-amber-700"
                                )}>
                                  {doc.verification_status}
                                </span>
                              </p>
                              {doc.rejection_reason && (
                                <p className="text-[0.7rem] text-red-600">{doc.rejection_reason}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void downloadProtectedFile(`/api/file.php?type=document&id=${doc.id}&download=1`, token, doc.original_name)}
                              className="shrink-0 rounded-lg border border-line bg-white p-1.5 text-royal-600 hover:bg-royal-50"
                              title="Download document"
                            >
                              <Download className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Timeline & Public Notes */}
                  {app.history.length > 0 && (
                    <div className="mt-4 border-t border-line pt-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted">
                        Status History
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {app.history.map((h) => (
                          <li key={h.id} className="flex flex-wrap items-center gap-2 text-navy-900">
                            <CheckCircle2 className="size-3.5 text-royal-600" />
                            <span className="font-semibold uppercase">{h.new_status.replace("_", " ")}</span>
                            {h.note && <span className="text-muted">— {h.note}</span>}
                            <span className="ml-auto text-[0.7rem] text-muted">{h.created_at}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {tab === "apply" && (
          <form onSubmit={handleSubmitApp} className="mt-6 max-w-2xl space-y-4 rounded-card border border-line bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-navy-900">Submit New Franchise Application</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-muted">Select Brand *</label>
                <select
                  value={brandId}
                  onChange={(e) => {
                    setBrandId(e.target.value);
                    const b = brands.find((x) => String(x.id) === e.target.value);
                    setPackageId(b?.packages[0] ? String(b.packages[0].id) : "");
                  }}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-muted">Package Tier</label>
                <select
                  value={packageId}
                  onChange={(e) => setPackageId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                >
                  {(selectedBrand?.packages || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.investment_amount ? `(₹${Number(p.investment_amount).toLocaleString("en-IN")})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <input type="tel" required value={appPhone} onChange={(e) => setAppPhone(e.target.value)} placeholder="Contact Phone *" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900" />
              <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Target City *" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900" />
              <input type="text" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900" />
              <input type="text" value={budgetRange} onChange={(e) => setBudgetRange(e.target.value)} placeholder="Budget (e.g. 500000)" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900" />
            </div>
            <input type="text" value={proposedLocation} onChange={(e) => setProposedLocation(e.target.value)} placeholder="Proposed Office / Territory Location" className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900" />
            <textarea rows={3} value={appMessage} onChange={(e) => setAppMessage(e.target.value)} placeholder="Business experience, team size, and goals..." className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900" />
            <Button type="submit" loading={submittingApp} withArrow>Submit Application</Button>
          </form>
        )}

        {tab === "notifications" && (
          <div className="mt-6 space-y-3">
            <div className="flex justify-end">
              <Button variant="outlineDark" size="sm" onClick={() => void handleMarkAllRead()}>
                Mark All Read
              </Button>
            </div>
            {notifications.length === 0 ? (
              <div className="rounded-card border border-line bg-white p-6 text-center text-sm text-muted">No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={cn("rounded-card border p-4", n.is_read ? "border-line bg-white" : "border-royal-300 bg-royal-50")}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-navy-900">{n.title}</p>
                    <span className="text-xs text-muted">{n.created_at}</span>
                  </div>
                  {n.body && <p className="mt-1 text-sm text-muted">{n.body}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "support" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleSupportSubmit} className="space-y-3 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-5">
              <h2 className="text-lg font-bold text-navy-900">Contact Partner Support</h2>
              <select value={supCategory} onChange={(e) => setSupCategory(e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm">
                <option>Application Help</option>
                <option>Document Verification</option>
                <option>Technical Onboarding</option>
                <option>Commercial &amp; Agreement</option>
              </select>
              <input type="text" required value={supSubject} onChange={(e) => setSupSubject(e.target.value)} placeholder="Subject *" className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
              <textarea rows={4} required value={supMessage} onChange={(e) => setSupMessage(e.target.value)} placeholder="Describe your question or support request..." className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
              <Button type="submit" fullWidth loading={submittingSupport}>Send Support Inquiry</Button>
              <p className="text-[0.7rem] text-muted">Need direct help? Visit <Link href="/auth" className="text-royal-600 underline">Profile</Link> or call +91 81440 65688.</p>
            </form>
            <div className="space-y-3 lg:col-span-7">
              {tickets.length === 0 ? (
                <div className="rounded-card border border-line bg-white p-6 text-center text-sm text-muted">No support tickets yet.</div>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="rounded-card border border-line bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-navy-900">#{t.id} {t.subject}</p>
                      <span className="rounded-full bg-royal-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-royal-700">{t.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{t.category} • {t.created_at}</p>
                    <p className="mt-2 text-sm text-navy-900">{t.message}</p>
                    {t.admin_reply && (
                      <div className="mt-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
                        <strong>SBS Team Reply:</strong> {t.admin_reply}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
