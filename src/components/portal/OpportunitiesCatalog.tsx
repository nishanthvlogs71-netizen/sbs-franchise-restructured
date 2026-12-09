"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  FileText,
  IndianRupee,
  MapPin,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Button from "@/components/ui/Button";
import {
  apiFetchJson,
  getStoredPortalToken,
  getStoredPortalUser,
  phpApiEndpoint,
} from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";

export type BrandPackage = {
  id: number;
  brand_id: number;
  name: string;
  investment_amount: string | null;
  franchise_fee: string | null;
  inclusions: string | null;
  is_active: number;
};

export type BrandAsset = {
  id: number;
  brand_id: number;
  asset_type: "logo" | "cover" | "gallery" | "brochure" | "document";
  original_name: string;
  mime_type: string;
  alt_text: string | null;
};

export type FranchiseBrand = {
  id: number;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  category_id: number | null;
  category_name: string | null;
  min_investment: string | null;
  max_investment: string | null;
  investment_summary: string | null;
  royalty_percent: string | null;
  support_summary: string | null;
  headquarters_city: string | null;
  space_required_sqft: number | null;
  franchisor_company: string | null;
  packages: BrandPackage[];
  assets: BrandAsset[];
};

export type Category = { id: number; name: string; slug: string };

export default function OpportunitiesCatalog() {
  const [brands, setBrands] = useState<FranchiseBrand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick Apply modal
  const [applyBrand, setApplyBrand] = useState<FranchiseBrand | null>(null);
  const [applyPackageId, setApplyPackageId] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [proposedLocation, setProposedLocation] = useState("");
  const [budgetRange, setBudgetRange] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [applyResult, setApplyResult] = useState<string | null>(null);

  const fetchBrandsData = useCallback(async () => {
    const q = new URLSearchParams();
    if (search.trim()) q.set("search", search.trim());
    if (categoryId) q.set("category_id", categoryId);
    return apiFetchJson<{
      success: boolean;
      brands: FranchiseBrand[];
      categories: Category[];
    }>(`/api/brands.php?${q.toString()}`);
  }, [search, categoryId]);

  useEffect(() => {
    let cancelled = false;
    fetchBrandsData()
      .then((data) => {
        if (!cancelled) {
          setBrands(data.brands || []);
          setCategories(data.categories || []);
          setErrorMsg(null);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(
            friendlyErrorMessage(err, "/api/brands.php", "Unable to load catalog.")
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchBrandsData]);

  const openApplyModal = (brand: FranchiseBrand, pkgId?: number) => {
    const user = getStoredPortalUser();
    setApplyBrand(brand);
    setApplyPackageId(
      pkgId ? String(pkgId) : brand.packages[0] ? String(brand.packages[0].id) : ""
    );
    setFullName(user?.fullName || "");
    setEmail(user?.email || "");
    setPhone(user?.phone || "");
    setApplyResult(null);
    setErrorMsg(null);
  };

  const submitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyBrand) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchJson<{
        success: boolean;
        referenceCode: string;
        message: string;
      }>("/api/applications.php", {
        method: "POST",
        token: getStoredPortalToken(),
        body: {
          brandId: applyBrand.id,
          packageId: applyPackageId || null,
          fullName,
          email,
          phone,
          city,
          state: stateName,
          proposedLocation,
          budgetRange,
          message,
        },
      });
      setApplyResult(
        `Application ${res.referenceCode} submitted! ${res.message}`
      );
    } catch (err) {
      setErrorMsg(
        friendlyErrorMessage(
          err,
          "/api/applications.php",
          "Application submission failed."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />
      <main className="flex-1">
        <section className="bg-brand-gradient py-12 text-white">
          <div className="container-page flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/20 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-gold-300">
                <Building2 className="size-3.5" />
                Live MySQL Franchise Directory
              </span>
              <h1 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
                Franchise Opportunities &amp; Packages
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-royal-100/85 sm:text-base">
                Browse verified SBS Technologies and registered partner brands,
                compare investment tiers, and apply directly online.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button href="/ai-tools" variant="primary" size="sm">
                <Sparkles className="size-4" />
                AI Budget Matchmaker
              </Button>
              <Button href="/franchisee" variant="outline" size="sm">
                Track My Applications
              </Button>
            </div>
          </div>
        </section>

        <section className="container-page py-8 sm:py-10">
          <div className="grid gap-3 rounded-card border border-line bg-white p-4 shadow-sm sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search franchise brands, software, training, POS..."
                className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-navy-900 outline-none focus:border-royal-600"
              />
            </div>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900 outline-none focus:border-royal-600"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-card border border-line bg-white p-6"
                />
              ))}
            </div>
          ) : brands.length === 0 ? (
            <div className="mt-8 rounded-card border border-line bg-white p-8 text-center text-muted">
              No matching franchise brands found.
            </div>
          ) : (
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              {brands.map((brand) => {
                const cover = brand.assets.find(
                  (a) => a.asset_type === "cover" || a.asset_type === "logo"
                );
                const brochures = brand.assets.filter(
                  (a) => a.asset_type === "brochure" || a.asset_type === "document"
                );
                return (
                  <article
                    key={brand.id}
                    className="flex flex-col justify-between rounded-card border border-line bg-white p-6 shadow-card transition hover:border-royal-300"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <span className="inline-block rounded-full bg-royal-50 px-3 py-1 text-xs font-semibold text-royal-700">
                            {brand.category_name || "Technology Franchise"}
                          </span>
                          <h2 className="mt-2.5 text-xl font-bold text-navy-900">
                            {brand.name}
                          </h2>
                          {brand.tagline && (
                            <p className="mt-1 text-xs font-semibold text-gold-700">
                              {brand.tagline}
                            </p>
                          )}
                        </div>
                        {cover && (
                          <Image
                            src={phpApiEndpoint(`/api/file.php?type=brand&id=${cover.id}`)}
                            alt={cover.alt_text || brand.name}
                            width={64}
                            height={64}
                            unoptimized
                            className="size-16 shrink-0 rounded-xl border border-line object-cover"
                          />
                        )}
                      </div>

                      {brand.description && (
                        <p className="mt-3 text-sm leading-relaxed text-muted">
                          {brand.description}
                        </p>
                      )}

                      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface p-3.5 text-xs">
                        <div>
                          <span className="font-semibold text-muted">
                            Investment Range
                          </span>
                          <p className="mt-0.5 flex items-center gap-1 font-bold text-navy-900">
                            <IndianRupee className="size-3.5 text-royal-600" />
                            {brand.min_investment
                              ? `₹${Number(brand.min_investment).toLocaleString("en-IN")}`
                              : "Flexible"}
                            {brand.max_investment
                              ? ` – ₹${Number(brand.max_investment).toLocaleString("en-IN")}`
                              : ""}
                          </p>
                        </div>
                        <div>
                          <span className="font-semibold text-muted">
                            HQ / Space
                          </span>
                          <p className="mt-0.5 flex items-center gap-1 font-bold text-navy-900">
                            <MapPin className="size-3.5 text-royal-600" />
                            {brand.headquarters_city || "India"}
                            {brand.space_required_sqft
                              ? ` • ${brand.space_required_sqft} sq.ft`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {brand.packages.length > 0 && (
                        <div className="mt-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-muted">
                            Packages ({brand.packages.length})
                          </p>
                          <div className="mt-2 space-y-2">
                            {brand.packages.map((pkg) => (
                              <div
                                key={pkg.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3.5 py-2 text-xs"
                              >
                                <div>
                                  <span className="font-bold text-navy-900">
                                    {pkg.name}
                                  </span>
                                  {pkg.investment_amount && (
                                    <span className="ml-2 font-semibold text-royal-700">
                                      ₹
                                      {Number(
                                        pkg.investment_amount
                                      ).toLocaleString("en-IN")}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openApplyModal(brand, pkg.id)}
                                  className="rounded-full bg-royal-50 px-3 py-1 font-semibold text-royal-700 hover:bg-royal-100"
                                >
                                  Select &amp; Apply
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {brochures.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {brochures.map((doc) => (
                            <a
                              key={doc.id}
                              href={phpApiEndpoint(
                                `/api/file.php?type=brand&id=${doc.id}&download=1`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-navy-900 hover:border-royal-300"
                            >
                              <FileText className="size-3.5 text-royal-600" />
                              {doc.original_name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-line pt-4">
                      <Button
                        onClick={() => openApplyModal(brand)}
                        size="sm"
                        withArrow
                      >
                        Apply for Franchise
                      </Button>
                      <Button
                        href={`/ai-tools?brandId=${brand.id}`}
                        variant="outlineDark"
                        size="sm"
                      >
                        Estimate ROI
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {applyBrand && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-card bg-white p-6 shadow-card-hover">
            <div className="flex items-start justify-between border-b border-line pb-3">
              <div>
                <p className="text-xs font-bold uppercase text-royal-600">
                  Franchise Application
                </p>
                <h3 className="text-lg font-bold text-navy-900">
                  {applyBrand.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setApplyBrand(null)}
                className="rounded-lg p-1 text-muted hover:bg-surface"
              >
                <X className="size-5" />
              </button>
            </div>

            {applyResult ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <p className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="size-5 text-emerald-700" />
                    {applyResult}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button href="/franchisee" size="sm" withArrow>
                    Open Franchisee Portal &amp; Upload Docs
                  </Button>
                  <Button
                    variant="outlineDark"
                    size="sm"
                    onClick={() => setApplyBrand(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitApplication} className="mt-4 space-y-3.5">
                {applyBrand.packages.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold uppercase text-muted">
                      Package Tier
                    </label>
                    <select
                      value={applyPackageId}
                      onChange={(e) => setApplyPackageId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                    >
                      {applyBrand.packages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}{" "}
                          {p.investment_amount
                            ? `(₹${Number(p.investment_amount).toLocaleString("en-IN")})`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full Name *"
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                  />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone Number *"
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address *"
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                  />
                  <input
                    type="text"
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    placeholder="Available Budget (e.g. 500000)"
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Target City *"
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                  />
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State"
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                  />
                </div>
                <input
                  type="text"
                  value={proposedLocation}
                  onChange={(e) => setProposedLocation(e.target.value)}
                  placeholder="Proposed Territory / Office Address"
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                />
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Relevant business/IT experience & notes..."
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy-900"
                />
                {!getStoredPortalToken() && (
                  <p className="text-xs text-muted">
                    Tip:{" "}
                    <Link href="/auth" className="font-semibold text-royal-600 underline">
                      Sign in first
                    </Link>{" "}
                    so this application appears in your Franchisee Portal for document uploads.
                  </p>
                )}
                {errorMsg && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}
                <Button type="submit" fullWidth loading={submitting}>
                  Submit Application
                </Button>
              </form>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
