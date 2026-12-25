# Advisor Portal

Private shared financial planning workspace for an advisor and client. The app is a Vite + React + TypeScript site hosted on GitHub Pages and backed by a dedicated Supabase project.

Live site: [https://canonlogic365.github.io/advisor-portal/](https://canonlogic365.github.io/advisor-portal/)

## Stack

- Vite, React, TypeScript, Tailwind CSS
- `@supabase/supabase-js` with the publishable key only
- Hash routing so GitHub Pages refreshes never 404
- GitHub Actions deploy of `dist/` on push to `main`

## Local development

```bash
npm ci
npm run dev
```

The dev server uses `base: '/advisor-portal/'`, so open `http://localhost:5173/advisor-portal/`.

Optional environment variables (defaults are already baked in for GitHub Pages builds):

```bash
VITE_SUPABASE_URL=https://rlwyuggwqwcrblxvugaw.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_Xy3tA279p57YyodaiHfrkw_twvDD7Dm
```

Never commit a `service_role` key or any financial records.

## GitHub Pages

1. In the repository settings, set Pages source to **GitHub Actions**.
2. Merge to `main` or run the **Deploy GitHub Pages** workflow.
3. In the Supabase project, set Auth Site URL to `https://canonlogic365.github.io/advisor-portal/` and add these redirect URLs:
   - `https://canonlogic365.github.io/advisor-portal/`
   - `http://localhost:5173/advisor-portal/`

## Access

Sign-in uses a magic link. Row Level Security only returns data when the signed-in email is listed in `ap_members`. If someone can authenticate but is not on that list, the app shows an Access Pending screen. An advisor can add the client email from **Access & Settings**.
