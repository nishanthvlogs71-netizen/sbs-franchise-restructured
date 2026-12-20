# Restructure changelog (HR App Router folder structure)

Only the folder structure changed. UI, content, styling and behaviour are unchanged.

## Moved
- `src/app/*`            → `app/*`  (layout, globals.css, favicon.ico, robots.ts, sitemap.ts, all route folders)
- `src/app/page.tsx`     → `app/(marketing)/page.tsx`  (route group; URL is still `/`)
- `src/components/*`     → `components/*`
- `src/lib/*`            → `lib/*`
- `src/data/site.ts`     → `lib/site.ts`
- `frontend/.env.local.example` → `.env.local.example`
- 6 guide/report `.md` files → `docs/`

## Created (HR-required files that were missing)
- `app/metadata.ts`      – site metadata + viewport (moved out of layout.tsx, same values)
- `app/not-found.tsx`    – custom 404 (same look and tab title as Next's default)
- `app/admin/loading.tsx`, `app/admin/error.tsx` – loading / error UI for the dashboard route

## Modified
- `tsconfig.json`   – `"@/*": ["./src/*"]` → `["./*"]`; removed `frontend` from `exclude`
- `app/layout.tsx`  – metadata/viewport re-exported from `./metadata`; import `@/lib/site`
- `@/data/site` → `@/lib/site` in 18 component/app files (import path only)
- `eslint.config.mjs`, `.vercelignore` – removed stale `frontend` entries
- `README.md`, `php-backend/README.md`, `docs/*.md` – updated paths / run instructions

## Removed (duplicates / artifacts) – backed up separately
- `frontend/` (stale, un-built copy of 3 components + env example)
- `php-backend/api.zip` (temporary archive, already listed in .gitignore/.vercelignore)
- `tsconfig.tsbuildinfo` (generated build cache)

## Not changed
`package.json`, `next.config.ts`, `public/`, `php-backend/`, `database/`, all dependencies.
