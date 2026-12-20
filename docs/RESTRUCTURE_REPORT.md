# Restructure Report (20 Dec 2026)

Goal: match HR's Next.js App Router folder structure with no change to UI, content or behaviour.

## Moved
| From | To |
|---|---|
| src/app/page.tsx | app/(marketing)/page.tsx |
| src/app/admin/page.tsx | app/dashboard/page.tsx (URL /admin kept via rewrite) |
| src/app/{ai-tools,auth,branches,franchisee,franchisor,opportunities}/ | app/... |
| src/app/{layout.tsx,globals.css,favicon.ico,robots.ts,sitemap.ts} | app/... |
| src/components/** | components/** |
| src/lib/** | lib/** |
| src/data/site.ts | lib/site.ts |
| 6 guide/report .md files | docs/ |
| frontend/.env.local.example | .env.local.example |

## Created
app/metadata.ts, app/not-found.tsx, app/dashboard/loading.tsx, app/dashboard/error.tsx,
app/blog/[slug]/page.tsx, docs/RESTRUCTURE_REPORT.md

## Modified
- tsconfig.json: alias `@/*` -> `./*`; removed `frontend` from exclude
- eslint.config.mjs, .vercelignore: removed `frontend` entries
- next.config.ts: added `/admin` -> `/dashboard` rewrite
- app/layout.tsx: metadata/viewport/JSON-LD moved to app/metadata.ts
- app/robots.ts: also disallows /dashboard (same intent as /admin)
- 18 files: import `@/data/site` -> `@/lib/site`
- README.md rewritten; doc path references updated in docs/*.md and php-backend/README.md

## Removed
- frontend/ (stale older copies of 3 files that already exist, newer, in the live code)
- php-backend/api.zip (nested duplicate archive), tsconfig.tsbuildinfo (generated)
- public/{next,vercel,file,window,globe}.svg (unused create-next-app samples)
