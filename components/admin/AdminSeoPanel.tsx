"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { apiFetchJson, phpApiEndpoint } from "@/lib/phpApi";
import { friendlyErrorMessage } from "@/lib/apiErrors";
import { cn } from "@/lib/cn";

type SeoPage = {
  id: number;
  page_path: string;
  meta_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  robots: string;
  schema_json: string | null;
  in_sitemap: number;
  seo_score: string | null;
  last_analyzed_at: string | null;
};

type SeoKeyword = {
  id: number;
  page_id: number | null;
  keyword: string;
  priority: string;
  source: string;
};

type SeoIssue = {
  id: number;
  page_id: number;
  issue_type: string;
  severity: "info" | "warning" | "critical";
  description: string;
  suggestion: string | null;
  status: "open" | "fixed" | "ignored";
};

type SeoSuggestion = {
  id: number;
  page_id: number;
  field_name: string;
  current_value: string | null;
  suggested_value: string;
  status: "pending" | "applied" | "dismissed";
};

export default function AdminSeoPanel({
  token,
  onStatusMsg,
}: {
  token: string;
  onStatusMsg: (m: string) => void;
}) {
  const [summary, setSummary] = useState({
    totalPages: 0,
    averageScore: 0,
    openIssues: 0,
    totalKeywords: 0,
    sitemapCount: 0,
  });
  const [modeLabel, setModeLabel] = useState("DEMO MODE");
  const [pages, setPages] = useState<SeoPage[]>([]);
  const [keywords, setKeywords] = useState<SeoKeyword[]>([]);
  const [issues, setIssues] = useState<SeoIssue[]>([]);
  const [suggestions, setSuggestions] = useState<SeoSuggestion[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // Edit form
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDesc, setMetaDesc] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [ogTitle, setOgTitle] = useState("");
  const [ogDesc, setOgDesc] = useState("");
  const [robots, setRobots] = useState("index,follow");
  const [schemaJson, setSchemaJson] = useState("");
  const [inSitemap, setInSitemap] = useState(true);

  // New page & keyword
  const [newPath, setNewPath] = useState("");
  const [newKeyword, setNewKeyword] = useState("");
  const [newKwPriority, setNewKwPriority] = useState("high");

  const fetchSeo = useCallback(async () => {
    return apiFetchJson<{
      success: boolean;
      aiStatus: { mode_label: string };
      summary: {
        totalPages: number;
        averageScore: number;
        openIssues: number;
        totalKeywords: number;
        sitemapCount: number;
      };
      pages: SeoPage[];
      keywords: SeoKeyword[];
      issues: SeoIssue[];
      suggestions: SeoSuggestion[];
    }>("/api/seo.php", { token });
  }, [token]);

  const applySeo = useCallback(
    (res: Awaited<ReturnType<typeof fetchSeo>>) => {
      setModeLabel(res.aiStatus?.mode_label || "DEMO MODE");
      setSummary(res.summary);
      setPages(res.pages || []);
      setKeywords(res.keywords || []);
      setIssues(res.issues || []);
      setSuggestions(res.suggestions || []);

      const activeId = selectedId ?? res.pages?.[0]?.id ?? null;
      if (activeId) {
        const pg = (res.pages || []).find((p) => p.id === activeId);
        if (pg) {
          setSelectedId(pg.id);
          setMetaTitle(pg.meta_title || "");
          setMetaDesc(pg.meta_description || "");
          setCanonicalUrl(pg.canonical_url || "");
          setOgTitle(pg.og_title || "");
          setOgDesc(pg.og_description || "");
          setRobots(pg.robots || "index,follow");
          setSchemaJson(pg.schema_json || "");
          setInSitemap(Boolean(pg.in_sitemap));
        }
      }
    },
    [selectedId]
  );

  const loadSeo = useCallback(async () => {
    try {
      const res = await fetchSeo();
      applySeo(res);
    } catch (err) {
      onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Unable to load SEO data."));
    }
  }, [fetchSeo, applySeo, onStatusMsg]);

  useEffect(() => {
    let cancelled = false;
    fetchSeo()
      .then((res) => {
        if (!cancelled) applySeo(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Unable to load SEO data."));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSeo, applySeo, onStatusMsg]);

  const selectPage = (pg: SeoPage) => {
    setSelectedId(pg.id);
    setMetaTitle(pg.meta_title || "");
    setMetaDesc(pg.meta_description || "");
    setCanonicalUrl(pg.canonical_url || "");
    setOgTitle(pg.og_title || "");
    setOgDesc(pg.og_description || "");
    setRobots(pg.robots || "index,follow");
    setSchemaJson(pg.schema_json || "");
    setInSitemap(Boolean(pg.in_sitemap));
  };

  const handleAnalyze = async (pageId: number) => {
    setAnalyzing(true);
    try {
      const res = await apiFetchJson<{ success: boolean; analysis: { summary: string } }>("/api/seo.php", {
        method: "POST",
        token,
        body: { action: "analyze", pageId },
      });
      onStatusMsg(res.analysis?.summary || "SEO analysis completed.");
      await loadSeo();
    } catch (err) {
      onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "SEO analysis failed."));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    try {
      await apiFetchJson("/api/seo.php", {
        method: "PATCH",
        token,
        body: {
          action: "update_page",
          id: selectedId,
          metaTitle,
          metaDescription: metaDesc,
          canonicalUrl,
          ogTitle,
          ogDescription: ogDesc,
          robots,
          schemaJson,
          inSitemap,
        },
      });
      onStatusMsg("SEO metadata saved.");
      await loadSeo();
    } catch (err) {
      onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to save SEO metadata."));
    }
  };

  const handleAddPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPath.trim()) return;
    try {
      await apiFetchJson("/api/seo.php", {
        method: "POST",
        token,
        body: { action: "add_page", pagePath: newPath.trim() },
      });
      setNewPath("");
      onStatusMsg("SEO route added.");
      await loadSeo();
    } catch (err) {
      onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to add route."));
    }
  };

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim() || !selectedId) return;
    try {
      await apiFetchJson("/api/seo.php", {
        method: "POST",
        token,
        body: { action: "add_keyword", pageId: selectedId, keyword: newKeyword.trim(), priority: newKwPriority },
      });
      setNewKeyword("");
      await loadSeo();
    } catch (err) {
      onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to add keyword."));
    }
  };

  const pageIssues = issues.filter((i) => i.page_id === selectedId);
  const pageSuggestions = suggestions.filter((s) => s.page_id === selectedId);
  const pageKeywords = keywords.filter((k) => k.page_id === selectedId);

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-royal-200 bg-white p-4 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase text-royal-600">{modeLabel}</p>
          <h2 className="text-lg font-bold text-navy-900">AI SEO Optimization &amp; Indexing Readiness</h2>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 font-semibold text-navy-900 hover:border-royal-300">
            <ExternalLink className="size-3.5 text-royal-600" /> Next.js sitemap.xml
          </a>
          <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 font-semibold text-navy-900 hover:border-royal-300">
            <ExternalLink className="size-3.5 text-royal-600" /> robots.txt
          </a>
          <a href={phpApiEndpoint("/api/seo-sitemap.php")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 font-semibold text-navy-900 hover:border-royal-300">
            <Globe className="size-3.5 text-royal-600" /> Dynamic PHP XML Sitemap
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Tracked Pages", value: summary.totalPages },
          { label: "Avg SEO Score", value: `${summary.averageScore}/100` },
          { label: "Open Issues", value: summary.openIssues },
          { label: "Tracked Keywords", value: summary.totalKeywords },
          { label: "In Sitemap", value: summary.sitemapCount },
        ].map((k) => (
          <div key={k.label} className="rounded-card border border-line bg-white p-4 shadow-sm">
            <p className="text-[0.7rem] font-semibold uppercase text-muted">{k.label}</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-navy-900">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-card border border-line bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-navy-900">Pages</h3>
            <div className="mt-3 space-y-2">
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPage(p)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition",
                    selectedId === p.id ? "border-royal-600 bg-royal-50 font-bold text-navy-900" : "border-line bg-surface text-navy-900 hover:border-royal-300"
                  )}
                >
                  <span className="truncate font-mono">{p.page_path}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-bold text-royal-700">
                    {p.seo_score ?? "—"}
                  </span>
                </button>
              ))}
            </div>
            <form onSubmit={handleAddPage} className="mt-3 flex gap-2">
              <input type="text" value={newPath} onChange={(e) => setNewPath(e.target.value)} placeholder="/new-route" className="flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
              <button type="submit" className="rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white">
                <Plus className="size-3.5" />
              </button>
            </form>
          </div>

          <div className="rounded-card border border-line bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-navy-900">Keywords ({pageKeywords.length})</h3>
            <form onSubmit={handleAddKeyword} className="mt-2 flex gap-1.5">
              <input type="text" value={newKeyword} onChange={(e) => setNewKeyword(e.target.value)} placeholder="Add keyword..." className="flex-1 rounded-xl border border-line bg-surface px-3 py-1.5 text-xs" />
              <select value={newKwPriority} onChange={(e) => setNewKwPriority(e.target.value)} className="rounded-xl border border-line bg-surface px-2 py-1.5 text-xs">
                <option value="high">High</option>
                <option value="medium">Med</option>
                <option value="low">Low</option>
              </select>
              <button type="submit" className="rounded-xl bg-royal-600 px-2.5 py-1.5 text-xs font-semibold text-white">+</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {pageKeywords.map((kw) => (
                <span key={kw.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs">
                  {kw.keyword}
                  <button
                    type="button"
                    onClick={() =>
                      void apiFetchJson(`/api/seo.php?keywordId=${kw.id}`, { method: "DELETE", token })
                        .then(() => loadSeo())
                        .catch((err) => onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to remove keyword.")))
                    }
                    className="text-red-500"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-8">
          {selectedId && (
            <form onSubmit={handleSaveMeta} className="space-y-3.5 rounded-card border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <h3 className="text-base font-bold text-navy-900">Edit Page SEO Metadata</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={analyzing}
                  onClick={() => void handleAnalyze(selectedId)}
                >
                  <Sparkles className="size-3.5" />
                  Run SEO Analysis
                </Button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted">Meta Title ({metaTitle.length}/60 chars)</label>
                <input type="text" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted">Meta Description ({metaDesc.length}/160 chars)</label>
                <textarea rows={2} value={metaDesc} onChange={(e) => setMetaDesc(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-muted">Canonical URL</label>
                  <input type="text" value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Robots Directive</label>
                  <select value={robots} onChange={(e) => setRobots(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs">
                    <option value="index,follow">index,follow</option>
                    <option value="noindex,follow">noindex,follow</option>
                    <option value="noindex,nofollow">noindex,nofollow</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Open Graph Title</label>
                  <input type="text" value={ogTitle} onChange={(e) => setOgTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted">Open Graph Description</label>
                  <input type="text" value={ogDesc} onChange={(e) => setOgDesc(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted">JSON-LD Structured Data (Optional)</label>
                <textarea rows={2} value={schemaJson} onChange={(e) => setSchemaJson(e.target.value)} placeholder='{"@context":"https://schema.org","@type":"WebPage"}' className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs" />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-navy-900">
                <input type="checkbox" checked={inSitemap} onChange={(e) => setInSitemap(e.target.checked)} />
                Include in XML Sitemap
              </label>
              <div>
                <Button type="submit" size="sm">Save SEO Metadata</Button>
              </div>
            </form>
          )}

          {/* Issues & Suggestions */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-card border border-line bg-white p-4 shadow-sm">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                <Search className="size-4 text-royal-600" />
                SEO Issues ({pageIssues.length})
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {pageIssues.length === 0 ? (
                  <p className="text-muted">No issues recorded. Run SEO Analysis to scan.</p>
                ) : (
                  pageIssues.map((iss) => (
                    <div key={iss.id} className="rounded-xl border border-line bg-surface p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("font-bold uppercase", iss.severity === "critical" ? "text-red-600" : iss.severity === "warning" ? "text-amber-700" : "text-royal-700")}>
                          {iss.severity}
                        </span>
                        <span className="text-[0.68rem] uppercase text-muted">{iss.status}</span>
                      </div>
                      <p className="mt-1 font-medium text-navy-900">{iss.description}</p>
                      {iss.status === "open" && (
                        <button
                          type="button"
                          onClick={() =>
                            void apiFetchJson("/api/seo.php", { method: "PATCH", token, body: { action: "issue_status", issueId: iss.id, status: "fixed" } })
                              .then(() => loadSeo())
                              .catch((err) => onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to update issue.")))
                          }
                          className="mt-1.5 text-[0.7rem] font-bold text-emerald-700 hover:underline"
                        >
                          Mark Fixed
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-card border border-line bg-white p-4 shadow-sm">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                <CheckCircle2 className="size-4 text-emerald-600" />
                AI Suggestions ({pageSuggestions.length})
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {pageSuggestions.length === 0 ? (
                  <p className="text-muted">No suggestions yet.</p>
                ) : (
                  pageSuggestions.map((sg) => (
                    <div key={sg.id} className="rounded-xl border border-line bg-surface p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase text-royal-700">{sg.field_name}</span>
                        <span className="text-[0.68rem] uppercase text-muted">{sg.status}</span>
                      </div>
                      <p className="mt-1 text-navy-900">{sg.suggested_value}</p>
                      {sg.status === "pending" && (
                        <div className="mt-1.5 flex gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (sg.field_name === "meta_title") setMetaTitle(sg.suggested_value);
                              if (sg.field_name === "meta_description") setMetaDesc(sg.suggested_value);
                              void apiFetchJson("/api/seo.php", { method: "PATCH", token, body: { action: "suggestion_status", suggestionId: sg.id, status: "applied" } })
                                .then(() => loadSeo())
                                .catch((err) => onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to apply suggestion.")));
                            }}
                            className="font-bold text-royal-600 hover:underline"
                          >
                            Apply
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void apiFetchJson("/api/seo.php", { method: "PATCH", token, body: { action: "suggestion_status", suggestionId: sg.id, status: "dismissed" } })
                                .then(() => loadSeo())
                                .catch((err) => onStatusMsg(friendlyErrorMessage(err, "/api/seo.php", "Failed to dismiss suggestion.")))
                            }
                            className="font-semibold text-muted hover:underline"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
