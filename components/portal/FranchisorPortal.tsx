"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Building2,
  ClipboardCheck,
  ImagePlus,
  Package,
  Plus,
  Trash2,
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
  phpApiEndpoint,
  type PortalUser,
} from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";
import type { Category, FranchiseBrand } from "@/components/portal/OpportunitiesCatalog";

type FranchisorApp = {
  id: number;
  reference_code: string;
  brand_name: string | null;
  package_name: string | null;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  state: string | null;
  budget_range: string | null;
  message: string | null;
  status: string;
  submitted_at: string;
  documents: { id: number; original_name: string; verification_status: string }[];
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

export default function FranchisorPortal() {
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

  const [tab, setTab] = useState<"brands" | "applications" | "create">("brands");
  const [brands, setBrands] = useState<FranchiseBrand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [apps, setApps] = useState<FranchisorApp[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Create brand form
  const [bName, setBName] = useState("");
  const [bCat, setBCat] = useState("");
  const [bTagline, setBTagline] = useState("");
  const [bDesc, setBDesc] = useState("");
  const [bMinInv, setBMinInv] = useState("100000");
  const [bMaxInv, setBMaxInv] = useState("1000000");
  const [bRoyalty, setBRoyalty] = useState("10");
  const [bHq, setBHq] = useState("");
  const [bSqft, setBSqft] = useState("300");
  const [bSupport, setBSupport] = useState("");

  // Add package inline
  const [pkgBrandId, setPkgBrandId] = useState<number | null>(null);
  const [pkgName, setPkgName] = useState("");
  const [pkgInv, setPkgInv] = useState("");
  const [pkgFee, setPkgFee] = useState("");
  const [pkgInc, setPkgInc] = useState("");

  // Upload asset inline
  const [assetBrandId, setAssetBrandId] = useState<number | null>(null);
  const [assetType, setAssetType] = useState("logo");
  const [assetFile, setAssetFile] = useState<File | null>(null);

  // Review app note
  const [reviewNote, setReviewNote] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async (authToken: string) => {
    return Promise.all([
      apiFetchJson<{ success: boolean; brands: FranchiseBrand[]; categories: Category[] }>(
        "/api/brands.php?scope=mine",
        { token: authToken }
      ),
      apiFetchJson<{ success: boolean; applications: FranchisorApp[] }>("/api/applications.php", {
        token: authToken,
      }),
    ]);
  }, []);

  const applyData = useCallback(
    ([bRes, aRes]: Awaited<ReturnType<typeof fetchData>>) => {
      setBrands(bRes.brands || []);
      setCategories(bRes.categories || []);
      if ((bRes.categories || []).length > 0 && !bCat) {
        setBCat(String(bRes.categories[0].id));
      }
      setApps(aRes.applications || []);
    },
    [bCat]
  );

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchData(token);
      applyData(res);
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/brands.php", "Unable to load franchisor workspace."));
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
          setMsg(friendlyErrorMessage(err, "/api/brands.php", "Unable to load franchisor workspace."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, fetchData, applyData]);

  const handleCreateBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || submitting) return;
    setMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetchJson<{ success: boolean; message: string }>("/api/brands.php", {
        method: "POST",
        token,
        body: {
          name: bName,
          categoryId: bCat || null,
          tagline: bTagline,
          description: bDesc,
          minInvestment: bMinInv,
          maxInvestment: bMaxInv,
          royaltyPercent: bRoyalty,
          headquartersCity: bHq,
          spaceRequiredSqft: bSqft,
          supportSummary: bSupport,
        },
      });
      setMsg(res.message);
      setBName("");
      setBTagline("");
      setBDesc("");
      setTab("brands");
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/brands.php", "Brand creation failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !pkgBrandId || submitting) return;
    setSubmitting(true);
    try {
      await apiFetchJson("/api/brands.php", {
        method: "POST",
        token,
        body: {
          action: "package",
          brandId: pkgBrandId,
          name: pkgName,
          investmentAmount: pkgInv,
          franchiseFee: pkgFee,
          inclusions: pkgInc,
        },
      });
      setMsg("Package added.");
      setPkgBrandId(null);
      setPkgName("");
      setPkgInv("");
      setPkgFee("");
      setPkgInc("");
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/brands.php", "Failed to add package."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !assetBrandId || !assetFile || submitting) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("brandId", String(assetBrandId));
      fd.append("assetType", assetType);
      fd.append("file", assetFile);
      const res = await apiFetchJson<{ success: boolean; message: string }>("/api/brand-assets.php", {
        method: "POST",
        token,
        formData: fd,
      });
      setMsg(res.message);
      setAssetBrandId(null);
      setAssetFile(null);
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/brand-assets.php", "Asset upload failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewApp = async (appId: number, status: string) => {
    if (!token) return;
    try {
      await apiFetchJson("/api/applications.php", {
        method: "PATCH",
        token,
        body: {
          id: appId,
          status,
          note: reviewNote[appId] || `Reviewed by franchisor (${status})`,
          isInternal: false,
        },
      });
      setMsg("Application review recorded.");
      await loadData();
    } catch (err) {
      setMsg(friendlyErrorMessage(err, "/api/applications.php", "Review update failed."));
    }
  };

  if (!token || !user || user.role !== "franchisor") {
    return (
      <div className="flex min-h-screen flex-col bg-surface">
        <Navbar />
        <main className="container-page flex flex-1 items-center justify-center py-16">
          <div className="max-w-md rounded-card border border-line bg-white p-8 text-center shadow-card">
            <Building2 className="mx-auto size-10 text-royal-600" />
            <h1 className="mt-4 text-2xl font-bold text-navy-900">Franchisor Portal</h1>
            <p className="mt-2 text-sm text-muted">
              Sign in with a <strong>Franchisor</strong> account to create brands,
              manage investment packages, upload media, and review applications.
            </p>
            <div className="mt-6">
              <Button href="/auth" withArrow>
                Sign In / Register as Franchisor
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
              Franchisor Brand Portal
            </span>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              {user.fullName}
            </h1>
            <p className="mt-1 text-xs text-royal-100/80 sm:text-sm">
              Manage your franchise brands, packages, brochures, and incoming applications
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setTab("create")} size="sm" variant="primary">
              <Plus className="size-4" />
              New Brand
            </Button>
            <Button href="/branches" size="sm" variant="outline">
              Manage Branches
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[
            { label: "My Brands", value: brands.length },
            { label: "Total Packages", value: brands.reduce((s, b) => s + b.packages.length, 0) },
            { label: "Brand Media / Docs", value: brands.reduce((s, b) => s + b.assets.length, 0) },
            { label: "Applications Received", value: apps.length },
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

        <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
          {[
            { id: "brands", label: `My Brands (${brands.length})`, icon: Package },
            { id: "applications", label: `Applications (${apps.length})`, icon: ClipboardCheck },
            { id: "create", label: "Create Franchise Brand", icon: Plus },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sm:text-sm ${
                  tab === t.id ? "bg-navy-900 text-gold-300" : "bg-white text-muted hover:text-navy-900"
                }`}
              >
                <Icon className="size-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "brands" && (
          <div className="mt-6 space-y-5">
            {brands.length === 0 ? (
              <div className="rounded-card border border-line bg-white p-8 text-center">
                <p className="text-muted">You haven&apos;t created a franchise brand yet.</p>
                <div className="mt-4">
                  <Button onClick={() => setTab("create")} size="sm" withArrow>
                    Create Your First Franchise Brand
                  </Button>
                </div>
              </div>
            ) : (
              brands.map((brand) => (
                <article key={brand.id} className="rounded-card border border-line bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold text-royal-700">
                        {brand.category_name || "Franchise"}
                      </span>
                      <h2 className="mt-2 text-xl font-bold text-navy-900">{brand.name}</h2>
                      <p className="text-xs text-muted">
                        Investment: ₹{Number(brand.min_investment || 0).toLocaleString("en-IN")} – ₹{Number(brand.max_investment || 0).toLocaleString("en-IN")} • Royalty: {brand.royalty_percent ?? 0}%
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPkgBrandId(pkgBrandId === brand.id ? null : brand.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-royal-200 bg-royal-50 px-3 py-1.5 text-xs font-semibold text-royal-700"
                      >
                        <Plus className="size-3.5" /> Add Package
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssetBrandId(assetBrandId === brand.id ? null : brand.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy-900"
                      >
                        <ImagePlus className="size-3.5" /> Upload Image / Doc
                      </button>
                    </div>
                  </div>

                  {pkgBrandId === brand.id && (
                    <form onSubmit={handleAddPackage} className="mt-4 grid gap-3 rounded-xl border border-royal-200 bg-royal-50/40 p-4 sm:grid-cols-2">
                      <input type="text" required value={pkgName} onChange={(e) => setPkgName(e.target.value)} placeholder="Package Name (e.g. Gold Tier)" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                      <input type="number" required value={pkgInv} onChange={(e) => setPkgInv(e.target.value)} placeholder="Total Investment (₹)" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                      <input type="number" value={pkgFee} onChange={(e) => setPkgFee(e.target.value)} placeholder="Franchise Fee (₹)" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                      <input type="text" value={pkgInc} onChange={(e) => setPkgInc(e.target.value)} placeholder="Inclusions summary" className="rounded-xl border border-line bg-white px-3 py-2 text-xs" />
                      <div className="sm:col-span-2">
                        <Button type="submit" size="sm" loading={submitting}>Save Package</Button>
                      </div>
                    </form>
                  )}

                  {assetBrandId === brand.id && (
                    <form onSubmit={handleUploadAsset} className="mt-4 grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
                      <select value={assetType} onChange={(e) => setAssetType(e.target.value)} className="rounded-xl border border-line bg-white px-3 py-2 text-xs">
                        <option value="logo">Brand Logo (Image)</option>
                        <option value="cover">Cover Banner (Image)</option>
                        <option value="gallery">Gallery Image</option>
                        <option value="brochure">Franchise Brochure (PDF/Doc)</option>
                        <option value="document">Brand Document</option>
                      </select>
                      <input type="file" required onChange={(e) => setAssetFile(e.target.files?.[0] ?? null)} className="text-xs" />
                      <Button type="submit" size="sm" loading={submitting}>Upload Asset</Button>
                    </form>
                  )}

                  {brand.packages.length > 0 && (
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {brand.packages.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-bold text-navy-900">{p.name}</p>
                            <p className="text-muted">₹{Number(p.investment_amount || 0).toLocaleString("en-IN")}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void apiFetchJson(`/api/brands.php?packageId=${p.id}`, { method: "DELETE", token })
                                .then(() => loadData())
                                .catch((err) => setMsg(friendlyErrorMessage(err, "/api/brands.php", "Failed to delete package.")))
                            }
                            className="text-red-500 hover:text-red-700"
                            title="Delete package"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {brand.assets.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {brand.assets.map((a) => (
                        <a
                          key={a.id}
                          href={phpApiEndpoint(`/api/file.php?type=brand&id=${a.id}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-line bg-surface px-3 py-1 text-xs font-medium text-royal-700"
                        >
                          [{a.asset_type}] {a.original_name}
                        </a>
                      ))}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {tab === "applications" && (
          <div className="mt-6 space-y-4">
            {apps.length === 0 ? (
              <div className="rounded-card border border-line bg-white p-8 text-center text-muted">
                No applications received for your brands yet.
              </div>
            ) : (
              apps.map((app) => (
                <div key={app.id} className="rounded-card border border-line bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-royal-600">{app.reference_code}</span>
                      <h3 className="text-lg font-bold text-navy-900">{app.full_name}</h3>
                      <p className="text-xs text-muted">{app.email} • {app.phone} • {app.city}</p>
                    </div>
                    <span className="rounded-full bg-royal-50 px-3 py-1 text-xs font-bold uppercase text-royal-700">
                      {app.status.replace("_", " ")}
                    </span>
                  </div>
                  {app.documents.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {app.documents.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => void downloadProtectedFile(`/api/file.php?type=document&id=${d.id}`, token, d.original_name)}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-royal-700 hover:bg-royal-50"
                        >
                          {d.original_name} ({d.verification_status})
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    <input
                      type="text"
                      value={reviewNote[app.id] || ""}
                      onChange={(e) => setReviewNote((p) => ({ ...p, [app.id]: e.target.value }))}
                      placeholder="Add franchisor review note..."
                      className="flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs"
                    />
                    <Button size="sm" variant="secondary" onClick={() => void handleReviewApp(app.id, "under_review")}>
                      Mark Under Review
                    </Button>
                    <Button size="sm" variant="outlineDark" onClick={() => void handleReviewApp(app.id, "documents_requested")}>
                      Request Docs
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "create" && (
          <form onSubmit={handleCreateBrand} className="mt-6 max-w-2xl space-y-4 rounded-card border border-line bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-navy-900">Create New Franchise Brand</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <input type="text" required value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Brand Name *" className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
              <select value={bCat} onChange={(e) => setBCat(e.target.value)} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <input type="text" value={bTagline} onChange={(e) => setBTagline(e.target.value)} placeholder="Brand Tagline" className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <textarea rows={3} value={bDesc} onChange={(e) => setBDesc(e.target.value)} placeholder="Franchise overview & business model..." className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <div className="grid gap-4 sm:grid-cols-4">
              <input type="number" value={bMinInv} onChange={(e) => setBMinInv(e.target.value)} placeholder="Min Inv (₹)" className="rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
              <input type="number" value={bMaxInv} onChange={(e) => setBMaxInv(e.target.value)} placeholder="Max Inv (₹)" className="rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
              <input type="number" value={bRoyalty} onChange={(e) => setBRoyalty(e.target.value)} placeholder="Royalty %" className="rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
              <input type="number" value={bSqft} onChange={(e) => setBSqft(e.target.value)} placeholder="Space sq.ft" className="rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
            </div>
            <input type="text" value={bHq} onChange={(e) => setBHq(e.target.value)} placeholder="Headquarters City" className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <textarea rows={2} value={bSupport} onChange={(e) => setBSupport(e.target.value)} placeholder="Training & Support Provided..." className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
            <Button type="submit" loading={submitting} withArrow>Publish Franchise Brand</Button>
          </form>
        )}
      </main>
      <Footer />
    </div>
  );
}
