# Deploy Sherlock Web (Database + Public Hosting + OGAds + SEO)

## 1. Set Up Your Real Database (Supabase — Free Tier)
1. Go to https://supabase.com and create a new project.
2. Open **SQL Editor** in your Supabase dashboard, paste the contents of `supabase-schema.sql`, and click **Run**.
3. Go to **Authentication → Providers → Email** and disable **Confirm email** if you want instant login right after registration (recommended for higher conversion).
4. Go to **Project Settings → API** and copy:
   - **Project URL** (`SUPABASE_URL`)
   - **anon public** key (`SUPABASE_ANON_KEY`)
   - **service_role** key (`SUPABASE_SERVICE_ROLE_KEY`) — keep this secret!
5. In `index.html`, replace:
   ```js
   const SUPABASE_URL = "YOUR_SUPABASE_URL";
   const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
   ```
   with your real Project URL and `anon` key.

## 2. Make It Public on the Internet (Vercel — Free Tier)
1. Push the `sherlock-web` folder to GitHub (or install Vercel CLI: `npm i -g vercel`).
2. Deploy `sherlock-web` on https://vercel.com (or run `vercel --prod` inside `sherlock-web`).
3. In **Vercel → Project Settings → Environment Variables**, add:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase `service_role` key
   - `OGADS_POSTBACK_SECRET` = any random secret string you choose
   - `COINS_PER_OFFER` = `1`
4. Redeploy once so the `/api/ogads-postback` and `/api/spend-token` serverless functions pick up the environment variables.

## 3. Connect OGAds Postback (Auto-Credit Tokens)
1. In your OGAds dashboard → **Postback / S2S** settings, set your Postback URL to:
   ```
   https://YOUR-VERCEL-DOMAIN.vercel.app/api/ogads-postback?aff_sub={aff_sub}&tx={transaction_id}&payout={payout}&secret=YOUR_OGADS_POSTBACK_SECRET
   ```
2. Your locker link (`https://trkoffer.net/cl/i/7jv9o5`) automatically receives `?aff_sub=<user_id>` when a logged-in user clicks **Earn Free Tokens →**.
3. When the offer completes, OGAds pings `/api/ogads-postback`, which credits their Postgres `profiles.coins` balance.

## 4. SEO Checklist After Going Live
1. Replace `https://sherlock-face-search.vercel.app/` in `index.html` (canonical + `og:url`), `robots.txt`, and `sitemap.xml` with your actual live URL (or custom domain).
2. Open **Google Search Console** (https://search.google.com/search-console), add your site, and submit `https://YOUR-DOMAIN/sitemap.xml`.
3. Test your structured data (`SoftwareApplication` + `FAQPage`) at https://search.google.com/test/rich-results.
