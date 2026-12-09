"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calculator,
  Compass,
  MapPin,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import Button from "@/components/ui/Button";
import { apiFetchJson, getAnyAuthToken } from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";
import { cn } from "@/lib/cn";
import type { Category, FranchiseBrand } from "@/components/portal/OpportunitiesCatalog";

type Recommendation = {
  brand_id: number;
  brand_name: string;
  category_name: string | null;
  min_investment: number;
  max_investment: number;
  match_score: number;
  reasoning: string;
  matching_packages: { id: number; name: string; investment_amount: string }[];
};

type PredictionResult = {
  isDemo: boolean;
  modeLabel: string;
  disclaimer: string;
  assumptions: string;
  breakdown: {
    franchiseFee: number;
    setupCost: number;
    workingCapital: number;
    totalInitialInvestment: number;
    estimatedMonthlyOperatingExpenses: number;
    projected12MonthRevenue: number;
    projected12MonthOperatingProfit: number;
    estimatedBreakEvenMonths: number | null;
    estimated12MonthRoiPercent: number;
  };
  monthlyProjections: {
    month: number;
    predicted_revenue: number;
    predicted_expenses: number;
    predicted_profit: number;
    cumulative_cashflow: number;
  }[];
};

type LocationAnalysis = {
  isDemo: boolean;
  modeLabel: string;
  analysis: {
    locationLabel: string;
    suitabilityScore: number;
    dataStatus: string;
    dataSource: string;
    population: number | null;
    competitionLevel: string | null;
    footfallScore: number | null;
    existingSbsBranches: number;
    reasoning: string;
  };
};

export default function AiToolsHub() {
  const [tab, setTab] = useState<"recommend" | "predict" | "location">("recommend");
  const [brands, setBrands] = useState<FranchiseBrand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [modeLabel, setModeLabel] = useState("DEMO MODE (Rule-based engine)");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Recommend inputs
  const [budgetMin, setBudgetMin] = useState("100000");
  const [budgetMax, setBudgetMax] = useState("500000");
  const [recCategory, setRecCategory] = useState("");
  const [recCity, setRecCity] = useState("Erode");
  const [recInterests, setRecInterests] = useState("software, AI, ERP");
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [aiNarrative, setAiNarrative] = useState<string | null>(null);

  // Predict inputs
  const [predBrandId, setPredBrandId] = useState("");
  const [predPkgId, setPredPkgId] = useState("");
  const [predCity, setPredCity] = useState("Coimbatore");
  const [predTier, setPredTier] = useState("tier2");
  const [predCustomInv, setPredCustomInv] = useState("");
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);

  // Location inputs
  const [locCity, setLocCity] = useState("Erode");
  const [locState, setLocState] = useState("Tamil Nadu");
  const [locBrandId, setLocBrandId] = useState("");
  const [locResult, setLocResult] = useState<LocationAnalysis | null>(null);

  useEffect(() => {
    const requestedBrandId =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("brandId")
        : null;

    Promise.all([
      apiFetchJson<{ success: boolean; brands: FranchiseBrand[]; categories: Category[] }>("/api/brands.php"),
      apiFetchJson<{ success: boolean; aiStatus: { mode_label: string } }>("/api/ai-recommend.php"),
    ])
      .then(([bRes, rRes]) => {
        const loadedBrands = bRes.brands || [];
        setBrands(loadedBrands);
        setCategories(bRes.categories || []);
        if (loadedBrands.length > 0) {
          const matched = requestedBrandId
            ? loadedBrands.find((b) => String(b.id) === requestedBrandId)
            : undefined;
          const target = matched ?? loadedBrands[0];
          setPredBrandId(String(target.id));
          setLocBrandId(String(target.id));
          if (target.packages[0]) setPredPkgId(String(target.packages[0].id));
          if (matched) setTab("predict");
        }
        if (rRes.aiStatus?.mode_label) setModeLabel(rRes.aiStatus.mode_label);
      })
      .catch((err: unknown) => {
        setErrorMsg(
          friendlyErrorMessage(err, "/api/brands.php", "Unable to load AI franchise tools data.")
        );
      });
  }, []);

  const runRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchJson<{
        success: boolean;
        modeLabel: string;
        aiNarrative: string | null;
        recommendations: Recommendation[];
      }>("/api/ai-recommend.php", {
        method: "POST",
        token: getAnyAuthToken(),
        body: { budgetMin, budgetMax, categoryId: recCategory, city: recCity, interests: recInterests },
      });
      setModeLabel(res.modeLabel);
      setAiNarrative(res.aiNarrative);
      setRecs(res.recommendations || []);
    } catch (err) {
      setErrorMsg(friendlyErrorMessage(err, "/api/ai-recommend.php", "Recommendation failed."));
    } finally {
      setLoading(false);
    }
  };

  const runPredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchJson<PredictionResult & { success: boolean }>("/api/ai-predict.php", {
        method: "POST",
        token: getAnyAuthToken(),
        body: {
          brandId: predBrandId || null,
          packageId: predPkgId || null,
          city: predCity,
          cityTier: predTier,
          investmentAmount: predCustomInv || null,
        },
      });
      setModeLabel(res.modeLabel);
      setPrediction(res);
    } catch (err) {
      setErrorMsg(friendlyErrorMessage(err, "/api/ai-predict.php", "Prediction failed."));
    } finally {
      setLoading(false);
    }
  };

  const runLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchJson<LocationAnalysis & { success: boolean }>("/api/ai-location.php", {
        method: "POST",
        token: getAnyAuthToken(),
        body: { city: locCity, state: locState, brandId: locBrandId || null },
      });
      setModeLabel(res.modeLabel);
      setLocResult(res);
    } catch (err) {
      setErrorMsg(friendlyErrorMessage(err, "/api/ai-location.php", "Location analysis failed."));
    } finally {
      setLoading(false);
    }
  };

  const selectedPredBrand = brands.find((b) => String(b.id) === predBrandId);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />
      <main className="flex-1">
        <section className="bg-brand-gradient py-12 text-white">
          <div className="container-page">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-400/15 px-3.5 py-1 text-xs font-bold text-gold-300">
              <Bot className="size-3.5" />
              {modeLabel}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
              AI Franchise Intelligence Suite
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-royal-100/85 sm:text-base">
              Match your budget to SBS franchise brands, simulate initial setup &amp;
              projected ROI timelines, and inspect city-level suitability data.
            </p>
          </div>
        </section>

        <section className="container-page py-8 sm:py-10">
          <div className="flex flex-wrap gap-2 border-b border-line pb-3">
            {[
              { id: "recommend", label: "AI Franchise Recommendations", icon: Sparkles },
              { id: "predict", label: "Investment & Revenue Predictor", icon: Calculator },
              { id: "location", label: "Location Intelligence", icon: Compass },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id as typeof tab);
                    setErrorMsg(null);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm",
                    tab === t.id ? "bg-navy-900 text-gold-300" : "bg-white text-muted hover:text-navy-900"
                  )}
                >
                  <Icon className="size-4" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {tab === "recommend" && (
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <form onSubmit={runRecommend} className="space-y-4 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-4">
                <h2 className="text-lg font-bold text-navy-900">Your Criteria</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-muted">Min Budget (₹)</label>
                    <input type="number" value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted">Max Budget (₹)</label>
                    <input type="number" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Preferred Industry</label>
                  <select value={recCategory} onChange={(e) => setRecCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
                    <option value="">Any Technology Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Target City</label>
                  <input type="text" value={recCity} onChange={(e) => setRecCity(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Keywords / Interests</label>
                  <input type="text" value={recInterests} onChange={(e) => setRecInterests(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
                </div>
                <Button type="submit" fullWidth loading={loading}>
                  Find Matching Franchises
                </Button>
              </form>

              <div className="space-y-4 lg:col-span-8">
                {aiNarrative && (
                  <div className="rounded-card border border-royal-200 bg-royal-50 p-4 text-sm text-navy-900">
                    <p className="font-bold text-royal-800">AI Advisor Summary</p>
                    <p className="mt-1 whitespace-pre-wrap">{aiNarrative}</p>
                  </div>
                )}
                {recs.length === 0 ? (
                  <div className="rounded-card border border-line bg-white p-8 text-center text-sm text-muted">
                    Enter your budget and preferences to generate ranked MySQL franchise recommendations.
                  </div>
                ) : (
                  recs.map((r, i) => (
                    <article key={r.brand_id} className="rounded-card border border-line bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase text-royal-600">
                            Rank #{i + 1} • {r.category_name || "Technology"}
                          </span>
                          <h3 className="text-lg font-bold text-navy-900">{r.brand_name}</h3>
                        </div>
                        <span className="rounded-full bg-navy-900 px-3.5 py-1 text-xs font-bold text-gold-300">
                          {r.match_score}% Match
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-muted">{r.reasoning}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                        <span className="font-semibold text-navy-900">
                          Range: ₹{r.min_investment.toLocaleString("en-IN")} – ₹{r.max_investment.toLocaleString("en-IN")}
                        </span>
                        <Button href="/opportunities" size="sm" variant="outlineDark">
                          View Packages
                        </Button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "predict" && (
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <form onSubmit={runPredict} className="space-y-4 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-4">
                <h2 className="text-lg font-bold text-navy-900">Investment Parameters</h2>
                <div>
                  <label className="block text-xs font-semibold text-muted">Franchise Brand</label>
                  <select
                    value={predBrandId}
                    onChange={(e) => {
                      setPredBrandId(e.target.value);
                      const b = brands.find((x) => String(x.id) === e.target.value);
                      setPredPkgId(b?.packages[0] ? String(b.packages[0].id) : "");
                    }}
                    className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Package Tier</label>
                  <select value={predPkgId} onChange={(e) => setPredPkgId(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
                    {(selectedPredBrand?.packages || []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (₹{Number(p.investment_amount || 0).toLocaleString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-muted">City</label>
                    <input type="text" value={predCity} onChange={(e) => setPredCity(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted">Market Tier</label>
                    <select value={predTier} onChange={(e) => setPredTier(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm">
                      <option value="metro">Metro / Tier 1</option>
                      <option value="tier2">Tier 2 City</option>
                      <option value="tier3">Tier 3 Town</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Override Investment (Optional ₹)</label>
                  <input type="number" value={predCustomInv} onChange={(e) => setPredCustomInv(e.target.value)} placeholder="Leave blank for package default" className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
                </div>
                <Button type="submit" fullWidth loading={loading}>
                  <TrendingUp className="size-4" />
                  Calculate Estimated Projection
                </Button>
              </form>

              <div className="space-y-4 lg:col-span-8">
                {!prediction ? (
                  <div className="rounded-card border border-line bg-white p-8 text-center text-sm text-muted">
                    Select a package and city tier to estimate initial setup costs, working capital, break-even timeline, and 12-month projections.
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" />
                      <div>
                        <p className="font-bold uppercase">{prediction.modeLabel} — Estimated Projections Only</p>
                        <p className="mt-1">{prediction.disclaimer}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        { label: "Total Est. Investment", value: `₹${prediction.breakdown.totalInitialInvestment.toLocaleString("en-IN")}` },
                        { label: "Setup + Fee", value: `₹${(prediction.breakdown.setupCost + prediction.breakdown.franchiseFee).toLocaleString("en-IN")}` },
                        { label: "Est. Break-Even", value: prediction.breakdown.estimatedBreakEvenMonths ? `${prediction.breakdown.estimatedBreakEvenMonths} mos` : "18+ mos" },
                        { label: "Est. 12-Mo ROI", value: `${prediction.breakdown.estimated12MonthRoiPercent}%` },
                      ].map((k) => (
                        <div key={k.label} className="rounded-card border border-line bg-white p-4 shadow-sm">
                          <p className="text-[0.7rem] font-semibold uppercase text-muted">{k.label}</p>
                          <p className="mt-1 font-display text-lg font-extrabold text-navy-900">{k.value}</p>
                        </div>
                      ))}
                    </div>

                    <div className="overflow-hidden rounded-card border border-line bg-white shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-line bg-surface font-semibold uppercase text-muted">
                            <tr>
                              <th className="px-4 py-3">Month</th>
                              <th className="px-4 py-3">Est. Revenue</th>
                              <th className="px-4 py-3">Est. Expenses</th>
                              <th className="px-4 py-3">Est. Profit</th>
                              <th className="px-4 py-3">Cumulative</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {prediction.monthlyProjections.map((m) => (
                              <tr key={m.month}>
                                <td className="px-4 py-2.5 font-bold text-navy-900">Month {m.month}</td>
                                <td className="px-4 py-2.5">₹{m.predicted_revenue.toLocaleString("en-IN")}</td>
                                <td className="px-4 py-2.5">₹{m.predicted_expenses.toLocaleString("en-IN")}</td>
                                <td className={cn("px-4 py-2.5 font-semibold", m.predicted_profit >= 0 ? "text-emerald-700" : "text-red-600")}>
                                  ₹{m.predicted_profit.toLocaleString("en-IN")}
                                </td>
                                <td className="px-4 py-2.5">₹{m.cumulative_cashflow.toLocaleString("en-IN")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === "location" && (
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <form onSubmit={runLocation} className="space-y-4 rounded-card border border-line bg-white p-6 shadow-sm lg:col-span-4">
                <h2 className="text-lg font-bold text-navy-900">Territory Check</h2>
                <input type="text" required value={locCity} onChange={(e) => setLocCity(e.target.value)} placeholder="City (e.g. Erode, Coimbatore, Chennai)" className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
                <input type="text" value={locState} onChange={(e) => setLocState(e.target.value)} placeholder="State" className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm" />
                <select value={locBrandId} onChange={(e) => setLocBrandId(e.target.value)} className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm">
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <Button type="submit" fullWidth loading={loading}>
                  <MapPin className="size-4" />
                  Analyze Location
                </Button>
              </form>

              <div className="lg:col-span-8">
                {!locResult ? (
                  <div className="rounded-card border border-line bg-white p-8 text-center text-sm text-muted">
                    Enter a city to check stored demographic indicators, existing SBS branch presence, and suitability score. Cities without verified datasets are transparently marked unavailable.
                  </div>
                ) : (
                  <div className="rounded-card border border-line bg-white p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                      <div>
                        <span className="text-xs font-bold uppercase text-royal-600">{locResult.analysis.dataStatus}</span>
                        <h3 className="text-xl font-bold text-navy-900">{locResult.analysis.locationLabel}</h3>
                      </div>
                      <span className="rounded-full bg-navy-900 px-4 py-1.5 text-sm font-bold text-gold-300">
                        Suitability: {locResult.analysis.suitabilityScore}/100
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                      <div className="rounded-xl bg-surface p-3">
                        <span className="text-muted">Population</span>
                        <p className="mt-0.5 font-bold text-navy-900">
                          {locResult.analysis.population ? locResult.analysis.population.toLocaleString("en-IN") : "Unavailable"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <span className="text-muted">Competition</span>
                        <p className="mt-0.5 font-bold uppercase text-navy-900">
                          {locResult.analysis.competitionLevel || "Unavailable"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <span className="text-muted">Footfall Index</span>
                        <p className="mt-0.5 font-bold text-navy-900">
                          {locResult.analysis.footfallScore ?? "Unavailable"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-surface p-3">
                        <span className="text-muted">SBS Branches</span>
                        <p className="mt-0.5 font-bold text-navy-900">{locResult.analysis.existingSbsBranches}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm text-navy-900">{locResult.analysis.reasoning}</p>
                    <p className="mt-2 text-xs text-muted">Data source: {locResult.analysis.dataSource}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
