# SBS Technologies – Franchise Website

Next.js (App Router) · React · TypeScript · Tailwind CSS · PHP + MySQL backend

## Run locally

```bash
npm install            # first time only
npm run dev            # http://localhost:3000
```

Production check:

```bash
npx tsc --noEmit       # type check
npm run build && npm run start
```

The frontend reads the PHP API address from `.env.local`
(see `.env.local.example`). The PHP backend lives in `php-backend/`
(see `php-backend/README.md`).

## Folder structure

```
sbs-franchise/
├── app/
│   ├── (marketing)/page.tsx     Home page  ->  /
│   ├── dashboard/               Admin panel (public URL stays /admin)
│   │   ├── page.tsx
│   │   ├── loading.tsx
│   │   └── error.tsx
│   ├── blog/[slug]/page.tsx     Dynamic route placeholder (no blog content yet)
│   ├── ai-tools/  auth/  branches/  franchisee/  franchisor/  opportunities/
│   ├── layout.tsx               Root layout (fonts, structured data, AI widget)
│   ├── not-found.tsx            Custom 404 page
│   ├── globals.css              Global styles / Tailwind theme
│   ├── favicon.ico
│   ├── metadata.ts              SEO metadata, viewport, JSON-LD structured data
│   ├── robots.ts  sitemap.ts
├── components/                  admin/ ai/ illustrations/ layout/ portal/ sections/ ui/
├── lib/                         phpApi.ts, apiErrors.ts, cn.ts, site.ts (all site content)
├── public/                      images/, llms.txt, llms-full.txt
├── php-backend/                 PHP REST API + MySQL
├── database/                    production-schema.sql
├── docs/                        guides, audit and testing reports
├── next.config.ts
├── package.json
└── tsconfig.json
```

All company details and page content are edited in `lib/site.ts`.
Import alias: `@/` points to the project root (e.g. `@/components/ui/Button`).
