"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  GitBranch,
  MapPin,
  Plus,
  UserPlus,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Button from "@/components/ui/Button";
import { PORTAL_AUTH_EVENT, apiFetchJson, getAnyAuthToken } from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";
import type { FranchiseBrand } from "@/components/portal/OpportunitiesCatalog";

function subscribeAuth(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(PORTAL_AUTH_EVENT, cb);
  window.addEventListener("sbs:admin-token-change", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PORTAL_AUTH_EVENT, cb);
    window.removeEventListener("sbs:admin-token-change", cb);
  };
}
const getServerNull = () => null;
const DEFAULT_SUMMARY = {
  totalBranches: 0,
  activeBranches: 0,
  totalRevenue: 0,
  totalExpenses: 0,
  netProfit: 0,
  totalCustomers: 0,
};

type BranchPerf = {
  id: number;
  period_month: string;
  revenue: string;
  expenses: string;
  customers_count: number | null;
  notes: string | null;
};

type BranchItem = {
  id: number;
  brand_id: number;
  brand_name: string;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  state: string | null;
  status: "planned" | "active" | "inactive" | "closed";
  opened_on: string | null;
  managers: { id: number; user_id: number; full_name: string; email: string }[];
  performance: BranchPerf[];
  analytics: {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    totalCustomers: number;
    monthsLogged: number;
  };
};

type ManagerCandidate = { id: number; full_name: string; email: string; role: string };

export default function BranchesPortal() {
  const token = useSyncExternalStore(subscribeAuth, getAnyAuthToken, getServerNull);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [brands, setBrands] = useState<FranchiseBrand[]>([]);
  const [managers, setManagers] = useState<ManagerCandidate[]>([]);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [msg, setMsg] = useState<string | null>(null);

  // Create branch form
  const [showCreate, setShowCreate] = useState(false);
  const [brandId, setBrandId] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState("active");

  // Log performance
  const [perfBranchId, setPerfBranchId] = useState<number | null>(null);
  const [periodMonth, setPeriodMonth] = useState("2026-12");
  const [revenue, setRevenue] = useState("");
  const [expenses, setExpenses] = useState("");
  const [customers, setCustomers] = useState("");
  const [perfNotes, setPerfNotes] = useState("");

  // Assign manager
  const [mgrBranchId, setMgrBranchId] = useState<number | null>(null);
  const [mgrUserId, setMgrUserId] = useState("");

  const fetchData = useCallback(async (t: string) => {
    return Promise.all([
      apiFetchJson<{
        success: boolean;
        branches: BranchItem[];
        summary: typeof DEFAULT_SUMMARY;
        availableManagers: ManagerCandidate[];
      }>("/api/branches.php", { token: t }),
      apiFetchJson<{ success: boolean; brands: FranchiseBrand[] }>("/api/brands.php"),
    ]);
  }, []);

  const applyData = useCallback(
    ([brRes, bRes]: Awaited<ReturnType<typeof fetchData>>) => {
      setBranches(brRes.branches || []);
      setSummary(brRes.summary || DEFAULT_SUMMARY);
      setManagers(brRes.availableManagers || []);
      if ((brRes.availableManagers || []).length > 0 && !mgrUserId) {
        setMgrUserId(String(brRes.availableManagers[0].id));
      }
      setBrands(bRes.brands || []);
      if ((bRes.brands || []).length > 0 && !brandId) {
        setBrandId(String(bRes.brands[0].id));
      }
    },
    [brandId, mgrUserId]
  );

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchData(token);
      applyData(res);
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/branches.php", "Unable to load branches."));
    }
  }, [token, fetchData, applyData]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetchData(token)
      .then((res) => {
        if (!cancelled) applyData(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setMsg(friendlyErrorMessage(err, "/api/branches.php", "Unable to load branches."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, fetchData, applyData]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setMsg(null);
    try {
      const res = await apiFetchJson<{ success: boolean; code: string; message: string }>("/api/branches.php", {
        method: "POST",
        token,
        body: { brandId, name, city, state: stateName, address, status },
      });
      setMsg(`${res.message} (Code: ${res.code})`);
      setName("");
      setCity("");
      setAddress("");
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/branches.php", "Failed to create branch."));
    }
  };

  const handleStatusChange = async (id: number, nextStatus: string) => {
    if (!token) return;
    try {
      await apiFetchJson("/api/branches.php", {
        method: "PATCH",
        token,
        body: { id, status: nextStatus },
      });
      setMsg("Branch status updated.");
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/branches.php", "Status update failed."));
    }
  };

  const handleLogPerf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !perfBranchId) return;
    try {
      await apiFetchJson("/api/branches.php", {
        method: "POST",
        token,
        body: {
          action: "log_performance",
          branchId: perfBranchId,
          periodMonth,
          revenue,
          expenses,
          customersCount: customers,
          notes: perfNotes,
        },
      });
      setMsg("Monthly branch performance saved.");
      setPerfBranchId(null);
      setRevenue("");
      setExpenses("");
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/branches.php", "Failed to save performance."));
    }
  };

  const handleAssignManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !mgrBranchId || !mgrUserId) return;
    try {
      await apiFetchJson("/api/branches.php", {
        method: "POST",
        token,
        body: { action: "assign_manager", branchId: mgrBranchId, userId: mgrUserId },
      });
      setMsg("Branch manager assigned.");
      setMgrBranchId(null);
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/branches.php", "Manager assignment failed."));
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Navbar />
        <main className="container-page flex flex-1 items-center justify-center py-16">
          <div className="max-w-md rounded-card border border-line bg-white p-8 text-center shadow-card">
            <GitBranch className="mx-auto size-10 text-royal-600" />
            <h1 className="mt-4 text-2xl font-bold text-navy-900">Multi-Branch Operations</h1>
            <p className="mt-2 text-sm text-muted">
              Sign in as a Partner, Franchisor, Branch Manager, or Admin to manage branches and view branch analytics.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button href="/auth" withArrow>Partner Login</Button>
              <Button href="/admin" variant="outlineDark">Admin Panel</Button>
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
              Multi-Branch Network
            </span>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Branch Operations &amp; Analytics
            </h1>
          </div>
          <Button onClick={() => setShowCreate((s) => !s)} size="sm">
            <Plus className="size-4" />
            {showCreate ? "Hide Form" : "Create Branch"}
          </Button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
          {[
            { label: "Total Branches", value: summary.totalBranches },
            { label: "Active Branches", value: summary.activeBranches },
            { label: "Total Revenue", value: `₹${summary.totalRevenue.toLocaleString("en-IN")}` },
            { label: "Total Expenses", value: `₹${summary.totalExpenses.toLocaleString("en-IN")}` },
            { label: "Net Profit", value: `₹${summary.netProfit.toLocaleString("en-IN")}` },
          ].map((k) => (
            <div key={k.label} className="rounded-card border border-line bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-muted">{k.label}</p>
              <p className="mt-1 font-display text-xl font-extrabold text-navy-900">{k.value}</p>
            </div>
          ))}
        </div>

        {msg && (
          <div className="mt-4 rounded-xl border border-royal-200 bg-royal-50 px-4 py-3 text-sm font-medium text-navy-900">
            {msg}
          </div>
        )}

        {showCreate && (
          <form onSubmit={handleCreateBranch} className="mt-6 grid gap-4 rounded-card border border-line bg-white p-6 shadow-sm sm:grid-cols-3">
            <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm">
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Branch Name *" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm">
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <input type="text" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street Address" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <div className="sm:col-span-3">
              <Button type="submit" size="sm">Create Branch</Button>
            </div>
          </form>
        )}

        <div className="mt-6 space-y-4">
          {branches.length === 0 ? (
            <div className="rounded-card border border-line bg-white p-8 text-center text-muted">
              No branches found yet. Create your first branch above.
            </div>
          ) : (
            branches.map((b) => (
              <article key={b.id} className="rounded-card border border-line bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <span className="font-mono text-xs font-bold text-royal-600">{b.code}</span>
                    <h2 className="text-lg font-bold text-navy-900">{b.name}</h2>
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      <MapPin className="size-3.5 text-royal-600" />
                      {b.brand_name} • {b.city}{b.state ? `, ${b.state}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={b.status}
                      onChange={(e) => void handleStatusChange(b.id, e.target.value)}
                      className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold uppercase text-navy-900"
                    >
                      <option value="planned">Planned</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="closed">Closed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setPeriodMonth(new Date().toISOString().slice(0, 7));
                        setPerfBranchId(perfBranchId === b.id ? null : b.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-royal-50 px-3 py-1.5 text-xs font-semibold text-royal-700"
                    >
                      <BarChart3 className="size-3.5" /> Log Performance
                    </button>
                    {managers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMgrBranchId(mgrBranchId === b.id ? null : b.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy-900"
                      >
                        <UserPlus className="size-3.5" /> Assign Manager
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface p-3.5 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-muted">Revenue</span>
                    <p className="font-bold text-navy-900">₹{b.analytics.totalRevenue.toLocaleString("en-IN")}</p>
                  </div>
                  <div>
                    <span className="text-muted">Expenses</span>
                    <p className="font-bold text-navy-900">₹{b.analytics.totalExpenses.toLocaleString("en-IN")}</p>
                  </div>
                  <div>
                    <span className="text-muted">Net Profit</span>
                    <p className="font-bold text-emerald-700">₹{b.analytics.netProfit.toLocaleString("en-IN")}</p>
                  </div>
                  <div>
                    <span className="text-muted">Managers</span>
                    <p className="font-bold text-navy-900">
                      {b.managers.length > 0 ? b.managers.map((m) => m.full_name).join(", ") : "Unassigned"}
                    </p>
                  </div>
                </div>

                {mgrBranchId === b.id && (
                  <form onSubmit={handleAssignManager} className="mt-3 flex flex-wrap gap-2 rounded-xl border border-line bg-royal-50/40 p-3">
                    <select value={mgrUserId} onChange={(e) => setMgrUserId(e.target.value)} className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-xs">
                      {managers.map((m) => (
                        <option key={m.id} value={m.id}>{m.full_name} ({m.email} • {m.role})</option>
                      ))}
                    </select>
                    <Button type="submit" size="sm">Assign</Button>
                  </form>
                )}

                {perfBranchId === b.id && (
                  <form onSubmit={handleLogPerf} className="mt-3 grid gap-3 rounded-xl border border-royal-200 bg-royal-50/40 p-4 sm:grid-cols-5">
                    <input type="month" required value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                    <input type="number" required value={revenue} onChange={(e) => setRevenue(e.target.value)} placeholder="Revenue (₹)" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                    <input type="number" required value={expenses} onChange={(e) => setExpenses(e.target.value)} placeholder="Expenses (₹)" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                    <input type="number" value={customers} onChange={(e) => setCustomers(e.target.value)} placeholder="Customers" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                    <Button type="submit" size="sm">Save Month</Button>
                    <input type="text" value={perfNotes} onChange={(e) => setPerfNotes(e.target.value)} placeholder="Notes (optional)" className="rounded-xl border border-line bg-white px-3 py-2 text-xs sm:col-span-5" />
                  </form>
                )}
              </article>
            ))
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
